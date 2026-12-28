/** Seeded mulberry32: the same seed always gives the same sequence. Values are in [0, 1). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomRange = (rng: () => number, min: number, max: number): number => min + (max - min) * rng();

/** Integer in [min, max], both ends included. */
export const randomInt = (rng: () => number, min: number, max: number): number => min + Math.floor(rng() * (max - min + 1));

export function pick<T>(rng: () => number, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick: the list is empty');
  return items[Math.floor(rng() * items.length)];
}
