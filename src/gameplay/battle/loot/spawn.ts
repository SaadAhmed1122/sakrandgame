import type { GunId, ItemId } from '../../../core/battle';
import type { InstanceRow } from '../../../core/contracts';
import { ARMOUR, ATTACHMENTS, GROUPS, GUN_AMMO, GUNS, HEALS, LANDMARK_LOOT, LOOSE_AMMO, LOOT, LOOT_PROPS, PACKS, PILE, PILES_BESIDE_GUN, RICH_PLACES, THROWS, type Richness } from '../../../data/lootTable';
import type { Rng } from '../../random';
import { housesOf, solidParts, type HouseList } from '../../../world/houses';
import type { Arena } from '../types';
import { beside, canClimbTo, groundSpot, isOpen, roofSpot, seesRoad, type Spot } from './places';
import type { LootStore } from './store';

const GAP_CELL = 10;

/** Lays out everything that lies in the town at the start: groups of one to three things that belong together. */
export class Spawner {
  private readonly rich: { x: number; z: number }[];
  private readonly taken = new Map<string, Spot[]>();
  private readonly houses: HouseList;
  /** Houses inside the area. */
  private readonly homes: number[] = [];

  constructor(private readonly a: Arena, private readonly rng: Rng, private readonly store: LootStore) {
    this.rich = a.city.json.places.filter((p) => RICH_PLACES.includes(p.kind)).map((p) => ({ x: p.x, z: -p.y }));
    this.houses = housesOf(a.city.json);
    for (let i = 0; i < this.houses.length; i++) if (Math.hypot(this.houses.x(i) - a.area.x, -this.houses.y(i) - a.area.z) < a.area.r) this.homes.push(i);
  }

  run(): void {
    this.landmarks();
    this.props();
    this.roofs();
    this.walls();
  }

  /** Open yards: anywhere on free ground inside the lot. */
  private landmarks(): void {
    for (const [asset, lot] of Object.entries(LANDMARK_LOOT)) for (const row of this.rows(asset)) {
      for (let k = 0, tries = 0; k < lot.groups && tries < lot.groups * 14; tries++) {
        const p = beside(row, this.rng.range(-lot.half, lot.half), -this.rng.range(0.5, lot.depth));
        if (this.group(groundSpot(this.a, p.x, p.z), LOOT.landmarkGap, 'rich', false)) k++;
      }
    }
  }

  private props(): void {
    const rows = LOOT_PROPS.flatMap((asset) => this.rows(asset));
    for (let k = 0, tries = 0; rows.length && k < LOOT.propGroups && tries < LOOT.propGroups * 12; tries++) {
      const at = this.rng.next() * Math.PI * 2, d = this.rng.range(1.2, 2.2), row = this.rng.pick(rows);
      if (this.onGround(row[0] + Math.sin(at) * d, -row[1] + Math.cos(at) * d)) k++;
    }
  }

  private roofs(): void {
    let low = 0, high = 0;
    for (let tries = 0; this.homes.length && tries < 900 && (low < LOOT.roofGroups || high < LOOT.highRoofGroups); tries++) {
      const [x, y, hw, hd, turn] = this.rng.pick(solidParts(this.houses.at(this.rng.pick(this.homes)).pts)), u = this.rng.range(-hw, hw), v = this.rng.range(-hd, hd);
      const s = roofSpot(this.a, x + u * Math.cos(turn) - v * Math.sin(turn), -(y + u * Math.sin(turn) + v * Math.cos(turn)));
      if (!s) continue;
      const climbs = canClimbTo(this.a, s);
      if ((climbs ? low < LOOT.roofGroups : high < LOOT.highRoofGroups) && this.group(s, LOOT.gap, this.richness(s), !climbs)) { if (climbs) low++; else high++; }
    }
  }

  /** In front of houses and shops, until there is enough. */
  private walls(): void {
    const shops = this.buildings('BLDG_Shop_');
    if (!this.homes.length && !shops.length) return;
    for (let tries = 0; this.store.size < LOOT.target && tries < LOOT.target * 20; tries++) {
      const house = !shops.length || (this.homes.length > 0 && this.rng.chance(LOOT.houseShare));
      const p = house ? this.byHouse() : beside(this.rng.pick(shops), this.rng.range(-1, 1) * 1.4, LOOT.wallGap);
      if (p) this.onGround(p.x, p.z);
    }
  }

