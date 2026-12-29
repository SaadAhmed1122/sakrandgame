import * as THREE from 'three';
import type { Circle } from '../../core/battle';
import type { Particles } from '../particles';

const HEIGHT = 90;
const VERT = /* glsl */ `
uniform float uRadius, uFogDensity; varying vec2 vAt; varying float vFar, vFog;
void main() {
  vAt = vec2(uv.x * 6.28318 * uRadius, uv.y * ${HEIGHT.toFixed(1)});
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vFar = -mv.z; float d = length(mv.xyz) * uFogDensity; vFog = exp(-d * d);
  gl_Position = projectionMatrix * mv;
}`;
/** Lozenges with a dot, as in the borders of an ajrak, rising slowly. */
const FRAG = /* glsl */ `
varying vec2 vAt; varying float vFar, vFog; uniform float uTime; uniform vec3 uLight;
void main() {
  vec2 p = vec2(vAt.x / 5., (vAt.y - uTime * 1.6) / 7.), c = abs(fract(p) - .5);
  float l = c.x + c.y, w = fwidth(l) + .012, soft = clamp(.09 / w, 0., 1.);
  float line = (1. - smoothstep(.02, .02 + w, abs(l - .46))) + (1. - smoothstep(.012, .012 + w, abs(l - .3))) * .6 + (1. - smoothstep(.06, .06 + w, l));
  float up = 1. - vAt.y / ${HEIGHT.toFixed(1)}, foot = smoothstep(9., 5., vAt.y);
  float a = (.2 + .22 * foot + line * soft * .4) * up * up * smoothstep(.4, 4., vFar) * (.35 + .65 * vFog);
  vec3 col = mix(vec3(.12, .25, .82), vec3(.72, .82, 1.), clamp(line * soft, 0., 1.)) * (.45 + .55 * uLight);
  gl_FragColor = vec4(col, a);
}`;

/** The edge of the circle that hurts: one open cylinder, one draw call. */
export class ZoneWall {
  readonly mesh: THREE.Mesh;
  private readonly uniforms;

  constructor(light: Particles['uniforms']) {
    this.uniforms = { uTime: { value: 0 }, uRadius: { value: 1 }, uLight: light.uLight, uFogDensity: light.uFogDensity };
    const g = new THREE.CylinderGeometry(1, 1, 1, 128, 1, true);
    g.translate(0, 0.5, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.visible = false; this.mesh.name = 'fx-battle-wall';
  }

  update(dt: number, blue: Circle): void {
    this.mesh.visible = blue.r > 0.5;
    this.uniforms.uTime.value = (this.uniforms.uTime.value + dt) % 3500;
    this.uniforms.uRadius.value = blue.r;
    this.mesh.position.set(blue.x, -4, blue.z); this.mesh.scale.set(blue.r, HEIGHT, blue.r);
  }
}
