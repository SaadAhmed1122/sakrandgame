import { describe, expect, it } from 'vitest';
import type { NoiseEvent } from '../../src/core/battle';
import { createBus } from '../../src/core/bus';
import type { Difficulty, GameEvents, Intents } from '../../src/core/contracts';
import { BOT_NATURE } from '../../src/data/battleBots';
import { ZONE_PHASES } from '../../src/data/zonePhases';
import { CENTRES, FIGHTERS } from '../../src/gameplay/battle/arena';
import { BattleSimulation } from '../../src/gameplay/battle/battleSim';
import { createBody } from '../../src/gameplay/battle/body/body';
import { createBots, type BotCrew } from '../../src/gameplay/battle/bots/bots';
import { createCombat } from '../../src/gameplay/battle/combat/combat';
import { createBag } from '../../src/gameplay/battle/inventory/bag';
import { createLoot } from '../../src/gameplay/battle/loot/loot';
import { createPlanes } from '../../src/gameplay/battle/planes/planes';
import { createZone } from '../../src/gameplay/battle/zone/zone';
import { idleInput } from '../../src/gameplay/world';
import { duel } from './battleRig';
import { realCity } from './helpers';

const LONGEST = ZONE_PHASES.reduce((s, p) => s + p.wait + p.shrink, 0) + 60;
interface Outcome {
  seconds: number; alive: number; causes: Record<string, number>; left: number[]; walked: number; stuck: string[]; inYard: number; shots: number; hits: number;
  feed: string[]; talk: { by: number; at: number; metres: number }[]; steps: number[]; centre: string; ranks: number;
}