  /** A place in front of a wall that one can walk along. */
  private byHouse(): { x: number; z: number } | null {
    const h = this.houses.at(this.rng.pick(this.homes)), i = this.rng.int(h.pts.length), a = h.pts[i]!, b = h.pts[(i + 1) % h.pts.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (h.face[i] === '3' || L < 1.5) return null;
    const ex = (b[0] - a[0]) / L, ey = (b[1] - a[1]) / L, u = this.rng.range(0.5, L - 0.5);
    return { x: a[0] + ex * u + ey * LOOT.wallGap, z: -(a[1] + ey * u - ex * LOOT.wallGap) };
  }

  private onGround(x: number, z: number): boolean {
    const s = groundSpot(this.a, x, z);
    return !!s && seesRoad(this.a, s) && this.group(s, LOOT.gap, this.richness(s), false);
  }

  private group(s: Spot | null, gap: number, rich: Richness, high: boolean): boolean {
    if (!s || !this.isFar(s, gap)) return false;
    const things = this.contents(rich), spots = this.around(s, things.length);
    if (!spots) return false;
    things.forEach((item, i) => this.store.add({ ...spots[i]!, item, count: PILE[item] ?? 1, yaw: this.rng.range(-Math.PI, Math.PI), state: undefined, high, crate: 0 }));
    const k = `${Math.floor(s.x / GAP_CELL)},${Math.floor(s.z / GAP_CELL)}`, list = this.taken.get(k);
    if (list) list.push(s); else this.taken.set(k, [s]);
    return true;
  }

  private contents(rich: Richness): ItemId[] {
    const r = this.rng;
    switch (r.weighted(GROUPS[rich])) {
      case 'gun': { const gun: GunId = r.weighted(GUNS[rich]); return [gun, ...Array<ItemId>(PILES_BESIDE_GUN).fill(GUN_AMMO[gun])]; }
      case 'ammo': { const ammo = r.weighted(LOOSE_AMMO); return [ammo, ammo]; }
      case 'armour': return [r.weighted(ARMOUR[rich])];
      case 'pack': return [r.weighted(PACKS[rich])];
      case 'heal': return [r.weighted(HEALS[rich])];
      case 'throw': return [r.weighted(THROWS)];
      case 'attach': return [r.weighted(ATTACHMENTS)];
    }
  }

  /** The spot itself and free ones close by at the same height, or null when there is no room. */
  private around(s: Spot, n: number): Spot[] | null {
    const out = [s], turn = this.rng.next() * Math.PI * 2;
    for (let k = 0; out.length < n && k < 10; k++) {
      const at = turn + (k * Math.PI) / 5, x = s.x + Math.sin(at) * LOOT.spread, z = s.z + Math.cos(at) * LOOT.spread;
      const p = s.y > 1.5 ? roofSpot(this.a, x, z) : groundSpot(this.a, x, z);
      if (!p || Math.abs(p.y - s.y) > 0.4 || out.some((o) => Math.hypot(o.x - x, o.z - z) < 0.5) || !isOpen(this.a, s.x, s.y + 0.4, s.z, x, p.y + 0.4, z)) continue;
      out.push(p);
    }
    return out.length === n ? out : null;
  }

  private isFar(s: Spot, gap: number): boolean {
    const cx = Math.floor(s.x / GAP_CELL), cz = Math.floor(s.z / GAP_CELL);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      for (const o of this.taken.get(`${i},${j}`) ?? []) if (Math.hypot(o.x - s.x, o.z - s.z) < gap) return false;
    }
    return true;
  }

  private richness(s: Spot): Richness {
    if (this.rich.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < LOOT.richRadius)) return 'rich';
    const { area } = this.a;
    return Math.hypot(s.x - area.x, s.z - area.z) > area.r * LOOT.outskirts ? 'poor' : 'normal';
  }

  private buildings(prefix: string): InstanceRow[] {
    return Object.keys(this.a.city.json.instances).filter((k) => k.startsWith(prefix)).flatMap((k) => this.rows(k));
  }

  private rows(asset: string): InstanceRow[] {
    const { x, z, r } = this.a.area;
    return (this.a.city.json.instances[asset] ?? []).filter((row) => Math.hypot(row[0] - x, -row[1] - z) < r);
  }
}
