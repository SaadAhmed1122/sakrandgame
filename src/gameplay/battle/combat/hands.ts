import type { GunState, HealId, SlotIndex } from '../../../core/battle';
import type { Fighter } from '../types';

/** What Combat remembers about one fighter between ticks. */
export interface Hands {
  gun: GunState | null; slot: SlotIndex;
  /** Seconds until the next shot, blow or throw. */ cool: number;
  /** Shots left of a burst; shots since the trigger was pulled. */ burst: number; shots: number;
  bloom: number; pulled: boolean; /** A click that came a little too early. */ early: number;
  /** Seconds into the swing, or since the hand let go; -1 when nothing is under way. */ swing: number; release: number; /** Seconds the pin is out, -1 when it is in. */ pin: number;
  heal: HealId | null; healed: number;
}
export const newHands = (f: Fighter): Hands => ({ gun: null, slot: f.bag.slot, cool: 0, burst: 0, shots: 0, bloom: 0, pulled: false, early: 0, swing: -1, release: -1, pin: -1, heal: null, healed: 0 });
export const gunOf = (f: Fighter): GunState | null => (f.bag.slot < 3 ? f.bag.guns[f.bag.slot as 0 | 1 | 2] : null);
