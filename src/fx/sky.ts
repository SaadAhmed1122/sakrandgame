import * as THREE from 'three';
import type { Look } from './palette';

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}`;

const FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uGlow, uSunDir, uMoonDir, uSunColor;
uniform float uNight, uHaze, uCloud, uTime, uSunUp;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + 1.), f.x), f.y);
}
float stars(vec3 d) {
  vec3 p = d * 170., c = floor(p); float h = hash(c);
  if (h < .9925) return 0.;
  vec3 o = fract(p) - .5;
  float twinkle = .7 + .3 * sin(uTime * (1.5 + h * 40.) + h * 900.);
  return smoothstep(.38, .05, length(o)) * (.35 + .65 * fract(h * 911.)) * twinkle;
}
void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.);
  // A thick warm layer near the ground, blue only well above it.
  float rise = 1. - exp(-up * mix(4.2, 1.5, uHaze));
  vec3 col = mix(uHorizon, uZenith, pow(rise, .78));
  float s = max(dot(d, uSunDir), 0.);
  float low = 1. - smoothstep(0., .5, uSunDir.y);
  col += uGlow * (pow(s, 5.) * .55 * (.4 + low * .6) + pow(s, 48.) * .75) * (1. - uHaze * .45);
  // Shadow side of the horizon is cooler and darker when the sun is low.
  col *= 1. - low * uSunUp * .16 * (1. - s) * (1. - up);
#ifdef CLOUDS
  if (d.y > .02) {
    vec2 q = d.xz / (d.y + .16) * 1.15 + uTime * vec2(.0032, .0014);
    float n = noise(q) * .5 + noise(q * 2.13 + 7.) * .27 + noise(q * 4.4 - 3.) * .15 + noise(q * 9.1) * .08;
    float c = smoothstep(.66 - uCloud * .34, .93 - uCloud * .2, n) * smoothstep(.02, .2, d.y);
    vec3 lit = mix(uHorizon * 1.04 + vec3(.05), uHorizon * .72, smoothstep(.5, .95, n) * (.35 + uCloud * .6));
    lit += uGlow * pow(s, 6.) * .5;
    col = mix(col, lit, c * (.5 + uCloud * .35) * (1. - uNight * .55));
  }
#endif
  float disc = smoothstep(.99986, .99994, s) + smoothstep(.9994, .99988, s) * .55;
  col = mix(col, max(col, vec3(1., .97, .88) * mix(vec3(1.), uSunColor, .22 * low)), clamp(disc, 0., 1.) * uSunUp * (1. - uHaze * .55));
  if (uNight > .02) {
    float clear = uNight * (1. - uHaze) * smoothstep(.0, .22, d.y);
    col += vec3(.88, .93, 1.) * stars(d) * clear;
    float m = dot(d, uMoonDir);
    vec3 q = d - uMoonDir * m;
    float disk = smoothstep(.99966, .99973, m);
    float maria = noise(q.xy * 90. + q.z * 60. + 4.) * .22;
    col = mix(col, vec3(.95, .95, .88) - maria, disk * uNight * (1. - uHaze * .7));
    col += vec3(.2, .25, .34) * (pow(max(m, 0.), 900.) * .6 + pow(max(m, 0.), 24.) * .16) * uNight * (1. - uHaze * .5);
  }
  // Below the horizon the dome is plain fog colour, so gaps in far terrain do not show.
  col = mix(col, uHorizon, smoothstep(.0, -.03, d.y));
  col += (hash2(gl_FragCoord.xy) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

/** Sky dome. Output is already in display space, matching how Three.js applies fog. */
export class Sky {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly u = {
    uZenith: { value: new THREE.Vector3() }, uHorizon: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Vector3() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
    uNight: { value: 0 }, uHaze: { value: 0 }, uCloud: { value: 0 }, uTime: { value: 0 }, uSunUp: { value: 1 },
  };

  constructor(clouds: boolean) {
    const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, defines: clouds ? { CLOUDS: '' } : {} });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 5; // after the solid world, so hidden sky pixels cost nothing
    this.mesh.name = 'fx-sky';
  }

  update(look: Look, sun: THREE.Vector3, moon: THREE.Vector3, elevation: number, night: number, dt: number): void {
    const u = this.u;
    u.uZenith.value.fromArray(look.zenith); u.uHorizon.value.fromArray(look.horizon); u.uGlow.value.fromArray(look.glow); u.uSunColor.value.fromArray(look.sun);
    u.uSunDir.value.copy(sun); u.uMoonDir.value.copy(moon);
    u.uNight.value = night; u.uHaze.value = look.haze; u.uCloud.value = look.cloud;
    u.uSunUp.value = Math.min(1, Math.max(0, (elevation + 2) / 3));
    u.uTime.value += dt;
  }
}
