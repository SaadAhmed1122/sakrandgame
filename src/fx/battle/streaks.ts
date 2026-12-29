import * as THREE from 'three';
import type { Vec3 } from '../../core/contracts';

/** What one quad shows. */
export const TRACER = 0, FLASH = 1, BLAST = 2, RING = 3;
type Shape = typeof TRACER | typeof FLASH | typeof BLAST | typeof RING;

const VERT = /* glsl */ `
attribute vec3 aFrom, aTo; attribute vec4 aInfo; // born, metres per second or lifetime, shape, size
uniform float uTime; varying vec2 vUv; varying float vShape, vA, vSeed, vUp;
void main() {
  vUp = 9.; float age = uTime - aInfo.x; vShape = aInfo.z; vUv = position.xy * 2.; vSeed = fract(aInfo.x * 7.13) * 6.283; vA = 0.;
  gl_Position = vec4(2., 2., 2., 1.); // outside of the picture
  if (age < 0.) return;
  if (vShape < .5) {
    vec3 way = aTo - aFrom; float len = length(way), head = min(age * aInfo.y, len), tail = max(0., head - max(9., aInfo.y * .03));
    if (tail >= len - .01) return;
    vec4 a = viewMatrix * vec4(aFrom + way / len * tail, 1.), b = viewMatrix * vec4(aFrom + way / len * head, 1.);
    // Both ends must stay in front of the camera, or the quad turns inside out.
    if (a.z > -.3 && b.z > -.3) return;
    if (a.z > -.3) a.xyz = mix(a.xyz, b.xyz, (a.z + .3) / (a.z - b.z));
    if (b.z > -.3) b.xyz = mix(b.xyz, a.xyz, (b.z + .3) / (b.z - a.z));
    vec4 mv = mix(a, b, position.x + .5);
    vec2 d = normalize(b.xy / -b.z - a.xy / -a.z + vec2(1e-6));
    mv.xy += vec2(-d.y, d.x) * position.y * max(aInfo.w, -mv.z * .006);
    vA = 1.; gl_Position = projectionMatrix * mv; return;
  }
  float t = age / aInfo.y;
  if (t > 1.) return;
  float grow = vShape < 1.5 ? 1. - t * .4 : vShape < 2.5 ? .55 + .45 * sqrt(t) : .15 + .85 * (1. - (1. - t) * (1. - t));
  vec4 mv = viewMatrix * vec4(aFrom, 1.);
  mv.xy += position.xy * aInfo.w * grow;
  if (vShape > 1.5) vUp = .7 + (viewMatrix[1][0] * position.x + viewMatrix[1][1] * position.y) * aInfo.w * grow;
  mv.z += min(.4, -mv.z * .2);
  vA = (1. - t) * (1. - t * .5); gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
varying vec2 vUv; varying float vShape, vA, vSeed, vUp; uniform float uSoft;
void main() {
  vec3 col; float a;
  if (vShape < .5) { a = (1. - abs(vUv.y)) * smoothstep(-1., .9, vUv.x); col = mix(vec3(1., .62, .25), vec3(1., .96, .82), a); a *= 1.7; }
  else {
    float r = length(vUv); if (r > 1.) discard;
    if (vShape < 1.5) { float w = atan(vUv.y, vUv.x) + vSeed, star = .45 + .55 * pow(abs(cos(w * 2.5)), 3.); a = smoothstep(star, 0., r) * 1.5; col = mix(vec3(1., .5, .16), vec3(1., .95, .8), a * .7); }
    else if (vShape < 2.5) { a = pow(1. - r, 1.7) * uSoft; col = mix(vec3(1., .5, .2), vec3(1., .9, .7), a); }
    else { a = smoothstep(.72, .9, r) * smoothstep(1., .92, r) * .8; col = vec3(.95, .92, .84); }
  }
  gl_FragColor = vec4(col * a * vA * smoothstep(0., 1.2, vUp), 0.);
}`;

/** Traces of bullets, flashes at the muzzle, and the light of explosions: one pool, one draw call, moved by the shader alone. */
export class Streaks {
  readonly mesh: THREE.Mesh;
  /** uSoft: how bright explosions may be. Below 1 with reduced motion. */
  readonly uniforms = { uTime: { value: 0 }, uSoft: { value: 1 } };
  private readonly from: THREE.InstancedBufferAttribute; private readonly to: THREE.InstancedBufferAttribute; private readonly info: THREE.InstancedBufferAttribute;
  private next = 0; private until = 0;

  constructor(private readonly capacity: number) {
    const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
    const add = (name: string, n: number): THREE.InstancedBufferAttribute => { const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.from = add('aFrom', 3); this.to = add('aTo', 3); this.info = add('aInfo', 4);
    g.instanceCount = capacity;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 13; this.mesh.visible = false; this.mesh.name = 'fx-battle-streaks';
    this.clear();
  }

  tracer(from: Vec3, to: Vec3, speed: number): void {
    const seconds = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) / speed;
    this.put(from.x, from.y, from.z, to.x, to.y, to.z, speed, TRACER, 0.022, seconds + 0.05);
  }

  glow(shape: Exclude<Shape, typeof TRACER>, x: number, y: number, z: number, size: number, seconds: number): void { this.put(x, y, z, x, y, z, seconds, shape, size, seconds); }

  private put(x: number, y: number, z: number, tx: number, ty: number, tz: number, rate: number, shape: Shape, size: number, seconds: number): void {
    const i = this.next, now = this.uniforms.uTime.value;
    this.next = (i + 1) % this.capacity;
    this.from.setXYZ(i, x, y, z); this.to.setXYZ(i, tx, ty, tz); this.info.setXYZW(i, now, rate, shape, size);
    this.from.needsUpdate = this.to.needsUpdate = this.info.needsUpdate = true;
    this.until = Math.max(this.until, now + seconds);
  }

  update(dt: number): void { this.uniforms.uTime.value += dt; this.mesh.visible = this.uniforms.uTime.value < this.until; }

  clear(): void { this.uniforms.uTime.value = 0; this.until = 0; this.next = 0; for (let i = 0; i < this.capacity; i++) this.info.setX(i, 1e9); this.info.needsUpdate = true; this.mesh.visible = false; }
}
