import type { InstanceRow } from '../../../core/contracts';
import { degToYaw } from '../../../core/contracts';
import { LOOT } from '../../../data/lootTable';
import type { Arena } from '../types';

const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
export interface Spot { x: number; y: number; z: number }

/** Height a person stands at who comes from about y: the ground or a low box. */
export function footing(a: Arena, x: number, z: number, y: number): number {
  return Math.max(a.city.groundHeight(x, z, y), a.collision.supportHeight(x, z, y, 0.35));
}

/** Nothing solid within half a metre, and room for a person above. */
export function isClear(a: Arena, x: number, y: number, z: number): boolean {
  return !a.collision.resolveCircle(x, z, y, LOOT.clearRadius, LOOT.clearHeight, false, push);
}

/** Free ground where a thing may lie at the start, or null. */
export function groundSpot(a: Arena, x: number, z: number): Spot | null {
  const { area, city } = a, g = LOOT.waterGap;
  if (Math.hypot(x - area.x, z - area.z) > area.r || a.closed(x, z, LOOT.closedMargin)) return null;
  if (city.isWater(x, z) || city.isWater(x + g, z) || city.isWater(x - g, z) || city.isWater(x, z + g) || city.isWater(x, z - g)) return null;
  const y = footing(a, x, z, 0);
  if (!isClear(a, x, y, z)) return null;
  const road = a.roads.nearestOnRoad(x, z, 0), width = road.edge?.width ?? 0;
  return road.dist < Math.max(LOOT.roadMin, width * LOOT.roadShare) ? null : { x, y, z };
}

/** A straight way at knee height to the nearest road: the spot is in no closed gap between houses. */
export function seesRoad(a: Arena, s: Spot): boolean {
  const r = a.roads.nearestOnRoad(s.x, s.z, 0);
  return r.dist < 40 && isOpen(a, s.x, s.y + 0.6, s.z, r.x, r.y + 0.6, r.z);
}

export function isOpen(a: Arena, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, d = Math.hypot(dx, dy, dz);
  return d < 0.05 || a.collision.raycast(x0, y0, z0, dx, dy, dz, d) >= d - 0.02;
}

/** World position of a point of an asset: right of its middle, and in front of its front line. */
export function beside([x, y, rot, scale]: InstanceRow, right: number, front: number): { x: number; z: number } {
  const yaw = degToYaw(rot), c = Math.cos(yaw), s = Math.sin(yaw), lx = right * scale, lz = front * scale;
  return { x: x + lx * c + lz * s, z: -y - lx * s + lz * c };
}

const topAt = (a: Arena, x: number, z: number): number => Math.max(0, a.collision.supportHeight(x, z, 60, 0));

/** A flat piece of roof at this point, or null. */
export function roofSpot(a: Arena, x: number, z: number): Spot | null {
  const { area } = a, y = topAt(a, x, z), r = 0.6;
  if (y < 1.7 || y > 11 || Math.hypot(x - area.x, z - area.z) > area.r || a.closed(x, z, LOOT.closedMargin)) return null;
  if ([topAt(a, x + r, z), topAt(a, x - r, z), topAt(a, x, z + r), topAt(a, x, z - r)].some((h) => Math.abs(h - y) > 0.05)) return null;
  return isClear(a, x, y, z) ? { x, y, z } : null;
}

const SIDE = 30, STEP = 0.8;
const heights = new Float64Array(SIDE * SIDE);
const seen = new Uint8Array(SIDE * SIDE);
const queue = new Int32Array(SIDE * SIDE);

/** Can somebody on the ground nearby climb here, no edge higher than LOOT.climb? Spreads from the roof downwards, over 24 by 24 m. */
export function canClimbTo(a: Arena, s: Spot): boolean {
  const x0 = s.x - (SIDE / 2) * STEP, z0 = s.z - (SIDE / 2) * STEP;
  heights.fill(-1); seen.fill(0);
  const at = (i: number): number => {
    if (heights[i]! < 0) heights[i] = topAt(a, x0 + (i % SIDE) * STEP, z0 + Math.floor(i / SIDE) * STEP);
    return heights[i]!;
  };
  let head = 0, tail = 0;
  const first = (SIDE / 2) * SIDE + SIDE / 2;
  queue[tail++] = first; seen[first] = 1;
  while (head < tail) {
    const i = queue[head++]!, h = at(i), cx = i % SIDE, cz = Math.floor(i / SIDE);
    if (h < 0.3 && seesRoad(a, { x: x0 + cx * STEP, y: 0, z: z0 + cz * STEP })) return true;
    for (let k = 0; k < 4; k++) {
      const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0), nz = cz + (k === 2 ? 1 : k === 3 ? -1 : 0), n = nz * SIDE + nx;
      if (nx < 0 || nz < 0 || nx >= SIDE || nz >= SIDE || seen[n] || h - at(n) > LOOT.climb) continue;
      seen[n] = 1; queue[tail++] = n;
    }
  }
  return false;
}
