import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createBus } from '../../src/core/bus';
import type { GameEvents, Intents } from '../../src/core/contracts';
import type { Parts } from '../../src/gameplay/battle/arena';
import { AREA_RADIUS, CENTRES, FIGHTERS } from '../../src/gameplay/battle/arena';
import { BattleSimulation } from '../../src/gameplay/battle/battleSim';
import { ClosedGround, YARDS } from '../../src/gameplay/battle/ground';
import type { Bag } from '../../src/gameplay/battle/types';
import { idleInput } from '../../src/gameplay/world';
import { realCity } from './helpers';

const bag = (): Bag => ({
  guns: [null, null, null], slot: 3, throwId: null, helmet: null, vest: null, pack: 0, items: [], load: 0, room: 100,
  count: () => 0, fits: () => 0, add: () => ({ taken: 0, dropped: [] }), remove: () => 0, dropGun: () => [], empty: () => [], wants: () => false,
});
/** Modules that do nothing, so that only the rules of the match are tested. */
const parts = (): Parts => ({
  bag,
  zone: (a) => ({ view: { blue: a.area, white: null, phase: 0, phases: 6, shrinking: false, seconds: 60, damage: 0 }, step: () => undefined, outside: () => false, beyond: () => -1, damagePerSecond: () => 0 }),
  loot: () => ({ crates: [], spawnAll: () => undefined, near: () => [], spotsAround: () => [], take: () => false, put: () => undefined, leave: () => undefined, supply: () => undefined, step: () => undefined }),
  planes: () => ({ view: [], route: { from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: 0 }, speed: 1, start: 0 }, step: () => undefined }),
  combat: () => ({ thrown: [], clouds: [], act: () => undefined, step: () => undefined, hurt: () => undefined, hidden: () => false }),
  body: () => ({ step: () => undefined, place: () => undefined }), bots: () => ({ step: () => undefined, hear: () => undefined }),
});
function match(seed = 5) {
  const events = createBus<GameEvents>(), intents = createBus<Intents>(), over: GameEvents['battleOver'][] = [];
  events.on('battleOver', (r) => over.push(r));
  return { sim: new BattleSimulation({ ...realCity(), events, intents, difficulty: 'normal', seed, density: 1 }, parts()), over, intents };
}

describe('rules of the match', () => {
  it('ranks everyone once and crowns the last one', () => {
    const { sim, over } = match(), m = sim.match;
    for (const f of m.fighters.slice(1)) { m.out(f, m.me, 'rifle', false); m.out(f, m.me, 'rifle', false); }
    sim.step(idleInput());
    expect(m.me.kills).toBe(FIGHTERS - 1);
    expect(over).toHaveLength(1);
    expect(over[0]).toMatchObject({ rank: 1, kills: FIGHTERS - 1, by: null });
    expect(new Set(m.fighters.map((f) => f.rank)).size).toBe(FIGHTERS);
    expect(sim.view.battle?.phase).toBe('won');
  });

  it('names the winner to somebody who only watches', () => {
    const { sim, over } = match(), m = sim.match, last = m.fighters[9]!;
    m.out(m.me, last, 'rifle', false); sim.step(idleInput());
    expect(sim.view.battle?.winner).toBeNull();
    for (const f of m.fighters) if (f !== last) m.out(f, last, 'rifle', false);
    sim.step(idleInput());
    expect(sim.view.battle).toMatchObject({ winner: last.name, watching: last.id });
    expect(over).toHaveLength(1);
  });

  it('lets the player watch the others after going out', () => {
    const { sim, over, intents } = match(), m = sim.match, killer = m.fighters[7]!;
    m.out(m.me, killer, 'sniper', true);
    sim.step(idleInput());
    expect(over[0]).toMatchObject({ rank: FIGHTERS, by: { name: killer.name, cause: 'sniper' } });
    expect(sim.view.battle?.watching).toBe(killer.id);
    intents.emit('watchNext', {});
    expect(sim.view.battle?.watching).not.toBe(killer.id);
  });

  it('gives the same fighters for the same seed, and no pupils or police', () => {
    const look = (seed: number): string => match(seed).sim.match.fighters.map((f) => `${f.name}/${f.view.char}/${f.view.cloth}`).join();
    expect(look(3)).toBe(look(3));
    expect(look(3)).not.toBe(look(4));
    expect(look(3)).not.toMatch(/student|police/);
  });

  it('starts around real places, with the whole circle on the map', () => {
    const { city } = realCity(), [x0, y0, x1, y1] = city.json.bounds;
    for (const id of CENTRES) { const p = city.placePosition(id), r = AREA_RADIUS + 120; expect(p.x - r > x0 && p.x + r < x1 && -p.z - r > y0 && -p.z + r < y1, id).toBe(true); }
  });

  it('takes any gun with the take key, but no armour that is not better', () => {
    const { sim } = match(), me = sim.match.me, at = (item: 'sniper' | 'helmet1') => [{ id: 9, item, count: 1, x: 0, y: 0, z: 0, yaw: 0 }];
    let taken: number | null = null;
    sim.match.body.step = (f) => { if (f === me) taken = f.cmd.take; };
    me.mode = 'ground';
    for (const [item, id] of [['sniper', 9], ['helmet1', null]] as const) {
      sim.match.loot.near = () => at(item);
      for (let i = 0; i < 6; i++) sim.step(idleInput());
      sim.step({ ...idleInput(), interact: true });
      expect(taken, item).toBe(id);
    }
  });

  it('refuses to write a story save', () => { expect(() => match().sim.save()).toThrow(); });
});

describe('closed courtyards', () => {
  const ground = new ClosedGround(realCity().city.json);
  it('covers the shrine and all seven mosques', () => {
    expect(ground.count).toBe(8);
    for (const p of realCity().city.json.places) if (p.kind === 'mosque' || p.id === 'dargah') expect(ground.contains(p.x, -p.y, 5), p.id).toBe(true);
  });
  it('is as large as the models', () => {
    const table = (JSON.parse(readFileSync('public/assets/manifest.json', 'utf8')) as { colliders: Record<string, number[][]> }).colliders;
    for (const [asset, [half, front, back]] of Object.entries(YARDS)) for (const [x, y, hw, hd] of table[asset]! as [number, number, number, number][]) {
      expect(Math.abs(x) + hw, asset).toBeLessThanOrEqual(half); expect(y - hd, asset).toBeGreaterThanOrEqual(front); expect(y + hd, asset).toBeLessThanOrEqual(back);
    }
  });
  it('stops a line at the edge', () => {
    const d = realCity().city.json.instances['LANDMARK_Mosque']![0]!, x = d[0], z = -d[1];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), far = ground.along(x - dx * 90, z - dz * 90, dx, dz, 200);
      if (far >= 200) continue;
      expect(ground.contains(x - dx * (90 - far - 0.05), z - dz * (90 - far - 0.05))).toBe(true);
      expect(ground.contains(x - dx * (90 - far + 0.05), z - dz * (90 - far + 0.05))).toBe(false);
    }
  });
});
