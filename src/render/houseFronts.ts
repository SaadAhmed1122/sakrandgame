import type { HouseData } from '../core/contracts';
import { GATE, chance, doorOf } from '../world/houses';
import { Wall, shade, type Colour, type Material } from './houseSheet';

export const STOREY = 3.2;
/** Enamel paint of gates and doors, linear. */
const PAINT: readonly Colour[] = [[0.03, 0.16, 0.08], [0.03, 0.12, 0.28], [0.24, 0.035, 0.025], [0.2, 0.1, 0.045], [0.5, 0.42, 0.28], [0.03, 0.2, 0.22], [0.045, 0.045, 0.05], [0.26, 0.15, 0.05]];
const TILES: readonly Material[] = ['M_TileBlueWhite', 'M_TileNavy', 'M_TileRed'];
/** Washing and bedding, linear. */
const CLOTH: readonly Colour[] = [[0.55, 0.05, 0.06], [0.05, 0.18, 0.42], [0.75, 0.7, 0.62], [0.68, 0.32, 0.05], [0.05, 0.32, 0.2], [0.42, 0.08, 0.32], [0.7, 0.55, 0.12]];
const pick = <T>(list: readonly T[], r: number): T => list[Math.min(list.length - 1, Math.floor(r * list.length))]!;

/** Metal door or gate between two posts, under a slab of concrete, with a step in front of it. `posts`: what they are made of. */
export function door(w: Wall, at: number, width: number, height: number, seed: number, posts: Material, lamp = false): void {
  const c = pick(PAINT, chance(seed, 1)), l = at - width / 2, r = at + width / 2, top = height + 0.18, wide = width > 1.8, p = wide ? 0.34 : 0.2;
  w.panel(l, r, 0.06, top, 0.02, 'M_Metal', shade(c, 0.8), shade(c, 1.15));
  const ribs = wide ? 6 : 3;
  w.sheet.thin(() => {
    for (let i = 1; i < ribs; i++) w.panel(l + (i * width) / ribs - 0.025, l + (i * width) / ribs + 0.025, 0.06, top, 0.04, 'M_Metal', shade(c, i * 2 === ribs ? 0.35 : 1.6));
    for (const v of [0.5, height * 0.55, height - 0.1]) w.panel(l, r, v, v + 0.07, 0.045, 'M_Metal', shade(c, 1.5));
    w.block(l - 0.05, r + 0.05, 0, wide ? 0.06 : 0.14, wide ? 0.5 : 0.36, 'M_Concrete', 0.75);
  });
  w.post(l - p, l, 0, top, 0.16, posts, 1); w.post(r, r + p, 0, top, 0.16, posts, 1);
  if (wide && chance(seed, 8) < 0.4) { const t = pick(TILES, chance(seed, 9)); w.panel(l - p + 0.03, l - 0.03, 0.5, top - 0.15, 0.17, t); w.panel(r + 0.03, r + p - 0.03, 0.5, top - 0.15, 0.17, t); }
  w.block(l - p - 0.08, r + p + 0.08, top, top + 0.13, 0.52, 'M_Concrete', 0.9, true);
  if (lamp) w.block(at - 0.07, at + 0.07, top + 0.3, top + 0.42, 0.14, 'M_Emissive', [1, 0.9, 0.7]);
}

