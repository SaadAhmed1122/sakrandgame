import * as THREE from 'three';
import type { CityJson, Quality } from '../core/contracts';
import { degToYaw } from '../core/contracts';
import { QUALITY } from '../data/quality';
import { doorLamps, housesOf } from '../world/houses';
import { coneMaterial, lampCone } from './lightCones';
import type { EnvUniforms } from './materials';

/** Lights that also fall on people. */
export const NEAR_LIGHTS = 6;
/** Metres: how far lights are drawn, how far the player walks before the list is made again, and how close a building must be for a pole to carry a bulb. */
const REACH = 170, MOVE = 6, HOME = 28;
/** Metres from the middle of a cloth roof to the shops that its bulbs light. */
const COVERED = 8;

/** Lamps that stand inside the lot of a landmark: metres to the right and forward of its front line, width, power. The posts are part of the model. */
const YARD: Readonly<Record<string, readonly (readonly [number, number, number, number])[]>> = {
  LANDMARK_BusTerminal: [[-9.5, -8, 21, 1], [9.5, -8, 21, 1], [0, -9, 16, 0.6]],
};

interface Light { x: number; z: number; /** Width of the bright place on the ground. */ size: number; power: number; cone: boolean; d: number }

/** Share of fronts with lights on: most shops, some homes. Used for the walls and for the light in front of them. */
export function frontLight(name: string, i: number): number {
  if (name === 'LANDMARK_BusTerminal') return 1.1; // open all night
  if (name.startsWith('BLDG_Shop')) return (i * 7) % 10 < 7 ? 1 : 0.12;
  return name.startsWith('BLDG_House') ? ((i * 5) % 9 < 3 ? 0.35 : 0.05) : 0.55;
}

/** Fake light after dark: additive pools on the ground under street lamps, under bulbs on electricity poles and in front of open shops. */
export class NightLights {
  readonly mesh: THREE.InstancedMesh; readonly cones: THREE.InstancedMesh;
  private readonly lights: Light[];
  private readonly near: Light[] = [];
  private readonly power: THREE.InstancedBufferAttribute;
  private readonly at = new THREE.Vector2(1e9, 0);
  private readonly cap: number;
  private readonly m = new THREE.Matrix4();

  constructor(json: CityJson, private readonly env: EnvUniforms, quality: Quality) {
    this.lights = lightsOf(json);
    this.cap = QUALITY[quality].lamps;
    const plane = new THREE.CircleGeometry(0.515, 12).rotateX(-Math.PI / 2); // a square would draw corners that nobody sees
    this.power = new THREE.InstancedBufferAttribute(new Float32Array(this.cap), 1); plane.setAttribute('aPower', this.power);
    this.mesh = new THREE.InstancedMesh(plane, poolMaterial(env), this.cap);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    this.cones = new THREE.InstancedMesh(lampCone(), coneMaterial(env, true), this.cap); this.cones.frustumCulled = false; this.cones.renderOrder = 7;
  }

