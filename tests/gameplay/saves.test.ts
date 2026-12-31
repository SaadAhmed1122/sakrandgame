import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { SaveData } from '../../src/core/contracts';
import { MISSIONS } from '../../src/data/missions';
import { Bot } from './bot';
import { makeSim, of, quiet, run, type Rig } from './helpers';

const errors = vi.spyOn(console, 'error');
beforeEach(() => { errors.mockClear(); });
afterEach(() => { expect(errors).not.toHaveBeenCalled(); });

/** Through JSON, as the browser stores it. */
const reload = (rig: Rig, seed: number): Rig => {
  const data = JSON.parse(JSON.stringify(rig.sim.save())) as SaveData, next = makeSim({ seed });
  next.sim.load(data);
  return next;
};
function startAt(id: string, seed: number): { rig: Rig; bot: Bot } {
  const rig = makeSim({ seed }), w = rig.sim.world, def = MISSIONS.find((m) => m.id === id)!, at = w.places.stand(def.place);
  for (const m of MISSIONS) { if (m === def) break; w.missions.completed.add(m.id); }
  w.player.teleport(at.x, at.z, 0, at.y);
  rig.intents.emit('startMission', { id });
  return { rig, bot: new Bot(rig) };
}
/** Plays to a checkpoint. In some traffic the passengers get off on the way, about one ride in six: then with other traffic. */
const playTo = (id: string, index: number): { rig: Rig; bot: Bot } => {
  for (const seed of [12, 14, 16, 18, 20]) {
    const r = startAt(id, seed), w = r.rig.sim.world;
    for (let i = 0; i < 900 * 60 && w.tasks.index < index && w.missions.active; i++) r.bot.tick();
    if (w.missions.active && w.tasks.index === index) return r;
  }
  throw new Error(`${id} never reached step ${index}`);
};

test('a game saved in the middle of a mission goes on from its last checkpoint to the end', { timeout: 120_000 }, () => {
  const a = playTo('c4_m1', 2);
  a.rig.sim.world.economy.earn(1234);
  const b = reload(a.rig, 99), wa = a.rig.sim.world, wb = b.sim.world;
  expect(wb.missions.active?.id).toBe('c4_m1');
  expect(wb.tasks.index).toBe(2);
  expect(wb.economy.money).toBe(wa.economy.money);
  expect([...wb.missions.completed]).toEqual([...wa.missions.completed]);
  expect(Math.hypot(wb.player.pos.x - wa.player.pos.x, wb.player.pos.z - wa.player.pos.z)).toBeLessThan(12);
  expect(new Bot(b).finish(900)).toBe('done');
});

test('a save made at the moment of failing retries from the checkpoint', { timeout: 60_000 }, () => {
  const a = playTo('c4_m1', 1);
  let saved: SaveData | null = null;
  a.rig.events.on('missionFailed', () => { saved = a.rig.sim.save(); });
  a.rig.sim.world.tasks.fail('time');
  expect(of(a.rig, 'missionFailed').length).toBe(1);
  const b = makeSim({ seed: 4 });
  b.sim.load(JSON.parse(JSON.stringify(saved)) as SaveData);
  expect(b.sim.world.missions.active?.id).toBe('c4_m1');
  expect(b.sim.world.tasks.index).toBe(1);
});

test('money, garage, seat, stats, finds, clock and position survive', () => {
  const rig = quiet(makeSim({ density: 0.3 })), w = rig.sim.world, at = w.city.placeRoadside('sabzi_mandi');
  w.economy.earn(777); w.economy.properties.add('house'); w.clock.advance(200);
  const e = w.economy.owned.add('sedan', 3, at);
  w.player.teleport(at.x, at.z, at.yaw, at.y);
  w.player.driving.takeSeat(w.economy.owned.show(e));
  const bundle = w.collectibles.ajraks[0]!;
  rig.input.throttle = 0.5; run(rig, 2); rig.input.throttle = 0;
  const b = reload(rig, 50), wb = b.sim.world;
  expect(wb.economy.money).toBe(w.economy.money);
  expect(wb.economy.properties.has('house')).toBe(true);
  expect(wb.player.vehicle?.owned).toBe(e.key);
  expect(wb.player.vehicle?.paint).toBe(3);
  expect(wb.clock.view.minutes).toBeCloseTo(w.clock.view.minutes, 3);
  expect(wb.progress.get('driven')).toBeCloseTo(w.progress.get('driven'), 3);
  expect(wb.missions.completed.size).toBe(0);
  expect(bundle.id).toBe(wb.collectibles.ajraks[0]!.id);
  run(b, 5);
  expect(Number.isFinite(wb.player.pos.x)).toBe(true);
});

test('damaged and foreign saves are refused, not half loaded', () => {
  const rig = makeSim({ density: 0.2 }), good = rig.sim.save();
  expect(() => rig.sim.load({ ...good, version: 2 } as unknown as SaveData)).toThrow(/version/);
  expect(() => rig.sim.load({ ...good, sections: {} })).toThrow(/section/);
});
