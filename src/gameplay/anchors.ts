import { degToYaw } from '../core/contracts';
import type { CharacterId } from '../core/contracts';
import { PEOPLE } from '../data/balance';
import { dist2 } from './geometry';
import type { World } from './world';

export type AnchorKind = 'sit' | 'vendor' | 'keeper' | 'student' | 'farmer' | 'browse' | 'customer' | 'friend' | 'traveller';
export interface Anchor { x: number; y: number; z: number; yaw: number; kind: AnchorKind; seat: number; used: boolean; day: boolean; /** People with the same number belong together; 0 is alone. */ ring: number; women: boolean; /** How much rather than another place it is taken. */ pull: number }

const BAZAAR_RANGE = 95;
const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
const CROWDS: readonly (readonly [string, AnchorKind, number, number])[] = [
  ['university', 'student', 12, 22], ['cotton_field', 'farmer', 7, 26], ['village', 'farmer', 7, 24], ['sugar_mill', 'farmer', 6, 20],
  ['white_rose', 'browse', 6, 10], ['bus_stop', 'browse', 7, 12], ['station', 'browse', 5, 12], ['hospital', 'browse', 5, 12], ['cricket', 'student', 6, 14],
  ['boys_high', 'student', 6, 12], ['girls_high', 'student', 5, 12], ['nadra', 'browse', 6, 9], ['meezan_bank', 'browse', 4, 8],
];
/** Groups of friends: place, kind, number of groups, distance from the place, and every how many groups one of women. */
const RINGS: readonly (readonly [string, AnchorKind, number, number, number])[] = [
  ['station', 'traveller', 4, 20, 4], ['bus_stop', 'traveller', 5, 20, 4], ['university', 'student', 5, 24, 0], ['cricket', 'student', 4, 20, 0], ['village', 'farmer', 4, 26, 0], ['cotton_field', 'farmer', 3, 24, 0],
  ['cinema_chowk', 'friend', 5, 34, 4], ['sindhri_chowk', 'friend', 4, 34, 4], ['shahi_bazaar', 'friend', 10, 44, 4], ['sarafa_bazaar', 'friend', 6, 38, 3], ['bughio_market', 'friend', 4, 34, 3], ['sabzi_mandi', 'friend', 4, 30, 3],
  ['fruit_market', 'friend', 3, 30, 3], ['white_rose', 'friend', 4, 18, 0], ['dargah', 'friend', 5, 28, 3], ['hospital', 'friend', 3, 20, 2], ['safehouse', 'friend', 3, 26, 3], ['garage', 'friend', 2, 20, 0], ['town_committee', 'friend', 2, 20, 0],
  // The roofed lanes are the fullest streets of the town, with many women among the shoppers.
  ['faqeer_grocery', 'friend', 4, 22, 3], ['samo_market', 'friend', 5, 30, 3], ['aziz_cloth', 'friend', 5, 30, 3], ['faizan_shahi', 'friend', 5, 26, 4], ['al_falah', 'friend', 4, 26, 3],
];
const RING_RADIUS = 0.72;
/** Metres from the middle of a bazaar lane to the people who stand at the shops. */
const LANE_EDGE = 2.15;
export const WOMEN: readonly CharacterId[] = ['woman_a', 'woman_b', 'woman_abaya', 'woman_elder'];
export const ANCHOR_CHARS: Readonly<Record<AnchorKind, readonly CharacterId[]>> = {
  sit: ['elder', 'man_ajrak', 'man_cap', 'farmer', 'man_a', 'labourer'], vendor: ['vendor'], keeper: ['vendor', 'man_b', 'man_cap'],
  student: ['student_m', 'student_f', 'student_m', 'student_f'], farmer: ['farmer', 'farmer', 'man_ajrak', 'elder'],
  browse: ['man_a', 'man_b', 'woman_a', 'woman_b', 'man_cap', 'student_m', 'woman_abaya', 'man_young', 'woman_elder'],
  customer: ['man_a', 'man_b', 'man_cap', 'woman_a', 'farmer', 'man_ajrak', 'woman_abaya', 'labourer'], friend: ['man_a', 'man_b', 'man_cap', 'man_ajrak', 'elder', 'man_young', 'labourer'], traveller: ['man_a', 'man_b', 'man_ajrak', 'farmer', 'man_young', 'woman_elder'],
};

/** Fixed places where people sit, sell, study and work, taken from the real layout of the city. */
export class Anchors {
  readonly list: Anchor[] = [];
  private rings = 0;
  /** Middle points of the roofed lanes. */
  private readonly roofs: { x: number; z: number }[] = [];

