import { describe, expect, it } from 'vitest';
import { keepAwake } from '../../src/engine/awake';
import type { Bus, GameEvents, GameStateId } from '../../src/core/contracts';

type Changed = (e: GameEvents['stateChanged']) => void;

function setup(refuse = false) {
  let listener: Changed = () => undefined;
  const events = { on: (name: string, fn: Changed) => { if (name === 'stateChanged') listener = fn; return () => undefined; } } as unknown as Bus<GameEvents>;
  const locks: { released: boolean; release: () => Promise<void> }[] = [];
  const request = () => {
    if (refuse) return Promise.reject(new Error('battery is low'));
    const lock = { released: false, release: () => { lock.released = true; return Promise.resolve(); } };
    locks.push(lock);
    return Promise.resolve(lock);
  };
  keepAwake(events, { wakeLock: { request } } as unknown as Navigator);
  const go = async (to: GameStateId) => { listener({ to } as GameEvents['stateChanged']); await Promise.resolve(); await Promise.resolve(); };
  return { locks, go };
}

describe('keepAwake', () => {
  it('holds the screen while playing and lets go in a menu', async () => {
    const { locks, go } = setup();
    await go('PLAYING');
    expect(locks.map((l) => l.released)).toEqual([false]);
    await go('PAUSED');
    expect(locks[0].released).toBe(true);
  });

  it('asks again after the browser took the lock away', async () => {
    const { locks, go } = setup();
    await go('PLAYING');
    locks[0].released = true;
    await go('PLAYING');
    expect(locks).toHaveLength(2);
  });

  it('lets go of a lock that arrives after play has stopped', async () => {
    const { locks, go } = setup();
    void go('PLAYING');
    await go('PAUSED');
    expect(locks[0].released).toBe(true);
  });

  it('goes on without a lock when the browser refuses or has none', async () => {
    await expect(setup(true).go('PLAYING')).resolves.toBeUndefined();
    expect(() => keepAwake({ on: () => { throw new Error('must not listen'); } } as unknown as Bus<GameEvents>, undefined)).not.toThrow();
  });
});
