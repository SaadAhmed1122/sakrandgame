import * as THREE from 'three';
import type { HouseData, YardWall } from '../core/contracts';
import { chance, entryWall, isLit, yardPieces } from '../world/houses';
import { openGate, streetSide, washing, yardSide } from './houseFronts';
import { looksOf, ROOF, ROOM_HEIGHT, roofThings, type Look } from './houseLooks';
import { Wall, shade, type Colour, type HouseSheet, type Material, type P3 } from './houseSheet';

const THICK = 0.14;
const TANKS: readonly Colour[] = [[0.03, 0.1, 0.3], [0.03, 0.03, 0.035], [0.55, 0.53, 0.48], [0.03, 0.1, 0.3]];
const EIGHT = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7] as const;

/** Triangles of a flat roof. */
export const flatRoof = (p: readonly (readonly [number, number])[]): number[] => THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), []).flat();

/** Ground plan with the walls moved inwards by d. Corners stay sharp. */
function inset(p: readonly (readonly [number, number])[], d: number): [number, number][] {
  return p.map((b, i) => {
    const a = p[(i + p.length - 1) % p.length]!, c = p[(i + 1) % p.length]!, l0 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l1 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const n0 = [-(b[1] - a[1]) / l0, (b[0] - a[0]) / l0], n1 = [-(c[1] - b[1]) / l1, (c[0] - b[0]) / l1], k = d / Math.max(0.35, 1 + n0[0]! * n1[0]! + n0[1]! * n1[1]!);
    return [b[0] + (n0[0]! + n1[0]!) * k, b[1] + (n0[1]! + n1[1]!) * k];
  });
}

/** Panels that look south and up, on two thin legs. */
function solarRow(s: HouseSheet, x: number, y: number, z: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const x0 = x + (i - n / 2) * 1.08, x1 = x0 + 1.02, low = z + 0.3, high = z + 1, p = (px: number, north: number, up: number): P3 => [px, up, -(y + north)];
    s.face([p(x0, -0.75, low), p(x1, -0.75, low), p(x1, 0.75, high), p(x0, 0.75, high)], [[0, 0], [1, 0], [1, 1.6], [0, 1.6]], [0, 0.906, 0.423], 'M_Plastic', [0.02, 0.035, 0.1]);
    s.face([p(x1, -0.75, low), p(x0, -0.75, low), p(x0, 0.75, high), p(x1, 0.75, high)], [[0, 0], [1, 0], [1, 1.6], [0, 1.6]], [0, -0.906, -0.423], 'M_Plastic', 0.4);
  }
  s.thin(() => { for (const u of [-n / 2, n / 2]) { const a = [x + u * 1.02 + 0.04, y + 0.7], b = [x + u * 1.02 - 0.04, y + 0.7]; new Wall(s, a, b).panel(0, 0.08, z, z + 0.98, 0, 'M_Metal', 0.5); new Wall(s, b, a).panel(0, 0.08, z, z + 0.98, 0, 'M_Metal', 0.5); } });
}

/** Pillars that stand ready for another floor: many houses are built one floor at a time. */
function pillars(s: HouseSheet, inner: readonly (readonly [number, number])[], top: number, index: number): void {
  const step = Math.max(1, Math.round(inner.length / 4)), high = 0.5 + 0.9 * chance(index, 36), b = 0.13;
  for (let i = 0; i < inner.length && i < step * 4; i += step) {
    const [x, y] = inner[i]!, p: [number, number][] = [[x - b, y - b], [x + b, y - b], [x + b, y + b], [x - b, y + b]];
    p.forEach((a, k) => new Wall(s, a, p[(k + 1) % 4]!).panel(0, 2 * b, top - ROOF, top + high, 0, 'M_Concrete', 0.75));
    s.face(p.map((q): P3 => [q[0], top + high, -q[1]]), p, [0, 1, 0], 'M_Concrete', 0.8);
    s.thin(() => { for (const [dx, dy] of [[-0.07, 0.07], [0.07, -0.07]] as const) { const a = [x + dx - 0.012, y + dy], c = [x + dx + 0.012, y + dy]; for (const w of [new Wall(s, a, c), new Wall(s, c, a)]) w.panel(0, 0.024, top + high, top + high + 0.45, 0, 'M_MetalRust', 0.5); } });
  }
}

/** The room over the stairs, a water tank, solar panels and washing. */
function onRoof(s: HouseSheet, h: HouseData, { m, c }: Look, index: number): void {
  const { room, tank, solar, line } = roofThings(h, index), z = h.h - ROOF, top = z + ROOM_HEIGHT;
  if (room) {
    room.forEach((a, i) => new Wall(s, a, room[(i + 1) % 4]!).panel(0, i % 2 ? 2.8 : 2.4, z, top, 0, m, c));
    s.face(room.map((q): P3 => [q[0], top, -q[1]]), room, [0, 1, 0], 'M_Roof', 0.8);
  }
  if (solar) solarRow(s, solar.x, solar.y, z, solar.n);
  if (line) { const w = new Wall(s, line[0], line[1]); washing(w, 0, w.length, z + 1.75, 0, index); s.thin(() => { for (const u of [0, w.length]) { w.panel(u - 0.03, u + 0.03, z, z + 1.85, 0.03, 'M_Metal', 0.4); w.back(u - 0.03, u + 0.03, z, z + 1.85, -0.03, 'M_Metal', 0.4); } }); }
  if (!tank) return;
  const colour = TANKS[Math.floor(chance(index, 24) * TANKS.length)]!, ring = Array.from({ length: 8 }, (_, i): [number, number] => [tank[0] + Math.cos((i * Math.PI) / 4) * 0.55, tank[1] + Math.sin((i * Math.PI) / 4) * 0.55]);
  ring.forEach((a, i) => new Wall(s, a, ring[(i + 1) % 8]!).panel(0, 0.42, z + 0.3, z + 1.5, 0, 'M_Plastic', colour));
  s.face(ring.map((q): P3 => [q[0], z + 1.5, -q[1]]), ring, [0, 1, 0], 'M_Plastic', colour, EIGHT);
}

