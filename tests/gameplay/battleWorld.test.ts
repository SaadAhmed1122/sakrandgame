import { describe, expect, it } from 'vitest';
import { AMMO_IDS, ATTACH_IDS, GEAR_IDS, GUN_IDS, HEAL_IDS, THROW_IDS, idleCommand, type BattleEvents, type GunId, type ItemId, type NoiseEvent } from '../../src/core/battle';
import { createBus } from '../../src/core/bus';
import { makePose, type GameEvents } from '../../src/core/contracts';
import { BATTLE_ITEMS } from '../../src/data/battleItems';
import { GUN_AMMO, LOOT } from '../../src/data/lootTable';
import { ZONE_PHASES } from '../../src/data/zonePhases';
import { ClosedGround } from '../../src/gameplay/battle/ground';
import { createLoot } from '../../src/gameplay/battle/loot/loot';
import { createPlanes } from '../../src/gameplay/battle/planes/planes';
import type { Arena, Bag, Drop, Fighter, LootState } from '../../src/gameplay/battle/types';
import { createZone } from '../../src/gameplay/battle/zone/zone';
import { Rng } from '../../src/gameplay/random';
import { realCity } from './helpers';

const DT = 1 / 60;
const ALL_ITEMS: readonly ItemId[] = [...GUN_IDS, ...THROW_IDS, ...HEAL_IDS, ...AMMO_IDS, ...ATTACH_IDS, ...GEAR_IDS];
const CENTRES: readonly (readonly [number, number])[] = [[0, 0], [68, -425], [-1346, -131], [-400, -430], [250, 450], [120, -700]];

const ground = new ClosedGround(realCity().city.json);
const closed = (x: number, z: number, margin = 0): boolean => ground.contains(x, z, margin);

class Sack implements Bag {
  guns: Bag['guns'] = [null, null, null]; slot = 0 as const; throwId = null; helmet = null; vest = null; pack = 0 as const; load = 0;
  readonly held: Drop[] = [];
  constructor(public room = 1e9, private readonly swap: Drop[] = []) {}
  get items(): readonly Drop[] { return this.held; }
  count(id: ItemId): number { return this.held.reduce((n, d) => n + (d.id === id ? d.count : 0), 0); }
  fits(_: ItemId, count: number): number { return Math.min(count, this.room); }
  add(id: ItemId, count: number, state?: LootState): { taken: number; dropped: Drop[] } {
    const taken = this.fits(id, count), dropped = this.swap.splice(0);
    this.room -= taken;
    if (taken) this.held.push({ id, count: taken, state });
    if (count > taken) dropped.push({ id, count: count - taken, state });
    return { taken, dropped };
  }
  remove(): number { return 0; }
  dropGun(): Drop[] { return []; }
  empty(): Drop[] { return this.held.splice(0); }
  wants(): boolean { return true; }
}

function fighter(bag: Bag, x = 0, z = 0, y = 0): Fighter {
  const view: Fighter['view'] = { id: 1, pose: makePose(x, y, z) } as Fighter['view'];
  return {
    id: 1, name: 'A', bot: false, view, cmd: idleCommand(), mode: 'ground', vy: 0, grounded: true, crouched: false, speed: 0, health: 100, boost: 0, bag, ads: 0, spread: 0, kickYaw: 0, kickPitch: 0,
    reloading: 0, using: null, stunned: 0, kills: 0, damage: 0, headshots: 0, lastHurt: -1e9, rank: 0, diedAt: 0, by: null,
  };
}