  constructor(private readonly w: World) {
    const inst = w.city.json.instances;
    for (const r of inst['PROP_Charpoy'] ?? []) this.addCharpoy(r[0], -r[1], degToYaw(r[2]));
    for (const id of ['PROP_FruitStall', 'PROP_Handcart']) for (const r of inst[id] ?? []) this.addStall(r[0], -r[1], degToYaw(r[2]));
    this.addShopkeepers();
    this.addLanes();
    for (const [place, kind, count, radius] of CROWDS) this.addCrowd(place, kind, count, radius);
    for (const [place, kind, count, radius, women] of RINGS) this.addRings(place, kind, count, radius, women);
  }

  /** The others of a group, without the one given. */
  mates(i: number): number[] {
    const ring = this.list[i]?.ring ?? 0, out: number[] = [];
    if (ring) for (let k = 0; k < this.list.length; k++) if (k !== i && this.list[k]!.ring === ring) out.push(k);
    return out;
  }

  /** Two sit side by side, and at every other bed a third stands in front of them. */
  private addCharpoy(x: number, z: number, yaw: number): void {
    const ring = ++this.rings, rx = Math.cos(yaw) * 0.45, rz = -Math.sin(yaw) * 0.45;
    this.add(x + rx, z + rz, yaw + 0.25, 'sit', 0.45, 0, false, ring);
    this.add(x - rx, z - rz, yaw - 0.25, 'sit', 0.45, 0, false, ring);
    if (ring % 2) this.addFacing(x, z, yaw, 1.35, 'friend', ring);
  }

  private addStall(x: number, z: number, yaw: number): void {
    const ring = ++this.rings;
    const road = this.w.roads.nearestOnRoad(x, z), busy = road.edge !== null && this.w.city.json.roads[road.edge.road]!.divided === true && road.dist < road.edge.width / 2;
    // At the divider of Main Road there is no room behind a cart, and nobody shops in front of the traffic: the seller stands at its end.
    if (busy) { this.add(x + Math.cos(yaw) * 1.4, z - Math.sin(yaw) * 1.4, yaw, 'vendor', 0, 0, true, ring); return; }
    this.add(x, z, yaw, 'vendor', 0, -1.15, true, ring);
    if (ring % 3) this.addFacing(x, z, yaw, 1.15, 'customer', ring);
  }

  /** Someone who looks back at the thing they stand in front of. Left out where there is no room. */
  private addFacing(x: number, z: number, yaw: number, forward: number, kind: AnchorKind, ring: number): void {
    const px = x + Math.sin(yaw) * forward, pz = z + Math.cos(yaw) * forward;
    if (this.free(px, pz)) this.push(px, pz, yaw + Math.PI, kind, 0, kind === 'customer', ring);
  }

  private addRings(place: string, kind: AnchorKind, count: number, radius: number, women: number): void {
    const c = this.w.city.placePosition(place);
    let made = 0;
    for (let i = 0; i < 60 && made < count; i++) {
      const a = i * 2.4 + 0.7, r = 5 + (radius - 5) * Math.sqrt(((i * 7) % 60) / 60), x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
      const road = this.w.roads.nearestOnRoad(x, z), size = 3 + (made % 2);
      if (road.dist < (road.edge?.width ?? 0) / 2 + 1.1) continue;
      const at = Array.from({ length: size }, (_, k) => { const b = a + (k * 2 * Math.PI) / size; return [x + Math.sin(b) * RING_RADIUS, z + Math.cos(b) * RING_RADIUS, b + Math.PI] as const; });
      if (!at.every(([px, pz]) => this.free(px, pz)) || this.list.some((o) => dist2(o.x, o.z, x, z) < 9)) continue;
      const ring = ++this.rings, only = women > 0 && made % women === women - 1;
      for (const [px, pz, yaw] of at) this.push(px, pz, yaw, kind, 0, kind !== 'friend' && kind !== 'traveller', ring, only);
      made++;
    }
  }

  private free(x: number, z: number): boolean { return !this.w.collision.resolveCircle(x, z, 0, PEOPLE.radius, 1.7, false, push) && !this.w.city.isWater(x, z); }

