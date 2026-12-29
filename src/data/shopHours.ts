import { CLOCK } from './balance';

/** Shops that have goods behind a roller shutter: left, right, bottom and top of the opening and how far it lies behind the front, in metres. The workshop has none: one can walk in. From scripts/blender/buildings/shops.py. */
export const SHUTTERS: Readonly<Record<string, readonly [number, number, number, number, number]>> = {
  BLDG_Shop_02: [-1.64, 1.64, 0.25, 2.65, 0.4], BLDG_Shop_04: [0.28, 1.66, 0.25, 2.6, 0.4], BLDG_Shop_05: [-1.66, 1.66, 0.15, 2.85, 0.28],
  BLDG_Shop_08: [0.17, 1.66, 0.25, 2.6, 0.4], BLDG_Shop_09: [-1.7, 1.7, 0.25, 2.7, 0.1], BLDG_Shop_11: [-1.88, 1.88, 1.25, 2.5, -0.09],
};

/** Minutes of the day that one shutter needs to go up or down, and the longest wait after the first shop. */
const TAKES = 5;
export const SPREAD = 55;

/** How far the shutter of shop number `seed` is up: 0 closed, 1 open. Keepers come one after another, in the morning and at night. */
export function shutterOpen(seed: number, minutes: number): number {
  const late = ((seed * 37) % 100) / 100;
  const up = (minutes - (CLOCK.open - SPREAD + late * SPREAD)) / TAKES, down = (CLOCK.nightBazaarClose - late * SPREAD - minutes) / TAKES;
  const k = Math.min(1, Math.max(0, Math.min(up, down)));
  return k * k * (3 - 2 * k);
}