/** A whole match with all real parts. The player is one more bot, or does nothing. */
function play(seed: number, difficulty: Difficulty, idle = false): Outcome {
  const events = createBus<GameEvents>(), intents = createBus<Intents>(), steps: number[] = [];
  let crew: BotCrew | null = null;
  const sim = new BattleSimulation({ ...realCity(), events, intents, difficulty, seed, density: 1 }, {
    bag: createBag, zone: createZone, loot: createLoot, planes: createPlanes, combat: createCombat, body: createBody,
    bots: (a) => {
      const c = crew = createBots(a, { all: !idle });
      return { hear: (n) => { c.hear(n); }, step: (dt) => { const t = performance.now(); c.step(dt); steps.push(performance.now() - t); } };
    },
  });
  const m = sim.match, { city } = realCity(), from = (id: string): number => { const p = city.placePosition(id); return Math.hypot(p.x - m.area.x, p.z - m.area.z); };
  const o: Outcome = { seconds: 0, alive: 0, causes: {}, left: [], walked: 0, stuck: [], inYard: 0, shots: 0, hits: 0, feed: [], talk: [], steps, centre: [...CENTRES].sort((a, b) => from(a) - from(b))[0]!, ranks: 0 };
  events.on('killFeed', (e) => { o.causes[e.cause] = (o.causes[e.cause] ?? 0) + 1; o.feed.push(`${m.tick} ${e.by} ${e.who} ${e.cause}`); });
  events.on('noise', (n) => { if (n.kind === 'shot') o.shots++; if (n.kind === 'hit') o.hits++; });
  events.on('comms', (e) => { const p = m.byId.get(e.by)!.view.pose, q = m.me.view.pose; o.talk.push({ by: e.by, at: m.time, metres: Math.hypot(p.x - q.x, p.z - q.z) }); });
  const held = m.fighters.map(() => ({ x: 0, z: 0, wants: 0 }));
  while (!m.over && m.time < LONGEST + 60) {
    const input = idleInput();
    if (!idle) input.camYaw = m.me.cmd.yaw;
    sim.step(input);
    if (m.tick % 7200 === 0) o.left.push(m.alive());
    m.fighters.forEach((f, i) => {
      if (f.mode !== 'ground') return;
      const p = f.view.pose, h = held[i]!;
      o.walked += Math.hypot(p.x - p.px, p.z - p.pz) / FIGHTERS;
      if (m.tick % 60) return;
      if (m.closed(p.x, p.z, -0.1)) o.inYard++;
      // Wants to get somewhere and has not left this spot for ten seconds. Dodging in a fight is not that.
      const task = crew!.mind.brains.find((b) => b.f === f)?.task;
      if (Math.hypot(p.x - h.x, p.z - h.z) > 1.5) { h.x = p.x; h.z = p.z; h.wants = 0; } else if (Math.hypot(f.cmd.moveX, f.cmd.moveY) > 0.1 && task !== 'fight' && ++h.wants === 11) o.stuck.push(`seed ${seed}, ${m.time.toFixed(0)} s: ${f.name} ${task} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    });
  }
  o.seconds = m.time; o.alive = m.alive(); o.ranks = new Set(m.fighters.map((f) => f.rank)).size;
  return o;
}
const sum = (list: readonly number[]): number => list.reduce((s, v) => s + v, 0);
const mean = (list: readonly number[]): number => sum(list) / list.length;

describe('whole matches of computer players', () => {
  /** BATTLE_SEEDS=100 plays another dozen, from that number on. */
  const first = Number(process.env['BATTLE_SEEDS'] ?? 1), four = (n: number): number[] => [0, 1, 2, 3].map((k) => first + n + k);
  const SEEDS: Readonly<Record<Difficulty, readonly number[]>> = { easy: four(0), normal: four(4), hard: four(8) };
  const all = (Object.keys(SEEDS) as Difficulty[]).flatMap((difficulty) => SEEDS[difficulty].map((seed) => ({ seed, difficulty, o: play(seed, difficulty) })));

  it('end in time with exactly one winner, around every centre', () => {
    for (const { seed, o } of all) { expect(o.alive, `seed ${seed}`).toBe(1); expect(o.seconds, `seed ${seed}`).toBeLessThan(LONGEST); expect(o.ranks).toBe(FIGHTERS); }
    expect(new Set(all.map((e) => e.o.centre)).size).toBe(CENTRES.length);
  });

  it('are decided by people, not by the circle', () => {
    for (const { seed, o } of all) expect((o.causes.zone ?? 0) / (FIGHTERS - 1), `seed ${seed}`).toBeLessThan(0.2);
  });

  it('thin out slowly', () => {
    const left = [0, 1, 2, 3].map((i) => mean(all.map((e) => e.o.left[i] ?? 1)));
    expect(left[0]).toBeGreaterThan(26); expect(left[0]).toBeLessThan(36);
    expect(left[1]).toBeGreaterThan(11); expect(left[1]).toBeLessThan(23);
    expect(left[3]).toBeGreaterThan(2);
    expect(mean(all.map((e) => e.o.walked))).toBeGreaterThan(450);
  });

  it('shoot neither perfectly nor blindly, and better when it is harder', () => {
    const rate = (d: Difficulty): number => mean(all.filter((e) => e.difficulty === d).map((e) => e.o.hits / e.o.shots));
    for (const d of ['easy', 'normal', 'hard'] as const) { expect(rate(d), d).toBeGreaterThan(0.08); expect(rate(d), d).toBeLessThan(0.35); }
    expect(rate('hard')).toBeGreaterThan(rate('easy'));
  });

  it('never enter a courtyard and hardly ever get stuck', () => {
    expect(sum(all.map((e) => e.o.inYard))).toBe(0);
    const stuck = all.flatMap((e) => e.o.stuck);
    expect(stuck.length, stuck.join('\n')).toBeLessThanOrEqual(2);
  });

  it('talk rarely and only near the player', () => {
    for (const { o } of all) {
      const last = new Map<number, number>();
      for (const t of o.talk) { expect(t.metres).toBeLessThan(45); expect(t.at - (last.get(t.by) ?? -99)).toBeGreaterThan(20); last.set(t.by, t.at); }
    }
    expect(sum(all.map((e) => e.o.talk.length))).toBeGreaterThan(0);
  });

  it('cost little time', () => {
    const steps = all.flatMap((e) => e.o.steps).sort((a, b) => a - b);
    expect(mean(steps)).toBeLessThan(0.6);
    expect(steps[Math.floor(steps.length * 0.999)]).toBeLessThan(4);
  });

  it('repeat exactly from the seed', () => {
    const again = play(first + 4, 'normal'), before = all.find((e) => e.seed === first + 4)!.o;
    expect(again.feed).toEqual(before.feed);
    expect(play(first + 5, 'normal').feed).not.toEqual(before.feed);
  });

  it('go on to the end when the player does nothing', () => { for (const seed of [21, 22]) expect(play(seed, 'easy', true).alive).toBe(1); });
});

describe('eyes and ears', () => {
  /** The bot faces the player, who stands still and silent. */
  const watch = (boxes: Parameters<typeof duel>[2], seconds: number, noise?: Partial<NoiseEvent>) => {
    const rig = duel(20, 'rifle', boxes), crew = createBots(rig.m), b = crew.mind.brains.find((e) => e.f === rig.foe)!;
    rig.foe.bag.add('smg', 1); rig.foe.bag.slot = 0;
    rig.foe.cmd.yaw = b.look = Math.PI;
    let seen = false;
    for (let i = 0; i < seconds * 60; i++) {
      // Looks at the player all the time: only the wall can hide them.
      b.look = Math.PI; b.glanceAt = Infinity; rig.foe.cmd.yaw = Math.PI;
      if (noise && i === 30) crew.hear({ kind: 'step', x: rig.me.view.pose.x, y: 0, z: rig.me.view.pose.z, by: rig.me.id, gun: null, reach: 60, surface: null, gait: 'sprint', muffled: false, ...noise });
      crew.step(1 / 60); rig.step(1);
      seen ||= b.foe.who === rig.me;
    }
    return { seen, b, shots: rig.log.tracers.filter((t) => t.by === rig.foe.id).length, rig };
  };
  const WALL = [{ z: 10, hw: 8, hd: 0.3, y1: 4 }];

  it('notice somebody in the open, but not at once', () => {
    expect(watch([], 4).seen).toBe(true);
    expect(watch([], 0.05).seen).toBe(false);
  });
  it('do not know about somebody who is silent behind a wall', () => {
    const { seen, shots, b } = watch(WALL, 8);
    expect(seen).toBe(false); expect(shots).toBe(0); expect(b.ear.at).toBeLessThan(0);
  });
  it('hear steps behind a wall only roughly', () => {
    const { seen, b, rig } = watch(WALL, 2, {}), q = rig.me.view.pose, off = Math.hypot(b.ear.x - q.x, b.ear.z - q.z);
    expect(seen).toBe(false); expect(b.ear.at).toBeGreaterThan(0);
    expect(off).toBeGreaterThan(0.05); expect(off).toBeLessThan(14);
  });
});

describe('characters', () => {
  it('are mixed by their weights', () => {
    const { m } = duel(20, 'rifle'), { brains } = createBots(m).mind, total = Object.values(BOT_NATURE).reduce((s, n) => s + n.weight, 0);
    expect(brains).toHaveLength(FIGHTERS - 1);
    for (const [id, n] of Object.entries(BOT_NATURE)) expect(Math.abs(brains.filter((b) => b.natureId === id).length - (n.weight / total) * brains.length), id).toBeLessThan(2);
  });
});