/** Way into a yard: a sill, posts, a slab over them, and both wings of the gate turned inwards against the yard. */
export function openGate(w: Wall, at: number, height: number, seed: number, posts: Material): void {
  const c = pick(PAINT, chance(seed, 1)), l = at - GATE / 2, r = at + GATE / 2, top = height + 0.2, leaf = GATE / 2 - 0.05;
  for (const [u0, u1] of [[l - 0.3, l], [r, r + 0.3]] as const) { w.post(u0, u1, 0, top, 0.18, posts, 1); w.back(u0, u1, 0, top, -0.18, posts, 0.85); }
  for (const [u, inner] of [[l - 0.3, false], [r, true]] as const) { // the sides of the posts that one sees when walking through
    const a = w.point(inner ? u : u + 0.3, 0, 0.18), b = w.point(inner ? u : u + 0.3, 0, -0.18), side = inner ? new Wall(w.sheet, [b[0], -b[2]], [a[0], -a[2]]) : new Wall(w.sheet, [a[0], -a[2]], [b[0], -b[2]]);
    side.panel(0, 0.36, 0, top, 0, posts, 0.9);
  }
  w.block(l, r, 0, 0.13, 0.16, 'M_Concrete', 0.8); w.back(l, r, 0, 0.13, -0.16, 'M_Concrete', 0.7); w.top(l, r, 0.13, -0.16, 0, 'M_Concrete', 0.8);
  if (chance(seed, 8) < 0.35) { const t = pick(TILES, chance(seed, 9)); w.panel(l - 0.27, l - 0.03, 0.5, top - 0.15, 0.19, t); w.panel(r + 0.03, r + 0.27, 0.5, top - 0.15, 0.19, t); }
  w.block(l - 0.4, r + 0.4, top, top + 0.14, 0.34, 'M_Concrete', 0.9, true); w.back(l - 0.4, r + 0.4, top, top + 0.14, 0, 'M_Concrete', 0.8);
  for (const [u, lean] of [[l, -0.35], [r, 0.35]] as const) {
    const a = w.point(u, 0, -0.18), b = w.point(u + lean, 0, -0.18 - leaf), wing = new Wall(w.sheet, [a[0], -a[2]], [b[0], -b[2]]);
    wing.panel(0, wing.length, 0.08, height, 0, 'M_Metal', shade(c, 0.8), shade(c, 1.15)); wing.back(0, wing.length, 0.08, height, 0, 'M_Metal', shade(c, 0.9));
    w.sheet.thin(() => { for (const v of [0.5, height * 0.55, height - 0.1]) { wing.panel(0, wing.length, v, v + 0.07, 0.02, 'M_Metal', shade(c, 1.5)); wing.back(0, wing.length, v, v + 0.07, -0.02, 'M_Metal', shade(c, 1.5)); } });
  }
}

/** Window with a frame, bars and a sun shade. The glass is darker at the top, as if it lay deep in the wall. */
export function pane(w: Wall, at: number, foot: number, shaded: boolean, seed: number): void {
  const half = chance(seed, 5) < 0.5 ? 0.48 : 0.62, l = at - half, r = at + half, top = foot + 1.2, wood = pick(PAINT, chance(seed, 12));
  w.panel(l - 0.09, r + 0.09, foot - 0.07, top + 0.08, 0.015, 'M_Concrete', 1.05);
  w.panel(l, r, foot, top, 0.03, 'M_Glass', 1.1, 0.25);
  if (chance(seed, 13) < 0.55) { // one wing of the shutters is closed
    w.panel(l, at, foot, top, 0.045, 'M_Wood', shade(wood, 1.4), shade(wood, 0.8));
  }
  if (shaded) w.block(l - 0.22, r + 0.22, top + 0.14, top + 0.23, 0.46, 'M_Concrete', 0.95, true);
  w.sheet.thin(() => {
    for (const u of [-1, -0.5, 0, 0.5, 1]) w.panel(at + u * half - 0.016, at + u * half + 0.016, foot, top, 0.055, 'M_Metal', shade(wood, 0.7));
    w.panel(l, r, foot + 0.56, foot + 0.6, 0.055, 'M_Metal', shade(wood, 0.7));
    if (!shaded) w.block(l - 0.12, r + 0.12, foot - 0.14, foot - 0.07, 0.1, 'M_Concrete', 0.95);
  });
}

/** Small opening under the ceiling: dark, with a pale frame. */
export function vent(w: Wall, at: number, top: number): void {
  w.panel(at - 0.36, at + 0.36, top - 0.42, top, 0.015, 'M_Concrete', 1.05); w.panel(at - 0.28, at + 0.28, top - 0.35, top - 0.07, 0.03, 'M_Dark', 0.6);
}

/** Washing that hangs in front of a wall or on a line: from `l` to `r`, with its upper edge at `top`. Seen from both sides. */
export function washing(w: Wall, l: number, r: number, top: number, d: number, seed: number): void {
  for (let u = l + 0.1, i = 0; u < r - 0.5 && i < 6; i++) {
    const wide = 0.45 + 0.5 * chance(seed, 70 + i), long = 0.6 + 0.45 * chance(seed, 80 + i), c = pick(CLOTH, chance(seed, 90 + i)), v = Math.min(r - 0.05, u + wide);
    if (chance(seed, 100 + i) < 0.75) { w.panel(u, v, top - long, top, d + 0.015, 'M_Fabric', shade(c, 0.85), c); w.back(u, v, top - long, top, d - 0.015, 'M_Fabric', shade(c, 0.8)); }
    u = v + 0.06 + 0.25 * chance(seed, 110 + i);
  }
}

