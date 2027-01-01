import type { CityJson, HouseData, PackedHouses, YardWall } from '../core/contracts';

/** Reading houses from the map, and what is decided once per house: solid parts, door, lamps. No Three.js. */

/** Numbers before the corners of a house, and faces in one number with two bits each: pack() in scripts/data/outlines.py. */
const HEAD = 5, PER = 24;

/** The houses of the map. Each one is unpacked when it is asked for: there are too many to keep them all as objects on a phone. */
export class HouseList {
  readonly length: number;
  private readonly data: readonly number[];
  private readonly start: Uint32Array;

  constructor({ count, data }: PackedHouses) {
    this.length = count; this.data = data; this.start = new Uint32Array(count);
    let k = 0;
    for (let i = 0; i < count; i++) { this.start[i] = k; const n = data[k]!; k += HEAD + (n - 1) * 2 + Math.ceil(n / PER); }
    if (k !== data.length) throw new Error(`The houses of the map are damaged: ${k} numbers expected, ${data.length} found`);
  }

  /** First corner, metres east and north. */
  x(i: number): number { return this.data[this.start[i]! + 3]! / 100; }
  y(i: number): number { return this.data[this.start[i]! + 4]! / 100; }

  at(i: number): HouseData {
    const { data } = this; let k = this.start[i]!;
    const n = data[k]!, h = data[k + 1]! / 10, look = data[k + 2]!, pts: [number, number][] = [];
    let x = data[k + 3]!, y = data[k + 4]!, face = '';
    pts.push([x / 100, y / 100]); k += HEAD;
    for (let c = 1; c < n; c++, k += 2) { x += data[k]!; y += data[k + 1]!; pts.push([x / 100, y / 100]); }
    for (let c = 0; c < n; c++) face += Math.floor(data[k + Math.floor(c / PER)]! / 4 ** (c % PER)) % 4;
    return { pts, face, h, floors: look >> 9, style: (look >> 6) & 7, tint: look & 63 };
  }

  *[Symbol.iterator](): Generator<HouseData> { for (let i = 0; i < this.length; i++) yield this.at(i); }
}

const lists = new WeakMap<CityJson, HouseList>();
export function housesOf(json: CityJson): HouseList {
  let list = lists.get(json);
  if (!list) lists.set(json, (list = new HouseList(json.houses ?? { count: 0, data: [] })));
  return list;
}

/** A solid part of a house: middle, half width, half depth, turn in radians. Metres east and north. */
export type SolidPart = readonly [x: number, y: number, hw: number, hd: number, turn: number];
/** Corners this close count as one, width of the steps along a slanted wall, and slant that needs no steps: as in scripts/data/outlines.py. */
const JOIN = 0.2, SLANT = 1, FLAT = 0.2;

/** Where an upright line cuts an outline, from below: height and slope. */
function crossings(c: readonly (readonly [number, number])[], x: number): [number, number][] {
  const out: [number, number][] = [];
  c.forEach(([x0, y0], i) => { const [x1, y1] = c[(i + 1) % c.length]!; if (x0 > x !== x1 > x) { const s = (y1 - y0) / (x1 - x0); out.push([y0 + (x - x0) * s, s]); } });
  return out.sort((a, b) => a[0] - b[0]);
}