interface World { a: Arena; noises: Pick<NoiseEvent, 'kind' | 'reach'>[]; notices: BattleEvents['zoneNotice'][]; hints: number; drops: { x: number; z: number }[] }
function arena(seed: number, centre: readonly [number, number] = CENTRES[seed % CENTRES.length]!, bag: Bag = new Sack()): World {
  const events = createBus<GameEvents>(), me = fighter(bag);
  const w: World = { noises: [], notices: [], hints: 0, drops: [], a: null as unknown as Arena };
  const parts = {
    ...realCity(), events, rng: new Rng(seed), difficulty: 'normal', time: 0, tick: 0, fighters: [me], me, byId: new Map([[1, me]]), area: { x: centre[0], z: centre[1], r: 650 },
    closed, noise: (n: World['noises'][number]) => { w.noises.push(n); }, alive: () => 1,
  };
  const a = parts as unknown as Arena;
  w.a = a;
  a.zone = createZone(a); a.loot = createLoot(a); a.planes = createPlanes(a);
  events.on('zoneNotice', (n) => { w.notices.push(n); });
  events.on('battleHint', () => { w.hints++; });
  events.on('supply', (s) => { w.drops.push({ ...s }); });
  return w;
}
function tick(a: Arena): void { a.time += DT; a.tick++; a.zone.step(DT); a.planes.step(DT); a.loot.step(DT); }
const everything = (a: Arena): Drop[] => a.loot.near(a.area.x, 0, a.area.z, 2000).map((l) => ({ id: l.item, count: l.count }));
const pieces = (list: readonly Drop[]): number => list.reduce((n, d) => n + d.count, 0);

describe('zone', () => {
  it('nests every circle in the one before, away from courtyards and water, for 200 seeds', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { a } = arena(seed), v = a.zone.view;
      let phases = 0;
      while (v.white) {
        const { x, z, r } = v.white, b = v.blue;
        if (!v.shrinking) {
          phases++;
          expect(Math.hypot(x - b.x, z - b.z) + r, `seed ${seed} phase ${v.phase}`).toBeLessThanOrEqual(b.r + 1e-6);
          expect(closed(x, z, 25), `seed ${seed} phase ${v.phase}`).toBe(false);
          expect(a.city.isWater(x, z)).toBe(false);
        }
        a.zone.step(5);
      }
      expect(phases).toBeGreaterThanOrEqual(ZONE_PHASES.length);
      expect(v.blue.r).toBe(0);
    }
  });

  it('takes twelve minutes, warns in order and moves slower than a sprint', () => {
    const { a, notices } = arena(3), v = a.zone.view;
    let t = 0, fastest = 0;
    while (v.white) {
      const { x, z, r } = v.blue;
      a.zone.step(DT); t += DT;
      fastest = Math.max(fastest, (r - v.blue.r + Math.hypot(v.blue.x - x, v.blue.z - z)) / DT);
    }
    expect(Math.abs(t - 720)).toBeLessThan(0.5);
    expect(fastest).toBeLessThan(6);
    expect(notices.map((n) => n.kind)).toEqual(ZONE_PHASES.flatMap(() => ['soon', 'shrinking', 'closed']));
    expect(notices.map((n) => n.phase)).toEqual(ZONE_PHASES.flatMap((_, i) => [i + 1, i + 1, i + 1]));
  });

  it('hurts more in later phases and farther out, and not inside', () => {
    const { a } = arena(4), v = a.zone.view;
    let last = 0, phase = 0;
    while (v.white) {
      if (v.phase !== phase) {
        phase = v.phase;
        const x = v.blue.x + v.blue.r, z = v.blue.z;
        expect(a.zone.damagePerSecond(v.blue.x, z)).toBe(0);
        expect(a.zone.damagePerSecond(x + 1, z)).toBeGreaterThan(last);
        expect(a.zone.damagePerSecond(x + 200, z)).toBeGreaterThan(a.zone.damagePerSecond(x + 1, z));
        last = a.zone.damagePerSecond(x + 1, z);
      }
      a.zone.step(1);
    }
    expect(phase).toBe(6);
  });
});

