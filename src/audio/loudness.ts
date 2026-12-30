/** Samples of loudness per second: fast enough for syllables. */
export const STEPS = 30;

/** How loud a recording is from moment to moment, 0 to 1 of its own loud parts. Makes mouths move with the words. */
export function loudness(samples: Float32Array, rate: number): Float32Array {
  const size = Math.max(1, Math.round(rate / STEPS)), out = new Float32Array(Math.ceil(samples.length / size));
  for (let i = 0; i < out.length; i++) {
    let sum = 0, n = 0;
    for (let k = i * size, end = Math.min(samples.length, k + size); k < end; k += 4) { sum += samples[k]! * samples[k]!; n++; }
    out[i] = Math.sqrt(sum / Math.max(1, n));
  }
  const loud = Float32Array.from(out).sort()[Math.floor(out.length * 0.92)] ?? 0;
  if (loud < 1e-4) return out.fill(0);
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, out[i]! / loud - 0.12) / 0.88);
  return out;
}

/** Follows one recording while it plays; stands still while the game is paused. */
export class Mouth {
  private curve: Float32Array | null = null;
  private seconds = 0;

  start(curve: Float32Array): void { this.curve = curve; this.seconds = 0; }
  stop(): void { this.curve = null; }
  advance(dt: number): void { if (this.curve) this.seconds += dt; }
  /** 0 closed to 1 wide open; null when nothing plays. */
  get open(): number | null {
    const c = this.curve;
    if (!c) return null;
    const f = this.seconds * STEPS, i = Math.floor(f);
    return i >= c.length - 1 ? 0 : c[i]! + (c[i + 1]! - c[i]!) * (f - i);
  }
}
