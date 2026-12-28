import { describe, expect, it } from 'vitest';
import { carried, makePuzzle } from '../../src/ui/minigames/breakers';
import { wishes, type Panel } from '../../src/ui/minigames/truckArt';

/** Small repeatable random source. */
const seeded = (seed: number) => (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };

describe('breakers', () => {
  it('always has a solution and never a trivial one', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { loads, capacity } = makePuzzle(seeded(seed));
      let solved = 0;
      for (let n = 0; n < 3 ** loads.length; n++) {
        const where = loads.map((_, i) => Math.floor(n / 3 ** i) % 3);
        if (capacity.every((max, t) => carried(loads, where, t) <= max)) solved++;
      }
      expect(solved, `seed ${seed}`).toBeGreaterThan(0);
      expect(solved, `seed ${seed}`).toBeLessThan(3 ** loads.length / 4);
    }
  });
});

describe('truck art', () => {
  const p = (...v: [number, number][]): Panel[] => v.map(([motif, colour]) => ({ motif, colour }));
  it('can fulfil all three wishes at once', () => {
    expect(wishes(p([1, 0], [0, 1], [1, 0], [2, 1], [0, 2], [2, 1]))).toEqual([true, true, true]);
  });
  it('sees each broken wish on its own', () => {
    expect(wishes(p([1, 0], [3, 1], [1, 0], [2, 1], [0, 2], [2, 1]))).toEqual([false, true, true]);
    expect(wishes(p([1, 0], [0, 1], [3, 0], [2, 1], [0, 2], [2, 1]))).toEqual([true, false, true]);
    expect(wishes(p([1, 0], [0, 0], [1, 0], [2, 1], [0, 2], [2, 1]))).toEqual([true, true, false]);
  });
});