describe('loot', () => {
  it('names and weighs every thing in three languages', () => {
    for (const id of ALL_ITEMS) { const { name, stack, weight } = BATTLE_ITEMS[id]; expect(name.en && name.ur && name.sd && stack > 0 && weight >= 0, id).toBeTruthy(); }
  });

  it('lies on free ground outside courtyards, water and road middles', () => {
    for (let seed = 0; seed < CENTRES.length; seed++) {
      const { a } = arena(seed), push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
      const t0 = performance.now();
      a.loot.spawnAll();
      const ms = performance.now() - t0, all = a.loot.near(a.area.x, 0, a.area.z, 2000), counts: Partial<Record<ItemId, number>> = {};
      let roofs = 0;
      for (const l of all) {
        counts[l.item] = (counts[l.item] ?? 0) + 1;
        const where = `${l.item} at ${l.x.toFixed(1)}, ${l.z.toFixed(1)}`;
        expect(a.collision.resolveCircle(l.x, l.z, l.y, 0.5, 1.8, false, push), where).toBe(false);
        expect(closed(l.x, l.z, 1), where).toBe(false);
        expect(a.city.isWater(l.x, l.z), where).toBe(false);
        if (l.y > 1.5) { roofs++; expect(a.collision.supportHeight(l.x, l.z, l.y, 0.01), where).toBeCloseTo(l.y, 5); } else expect(a.roads.nearestOnRoad(l.x, l.z, 0).dist, where).toBeGreaterThan(1.1);
      }
      console.info(`centre ${CENTRES[seed]!.join(',')}: ${all.length} things in ${ms.toFixed(0)} ms, ${roofs} on roofs`, JSON.stringify(counts));
      expect(all.length).toBeGreaterThan(900);
      expect(all.length).toBeLessThan(1400);
    }
  });

  it('is the same for the same seed', () => {
    const list = (seed: number): string => { const { a } = arena(seed, [0, 0]); a.loot.spawnAll(); return JSON.stringify(a.loot.near(0, 0, 0, 2000)); };
    expect(list(11)).toBe(list(11));
    expect(list(11)).not.toBe(list(12));
  });

  it('equips a typical fighter in 90 seconds', () => {
    const got = { gun: 0, rounds: 0, armour: 0, bandage: 0 }, runs = 200, rng = new Rng(5), ammo: number[] = [];
    for (let n = 0; n < runs; n++) {
      if (n % 40 === 0) { world = arena([0, 1, 3, 4, 5][n / 40]!).a; world.loot.spawnAll(); }
      const r = loot90(world!, rng);
      if (r.gun) got.gun++; if (r.rounds >= 60) got.rounds++; if (r.armour) got.armour++; if (r.bandage) got.bandage++;
      ammo.push(r.rounds);
    }
    ammo.sort((p, q) => p - q);
    console.info(`after 90 s, of ${runs}: gun ${got.gun}, 60 rounds ${got.rounds} (median ${ammo[runs / 2]}), armour ${got.armour}, bandages ${got.bandage}`);
    expect(got.gun / runs).toBeGreaterThan(0.85);
    expect(got.rounds / runs).toBeGreaterThan(0.75);
    expect(got.armour / runs).toBeGreaterThan(0.75);
    expect(got.bandage / runs).toBeGreaterThan(0.6);
  });

  it('finds the nearest things, quickly', () => {
    const { a } = arena(1, [0, 0]), rng = new Rng(8);
    a.loot.spawnAll();
    const all = a.loot.near(0, 0, 0, 2000).slice();
    for (let i = 0; i < 100; i++) {
      const x = rng.range(-600, 600), z = rng.range(-600, 600), d = (l: { x: number; z: number }): number => Math.hypot(l.x - x, l.z - z);
      const found = a.loot.near(x, 0, z, 60);
      expect(found.map((l) => l.id).sort()).toEqual(all.filter((l) => d(l) <= 60).map((l) => l.id).sort());
      for (let k = 1; k < found.length; k++) expect(d(found[k]!)).toBeGreaterThanOrEqual(d(found[k - 1]!));
    }
    expect(a.loot.near(0, 0, 0, 60)).toBe(a.loot.near(5, 0, 5, 60));
    const time = (reach: number, spots = false): number => {
      const n = 20_000, t0 = performance.now();
      for (let i = 0; i < n; i++) { const l = all[i % all.length]!; if (spots) a.loot.spotsAround(l.x, l.z, reach); else a.loot.near(l.x + 1, l.y, l.z, reach); }
      return ((performance.now() - t0) * 1000) / n;
    };
    const touch = time(LOOT.reach), wide = time(60), spots = time(60, true);
    console.info(`near 2.4 m ${touch.toFixed(2)} us, near 60 m ${wide.toFixed(2)} us, spots 60 m ${spots.toFixed(2)} us`);
    expect(touch).toBeLessThan(40);
    expect(wide).toBeLessThan(200);
  });

  it('takes only within reach, and keeps the number of things', () => {
    const { a, noises } = arena(2);
    a.loot.spawnAll();
    const before = pieces(everything(a)), it = a.loot.near(a.area.x, 0, a.area.z, 300).find((l) => l.y < 0.3)!, p = a.me.view.pose;
    p.x = it.x + 3; p.z = it.z; p.y = it.y;
    expect(a.loot.take(it.id, a.me)).toBe(false);
    p.x = it.x; p.y = it.y + 5;
    expect(a.loot.take(it.id, a.me)).toBe(false);
    p.y = it.y;
    expect(a.loot.near(p.x, p.y, p.z, LOOT.reach).map((l) => l.id)).toContain(it.id);
    expect(a.loot.take(it.id, a.me)).toBe(true);
    expect(a.loot.take(it.id, a.me)).toBe(false);
    expect(noises.map((n) => n.kind)).toEqual(['pickup']);
    expect(pieces(everything(a)) + pieces(a.me.bag.items)).toBe(before);
    a.loot.leave(a.me);
    expect(a.loot.crates).toMatchObject([{ kind: 'fallen', landed: true, opened: false }]);
    expect(pieces(everything(a))).toBe(before);
    const inside = a.loot.near(p.x, p.y, p.z, LOOT.reach).find((l) => l.x === p.x && l.z === p.z)!;
    expect(a.loot.take(inside.id, a.me)).toBe(true);
    expect(a.loot.crates[0]!.opened).toBe(true);
  });

  it('leaves what does not fit, puts swapped things beside the fighter and says that the bag is full', () => {
    const w = arena(6, [0, 0], new Sack(25, [{ id: 'pistol', count: 1, state: { mag: 7 } }])), { a } = w;
    a.loot.put([{ id: 'ammo_light', count: 40 }], 0.7, 0, -20);
    const [pile] = a.loot.near(0.7, 0, -20, 30), p = a.me.view.pose;
    Object.assign(p, { x: pile!.x, y: pile!.y, z: pile!.z });
    expect(a.loot.take(pile!.id, a.me)).toBe(true);
    expect(everything(a).sort((q, r) => q.count - r.count)).toEqual([{ id: 'pistol', count: 1 }, { id: 'ammo_light', count: 15 }]);
    expect(w.hints).toBe(1);
    expect(a.loot.take(pile!.id, a.me)).toBe(false);
    expect(w.hints).toBe(2);
    expect(pieces(everything(a))).toBe(16);
    expect(a.loot.near(p.x, p.y, p.z, LOOT.reach)).toHaveLength(2);
    const other = { ...fighter(new Sack(0), p.x, p.z, p.y), id: 2 };
    expect(a.loot.take(pile!.id, other)).toBe(false);
    expect(w.hints).toBe(2);
  });
});