  update(x: number, z: number): void {
    this.mesh.visible = this.env.uNight.value > 0.05 && this.env.uPower.value > 0.05; this.cones.visible = this.mesh.visible;
    if (!this.mesh.visible || Math.hypot(x - this.at.x, z - this.at.y) < MOVE) return;
    this.at.set(x, z);
    const { near, m } = this;
    near.length = 0;
    for (const l of this.lights) { l.d = Math.hypot(l.x - x, l.z - z); if (l.d < REACH) near.push(l); }
    near.sort((a, b) => a.d - b.d); // a phone draws only some of them: the nearest
    const n = Math.min(near.length, this.cap); let cones = 0;
    for (let i = 0; i < n; i++) {
      const l = near[i]!;
      this.mesh.setMatrixAt(i, m.makeScale(l.size, 1, l.size).setPosition(l.x, 0.09, l.z)); this.power.setX(i, l.power);
      if (l.cone) this.cones.setMatrixAt(cones++, m.makeTranslation(l.x, 0, l.z));
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.power.needsUpdate = true;
    this.cones.count = cones; this.cones.instanceMatrix.needsUpdate = true;
    this.env.uLights.value.forEach((v, i) => { const l = near[i]; if (l) v.set(l.x, l.z, l.size * 0.5, l.power); else v.set(0, 0, 1, 0); });
  }
}

/** How much of the nearest lights falls on somebody at this place. Once per person: doing it for every point of every model cost a phone 3 frames a second. */
export function lightOn(env: EnvUniforms, x: number, z: number): number {
  if (env.uNight.value <= 0.05 || env.uPower.value <= 0.05) return 0;
  let sum = 0;
  for (const l of env.uLights.value) { const far = 1 - Math.hypot(x - l.x, z - l.y) / l.z; if (far > 0) sum += far * far * l.w; }
  return Math.min(sum, 1.2);
}

function lightsOf(json: CityJson): Light[] {
  const out: Light[] = [], homes = new Set<string>(), key = (x: number, z: number): string => `${Math.floor(x / HOME)},${Math.floor(z / HOME)}`;
  const put = (r: readonly number[], ahead: number, size: number, power: number, cone: boolean): void => {
    const yaw = degToYaw(r[2]!); out.push({ x: r[0]! + Math.sin(yaw) * ahead, z: -r[1]! + Math.cos(yaw) * ahead, size, power, cone, d: 0 });
  };
  for (const r of json.instances.PROP_StreetLight ?? []) put(r, 1.8, 22, 1, true);
  // Bulbs under the cloth roofs of the bazaar. The two patterns alternate, so one of them is every second roof. Shops there get no light of their own: a phone pays for every layer.
  const roofs = json.instances.PROP_BazaarRoof ?? [];
  for (const r of roofs) put(r, 0, 12, 0.95, false);
  const covered = (r: readonly number[]): boolean => roofs.some((q) => Math.hypot(q[0] - r[0]!, q[1] - r[1]!) < COVERED);
  for (const [name, rows] of Object.entries(json.instances)) {
    if (name.startsWith('LANDMARK_') && !/Kiln|Cricket|Bridge/.test(name)) for (const r of rows) put(r, 3, 20, 0.7, false); // the lit gate or front
    for (const [right, ahead, size, power] of YARD[name] ?? []) for (const r of rows) {
      const yaw = degToYaw(r[2]!), s = Math.sin(yaw), c = Math.cos(yaw);
      out.push({ x: r[0]! + right * c + ahead * s, z: -r[1]! - right * s + ahead * c, size, power, cone: false, d: 0 });
    }
    if (!name.startsWith('BLDG_')) continue;
    // Every second open shop is enough: the pools overlap.
    rows.forEach((r, i) => { homes.add(key(r[0], -r[1])); if (name.startsWith('BLDG_Shop') && i % 2 === 0 && frontLight(name, i) === 1 && !covered(r)) put(r, 2.4, 11, 0.62, false); });
  }
  const houses = housesOf(json);
  for (let i = 0; i < houses.length; i++) homes.add(key(houses.x(i), -houses.y(i)));
  for (const l of doorLamps(houses)) out.push({ x: l.x + l.nx * 1.4, z: l.z + l.nz * 1.4, size: 9, power: 0.6, cone: false, d: 0 });
  (json.instances.PROP_UtilityPole ?? []).forEach((r, i) => { if (i % 2 === 0 && homes.has(key(r[0], -r[1]))) put(r, 0.5, 17, 0.8, true); });
  return out;
}

/** Shared by lamps and headlights: a soft additive glow on the road. */
export function poolMaterial(env: EnvUniforms, beam = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { uNight: env.uNight, uPower: beam ? { value: 1 } : env.uPower },
    vertexShader: `varying vec2 vU; ${beam ? '' : 'attribute float aPower; flat varying float vPower;'} void main() { vU = uv * 2. - 1.; ${beam ? '' : 'vPower = aPower;'} gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); gl_Position.z -= .0003 * gl_Position.w; }`,
    fragmentShader: beam
      ? 'varying vec2 vU; uniform float uNight; void main() { float d = 1. - (vU.y * .5 + .5); float w = .22 + d * .8; float a = smoothstep(w, 0., abs(vU.x)) * smoothstep(1., .05, d) * smoothstep(0., .08, d); gl_FragColor = vec4(vec3(1., .9, .7) * a * .7 * uNight, 1.); }'
      : 'varying vec2 vU; flat varying float vPower; uniform float uNight, uPower; void main() { float a = max(0., 1. - length(vU)); gl_FragColor = vec4(vec3(1., .7, .38) * a * a * .5 * vPower * uNight * uPower, 1.); }',
  });
}
