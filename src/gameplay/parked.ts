import { clamp } from '../core/contracts';
import type { PlaceData, VehicleId } from '../core/contracts';
import { CAPS, VEHICLES } from '../data/balance';
import { dist2 } from './geometry';
import type { World } from './world';

interface Spot { x: number; y: number; z: number; yaw: number; type: VehicleId; queue: boolean; used: boolean }

const SHOW = 170, HIDE = 230, CHECK_EVERY = 20;
const KINDS: Readonly<Record<string, readonly VehicleId[]>> = {
  bus: ['bus', 'van', 'chingchi', 'rickshaw'], fuel: ['truck', 'motorbike'], hospital: ['ambulance', 'motorbike'], police: ['police_pickup', 'motorbike'],
  garage: ['hatchback', 'sedan', 'motorbike', 'rickshaw'], industry: ['truck', 'loader', 'motorbike'], market: ['van', 'loader', 'donkey_cart', 'rickshaw', 'motorbike'],
  bazaar: ['motorbike', 'chingchi', 'donkey_cart'], shop: ['motorbike', 'hatchback', 'van'], food: ['hatchback', 'sedan', 'motorbike'], campus: ['van', 'motorbike', 'hatchback', 'sedan'],
  chowk: ['rickshaw', 'chingchi'], village: ['tractor_trolley', 'donkey_cart', 'motorbike'], field: ['tractor_trolley'], home: ['motorbike'], landmark: ['rickshaw', 'van'], sport: ['motorbike'], gate: ['motorbike'],
};
const QUEUE_LENGTH = 6, QUEUE_PITCH = 13.5;
const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };

/** Parked vehicles at landmarks, and the cane trolleys that queue at the sugar mill. */
export class Parked {
  readonly spots: Spot[] = [];
  private readonly limit: number;

  constructor(private readonly w: World) {
    this.limit = Math.max(2, Math.round(w.vehicles.cap * CAPS.parkedShare));
    for (const place of w.city.json.places) this.addPlace(place);
    this.addMillQueue();
  }

  /** After every vehicle was removed. */
  reset(): void { for (const s of this.spots) s.used = false; }

  step(): void {
    if (this.w.tick % CHECK_EVERY !== 0) return;
    const p = this.w.player.pos;
    this.hideFar(p.x, p.z);
    let shown = this.w.vehicles.count('parked');
    for (let i = 0; i < this.spots.length && shown < this.limit; i++) {
      const s = this.spots[i]!;
      if (s.used || dist2(s.x, s.z, p.x, p.z) > SHOW * SHOW || this.w.vehicles.list.length >= this.w.vehicles.cap) continue;
      if (this.w.tick > 60 && this.w.inSight(s.x, s.y, s.z)) continue;
      if (this.w.vehicles.nearest(s.x, s.z, s.y, 5)) continue;
      this.show(s, i);
      shown++;
    }
  }

  private show(s: Spot, index: number): void {
    const v = this.w.vehicles.spawn(s.type, s.x, s.y, s.z, s.yaw, 'parked');
    v.parked = true; v.spot = index; s.used = true;
    if (s.queue) { v.driver = 'farmer'; v.loaded = this.w.rng.range(0.75, 1); }
  }

  private hideFar(x: number, z: number): void {
    const list = this.w.vehicles.list;
    for (const s of this.spots) {
      const far = dist2(s.x, s.z, x, z) > HIDE * HIDE;
      if (far) s.used = false;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const v = list[i]!;
      const gone = dist2(v.pose.x, v.pose.z, x, z) > HIDE * HIDE;
      if (gone && (v.role === 'parked' || (v.role === 'abandoned' && v.id !== this.w.player.view.vehicleId))) this.w.vehicles.remove(v);
    }
  }

  private addPlace(place: PlaceData): void {
    const types = KINDS[place.kind];
    if (!types) return;
    const base = this.w.city.placeRoadside(place.id);
    types.forEach((type, i) => this.addSpot(type, base.x, base.z, base.yaw, (i + 1) * 9 + (type === 'bus' || type === 'truck' ? 5 : 0), false));
  }

  private addMillQueue(): void {
    const base = this.w.city.placeRoadside('sugar_mill');
    for (let i = 0; i < QUEUE_LENGTH; i++) this.addSpot('tractor_trolley', base.x, base.z, base.yaw, -12 - i * QUEUE_PITCH, true);
  }

  /** Looks for free ground at the kerb, `along` metres from a roadside point. */
  private addSpot(type: VehicleId, bx: number, bz: number, byaw: number, along: number, queue: boolean): void {
    const spec = VEHICLES[type];
    const near = this.w.roads.nearestOnRoad(bx + Math.sin(byaw) * along, bz + Math.cos(byaw) * along);
    if (!near.edge || near.dist > 8 || near.y > 0.05) return;
    const yaw = Math.cos(near.yaw - byaw) < 0 ? near.yaw + Math.PI : near.yaw;
    const kerb = near.edge.width / 2, half = spec.width / 2;
    // Never narrow a small street: the vehicle must stand mostly outside the lane.
    for (const out of [kerb + half + 0.5, kerb + half + 0.1, kerb + half - 0.5, kerb + half - 1]) {
      if (out < kerb * 0.5 + 1.1 + half && !queue) return;
      const x = near.x + Math.cos(yaw) * out, z = near.z - Math.sin(yaw) * out;
      // Where streets meet, the kerb of one is the lane of another.
      if (this.w.city.roadEdge(x, z) < half - 1.1 || !this.isFree(x, z, yaw, spec.length + spec.trailer * 2, spec.width)) continue;
      this.spots.push({ x, y: this.w.city.groundHeight(x, z), z, yaw, type, queue, used: false });
      return;
    }
  }

  private isFree(x: number, z: number, yaw: number, length: number, width: number): boolean {
    const n = Math.ceil(length / width) + 1;
    for (let i = 0; i <= n; i++) {
      const f = clamp((i / n - 0.5) * length, -length / 2, length / 2);
      if (this.w.collision.resolveCircle(x + Math.sin(yaw) * f, z + Math.cos(yaw) * f, 0, width / 2, 2, true, push)) return false;
    }
    if (this.w.roads.nearestOnRoad(x, z).dist < 0.5) return false;
    return !this.spots.some((s) => dist2(s.x, s.z, x, z) < 36);
  }
}