/** A visible wall: damp and splashed at the ground, stained by rain under its upper edge. */
function skin(w: Wall, h: number, { m, c }: Look): void {
  const L = w.length;
  w.panel(0, L, 0, 0.9, 0, m, shade(c, 0.62), c); w.panel(0, L, 0.9, h - 0.8, 0, m, c); w.panel(0, L, h - 0.8, h, 0, m, c, shade(c, 0.6));
  w.panel(0, L, h - 0.13, h + 0.02, 0.05, 'M_Concrete', 0.85);
}

/** Walls, roof, parapet, doors and windows of one house. `index` is its place in city.json. */
export function addHouse(s: HouseSheet, h: HouseData, index: number): void {
  const { front, rear, dust } = looksOf(h, index), p = h.pts, inner = inset(p, THICK), roof = h.h - ROOF, entry = entryWall(h), lit = isLit(index);
  s.tint = h.tint;
  p.forEach((a, i) => {
    const face = h.face[i], b = p[(i + 1) % p.length]!, w = new Wall(s, a, b), L = w.length, look = face === '1' ? front : rear, seed = index + i * 7;
    s.light = face === '1' || face === '2' ? (lit ? 0.5 : 0.05) : 0;
    if (face === '1' || face === '2') skin(w, h.h, look); else if (face !== '3') w.panel(0, L, 0, h.h, 0, look.m, look.c);
    if (face === '1') streetSide(w, h, look.m, i === entry, lit, seed); else if (face === '2') yardSide(w, h, i === entry, seed);
    const q = inner[i]!, r = inner[(i + 1) % p.length]!, back = new Wall(s, r, q);
    s.face([[a[0], h.h, -a[1]], [b[0], h.h, -b[1]], [r[0], h.h, -r[1]], [q[0], h.h, -q[1]]], [[0, 0], [L, 0], [L, THICK], [0, THICK]], [0, 1, 0], 'M_Concrete', 0.85);
    back.panel(0, back.length, roof, h.h, 0, rear.m, 0.75);
  });
  s.light = 0;
  s.face(inner.map((q): P3 => [q[0], roof, -q[1]]), inner, [0, 1, 0], 'M_Roof', dust, flatRoof(inner));
  onRoof(s, h, rear, index);
  if (h.floors < 3 && h.style !== 4 && p.length < 9 && chance(index, 35) < 0.2) pillars(s, inner, h.h, index);
  s.simple(() => {
    p.forEach((a, i) => { if (h.face[i] !== '3') { const w = new Wall(s, a, p[(i + 1) % p.length]!); w.panel(0, w.length, 0, h.h, 0, 'M_Concrete'); } });
    s.face(p.map((q): P3 => [q[0], h.h, -q[1]]), p, [0, 1, 0], 'M_Roof', 1, flatRoof(p));
  });
}

/** What a yard wall is made of. */
export const yardLook = (seed: number): Material => (chance(seed, 50) < 0.6 ? 'M_Brick' : chance(seed, 51) < 0.7 ? 'M_Plaster' : 'M_Concrete');

/** Narrow end of a yard wall that stands free. */
function end(s: HouseSheet, a: P3, b: P3, h: number, m: Material): void { const w = new Wall(s, [a[0], -a[2]], [b[0], -b[2]]); w.panel(0, w.length, 0, h, 0, m, 0.75); }

/** Wall around a yard. Its metal gate stands open, so that people can walk in. */
export function addYard(s: HouseSheet, wall: YardWall, seed: number): void {
  const [x0, y0, x1, y1, h, gate, tint] = wall, w = new Wall(s, [x0, y0], [x1, y1]), m = yardLook(seed);
  s.tint = tint; s.light = 0.05;
  for (const [a, b] of yardPieces(wall)) {
    w.panel(a, b, 0, h, 0.1, m, 0.7, 1); w.back(a, b, 0, h, -0.1, m, 0.85); w.top(a, b, h, -0.12, 0.12, 'M_Concrete', 0.9);
    w.panel(a, b, h - 0.09, h, 0.13, 'M_Concrete', 0.9); end(s, w.point(a, 0, -0.1), w.point(a, 0, 0.1), h, m); end(s, w.point(b, 0, 0.1), w.point(b, 0, -0.1), h, m);
  }
  s.simple(() => { for (const [a, b] of yardPieces(wall)) { w.panel(a, b, 0, h, 0.1, m); w.back(a, b, 0, h, -0.1, m, 1); } });
  if (gate) openGate(w, gate, Math.max(h, 2.1), seed, m === 'M_Brick' ? m : 'M_Concrete');
}