/** Slab with a railing of bars along the upper floor. */
function balcony(w: Wall, l: number, r: number, foot: number, seed: number): void {
  const c = pick(PAINT, chance(seed, 14)), d = 0.85;
  w.block(l, r, foot - 0.12, foot + 0.02, d, 'M_Concrete', 0.95, true);
  for (const v of [0.12, 0.5, 0.95]) w.panel(l, r, foot + v, foot + v + 0.045, d - 0.05, 'M_Metal', c);
  const n = Math.max(2, Math.round((r - l) / 0.24));
  if (chance(seed, 28) < 0.45) washing(w, l + (r - l) * 0.3 * chance(seed, 29), r, foot + 1, d - 0.02, seed);
  w.sheet.thin(() => { for (let i = 0; i <= n; i++) { const u = l + ((r - l) * i) / n; w.panel(u - 0.014, u + 0.014, foot, foot + 0.98, d - 0.055, 'M_Metal', shade(c, 0.85)); } });
}

/** Meter box, water pipe, outdoor unit of an air conditioner: what hangs on every wall in town. */
function fittings(w: Wall, h: HouseData, seed: number): void {
  const L = w.length;
  if (chance(seed, 15) < 0.6) w.block(0.35, 0.62, 1.45, 1.85, 0.13, 'M_Metal', 0.3);
  if (chance(seed, 16) < 0.55) w.block(L - 0.3, L - 0.21, 0.1, h.h - 0.4, 0.09, 'M_Plastic', chance(seed, 26) < 0.5 ? [0.16, 0.1, 0.07] : 0.2);
  if (h.floors > 1 && L > 4 && chance(seed, 17) < 0.4) { w.block(L - 1.5, L - 0.7, STOREY + 1.9, STOREY + 2.45, 0.32, 'M_Plastic', 0.6, true); w.panel(L - 1.42, L - 1, STOREY + 1.96, STOREY + 2.4, 0.33, 'M_Dark', 0.7); }
}

/** Doors, windows and everything else on a wall along the street; `entry`: the way in is here. */
export function streetSide(w: Wall, h: HouseData, wall: Material, entry: boolean, lamp: boolean, seed: number): void {
  const L = w.length, { at, width } = doorOf(L, seed), tint = w.sheet.tint;
  if (chance(seed, 4) < 0.65) { // the lower part of many walls is painted against splashing water
    w.sheet.tint = (tint + 13 + Math.floor(chance(seed, 6) * 9)) % 60;
    w.panel(0, L, 0, 0.95, 0.012, chance(seed, 18) < 0.6 ? 'M_PaintTint' : 'M_Concrete', 0.5, 0.85); w.sheet.tint = tint;
  }
  const open = entry && L > 1.7;
  if (open) door(w, at, width, width > 2 ? 2.35 : 2.1, seed, wall === 'M_PaintTint' ? 'M_Concrete' : 'M_Brick', lamp);
  if (h.h < 3.2) return;
  w.sheet.thin(() => fittings(w, h, seed));
  const n = Math.floor((L - 0.5) / 2.7), hang = h.floors > 1 && L > 4.2 && chance(seed, 19) < 0.5;
  if (hang) balcony(w, 0.25, L - 0.25, STOREY, seed);
  for (let f = 0; f < h.floors; f++) for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) * L) / n;
    if (f === 0 && open && Math.abs(u - at) < width / 2 + 1) continue;
    const luck = chance(seed + f, 60 + i);
    if (luck < 0.62) pane(w, u, f * STOREY + 1.1, chance(seed, 7) < 0.7, seed + f); else if (luck < 0.9) vent(w, u, f * STOREY + 2.85);
  }
  if (!hang) for (let f = 1; f < h.floors; f++) w.block(0, L, f * STOREY - 0.06, f * STOREY + 0.1, 0.07, 'M_Concrete', 0.95);
}

/** Fewer and plainer openings than along the street. */
export function yardSide(w: Wall, h: HouseData, entry: boolean, seed: number): void {
  if (entry && w.length > 1.9) door(w, w.length / 2, 1, 2.05, seed, 'M_Concrete');
  if (h.h < 3.2) return;
  const n = Math.floor(w.length / 3.6);
  for (let f = 0; f < h.floors; f++) for (let i = 0; i < n; i++) {
    const luck = chance(seed + f, 40 + i), u = ((i + 0.5) * w.length) / n;
    if (entry && f === 0) continue;
    if (luck < 0.3) pane(w, u, f * STOREY + 1.2, false, seed + f); else if (luck < 0.75) vent(w, u, f * STOREY + 2.85);
  }
}
