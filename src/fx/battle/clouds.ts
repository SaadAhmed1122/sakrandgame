import * as THREE from 'three';
import type { BattleView } from '../../core/battle';
import type { Particles } from '../particles';

/** Smoke from grenades, columns over supply crates, and the grey in front of the eyes inside a cloud. */
const CLOUD = 0, COLUMN = 1, VEIL = 2;
const VERT = /* glsl */ `
attribute vec4 aAt, aLook, aSeed; attribute float aKind; // middle and radius, colour and density, random numbers
uniform float uTime, uFogDensity; varying vec2 vUv; varying vec4 vCol; varying float vFog, vSeed, vVeil, vUp;
void main() {
  vUp = 9.; vUv = position.xy * 2.; vSeed = aSeed.w; vCol = aLook; vVeil = 0.; vFog = 0.;
  if (aLook.a <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (aKind > 1.5) { vVeil = 1.; gl_Position = vec4(vUv, -.999, 1.); return; }
  vec3 p = aAt.xyz; float size;
  if (aKind < .5) {
    // Puffs on a flattened ball that turns slowly.
    float a = aSeed.x * 6.283 + uTime * (.12 + .1 * aSeed.y), up = aSeed.y, out1 = sqrt(1. - up * up * .8) * (.35 + .45 * aSeed.z);
    p += vec3(cos(a) * out1, up * .55 + .12, sin(a) * out1) * aAt.w;
    size = aAt.w * (1.05 + .35 * aSeed.w);
  } else {
    float h = fract(aSeed.x + uTime * .045), lean = h * h;
    p += vec3(lean * 9. + sin(uTime * .7 + aSeed.y * 6.283) * h * 1.6, h * aAt.w, -lean * 6. + cos(uTime * .6 + aSeed.z * 6.283) * h * 1.6);
    size = 1.6 + h * 7.; vCol.a *= smoothstep(0., .06, h) * (1. - h) * (1.2 - .4 * h);
  }
  vec4 mv = viewMatrix * vec4(p, 1.);
  mv.xy += position.xy * size;
  // Height of this corner over the ground, to fade there: a flat puff would end in a hard line.
  vUp = p.y - aAt.y + (viewMatrix[1][0] * position.x + viewMatrix[1][1] * position.y) * size;
  float d = length(mv.xyz) * uFogDensity; vFog = 1. - exp(-d * d);
  vCol.a *= smoothstep(.2, 1.4, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
varying vec2 vUv; varying vec4 vCol; varying float vFog, vSeed, vVeil, vUp; uniform vec3 uLight, uFogColor;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
void main() {
  vec3 col = vCol.rgb * uLight * (.84 + .2 * vUv.y); float a = vCol.a;
  if (vVeil < .5) {
    float r = length(vUv); if (r > 1.) discard;
    float edge = n(vUv * 2.6 + vSeed * 37.);
    #ifdef FINE
    edge = edge * .65 + n(vUv * 6. - vSeed * 19.) * .35;
    #endif
    a *= smoothstep(0., 1.3, vUp) * smoothstep(1., .25, r + edge * .45 - .1); col *= .9 + edge * .2;
  }
  gl_FragColor = vec4(mix(col, uFogColor, vFog) * a, a);
}`;

const CLOUDS = 6, COLUMNS = 2, COLUMN_HEIGHT = 34, SEEN = 420;
const GREY = [0.82, 0.8, 0.76] as const, SIGNAL = [0.93, 0.42, 0.16] as const;
const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** All smoke of the battle in one draw call. */
export class Clouds {
  readonly mesh: THREE.Mesh;
  private readonly uniforms; private readonly at: THREE.InstancedBufferAttribute; private readonly look: THREE.InstancedBufferAttribute;
  private readonly veil: number; private wasLive = true;

  constructor(private readonly puffs: number, fine: boolean, light: Particles['uniforms']) {
    const total = (CLOUDS + COLUMNS) * puffs + 1, quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    this.veil = total - 1;
    g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4); this.look = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4);
    this.at.setUsage(THREE.DynamicDrawUsage); this.look.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAt', this.at); g.setAttribute('aLook', this.look);
    // Spread evenly, so that a cloud of few puffs has no holes.
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: total * 4 }, (_, i) => { const k = Math.floor(i / 4) % puffs, c = i % 4; return c === 0 ? (k * 0.618034) % 1 : c === 1 ? (k + 0.5) / puffs : c === 2 ? (k * 0.7549) % 1 : Math.random(); }), 4));
    g.setAttribute('aKind', new THREE.InstancedBufferAttribute(Float32Array.from({ length: total }, (_, i) => (i === this.veil ? VEIL : i < CLOUDS * puffs ? CLOUD : COLUMN)), 1));
    g.instanceCount = total;
    this.uniforms = { uTime: { value: 0 }, uLight: light.uLight, uFogColor: light.uFogColor, uFogDensity: light.uFogDensity };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, ...(fine ? { defines: { FINE: '' } } : {}), transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 11; this.mesh.visible = false; this.mesh.name = 'fx-battle-clouds';
  }

  update(dt: number, b: BattleView, eye: THREE.Vector3): void {
    let clouds = 0, columns = 0, inside = 0;
    for (const c of b.clouds) {
      const d = Math.hypot(c.x - eye.x, c.y + c.r * 0.4 - eye.y, c.z - eye.z);
      if (d > SEEN || c.density <= 0.01) continue;
      inside = Math.max(inside, c.density * smooth(c.r * 1.05, c.r * 0.7, d));
      if (clouds < CLOUDS) this.fill(clouds++ * this.puffs, c.x, c.y, c.z, c.r, GREY, Math.min(1, c.density * 0.95));
    }
    for (const k of b.crates) if (k.smoke && columns < COLUMNS) this.fill((CLOUDS + columns++) * this.puffs, k.pose.x, k.pose.y + 1, k.pose.z, COLUMN_HEIGHT, SIGNAL, 0.8);
    const live = clouds > 0 || columns > 0;
    if (!live && !this.wasLive) return;
    this.wasLive = live;
    this.hide(clouds * this.puffs, CLOUDS * this.puffs); this.hide((CLOUDS + columns) * this.puffs, this.veil);
    this.look.setXYZW(this.veil, GREY[0], GREY[1], GREY[2], inside * 0.9);
    this.at.needsUpdate = this.look.needsUpdate = true;
    this.uniforms.uTime.value = (this.uniforms.uTime.value + dt) % 3600;
    this.mesh.visible = live;
  }

  private fill(from: number, x: number, y: number, z: number, r: number, c: readonly [number, number, number], alpha: number): void {
    for (let i = from; i < from + this.puffs; i++) { this.at.setXYZW(i, x, y, z, r); this.look.setXYZW(i, c[0], c[1], c[2], alpha); }
  }

  private hide(from: number, to: number): void { for (let i = from; i < to; i++) this.look.setW(i, 0); }

  clear(): void { this.mesh.visible = false; this.wasLive = true; }
}
