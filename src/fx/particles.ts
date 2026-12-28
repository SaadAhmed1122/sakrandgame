import * as THREE from 'three';

/** Shapes the shader can draw. */
export const PUFF = 0, SPARK = 1;
const VERT = /* glsl */ `
attribute vec4 aPos; attribute vec4 aCol; attribute vec3 aMisc; // rotation, shape, glow
varying vec2 vUv; varying vec4 vCol; varying vec2 vMisc; varying float vFog;
uniform float uFogDensity;
void main() {
  float c = cos(aMisc.x), s = sin(aMisc.x);
  vec4 mv = viewMatrix * vec4(aPos.xyz, 1.);
  mv.xy += mat2(c, s, -s, c) * position.xy * aPos.w;
  vUv = position.xy; vCol = aCol; vMisc = aMisc.yz;
  float d = length(mv.xyz) * uFogDensity;
  vFog = 1. - exp(-d * d);
  // Do not fill the screen when a puff passes through the camera.
  vCol.a *= smoothstep(.3, 2.2, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
varying vec2 vUv; varying vec4 vCol; varying vec2 vMisc; varying float vFog;
uniform vec3 uLight, uFogColor;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
void main() {
  float r = length(vUv) * 2.;
  if (r > 1.) discard;
  if (vMisc.x > .5) {
    float a = pow(1. - r, 2.2) * vCol.a;
    gl_FragColor = vec4(vCol.rgb * a * (1. - vFog), 0.);
    return;
  }
  float edge = n(vUv * 5. + vMisc.y * 37.) * .6 + n(vUv * 11. - vMisc.y * 19.) * .4;
  float a = smoothstep(1., .15, r + edge * .55 - .12) * vCol.a;
  vec3 col = mix(vCol.rgb * uLight * (.82 + .36 * smoothstep(-.4, .5, vUv.y)), uFogColor, vFog);
  gl_FragColor = vec4(col * a, a);
}`;

export interface Spawn { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; grow: number; life: number; r: number; g: number; b: number; a: number; drag: number; gravity: number; shape: number }
export const makeSpawn = (): Spawn => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, grow: 1, life: 1, r: 1, g: 1, b: 1, a: 1, drag: 1, gravity: 0, shape: PUFF });

/** Fixed pool drawn in one call. When it is full the oldest slot is reused. */
export class Particles {
  readonly mesh: THREE.Mesh;
  readonly uniforms = { uLight: { value: new THREE.Vector3(1, 1, 1) }, uFogColor: { value: new THREE.Vector3() }, uFogDensity: { value: 0 } };
  private readonly pos: Float32Array; private readonly col: Float32Array; private readonly misc: Float32Array;
  private readonly sim: Float32Array; // vx vy vz age life size0 grow alpha drag gravity
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private next = 0; private live = 0; private wasLive = 0;
  private static readonly S = 10;

  constructor(readonly capacity: number) {
    this.pos = new Float32Array(capacity * 4); this.col = new Float32Array(capacity * 4); this.misc = new Float32Array(capacity * 3);
    this.sim = new Float32Array(capacity * Particles.S);
    const quad = new THREE.PlaneGeometry(1, 1), g = this.geometry;
    g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
    const add = (name: string, data: Float32Array, n: number): void => { const a = new THREE.InstancedBufferAttribute(data, n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); };
    add('aPos', this.pos, 4); add('aCol', this.col, 4); add('aMisc', this.misc, 3);
    g.instanceCount = capacity;
    const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 12; this.mesh.visible = false; this.mesh.name = 'fx-particles';
  }

  get count(): number { return this.live; }

  add(p: Spawn): void {
    const i = this.next, S = Particles.S, s = i * S, { sim, pos, col, misc } = this;
    this.next = (i + 1) % this.capacity;
    sim[s] = p.vx; sim[s + 1] = p.vy; sim[s + 2] = p.vz; sim[s + 3] = 0; sim[s + 4] = p.life; sim[s + 5] = p.size; sim[s + 6] = p.grow; sim[s + 7] = p.a; sim[s + 8] = p.drag; sim[s + 9] = p.gravity;
    pos[i * 4] = p.x; pos[i * 4 + 1] = p.y; pos[i * 4 + 2] = p.z; pos[i * 4 + 3] = p.size;
    col[i * 4] = p.r; col[i * 4 + 1] = p.g; col[i * 4 + 2] = p.b; col[i * 4 + 3] = 0;
    misc[i * 3] = Math.random() * 6.283; misc[i * 3 + 1] = p.shape; misc[i * 3 + 2] = Math.random();
    this.live = Math.max(this.live, 1);
  }

  update(dt: number, windX: number, windZ: number): void {
    if (!this.live && !this.wasLive) return;
    const { sim, pos, col, misc, capacity } = this, S = Particles.S;
    let live = 0;
    for (let i = 0; i < capacity; i++) {
      const s = i * S, life = sim[s + 4]!;
      if (life <= 0) continue;
      const age = (sim[s + 3]! += dt), t = age / life, q = i * 4;
      if (t >= 1) { sim[s + 4] = 0; pos[q + 3] = 0; col[q + 3] = 0; continue; }
      live++;
      const spark = misc[i * 3 + 1]! > 0.5, damp = Math.exp(-sim[s + 8]! * dt), push = spark ? 0 : dt * 0.9;
      sim[s] = sim[s]! * damp + windX * push; sim[s + 1] = sim[s + 1]! * damp - sim[s + 9]! * dt; sim[s + 2] = sim[s + 2]! * damp + windZ * push;
      pos[q]! += sim[s]! * dt; pos[q + 1]! += sim[s + 1]! * dt; pos[q + 2]! += sim[s + 2]! * dt;
      if (spark && pos[q + 1]! < 0.05 && sim[s + 1]! < 0) { pos[q + 1] = 0.05; sim[s + 1]! *= -0.35; }
      pos[q + 3] = sim[s + 5]! + sim[s + 6]! * (1 - (1 - t) * (1 - t));
      col[q + 3] = sim[s + 7]! * (spark ? 1 - t * t : Math.min(1, t * 9) * (1 - t) * (1 - t * 0.4));
      if (!spark) misc[i * 3]! += dt * 0.12;
    }
    this.wasLive = this.live;
    this.live = live;
    this.mesh.visible = live > 0;
    const g = this.geometry.attributes;
    (g['aPos'] as THREE.InstancedBufferAttribute).needsUpdate = true; (g['aCol'] as THREE.InstancedBufferAttribute).needsUpdate = true; (g['aMisc'] as THREE.InstancedBufferAttribute).needsUpdate = true;
  }

  clear(): void { this.sim.fill(0); this.pos.fill(0); this.col.fill(0); this.live = 0; this.wasLive = 1; this.mesh.visible = false; }
}
