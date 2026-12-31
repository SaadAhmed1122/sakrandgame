import * as THREE from 'three';
import type { Pose, Quality, SimView, VehicleId, VehicleView } from '../core/contracts';
import { lerp, VEHICLE_IDS, wrapAngle } from '../core/contracts';
import { CAPS } from '../data/balance';
import { QUALITY } from '../data/quality';
import { TUNINGS } from '../engine/tunings';
import type { AssetPack } from './assetPack';
import { CONTACT_ROOM, ContactShadows } from './contactShadows';
import { poolMaterial } from './nightLights';
import { FrameInstances } from './frameInstances';
import { InstancePool } from './instancePool';
import { coneMaterial, headCone } from './lightCones';
import type { Materials } from './materials';

/** Vehicles that missions add to the usual traffic. */
const EXTRA = 10;
/** A leg swings this far, in radians, and takes this many strides for each turn of a wheel. A whole number, because wheelSpin starts again after whole turns. */
const STRIDE = 0.42, STEPS = 1;
/** Body colours typical of Sindhi traffic, sRGB. */
const PAINT: Record<VehicleId, readonly number[]> = {
  motorbike: [0xa01818, 0x151515, 0x1c2f66], rickshaw: [0x1f7a3a, 0xc8a01c, 0x1b5f8c], van: [0xe4e2da, 0x2f7a45, 0xb9bcc0, 0x2f7a45, 0x5f86a8],
  hatchback: [0xf0eee6, 0xf0eee6, 0xb4b7b8, 0xf0eee6, 0x7a1f1f, 0x35557a],
  sedan: [0xe8e6e0, 0xa7abae, 0x1b1c1f, 0x7a1f1f, 0x2d4468], truck: [0xb3541e, 0x1f5f86, 0x8c1f2a], tractor_trolley: [0xa3221c, 0x1c4d8a],
  bus: [0xd8d2c0, 0x2f6f9c, 0xc77a1f], police_pickup: [0xf3f3f1], ambulance: [0xf6f6f3],
  chingchi: [0x1b5f8c, 0xa3221c, 0x1f7a3a, 0xc8a01c], loader: [0xe9e6dc, 0x5f86a8, 0xb9bcc0], donkey_cart: [0x2c6fa8, 0xa3221c, 0x1f7a3a],
};

interface Part { pool: InstancePool; at: THREE.Vector3; kind: 'wheel' | 'front' | 'bar' | 'load' | 'leg'; /** Where in the step a leg is, radians. */ phase: number; /** False when another part of the same shape fills and draws the pool. */ owner: boolean }
interface Model { body: InstancePool; lod: InstancePool | null; parts: Part[]; empties: Record<string, [number, number, number]> }

/** Instanced vehicles. Interpolates between simulation ticks; owns no game state. */
export class VehicleRenderer {
  readonly group = new THREE.Group();
  readonly contact: ContactShadows;
  private readonly cap: number; private readonly shared: FrameInstances;
  private readonly models = new Map<string, Model>();
  private readonly beams: InstancePool; private readonly cones: InstancePool;
  private readonly m = new THREE.Matrix4(); private readonly axle = new THREE.Matrix4(); private readonly p = new THREE.Matrix4(); private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly q = new THREE.Quaternion(); private readonly v = new THREE.Vector3(); private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly frustum = new THREE.Frustum(); private readonly pv = new THREE.Matrix4(); private readonly sphere = new THREE.Sphere();
  private readonly tints = new Map<number, number>();

  private lodAt: number;

  constructor(pack: AssetPack, private readonly materials: Materials, private readonly quality: Quality) {
    this.lodAt = QUALITY[quality].vehicleLod;
    this.cap = Math.ceil(CAPS.vehicles * QUALITY[quality].density) + EXTRA;
    const mat = materials.uber(['VEHICLE']), ids = [...VEHICLE_IDS, 'trolley'];
    const parts = ids.reduce((n, id) => n + Object.keys(pack.manifest.vehicles[id]?.parts ?? {}).length, 0);
    this.shared = new FrameInstances(CONTACT_ROOM + this.cap * (2 + ids.length * 2 + parts));
    this.contact = new ContactShadows(this.shared);
    for (const id of ids) if (pack.has(`VEH_${id}`)) this.models.set(id, this.makeModel(pack, id, mat)); else console.warn(`No model for vehicle ${id}`);
    const g = new THREE.PlaneGeometry(9, 22).rotateX(-Math.PI / 2).translate(0, 0, -11).rotateY(Math.PI);
    this.beams = new InstancePool(g, poolMaterial(materials.env, true), this.cap, this.shared); this.beams.mesh.renderOrder = 6;
    this.cones = new InstancePool(headCone(), coneMaterial(materials.env, false), this.cap, this.shared); this.cones.mesh.renderOrder = 7;
    this.group.add(this.beams.mesh, this.cones.mesh);
  }

