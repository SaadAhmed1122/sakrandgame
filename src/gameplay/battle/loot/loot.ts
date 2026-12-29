import type { CrateView, ItemId, LootView } from '../../../core/battle';
import { makePose } from '../../../core/contracts';
import { BATTLE_ITEMS } from '../../../data/battleItems';
import { GUN_AMMO, LOOT, PILE, SUPPLY_CONTENT, SUPPLY_PILES } from '../../../data/lootTable';
import { PLANES, SUPPLY } from '../../../data/zonePhases';
import { Rng } from '../../random';
import type { Arena, Drop, Fighter, Loot } from '../types';
import { footing, isClear, isOpen } from './places';
import { Spawner } from './spawn';
import { LootStore, type LootItem } from './store';

const TURN = 2.399963; // golden angle: things put down one after another never pile up
const byMetres = (_: LootItem, metres: number): number => metres;
/** Worth a walk: near, and better things from farther away. Roofs nobody can climb are left out. */
const byWorth = (it: LootItem, metres: number): number => (it.high ? Infinity : metres - (BATTLE_ITEMS[it.item].tier - 1) * LOOT.tierMetres);

export function createLoot(a: Arena): Loot { return new GroundLoot(a, new Rng(a.rng.int(0x7fffffff))); }

class GroundLoot implements Loot {
  readonly crates: CrateView[] = [];
  private readonly store = new LootStore();
  private readonly reachable: LootItem[] = [];
  private readonly wide: LootItem[] = [];
  private readonly spots: LootItem[] = [];
  private readonly smoke = new Map<number, number>();
  private readonly at = { x: 0, y: 0, z: 0 };
  private turns = 0;

  constructor(private readonly a: Arena, private readonly rng: Rng) {}

  spawnAll(): void { new Spawner(this.a, this.rng, this.store).run(); }

  /** Up to arm's length: only what `take` would accept, in an array of its own. Farther: everything, on all heights. */
  near(x: number, y: number, z: number, reach: number): readonly LootView[] {
    if (reach > LOOT.reach) { this.store.collect(x, z, reach, this.wide, Infinity, byMetres); return this.wide; }
    this.at.x = x; this.at.y = y; this.at.z = z;
    this.store.collect(x, z, reach, this.reachable, Infinity, this.byTouch);
    return this.reachable;
  }

  spotsAround(x: number, z: number, reach: number): readonly LootView[] {
    this.store.collect(x, z, reach, this.spots, LOOT.spots, byWorth);
    return this.spots;
  }

  take(id: number, who: Fighter): boolean {
    const it = this.store.get(id), p = who.view.pose;
    if (!it || who.mode !== 'ground' || Math.hypot(it.x - p.x, it.z - p.z) > LOOT.reach || !this.touches(it, p.x, p.y, p.z)) return false;
    const { taken, dropped } = who.bag.add(it.item, it.count, it.state), rest = it.count - taken;
    let back = dropped;
    if (rest > 0) {
      // What did not fit stays where it is; the bag lists it as well.
      const i = dropped.findIndex((d) => d.id === it.item && d.count === rest);
      if (i >= 0) back = dropped.filter((_, k) => k !== i);
      it.count = rest;
      if (who === this.a.me) this.a.events.emit('battleHint', { id: 'bag_full' });
    } else this.store.remove(it);
    this.put(back, p.x, p.y, p.z);
    if (taken <= 0) return false;
    if (it.crate) { const crate = this.crates.find((c) => c.id === it.crate); if (crate) crate.opened = true; }
    this.a.noise({ kind: 'pickup', x: it.x, y: it.y, z: it.z, reach: LOOT.pickupReach, by: who.id });
    return true;
  }

  put(drops: readonly Drop[], x: number, y: number, z: number): void {
    for (const d of drops) if (d.count > 0) { this.findPlace(x, y, z); this.lay(d, this.at.x, this.at.y, this.at.z, 0); }
  }