let world: Arena | null = null;
/** Lands somewhere and walks from group to group at 4 m/s, a second for each thing. Walls make real ways longer: distance times 1.35. */
function loot90(a: Arena, rng: Rng): { gun: boolean; rounds: number; armour: boolean; bandage: boolean } {
  const start = rng.pick(a.loot.near(a.area.x, 0, a.area.z, 640)), seen = new Set<number>(), out = { gun: false, rounds: 0, armour: false, bandage: false };
  const fits = new Set<ItemId>(), rounds: Partial<Record<ItemId, number>> = {};
  let x = start.x + rng.range(-25, 25), z = start.z + rng.range(-25, 25), left = 90;
  for (;;) {
    const next = a.loot.near(x, 0, z, 150).find((l) => !seen.has(l.id) && l.y < 1.5);
    if (!next) return out;
    left -= (Math.hypot(next.x - x, next.z - z) * 1.35) / 4 + 1;
    if (left < 0) return out;
    seen.add(next.id); x = next.x; z = next.z;
    const { kind } = BATTLE_ITEMS[next.item];
    if (kind === 'gun') { out.gun = true; fits.add(GUN_AMMO[next.item as GunId]); }
    if (kind === 'ammo') rounds[next.item] = (rounds[next.item] ?? 0) + next.count;
    // Only rounds for the guns that were found count.
    out.rounds = [...fits].reduce((n, id) => n + (rounds[id] ?? 0), 0);
    if (/^(helmet|vest)/.test(next.item)) out.armour = true;
    if (next.item === 'bandage') out.bandage = true;
  }
}

