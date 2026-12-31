import type { CityService, CollisionService } from '../core/contracts';

/** What lies or grows on open ground. */
export const COVER = { grass: 0, weed: 1, stone: 2, litter: 3 } as const;
/** Numbers per plant or stone in a patch: x, y, z, yaw, size, kind. */
export const COVER_STRIDE = 6;
/** Edge length of one patch in metres, and the distance between places where something may grow. */
export const PATCH = 12;
const STEP = 0.8;

/** A place that keeps its own floor clean, for instance the courtyard of a mosque: centre, half sizes, turn. */
export interface Lot { x: number; z: number; hw: number; hd: number; yaw: number; /** Feet keep plants away, but nobody sweeps: only litter stays. */ trodden?: boolean }

/** Decides what covers the ground, always the same for the same place. No Three.js: runs in tests. */
export class GroundCover {
  private readonly made = new Map<number, Float32Array>();
  private readonly lots = new Map<number, Lot[]>();
  private readonly push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };

  constructor(private readonly city: Pick<CityService, 'surfaceAt' | 'groundHeight' | 'roadEdge'>, private readonly walls: Pick<CollisionService, 'resolveCircle'>, lots: readonly Lot[]) {
    for (const l of lots) {
      const r = Math.hypot(l.hw, l.hd);
      for (let i = Math.floor((l.x - r) / PATCH); i <= Math.floor((l.x + r) / PATCH); i++) for (let j = Math.floor((l.z - r) / PATCH); j <= Math.floor((l.z + r) / PATCH); j++) {
        const k = key(i, j), list = this.lots.get(k);
        if (list) list.push(l); else this.lots.set(k, [l]);
      }
    }
  }

  /** The patch with these numbers. Patches are kept, so only new ground costs time. */
  patch(i: number, j: number): Float32Array {
    const k = key(i, j), hit = this.made.get(k);
    if (hit) return hit;
    if (this.made.size > 900) this.made.clear();
    const out: number[] = [];
    for (let a = 0; a < PATCH / STEP; a++) for (let b = 0; b < PATCH / STEP; b++) this.grow(i * PATCH + a * STEP, j * PATCH + b * STEP, out);
    const row = Float32Array.from(out);
    this.made.set(k, row);
    return row;
  }

  private grow(gx: number, gz: number, out: number[]): void {
    const luck = hash(gx, gz), x = gx + hash(gz, gx) * STEP, z = gz + hash(gx + 0.5, gz) * STEP;
    if (luck > 0.8 || this.city.surfaceAt(x, z) !== 'dirt') return; // 0.8: no place is ever completely covered
    const lot = this.lotAt(x, z);
    if (lot && !lot.trodden) return;
    const y = this.city.groundHeight(x, z);
    if (this.walls.resolveCircle(x, z, y + 0.1, 0.16, 1, false, this.push)) return;
    const edge = this.city.roadEdge(x, z), wall = this.walls.resolveCircle(x, z, y + 0.1, 0.7, 1, false, this.push);
    const verge = edge > 0.15 && edge < 2.4, lush = patchy(x / 5, z / 5) * 0.55 + patchy(x / 23, z / 23) * 0.45;
    // Feet and wheels keep the middle of open ground bare; dust, water and seeds gather at walls and along roads.
    const chance = Math.max(0, lush - 0.5) * (verge || wall ? 3.2 : 2) + (wall ? 0.32 : 0) + (verge ? 0.12 : 0) + 0.02;
    if (luck > chance) return;
    const what = hash(gx + 0.3, gz + 0.7), r = hash(gx + 0.9, gz + 0.2), near = wall || verge;
    const kind = what < (lot ? 0.3 : near ? 0.09 : 0.012) ? COVER.litter : what < 0.3 ? COVER.stone : patchy(x / 8 + 40, z / 8) + what * 0.3 < 0.52 ? COVER.weed : COVER.grass;
    if (lot && kind !== COVER.litter) return;
    const size = kind === COVER.litter ? 0.7 + r * 0.6 : kind === COVER.stone ? 0.35 + r * r * 1.1 : 0.4 + r * r * 0.95 + Math.max(0, lush - 0.55) * 1.1;
    out.push(x, y, z, r * 57, size, kind);
  }

  private lotAt(x: number, z: number): Lot | null {
    for (const l of this.lots.get(key(Math.floor(x / PATCH), Math.floor(z / PATCH))) ?? []) {
      const c = Math.cos(l.yaw), s = Math.sin(l.yaw), dx = x - l.x, dz = z - l.z;
      if (Math.abs(dx * c - dz * s) < l.hw && Math.abs(dx * s + dz * c) < l.hd) return l;
    }
    return null;
  }
}

const key = (i: number, j: number): number => (i + 4096) * 8192 + (j + 4096);
const hash = (a: number, b: number): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Soft patches, 0 to 1. */
function patchy(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), u = ease(x - i), v = ease(z - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
const ease = (t: number): number => t * t * (3 - 2 * t);
