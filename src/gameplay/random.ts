import { createRng } from '../engine/rng';

/** Convenience methods over the engine's seeded generator. */
export class Rng {
  readonly next: () => number;
  constructor(seed: number) { this.next = createRng(seed); }

  range(lo: number, hi: number): number { return lo + (hi - lo) * this.next(); }
  /** Integer in [0, n). */
  int(n: number): number { return Math.floor(this.next() * n); }
  chance(p: number): boolean { return this.next() < p; }

  pick<T>(items: readonly T[]): T {
    const item = items[this.int(items.length)];
    if (item === undefined) throw new Error('Rng.pick needs at least one item');
    return item;
  }

  weighted<T>(items: readonly (readonly [T, number])[]): T {
    let total = 0;
    for (const it of items) total += it[1];
    let r = this.next() * total;
    for (const it of items) if ((r -= it[1]) <= 0) return it[0];
    const last = items[items.length - 1];
    if (!last) throw new Error('Rng.weighted needs at least one item');
    return last[0];
  }
}
