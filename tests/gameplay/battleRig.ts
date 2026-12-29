import type { BattleEvents, GunId, NoiseEvent } from '../../src/core/battle';
import { createBus } from '../../src/core/bus';
import type { CollisionService, GameEvents, Intents, StaticBox } from '../../src/core/contracts';
import { createCollision } from '../../src/engine/collision';
import { Match } from '../../src/gameplay/battle/arena';
import { createBody } from '../../src/gameplay/battle/body/body';
import { createCombat } from '../../src/gameplay/battle/combat/combat';
import { createBag } from '../../src/gameplay/battle/inventory/bag';
import { createLoot } from '../../src/gameplay/battle/loot/loot';
import { createPlanes } from '../../src/gameplay/battle/planes/planes';
import type { Bots, Drop, Fighter } from '../../src/gameplay/battle/types';
import { createZone } from '../../src/gameplay/battle/zone/zone';
import { realCity } from './helpers';

export const DT = 1 / 60;
/** An empty place outside the town, far from every courtyard. */
export const FAR = { x: 3000, z: -3000 } as const;
export interface Log { noises: NoiseEvent[]; tracers: BattleEvents['tracer'][]; markers: BattleEvents['hitMarker'][]; hurts: BattleEvents['hurt'][]; feed: BattleEvents['killFeed'][]; hints: string[]; bursts: string[]; drops: Drop[] }
export interface BattleRig { m: Match; log: Log; step(ticks?: number, each?: () => void): void }

/** A match with the real fighting parts. With `boxes` it is a flat plain with only these walls and no loot. */
export function battle(o: { seed?: number; boxes?: readonly Partial<StaticBox>[]; think?: (m: Match) => void } = {}): BattleRig {
  const real = realCity(), events = createBus<GameEvents>(), intents = createBus<Intents>();
  const log: Log = { noises: [], tracers: [], markers: [], hurts: [], feed: [], hints: [], bursts: [], drops: [] };
  let { city, collision } = real;
  if (o.boxes) {
    city = Object.assign(Object.create(real.city) as typeof city, { groundHeight: () => 0, isWater: () => false, surfaceAt: () => 'dirt' as const });
    collision = plain(o.boxes);
  }
  const bots: Bots = { step: () => undefined, hear: (n) => { log.noises.push(n); } };
  const m = new Match({ city, collision, roads: real.roads, events, intents, difficulty: 'normal', seed: o.seed ?? 3, density: 1 }, {
    bag: createBag, zone: createZone, planes: createPlanes, combat: createCombat, body: createBody, bots: () => bots,
    loot: (a) => (o.boxes ? { crates: [], spawnAll: () => undefined, near: () => [], spotsAround: () => [], take: () => false, put: (d) => { log.drops.push(...d); }, leave: () => undefined, supply: () => undefined, step: () => undefined } : createLoot(a)),
  });
  events.on('tracer', (e) => { log.tracers.push(e); }); events.on('hitMarker', (e) => { log.markers.push(e); }); events.on('hurt', (e) => { log.hurts.push(e); });
  events.on('killFeed', (e) => { log.feed.push(e); }); events.on('battleHint', (e) => { log.hints.push(e.id); }); events.on('burst', (e) => { log.bursts.push(e.kind); });
  const step = (ticks = 1, each?: () => void): void => {
    for (let i = 0; i < ticks; i++) {
      m.tick++; m.time += DT;
      for (const f of m.fighters) { const p = f.view.pose; p.px = p.x; p.py = p.y; p.pz = p.z; }
      o.think?.(m);
      m.planes.step(DT);
      for (const f of m.fighters) { m.body.step(f, DT); if (f.mode !== 'out') m.combat.act(f, DT); }
      m.combat.step(DT); m.loot.step(DT);
      for (const f of m.fighters) { const c = f.cmd; c.jump = c.reload = c.nextMode = false; c.slot = c.throwId = c.use = c.take = c.drop = null; }
      each?.();
    }
  };
  return { m, log, step };
}

function plain(boxes: readonly Partial<StaticBox>[]): CollisionService {
  const c = createCollision();
  for (const b of boxes) c.addBox({ hw: 5, hd: 0.2, yaw: 0, y0: 0, y1: 4, vehiclesOnly: false, ...b, x: FAR.x + (b.x ?? 0), z: FAR.z + (b.z ?? 0) });
  c.finalize();
  return c;
}

/** The player and one other face each other on the plain, `metres` apart along +z. */
export function duel(metres: number, gun: GunId, boxes: readonly Partial<StaticBox>[] = [], seed = 3): BattleRig & { me: Fighter; foe: Fighter } {
  const rig = battle({ boxes, seed }), { m } = rig, me = m.me, foe = m.fighters[1]!;
  m.body.place(me, FAR.x, 0, FAR.z, 0); m.body.place(foe, FAR.x, 0, FAR.z + metres, Math.PI);
  arm(me, gun);
  rig.step(30);
  return { ...rig, me, foe };
}
export function arm(f: Fighter, gun: GunId, rounds = 60): void {
  f.bag.add(gun, 1);
  f.bag.slot = gun === 'pistol' ? 2 : 0;
  f.bag.add(({ pistol: 'ammo_light', smg: 'ammo_light', rifle: 'ammo_heavy', carbine: 'ammo_heavy', shotgun: 'ammo_shell', sniper: 'ammo_long' } as const)[gun], rounds);
}
/** Puts the crosshair of `f` on a point of `to`, height above the feet. The line starts beside the head. */
export function aimAt(f: Fighter, to: Fighter, up: number): void {
  const p = f.view.pose, q = to.view.pose, h = f.crouched ? 1.05 : 1.55;
  for (let i = 0; i < 6; i++) {
    const x = p.x - Math.cos(f.cmd.yaw) * 0.42, z = p.z + Math.sin(f.cmd.yaw) * 0.42;
    f.cmd.yaw = Math.atan2(q.x - x, q.z - z);
    f.cmd.pitch = Math.atan2(q.y + up - p.y - h, Math.hypot(q.x - x, q.z - z));
  }
}