  /** A random unused anchor in the ring around a point, or -1. Near ones and those of the bazaar lanes come first. */
  pickNear(x: number, z: number, rMin: number, rMax: number, open: boolean): number {
    let total = 0, chosen = -1;
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i]!;
      if (a.used || (a.day && !open)) continue;
      const d = dist2(a.x, a.z, x, z);
      if (d < rMin * rMin || d > rMax * rMax) continue;
      const pull = a.pull > 1 ? a.pull / (1 + d / 900) : 1;
      total += pull;
      if (this.w.rng.next() * total < pull) chosen = i;
    }
    return chosen;
  }

  private addShopkeepers(): void {
    const bazaars = this.w.city.json.places.filter((p) => p.kind === 'bazaar' || p.kind === 'shop');
    this.addKeepers();
    for (const [id, rows] of Object.entries(this.w.city.json.instances)) {
      if (!id.startsWith('BLDG_Shop_')) continue;
      rows.forEach((r, i) => {
        if (i % 3 !== 0 || !bazaars.some((b) => dist2(b.x, b.y, r[0], r[1]) < BAZAAR_RANGE ** 2)) return;
        this.add(r[0], -r[1], degToYaw(r[2]), i % 2 ? 'keeper' : 'browse', 0, 0.42, true);
      });
    }
  }

  /** Someone minds every real shop, and every other one has a customer at the counter. */
  private addKeepers(): void {
    this.w.city.json.shops.forEach((p, i) => {
      if (!/grocery|clothes|mobile|medical|food|market|workshop/.test(p.kind)) return;
      const yaw = degToYaw(p.rot), side = i % 2 ? 0.7 : -0.7, ring = ++this.rings;
      this.add(p.x + Math.cos(yaw) * side, -p.y - Math.sin(yaw) * side, yaw, 'keeper', 0, -0.45, true, ring);
      if (i % 2) this.addFacing(p.x + Math.cos(yaw) * side, -p.y - Math.sin(yaw) * side, yaw, 0.75, 'customer', ring);
    });
  }

  /** Shoppers along both edges of the roofed lanes: some look at the goods, some stop to talk. The middle stays free. */
  private addLanes(): void {
    const inst = this.w.city.json.instances;
    [...inst['PROP_BazaarRoof'] ?? [], ...inst['PROP_BazaarRoofB'] ?? []].forEach((r, i) => {
      const x = r[0], z = -r[1], yaw = degToYaw(r[2]), fx = Math.sin(yaw), fz = Math.cos(yaw);
      this.roofs.push({ x, z });
      for (const side of [1, -1]) {
        const k = i * 2 + (side > 0 ? 0 : 1), ax = x + fz * side * LANE_EDGE, az = z - fx * side * LANE_EDGE;
        if (k % 5 === 4) continue;
        const talk = k % 2 === 0, ring = ++this.rings, out = yaw + (side * Math.PI) / 2;
        for (const s of [1, -1]) {
          const px = ax + fx * s * 0.45, pz = az + fz * s * 0.45;
          if (this.free(px, pz)) this.push(px, pz, talk ? yaw + (s > 0 ? Math.PI : 0) : out + s * 0.2, talk ? 'friend' : 'browse', 0, true, ring, k % 7 === 1, 5);
        }
      }
    });
  }

  /** 0 in an ordinary street, 1 in the middle of the roofed bazaar. */
  bazaar(x: number, z: number): number {
    let n = 0;
    for (const r of this.roofs) if (dist2(r.x, r.z, x, z) < 45 ** 2) n++;
    return Math.min(1, n / 8);
  }

  private addCrowd(place: string, kind: AnchorKind, count: number, radius: number): void {
    const c = this.w.city.placePosition(place);
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, r = radius * Math.sqrt((i + 0.6) / count);
      const x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
      if (this.w.roads.nearestOnRoad(x, z).dist < 4) continue;
      this.add(x, z, a + 2, kind, 0, 0, kind !== 'browse');
    }
  }

  private add(x: number, z: number, yaw: number, kind: AnchorKind, seat: number, forward: number, day: boolean, ring = 0): void {
    const px = x + Math.sin(yaw) * forward, pz = z + Math.cos(yaw) * forward;
    const facing = kind === 'browse' && forward > 0 ? yaw + Math.PI : yaw;
    if (seat === 0 && this.w.collision.resolveCircle(px, pz, 0, PEOPLE.radius, 1.7, false, push)) {
      const { x: qx, z: qz } = push;
      // Out of one wall must not mean into the next.
      if (Math.hypot(qx - px, qz - pz) > 0.8 || !this.free(qx, qz)) return;
      this.push(qx, qz, facing, kind, seat, day, ring);
      return;
    }
    this.push(px, pz, facing, kind, seat, day, ring);
  }

  private push(x: number, z: number, yaw: number, kind: AnchorKind, seat: number, day: boolean, ring: number, women = false, pull = 1): void {
    this.list.push({ x, y: this.w.city.groundHeight(x, z) + seat, z, yaw, kind, seat, used: false, day, ring, women, pull });
  }
}