  /** 1 is normal; less shows simple models closer to the camera. */
  setDetail(k: number): void { this.lodAt = QUALITY[this.quality].vehicleLod * k; }

  empties(type: string): Record<string, [number, number, number]> { return this.models.get(type)?.empties ?? {}; }

  update(view: SimView, alpha: number, camera: THREE.PerspectiveCamera, contact: ContactShadows): void {
    this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.pv);
    for (const m of this.models.values()) { m.body.begin(); m.lod?.begin(); for (const p of m.parts) if (p.owner) p.pool.begin(); }
    this.beams.begin(); this.cones.begin();
    for (const v of view.vehicles) {
      this.ground(v, alpha, camera, contact);
      this.draw(v.type, v, v.pose, alpha, camera, v.type === 'tractor_trolley' ? 0 : v.loaded);
      if (v.trailer) this.draw('trolley', v, v.trailer, alpha, camera, v.loaded);
    }
    for (const m of this.models.values()) { m.body.end(); m.lod?.end(); for (const p of m.parts) if (p.owner) p.pool.end(); }
    this.beams.end(); this.cones.end();
  }

  private ground(v: VehicleView, a: number, camera: THREE.PerspectiveCamera, contact: ContactShadows): void {
    const p = v.pose, t = TUNINGS[v.type], x = lerp(p.px, p.x, a), z = lerp(p.pz, p.z, a);
    if (Math.hypot(x - camera.position.x, z - camera.position.z) > 60) return;
    const slim = t.leans;
    contact.add(x, lerp(p.py, p.y, a), z, p.pyaw + wrapAngle(p.yaw - p.pyaw) * a, slim ? 0.06 : t.width * 0.4, t.length * 0.42, slim ? 0.35 : 0.5, slim ? 0.6 : 0.82);
    if (v.trailer && t.trailer) contact.add(v.trailer.x, v.trailer.y, v.trailer.z, v.trailer.yaw, t.trailer.width * 0.4, t.trailer.length * 0.42, 0.5, 0.82);
  }

  /** World matrix of a pose, interpolated. Also used to seat people. The sway is taken off again for wheels, which stay on the road. */
  poseMatrix(p: Pose, a: number, out: THREE.Matrix4, swayPitch = 0, swayRoll = 0): THREE.Matrix4 {
    this.e.set(lerp(p.ppitch, p.pitch, a) - swayPitch, p.pyaw + wrapAngle(p.yaw - p.pyaw) * a, lerp(p.proll, p.roll, a) - swayRoll);
    return out.compose(this.v.set(lerp(p.px, p.x, a), lerp(p.py, p.y, a), lerp(p.pz, p.z, a)), this.q.setFromEuler(this.e), this.one);
  }

  private draw(id: string, v: VehicleView, pose: Pose, alpha: number, camera: THREE.PerspectiveCamera, load: number): void {
    const model = this.models.get(id);
    if (!model) return;
    this.poseMatrix(pose, alpha, this.m);
    this.sphere.center.setFromMatrixPosition(this.m); this.sphere.radius = 9;
    const d = this.sphere.center.distanceTo(camera.position), shadowed = d < 60;
    if (!shadowed && !this.frustum.intersectsSphere(this.sphere)) return;
    const flags = (v.lights ? 1 : 0) + (v.braking ? 2 : 0) + (v.beacon ? 4 : 0), y = this.sphere.center.y;
    const tint = id === 'trolley' ? this.packed(0x8a3a1c) : this.packed(PAINT[v.type][v.paint % PAINT[v.type].length]!);
    if (v.lights && id !== 'trolley' && this.materials.env.uNight.value > 0.1) {
      this.p.makeTranslation(0, 0.12, 1.6); this.p.premultiply(this.m); this.beams.push(this.p.elements, 0, 0, 0, 0, 0);
      const t = TUNINGS[v.type]; this.p.makeScale(t.leans ? 0.12 : t.width / 1.7, 1, 1).setPosition(0, t.leans ? 0.85 : 0.75, t.length * 0.48); this.p.premultiply(this.m); this.cones.push(this.p.elements, 0, t.length * 0.97, v.braking ? 1 : 0, 0, 0);
    }
    if (model.lod && d > this.lodAt) { model.lod.push(this.m.elements, 0, v.variant, flags, tint, y); return; }
    model.body.push(this.m.elements, 0, v.variant, flags, tint, y);
    if (pose === v.pose) this.poseMatrix(pose, alpha, this.axle, v.swayPitch, v.swayRoll); else this.axle.copy(this.m);
    for (const part of model.parts) {
      if (part.kind === 'load' && load <= 0.02) continue;
      const steer = part.kind === 'front' || part.kind === 'bar' ? v.steer : 0, rolls = part.kind === 'wheel' || part.kind === 'front';
      const spin = rolls ? v.wheelSpin : part.kind === 'leg' ? Math.sin(v.wheelSpin * STEPS + part.phase) * STRIDE * Math.min(1, Math.abs(v.speed)) : 0;
      this.e.set(spin, steer, 0); this.p.compose(part.at, this.q.setFromEuler(this.e), this.one);
      if (part.kind === 'load') this.p.scale(this.v.set(1, load, 1));
      this.p.premultiply(rolls ? this.axle : this.m); part.pool.push(this.p.elements, 0, v.variant, flags, tint, y);
    }
  }

  private packed(hex: number): number {
    // The shader squares the channels, a close match for the sRGB curve.
    let t = this.tints.get(hex); if (t === undefined) this.tints.set(hex, (t = hex)); return t;
  }

  private makeModel(pack: AssetPack, id: string, mat: THREE.Material): Model {
    const info = pack.manifest.vehicles[id];
    const pool = (name: string, cast: boolean, times = 1): InstancePool => {
      const p = new InstancePool(pack.geometry(name), mat, this.cap * times, this.shared); p.mesh.castShadow = cast && QUALITY[this.quality].shadow.live; p.mesh.receiveShadow = true; this.group.add(p.mesh); return p;
    };
    // Wheels and legs of the same shape are one draw call.
    const names = Object.entries(info?.parts ?? {}), parts: Part[] = [], shapes: { geo: THREE.BufferGeometry; pool: InstancePool }[] = [];
    const alike = (geo: THREE.BufferGeometry): number => names.filter(([n]) => sameShape(pack.geometry(`VEH_${id}/${n}`), geo)).length;
    for (const [name, at] of names) {
      const geo = pack.geometry(`VEH_${id}/${name}`), known = shapes.find((x) => sameShape(x.geo, geo)), p = known?.pool ?? pool(`VEH_${id}/${name}`, true, alike(geo));
      if (!known) shapes.push({ geo, pool: p });
      parts.push({ pool: p, at: new THREE.Vector3(...at), kind: kindOf(name), phase: name === 'Leg_FR' || name === 'Leg_RL' ? Math.PI : 0, owner: !known });
    }
    return { body: pool(`VEH_${id}`, true), lod: pack.has(`VEH_${id}_LOD1`) ? pool(`VEH_${id}_LOD1`, false) : null, parts, empties: info?.empties ?? {} };
  }
}

function kindOf(name: string): Part['kind'] {
  if (name.startsWith('Load')) return 'load';
  if (name.startsWith('Leg')) return 'leg';
  return name === 'Handlebar' ? 'bar' : /^Wheel_F/.test(name) ? 'front' : 'wheel';
}

function sameShape(a: THREE.BufferGeometry, b: THREE.BufferGeometry): boolean {
  const same = (x: ArrayLike<number> | undefined, y: ArrayLike<number> | undefined): boolean => {
    if (x?.length !== y?.length) return false;
    for (let i = 0; x && y && i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  };
  return same(a.index?.array, b.index?.array) && Object.keys(a.attributes).every((k) => same(a.attributes[k]?.array, b.attributes[k]?.array));
}
