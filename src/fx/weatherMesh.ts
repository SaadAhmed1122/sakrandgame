import * as THREE from 'three';

const RAIN_VERT = /* glsl */ `
attribute vec4 aSeed; // xyz in 0..1
uniform vec3 uCam, uWind; uniform float uTime; varying float vA;
const vec3 BOX = vec3(34., 18., 34.);
void main() {
  vec3 v = vec3(uWind.x, -13.5, uWind.z);
  vec3 p = aSeed.xyz * BOX + v * uTime * (.85 + .3 * fract(aSeed.x * 77.));
  p = uCam + mod(p - uCam, BOX) - BOX * .5;
  float tail = position.y + .5; // 0 at the drop, 1 at the end of its streak
  p -= v * .046 * tail;
  vec4 mv = viewMatrix * vec4(p, 1.);
  vec2 dir = normalize((viewMatrix * vec4(v, 0.)).xy + vec2(1e-5));
  mv.xy += vec2(-dir.y, dir.x) * position.x * max(.011, -mv.z * .0021);
  vA = (1. - tail * .8) * smoothstep(.8, 3., -mv.z) * smoothstep(17., 9., -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const RAIN_FRAG = /* glsl */ `varying float vA; uniform vec3 uColor; uniform float uAmount; void main() { gl_FragColor = vec4(uColor, vA * uAmount * .6); }`;

const SHEET_VERT = /* glsl */ `
attribute vec4 aSeed; uniform vec3 uCam, uWind; uniform float uTime; varying vec2 vUv; varying float vSeed, vA;
const vec3 BOX = vec3(90., 9., 90.);
void main() {
  vec3 p = aSeed.xyz * BOX + vec3(uWind.x, 0., uWind.z) * uTime * (.7 + aSeed.w * .7);
  p.xz = uCam.xz + mod(p.xz - uCam.xz, BOX.xz) - BOX.xz * .5;
  p.y = aSeed.y * 9. + 1.;
  float size = 15. + aSeed.w * 17.;
  vec4 mv = viewMatrix * vec4(p, 1.);
  mv.xy += position.xy * vec2(size * 1.7, size * .62);
  vUv = position.xy; vSeed = aSeed.w * 41. + aSeed.x * 17.;
  float d = length(mv.xyz);
  vA = smoothstep(3., 12., d) * smoothstep(46., 34., d);
  gl_Position = projectionMatrix * mv;
}`;
const SHEET_FRAG = /* glsl */ `
varying vec2 vUv; varying float vSeed, vA; uniform vec3 uColor; uniform float uAmount, uTime;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
void main() {
  float body = smoothstep(.5, .08, abs(vUv.x)) * smoothstep(.5, .05, abs(vUv.y));
  float t = n(vec2(vUv.x * 5. - uTime * .7 + vSeed, vUv.y * 7. + vSeed)) * .6 + n(vec2(vUv.x * 14. - uTime * 1.5, vUv.y * 17. + vSeed)) * .4;
  gl_FragColor = vec4(uColor * (.9 + t * .22), body * smoothstep(.3, .85, t) * vA * uAmount * .85);
}`;

/** A unit quad drawn `n` times, each with four random numbers. */
function scattered(n: number): THREE.InstancedBufferGeometry {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => Math.random()), 4));
  g.instanceCount = n;
  return g;
}

/** Rain streaks and blowing dust. Both live in a box that wraps around the camera and are moved by the vertex shader alone. */
export class WeatherMesh {
  readonly group = new THREE.Group();
  private readonly uniforms = {
    uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3() }, uTime: { value: 0 },
  };
  private readonly rain: THREE.Mesh;
  private readonly sheets: THREE.Mesh;
  private readonly rainLook = { uColor: { value: new THREE.Vector3() }, uAmount: { value: 0 } };
  private readonly sheetLook = { uColor: { value: new THREE.Vector3() }, uAmount: { value: 0 } };

  constructor(drops: number, sheets: number) {
    const common = { transparent: true, depthWrite: false, toneMapped: false, fog: false } as const;
    this.rain = new THREE.Mesh(scattered(drops), new THREE.ShaderMaterial({ ...common, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, uniforms: { ...this.uniforms, ...this.rainLook }, side: THREE.DoubleSide }));
    this.sheets = new THREE.Mesh(scattered(sheets), new THREE.ShaderMaterial({ ...common, vertexShader: SHEET_VERT, fragmentShader: SHEET_FRAG, uniforms: { ...this.uniforms, ...this.sheetLook }, side: THREE.DoubleSide }));
    for (const m of [this.rain, this.sheets]) { m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false; m.renderOrder = 14; this.group.add(m); }
    this.group.name = 'fx-weather';
  }

  update(dt: number, camera: THREE.Vector3, windX: number, windZ: number, rain: number, dust: number, fog: Float32Array): void {
    this.rain.visible = rain > 0.02; this.sheets.visible = dust > 0.05;
    if (!this.rain.visible && !this.sheets.visible) return;
    const u = this.uniforms;
    u.uTime.value = (u.uTime.value + dt) % 3600;
    u.uCam.value.copy(camera);
    u.uWind.value.set(windX, 0, windZ);
    this.rainLook.uAmount.value = rain; this.sheetLook.uAmount.value = dust;
    this.rainLook.uColor.value.set(fog[0]! * 0.7 + 0.3, fog[1]! * 0.7 + 0.31, fog[2]! * 0.7 + 0.33);
    this.sheetLook.uColor.value.fromArray(fog).multiplyScalar(1.04);
  }
}
