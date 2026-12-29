import type { Fighter } from '../types';

/** What the arms are doing. Combat writes it, the body shows it and moves accordingly. */
export interface Gesture {
  kind: 'swing' | 'throw' | null; /** Seconds left of it. */ left: number;
  /** Seconds since the last shot. */ sinceShot: number;
  /** Written by the body: both hands are on a wall. */ climbing: boolean;
}
const gestures = new WeakMap<Fighter, Gesture>();

export function gestureOf(f: Fighter): Gesture {
  let g = gestures.get(f);
  if (!g) gestures.set(f, (g = { kind: null, left: 0, sinceShot: 99, climbing: false }));
  return g;
}