  leave(who: Fighter): void {
    const p = who.view.pose, y = footing(this.a, p.x, p.z, p.y);
    const crate = this.addCrate('fallen', p.x, y, p.z, p.yaw);
    for (const d of who.bag.empty()) if (d.count > 0) this.lay(d, p.x, y, p.z, crate.id);
  }

  supply(x: number, z: number): void {
    const crate = this.addCrate('supply', x, PLANES.supplyAltitude, z, this.rng.range(-Math.PI, Math.PI));
    crate.landed = false; crate.smoke = true;
    this.a.events.emit('supply', { x, z });
  }

  step(dt: number): void {
    for (let i = 0; i < this.crates.length; i++) {
      const c = this.crates[i]!, p = c.pose;
      p.py = p.y;
      if (!c.landed) this.sink(c, dt);
      else if (c.smoke) {
        const left = (this.smoke.get(c.id) ?? 0) - dt;
        this.smoke.set(c.id, left);
        c.smoke = left > 0;
      }
    }
  }

  private readonly byTouch = (it: LootItem, metres: number): number => (this.touches(it, this.at.x, this.at.y, this.at.z) ? metres : Infinity);

  /** Height and walls; the distance is checked before. */
  private touches(it: LootItem, x: number, y: number, z: number): boolean {
    return Math.abs(it.y - y) <= LOOT.reachUp && isOpen(this.a, x, y + 1.3, z, it.x, it.y + 0.4, it.z);
  }

  private sink(c: CrateView, dt: number): void {
    const p = c.pose, ground = footing(this.a, p.x, p.z, 0);
    p.y = Math.max(ground, p.y - SUPPLY.fall * dt);
    if (p.y > ground) return;
    c.landed = true;
    this.smoke.set(c.id, SUPPLY.smokeSeconds);
    this.fill(c);
    this.a.noise({ kind: 'crate', x: p.x, y: p.y, z: p.z, reach: SUPPLY.landReach });
  }

  private fill(c: CrateView): void {
    const { x, y, z } = c.pose, add = (id: ItemId, count: number): void => this.lay({ id, count }, x, y, z, c.id);
    const gun = this.rng.pick(SUPPLY_CONTENT.guns), ammo = GUN_AMMO[gun];
    add(gun, 1);
    for (let i = 0; i < SUPPLY_PILES; i++) add(ammo, PILE[ammo] ?? 1);
    for (const [id, count] of SUPPLY_CONTENT.always) add(id, count);
    const chosen: ItemId[] = [];
    for (const group of SUPPLY_CONTENT.oneOf) { const id = this.rng.pick(group.filter((g) => !chosen.includes(g))); chosen.push(id); add(id, 1); }
  }

  private addCrate(kind: CrateView['kind'], x: number, y: number, z: number, yaw: number): CrateView {
    const crate: CrateView = { id: this.crates.length + 1, pose: makePose(x, y, z, yaw), kind, landed: true, smoke: false, opened: false };
    this.crates.push(crate);
    return crate;
  }

  private lay(d: Drop, x: number, y: number, z: number, crate: number): void {
    this.store.add({ item: d.id, count: d.count, x, y, z, yaw: (this.turns * TURN) % Math.PI, state: d.state, high: false, crate });
  }

  /** Free ground around a point, within reach of somebody who stands there. The point itself when all is blocked. */
  private findPlace(x: number, y: number, z: number): void {
    const at = this.at;
    for (let k = 0; k < 12; k++) {
      const turn = ++this.turns * TURN, d = 0.7 + (k % 4) * 0.25, px = x + Math.sin(turn) * d, pz = z + Math.cos(turn) * d, py = footing(this.a, px, pz, y);
      if (Math.abs(py - y) > LOOT.reachUp / 2 || this.a.closed(px, pz) || !isClear(this.a, px, py, pz) || !isOpen(this.a, x, y + 1.3, z, px, py + 0.4, pz)) continue;
      at.x = px; at.y = py; at.z = pz;
      return;
    }
    at.x = x; at.y = footing(this.a, x, z, y); at.z = z;
  }
}