/** Boxes that together cover an outline, turned along its longest wall. The same as collision() in scripts/data/outlines.py, which keeps the ways between houses wide enough for them. */
export function solidParts(pts: readonly (readonly [number, number])[]): SolidPart[] {
  let long = 0, t = 0;
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > long) { long = d; t = Math.atan2(b[1] - a[1], b[0] - a[0]); } });
  const cos = Math.cos(t), sin = Math.sin(t), flat = pts.map(([x, y]): [number, number] => [x * cos + y * sin, y * cos - x * sin]);
  const xs: number[] = [], sorted = flat.map((p) => p[0]).sort((a, b) => a - b);
  for (const x of sorted) if (!xs.length || x - xs[xs.length - 1]! > JOIN) xs.push(x);
  xs[xs.length - 1] = sorted[sorted.length - 1]!;
  const slabs: [number, number, number, number][] = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const x0 = xs[i]!, x1 = xs[i + 1]!, steep = Math.max(0, ...crossings(flat, (x0 + x1) / 2).map((q) => Math.abs(q[1]))) * (x1 - x0), steps = steep < FLAT ? 1 : Math.ceil((x1 - x0) / SLANT);
    for (let k = 0; k < steps; k++) {
      const u0 = x0 + ((x1 - x0) * k) / steps, u1 = x0 + ((x1 - x0) * (k + 1)) / steps, v = crossings(flat, (u0 + u1) / 2);
      for (let j = 0; j + 1 < v.length; j += 2) {
        const v0 = v[j]![0], v1 = v[j + 1]![0], last = slabs.find((r) => Math.abs(r[1] - u0) < 0.01 && Math.abs(r[2] - v0) < 0.12 && Math.abs(r[3] - v1) < 0.12);
        if (last) last[1] = u1; else if (v1 - v0 > 0.15) slabs.push([u0, u1, v0, v1]);
      }
    }
  }
  return slabs.map(([u0, u1, v0, v1]): SolidPart => { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; return [u * cos - v * sin, u * sin + v * cos, (u1 - u0) / 2, (v1 - v0) / 2, t]; });
}

/** Repeatable chance between 0 and 1. */
export const chance = (seed: number, n: number): number => { const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };

const length = (h: HouseData, i: number): number => { const a = h.pts[i]!, b = h.pts[(i + 1) % h.pts.length]!; return Math.hypot(b[0] - a[0], b[1] - a[1]); };

/** The wall with the way in: the longest one along the street, otherwise along a yard. -1: none is free. */
export function entryWall(h: HouseData): number {
  for (const face of ['1', '2']) {
    let best = -1;
    for (let i = 0; i < h.pts.length; i++) if (h.face[i] === face && (best < 0 || length(h, i) > length(h, best))) best = i;
    if (best >= 0) return best;
  }
  return -1;
}

/** Width of the open gate in a yard wall. */
export const GATE = 2.5;

/** Solid pieces of a yard wall, metres along it. */
export function yardPieces([x0, y0, x1, y1, , gate]: YardWall): [number, number][] {
  const L = Math.hypot(x1 - x0, y1 - y0);
  return gate ? [[0, gate - GATE / 2], [gate + GATE / 2, L]] : [[0, L]];
}

/** Somebody is at home after dark, and a bulb burns over the door. */
export const isLit = (index: number): boolean => chance(index, 30) < 0.4;

/** Door of a house: how far along its wall, and how wide. */
export function doorOf(wall: number, seed: number): { at: number; width: number } {
  const width = wall > 5.5 && chance(seed, 2) < 0.6 ? 2.5 : Math.min(1.1, wall - 0.6);
  return { width, at: wall < 4 ? wall / 2 : 0.7 + width / 2 + chance(seed, 3) * (wall - 1.4 - width) };
}

/** Bulbs over doors along the street: place, and the direction the wall looks, in world space. */
export function doorLamps(houses: HouseList): { x: number; z: number; nx: number; nz: number }[] {
  const out: { x: number; z: number; nx: number; nz: number }[] = [];
  for (let k = 0; k < houses.length; k++) {
    if (!isLit(k)) continue;
    const h = houses.at(k), i = entryWall(h);
    if (i < 0 || h.face[i] !== '1') continue;
    const a = h.pts[i]!, b = h.pts[(i + 1) % h.pts.length]!, L = length(h, i), ex = (b[0] - a[0]) / L, ey = (b[1] - a[1]) / L, { at } = doorOf(L, k + i * 7);
    out.push({ x: a[0] + ex * at, z: -(a[1] + ey * at), nx: ey, nz: ex });
  }
  return out;
}
