import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBus } from '../../src/core/bus';
import { TICK, TRANSITIONS, type GameEvents, type GameStateId } from '../../src/core/contracts';
import { createLoop } from '../../src/engine/loop';
import { createPool } from '../../src/engine/pool';
import { createRng, pick, randomInt } from '../../src/engine/rng';
import { createStateMachine } from '../../src/engine/stateMachine';

describe('loop', () => {
  let queue: Map<number, FrameRequestCallback>;
  let now: number;
  let nextId: number;
  let doc: EventTarget & { hidden: boolean };

  const frame = (ms: number): void => {
    now += ms;
    const callbacks = [...queue.values()];
    queue.clear();
    for (const fn of callbacks) fn(now);
  };
  const setHidden = (hidden: boolean): void => {
    doc.hidden = hidden;
    doc.dispatchEvent(new Event('visibilitychange'));
  };

  beforeEach(() => {
    queue = new Map(); now = 1000; nextId = 1;
    doc = Object.assign(new EventTarget(), { hidden: false });
    vi.stubGlobal('document', doc);
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { queue.set(nextId, fn); return nextId++; });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => queue.delete(id));
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([[1000 / 60, 60], [1000 / 120, 120], [1000 / 30, 30], [1000 / 144, 144]])('runs 60 steps a second with %f ms frames', (ms, frames) => {
    const step = vi.fn();
    createLoop({ step, render: () => undefined }).start();
    frame(0);
    for (let i = 0; i < frames; i++) frame(ms);
    expect(step.mock.calls.length).toBeGreaterThanOrEqual(59);
    expect(step.mock.calls.length).toBeLessThanOrEqual(60);
  });

  it('runs at most four steps after a stall and drops the rest', () => {
    const step = vi.fn(), render = vi.fn();
    createLoop({ step, render }).start();
    frame(0);
    frame(5000);
    expect(step).toHaveBeenCalledTimes(4);
    expect(render.mock.lastCall?.[0]).toBeLessThanOrEqual(1);
    expect(render.mock.lastCall?.[1]).toBeLessThanOrEqual(0.1);
    frame(1000 * TICK);
    expect(step.mock.calls.length).toBeLessThanOrEqual(6);
  });

  it('keeps drawing with a steady alpha while not simulating', () => {
    const step = vi.fn(), render = vi.fn();
    const loop = createLoop({ step, render });
    loop.start();
    frame(0);
    frame(25);
    const alpha = render.mock.lastCall?.[0];
    loop.setSimulating(false);
    frame(100);
    frame(33);
    expect(step).toHaveBeenCalledTimes(1);
    expect(render.mock.lastCall?.[0]).toBe(alpha);
  });

  it('stops stepping at once when a step pauses it', () => {
    const step = vi.fn(() => loop.setSimulating(false));
    const loop = createLoop({ step, render: () => undefined });
    loop.start();
    frame(0);
    frame(60);
    expect(step).toHaveBeenCalledTimes(1);
  });

  it('has one pending frame after repeated starts and none after stop', () => {
    const render = vi.fn();
    const loop = createLoop({ step: () => undefined, render });
    loop.start(); loop.start();
    expect(queue.size).toBe(1);
    loop.stop();
    expect(queue.size).toBe(0);
    setHidden(true); setHidden(false);
    expect(queue.size).toBe(0);
    loop.start();
    frame(16);
    expect(queue.size).toBe(1);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('sleeps in a hidden tab and does not catch up afterwards', () => {
    const step = vi.fn();
    createLoop({ step, render: () => undefined }).start();
    frame(0);
    setHidden(true);
    expect(queue.size).toBe(0);
    now += 60_000;
    setHidden(false);
    setHidden(false);
    expect(queue.size).toBe(1);
    frame(16);
    expect(step).not.toHaveBeenCalled();
  });

  it('survives an exception in a step', () => {
    let calls = 0;
    createLoop({ step: () => { if (++calls === 1) throw new Error('bad step'); }, render: () => undefined }).start();
    frame(0);
    expect(() => frame(20)).toThrow('bad step');
    frame(20);
    expect(calls).toBeGreaterThan(1);
  });
});

describe('state machine', () => {
  const route: Record<GameStateId, GameStateId[]> = {
    BOOT: [], MENU: ['MENU'], LOADING: ['MENU', 'LOADING'], PLAYING: ['MENU', 'LOADING', 'PLAYING'],
    PAUSED: ['MENU', 'LOADING', 'PLAYING', 'PAUSED'], GAME_OVER: ['MENU', 'LOADING', 'PLAYING', 'GAME_OVER'], VICTORY: ['MENU', 'LOADING', 'PLAYING', 'VICTORY'],
  };
  const states = Object.keys(TRANSITIONS) as GameStateId[];

  it.each(states)('%s allows exactly the listed transitions', (from) => {
    for (const to of states) {
      const events = createBus<GameEvents>();
      const machine = createStateMachine(events);
      for (const s of route[from]) expect(machine.go(s)).toBe(true);
      const seen = vi.fn();
      events.on('stateChanged', seen);
      const allowed = TRANSITIONS[from].includes(to);
      expect(machine.go(to)).toBe(allowed);
      expect(machine.state).toBe(allowed ? to : from);
      expect(seen.mock.calls).toEqual(allowed ? [[{ from, to }]] : []);
    }
  });

  it('delivers nested changes to every listener in order', () => {
    const events = createBus<GameEvents>();
    const machine = createStateMachine(events);
    const seen: string[] = [];
    events.on('stateChanged', ({ to }) => { if (to === 'MENU') machine.go('LOADING'); });
    events.on('stateChanged', ({ to }) => { seen.push(to); });
    machine.go('MENU');
    expect(seen).toEqual(['MENU', 'LOADING']);
  });
});

describe('rng and pool', () => {
  it('repeats for a seed, stays in range and is roughly even', () => {
    const a = createRng(42), b = createRng(42), c = createRng(43);
    const first = Array.from({ length: 1000 }, a);
    expect(Array.from({ length: 1000 }, b)).toEqual(first);
    expect(Array.from({ length: 1000 }, c)).not.toEqual(first);
    expect(Math.min(...first)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...first)).toBeLessThan(1);
    expect(first.reduce((s, v) => s + v, 0) / 1000).toBeCloseTo(0.5, 1);
    expect(new Set(Array.from({ length: 200 }, () => randomInt(a, 1, 3)))).toEqual(new Set([1, 2, 3]));
    expect(() => pick(a, [])).toThrow();
  });

  it('reuses released objects and refuses a double release', () => {
    const pool = createPool(() => ({ n: 0 }), (o) => { o.n = 0; });
    const item = pool.acquire();
    item.n = 5;
    pool.release(item);
    expect(() => pool.release(item)).toThrow();
    expect(pool.acquire()).toBe(item);
    expect(item.n).toBe(0);
    expect([pool.used, pool.free]).toEqual([1, 0]);
  });
});
