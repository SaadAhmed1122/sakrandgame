import type { Vec3 } from '../../core/contracts';

/** Where the player hears from. yaw: forward = (sin yaw, cos yaw), right = (-cos yaw, sin yaw) in (x, z). */
export interface Ear { x: number; y: number; z: number; yaw: number }
/** How a sound from a place arrives. Reused by the caller, never kept. */
export interface Heard { gain: number; pan: number; cutoff: number; delay: number; metres: number }
/** Open, something low in between, a house in between. */
export type Block = 0 | 1 | 2;

const SOUND = 343;
/** A shot from the far end of town would come more than a second late: too late to connect it with the flash. */
export const LATEST = 0.7;
const BRIGHT = 18000, DULLEST = 260;
/** Metres after which the high tones have fallen to a third. */
const DULL_AFTER = 95;
const WALL_GAIN = [1, 0.6, 0.34] as const, WALL_TONE = [1, 0.36, 0.13] as const;

export const newHeard = (): Heard => ({ gain: 0, pan: 0, cutoff: BRIGHT, delay: 0, metres: 0 });

/** 1 beside the source, 0 at `reach`, the distance at which it can only just be heard. */
export function loudness(metres: number, reach: number): number {
  if (metres >= reach) return 0;
  const near = 2 + reach * 0.05;
  return (near / Math.max(near, metres)) * (1 - metres / reach);
}

export const toneAt = (metres: number): number => Math.max(DULLEST, BRIGHT * Math.exp(-metres / DULL_AFTER));
export const lateBy = (metres: number): number => Math.min(LATEST, metres / SOUND);

/** -1 left to 1 right. Closer than `full` metres it moves towards the middle, so that it does not jump from ear to ear. */
export function panOf(ear: Ear, x: number, z: number, full = 4): number {
  const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz);
  return d < 1e-3 ? 0 : ((dz * Math.sin(ear.yaw) - dx * Math.cos(ear.yaw)) / d) * Math.min(1, d / full) * 0.85;
}

export function hear(out: Heard, ear: Ear, x: number, y: number, z: number, reach: number, block: Block): Heard {
  const dx = x - ear.x, dy = y - ear.y, dz = z - ear.z, d = Math.hypot(dx, dy, dz);
  // Two speakers cannot say "behind you", so what is behind sounds a little duller, as it does behind real ears.
  const back = d < 2 ? 0 : Math.max(0, -(dx * Math.sin(ear.yaw) + dz * Math.cos(ear.yaw)) / d);
  out.metres = d;
  out.gain = loudness(d, reach) * WALL_GAIN[block] * (1 - back * 0.15);
  out.cutoff = Math.max(DULLEST, toneAt(d) * WALL_TONE[block] * (1 - back * 0.45));
  out.pan = panOf(ear, x, z);
  out.delay = lateBy(d);
  return out;
}

export interface Pass { x: number; y: number; z: number; /** From the listener. */ metres: number; /** Flown since the muzzle. */ along: number }

/** The point of a bullet's path that is nearest to the listener. */
export function nearestPass(out: Pass, from: Vec3, to: Vec3, ear: Ear): Pass {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, l2 = dx * dx + dy * dy + dz * dz;
  const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((ear.x - from.x) * dx + (ear.y - from.y) * dy + (ear.z - from.z) * dz) / l2));
  out.x = from.x + dx * t; out.y = from.y + dy * t; out.z = from.z + dz * t;
  out.metres = Math.hypot(out.x - ear.x, out.y - ear.y, out.z - ear.z);
  out.along = Math.sqrt(l2) * t;
  return out;
}