describe('planes', () => {
  it('flies the people across the first circle, from outside to outside', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { a } = arena(seed), { from, to, speed } = a.planes.route, { x, z, r } = a.area, L = Math.hypot(to.x - from.x, to.z - from.z);
      const off = Math.abs((to.x - from.x) * (from.z - z) - (from.x - x) * (to.z - from.z)) / L;
      expect(off).toBeLessThan(r * 0.41);
      for (const p of [from, to]) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(r + 100);
      expect(from.y).toBe(260); expect(speed).toBe(55);
    }
    const { a, noises } = arena(9), { from, start } = a.planes.route;
    while (a.time < start + 10) tick(a);
    const p = a.planes.view[0]!.pose;
    expect(Math.hypot(p.x - from.x, p.z - from.z)).toBeCloseTo(550, -1);
    expect(noises.filter((n) => n.kind === 'plane').length).toBeGreaterThan(10);
    while (a.time < start + 40) tick(a);
    expect(a.planes.view).toHaveLength(0);
  });

  it('drops crates into the circle, on free open ground', () => {
    let total = 0;
    for (let seed = 1; seed <= 15; seed++) {
      const w = arena(seed), { a } = w, v = a.zone.view, landed = new Set<number>(), push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
      let drops = 0, aloft = 0;
      while (v.white) {
        tick(a);
        if (w.drops.length > drops) {
          const d = w.drops[drops++]!;
          expect(Math.hypot(d.x - v.white.x, d.z - v.white.z)).toBeLessThan(v.white.r);
          expect(v.phase).toBeGreaterThanOrEqual(2);
          expect(closed(d.x, d.z, 4)).toBe(false);
          aloft = a.time;
        }
        for (const c of a.loot.crates) if (c.landed && !landed.has(c.id)) {
          landed.add(c.id);
          expect(a.time - aloft).toBeCloseTo(140 / 6, 0);
          expect(a.zone.outside(c.pose.x, c.pose.z)).toBe(false);
          expect(a.collision.resolveCircle(c.pose.x, c.pose.z, c.pose.y, 0.8, 1.8, false, push)).toBe(false);
          const inside = a.loot.near(c.pose.x, c.pose.y, c.pose.z, LOOT.reach).map((l) => l.item);
          expect(inside).toContain('scope4'); expect(inside).toContain('med_kit'); expect(inside.some((i) => /3$/.test(i))).toBe(true);
          expect(c.smoke).toBe(true);
        }
      }
      expect(landed.size).toBe(drops);
      expect(w.noises.filter((n) => n.kind === 'crate')).toHaveLength(drops);
      expect(drops).toBeGreaterThanOrEqual(2);
      total += drops;
    }
    console.info(`${(total / 15).toFixed(1)} supply crates in a match`);
  });

  it('costs little per step', () => {
    const { a } = arena(5);
    a.loot.spawnAll();
    const n = 720 * 60, t0 = performance.now();
    for (let i = 0; i < n; i++) tick(a);
    const us = ((performance.now() - t0) * 1000) / n;
    console.info(`zone, planes and loot together ${us.toFixed(2)} us per step`);
    expect(us).toBeLessThan(50);
  });
});
