import type { Vec3 } from '../core/contracts';
import type { World } from './world';

const LANDMARK_KINDS = new Set(['chowk', 'bazaar', 'district', 'village', 'field', 'scenic', 'sport']);
const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
const PERSON = 0.45;
/** A carriageway beside a divider has a kerb only on its left. */
const ONE_KERB = [1];

/** Usable points at a place: free of walls and out of the traffic. Results are cached because the city never changes. */
export class Places {
  private readonly stands = new Map<string, Vec3>();

  constructor(private readonly w: World) {}

  /** Where a person waits at a place. */
  stand(id: string): Vec3 {
    const known = this.stands.get(id);
    if (known) return known;
    const place = this.w.city.place(id), at = this.w.city.placePosition(id);
    const onRoad = this.w.roads.nearestOnRoad(at.x, at.z);
    const inLane = onRoad.edge !== null && onRoad.dist < onRoad.edge.width / 2 + 0.2;
    const point = inLane || LANDMARK_KINDS.has(place.kind) || !this.reachable(at) ? this.kerbNear(at) : this.free(at.x, at.z, at.y);
    this.stands.set(id, point);
    return point;
  }

  /** Nearest clear ground to a point, searching outwards in rings. */
  free(x: number, z: number, y = 0): Vec3 {
    for (let ring = 0; ring < 14; ring++) {
      const n = ring === 0 ? 1 : 6 + ring * 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, r = ring * 0.8;
        const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
        if (this.isClear(px, pz, y)) return { x: px, y: this.w.city.groundHeight(px, pz, y), z: pz };
      }
    }
    throw new Error(`No free ground near ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }

  isClear(x: number, z: number, y = 0): boolean {
    return !this.w.collision.resolveCircle(x, z, y, PERSON, 1.7, false, push) && !this.w.city.isWater(x, z);
  }

  /** Clear points around a place, beside the roads where there are any. Always the same points. */
  scatter(id: string, count: number, spread: number): Vec3[] {
    const c = this.stand(id), out: Vec3[] = [];
    const golden = 2.399963;
    for (let i = 0; out.length < count && i < count * 40; i++) {
      const r = spread * Math.sqrt((i % (count * 4) + 1) / (count * 4)), a = i * golden;
      const at = { x: c.x + Math.sin(a) * r, y: 0, z: c.z + Math.cos(a) * r };
      let p = this.kerbNear(at, i % 2 ? 1 : -1);
      if (Math.hypot(p.x - c.x, p.z - c.z) > spread * 1.4) {
        // No road close by: open ground in view of the centre.
        if (!this.isClear(at.x, at.z) || !this.w.lineOfSight(c.x, c.y + 1, c.z, at.x, c.y + 1, at.z)) continue;
        p = { x: at.x, y: this.w.city.groundHeight(at.x, at.z), z: at.z };
      }
      if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < Math.max(4, spread / count))) continue;
      out.push(p);
    }
    if (out.length < count) throw new Error(`Only ${out.length} of ${count} free points around "${id}"`);
    return out;
  }

  /** The side of the nearest road; `side` picks a kerb, otherwise the closer clear one. */
  kerbNear(at: Vec3, side = 0): Vec3 {
    const road = this.w.roads.nearestOnRoad(at.x, at.z, 0);
    if (!road.edge) return this.free(at.x, at.z);
    const lx = Math.cos(road.yaw), lz = -Math.sin(road.yaw);
    const divided = this.w.city.json.roads[road.edge.road]!.divided === true;
    const first = divided ? 1 : side !== 0 ? side : (at.x - road.x) * lx + (at.z - road.z) * lz >= 0 ? 1 : -1;
    for (const s of divided ? ONE_KERB : [first, -first]) {
      for (const out of [0.3, 0, -0.3, 0.7, 1.2]) {
        const d = (road.edge.width / 2 + out) * s, x = road.x + lx * d, z = road.z + lz * d;
        if (this.isClear(x, z)) return { x, y: this.w.city.groundHeight(x, z), z };
      }
    }
    return this.free(road.x, road.z);
  }

  /** False for points closed in by walls: a person must be able to see the road from there. */
  private reachable(at: Vec3): boolean {
    if (!this.isClear(at.x, at.z)) return true; // free() will move it slightly
    const road = this.w.roads.nearestOnRoad(at.x, at.z);
    return this.w.lineOfSight(at.x, at.y + 1, at.z, road.x, at.y + 1, road.z);
  }
}
