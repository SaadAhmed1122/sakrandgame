import type { HouseData } from '../core/contracts';
import { chance, solidParts, type SolidPart } from '../world/houses';
import type { Material } from './houseSheet';

/** What a house is made of. The same near the player and far away, so nobody sees the change. */

type Rgb = readonly [number, number, number];
export interface Look { m: Material; c: Rgb }
const grey = (k: number): Rgb => [k, k, k];
/** Order as in scripts/data/house_block.py: bare brick, pale brick, plaster, paint, concrete. */
const STYLES: readonly Look[] = [{ m: 'M_Brick', c: grey(1) }, { m: 'M_BrickOchre', c: [0.62, 0.55, 0.62] }, { m: 'M_Plaster', c: grey(0.92) }, { m: 'M_PaintTint', c: grey(0.95) }, { m: 'M_Concrete', c: grey(0.92) }];
/** Metres from the upper edge of the walls down to the roof. */
export const ROOF = 0.5;

export interface Looks { front: Look; rear: Look; /** Colour of the dust on the roof. */ dust: Rgb }

/** `index` is the place of the house in city.json. */
export function looksOf(h: HouseData, index: number): Looks {
  const burnt = 0.72 + 0.34 * chance(index, 33), brick: Look = { m: 'M_Brick', c: [burnt, burnt * (0.86 + 0.16 * chance(index, 34)), burnt * 0.92] }; // every kiln has its own red
  const front = h.style === 0 ? brick : STYLES[h.style] ?? brick, soot = 0.6 + 0.4 * chance(index, 32);
  // Money goes into the front: behind it bricks often stay bare.
  return { front, rear: h.style > 1 && h.style < 4 && chance(index, 31) < 0.45 ? brick : front, dust: [soot, soot * 0.96, soot * 0.88] };
}

export interface RoofThings {
  /** Corners of the room over the stairs. */
  room: [number, number][] | null;
  /** Middle of a water tank. */
  tank: [number, number] | null;
  /** Middle of a row of solar panels, and how many. */
  solar: { x: number; y: number; n: number } | null;
  /** Both ends of a washing line. */
  line: [[number, number], [number, number]] | null;
}
export const ROOM_HEIGHT = 2.35;

export function roofThings(h: HouseData, index: number): RoofThings {
  const [x, y, hw, hd, t] = solidParts(h.pts).reduce((a: SolidPart, b) => (b[2] * b[3] > a[2] * a[3] ? b : a)), c = Math.cos(t), n = Math.sin(t);
  const at = (u: number, v: number): [number, number] => [x + u * c - v * n, y + u * n + v * c], sx = chance(index, 21) < 0.5 ? 1 : -1, sy = chance(index, 22) < 0.5 ? 1 : -1;
  const cx = (hw - 1.5) * sx, cy = (hd - 1.6) * sy;
  return {
    room: hw > 2.6 && hd > 2.6 && chance(index, 20) < 0.45 ? [at(cx - 1.2, cy - 1.4), at(cx + 1.2, cy - 1.4), at(cx + 1.2, cy + 1.4), at(cx - 1.2, cy + 1.4)] : null,
    tank: hw >= 1.6 && hd >= 1.6 && chance(index, 23) <= 0.4 ? at(-(hw - 1) * sx, (hd - 1) * sy) : null,
    solar: hw > 2.8 && hd > 2.8 && chance(index, 25) < 0.24 ? { x: at(-(hw - 2.1) * sx, 0)[0], y: at(0, -(hd - 2.1) * sy)[1], n: chance(index, 26) < 0.5 ? 2 : 3 } : null,
    line: hw > 2.4 && hd > 2 && chance(index, 27) < 0.28 ? [at(-hw + 0.8, 0), at(hw - 0.8, 0)] : null,
  };
}

/** Average colour of the wall pictures with the base colour of their material, linear: measured from game/assets/textures. */
const MEAN: Partial<Record<Material, Rgb>> = { M_Brick: [0.41, 0.243, 0.113], M_BrickOchre: [0.47, 0.263, 0.041], M_Plaster: [0.6, 0.504, 0.357], M_PaintTint: [0.66, 0.607, 0.51], M_Concrete: [0.354, 0.311, 0.24] };
const ROOF_MEAN: Rgb = [0.38, 0.308, 0.202];
/** wallTint() in shaders.ts. */
const PAINT: readonly Rgb[] = [[0.71, 0.6, 0.42], [0.51, 0.32, 0.16], [0.26, 0.48, 0.45], [0.64, 0.45, 0.34], [0.83, 0.75, 0.57], [0.39, 0.48, 0.3], [0.71, 0.54, 0.23], [0.34, 0.45, 0.57], [0.6, 0.3, 0.19], [0.79, 0.67, 0.48], [0.07, 0.27, 0.32], [0.57, 0.51, 0.42]];

/** Colour of a wall without its picture. */
export function farColour({ m, c }: Look, tint: number): Rgb {
  const mean = MEAN[m] ?? grey(0.5), paint = PAINT[(tint * 5 + 1) % PAINT.length]!;
  const by = (k: 0 | 1 | 2): number => mean[k] * c[k] * (m === 'M_PaintTint' ? paint[k] : m === 'M_Plaster' ? 0.5 + paint[k] * 0.625 : 1);
  return [by(0), by(1), by(2)];
}
export const farRoof = (dust: Rgb): Rgb => [ROOF_MEAN[0] * dust[0], ROOF_MEAN[1] * dust[1], ROOF_MEAN[2] * dust[2]];
