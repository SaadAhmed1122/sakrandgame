import { CLOCK } from './balance';

/** Left, right, bottom and top of an opening and how far it lies behind the front, in metres. */
export type Opening = readonly [number, number, number, number, number];

/** Shops with goods behind roller shutters. The workshop has none: one can walk in. From scripts/blender/buildings/shops.py. */
export const SHUTTERS: Readonly<Record<string, readonly Opening[]>> = {
  BLDG_Shop_01: [[-1.62, 1.62, 0.25, 2.65, 0.4]], BLDG_Shop_02: [[-1.64, 1.64, 0.25, 2.65, 0.4]], BLDG_Shop_04: [[-1.66, -0.08, 0.25, 2.6, 0.4], [0.28, 1.66, 0.25, 2.6, 0.4]],
  BLDG_Shop_05: [[-1.66, 1.66, 0.15, 2.85, 0.28]], BLDG_Shop_06: [[-1.64, 1.64, 0.25, 2.6, 0.4]], BLDG_Shop_07: [[-1.64, 0.1, 0.25, 2.6, 0.4]],
  BLDG_Shop_08: [[-1.66, -0.17, 0.25, 2.6, 0.4], [0.17, 1.66, 0.25, 2.6, 0.4]], BLDG_Shop_09: [[-1.7, 1.7, 0.25, 2.7, 0.1]], BLDG_Shop_10: [[-1.72, 0.78, 0.25, 2.6, 0.4]],
  BLDG_Shop_11: [[-1.88, 1.88, 1.25, 2.5, -0.09]],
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

/** One in so many invented shops stays closed all day, and as many leave the shutter half down against the heat. */
const REST = 9, HALF = 0.62;

/** A whole number that belongs to a place, so that all parts of the game agree about the shop that stands there. */
export const shopSeed = (x: number, y: number): number => Math.abs(Math.round(x * 10) * 7919 + Math.round(y * 10) * 104729) % 9973;

/** Is this shop closed today? Real shops never are: people come for them. */
export const restsToday = (seed: number, real: boolean): boolean => !real && seed % REST === 0;

/** How far the shutter of one shop is up, 0 to 1. */
export function shopOpen(seed: number, real: boolean, minutes: number): number {
  if (restsToday(seed, real)) return 0;
  return shutterOpen(seed, minutes) * (!real && seed % REST === 1 ? HALF : 1);
}

/** Share of all shops that are open at this time: light and colours of the shops far away. */
export function tradeAt(minutes: number): number {
  const up = (minutes - CLOCK.open + SPREAD) / SPREAD, down = (CLOCK.nightBazaarClose - minutes) / SPREAD;
  return Math.min(1, Math.max(0, Math.min(up, down)));
}
