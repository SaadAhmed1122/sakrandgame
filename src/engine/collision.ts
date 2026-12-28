import type { CollisionService, StaticBox } from '../core/contracts';
import { buildGrid, type SpatialGrid } from './spatialGrid';

const CELL = 10;
/** Values per box: x, z, half width, half depth, cos yaw, sin yaw, bottom, top. */
const STRIDE = 8;
const MAX_PUSHES = 5;
const MAX_CANDIDATES = 256;
/** Lower obstacles are stepped onto (people) or driven over (vehicles) instead of blocking. */
export const STEP_PERSON = 0.35;
export const STEP_VEHICLE = 0.15;

type Push = Parameters<CollisionService['resolveCircle']>[6];

class BoxWorld implements CollisionService {
  private count = 0;
  private data = new Float64Array(1024 * STRIDE);
  private vehiclesOnly = new Uint8Array(1024);
  private stamp = new Uint32Array(0);
  private query = 0;
  private grid: SpatialGrid = buildGrid(0, new Float64Array(0), CELL);
  private dirty = false;
  private readonly near = new Int32Array(MAX_CANDIDATES);
  private hitDepth = 0;
  private hitX = 0;
  private hitZ = 0;

  addBox(b: StaticBox): void {
    if (![b.x, b.z, b.hw, b.hd, b.yaw, b.y0, b.y1].every(Number.isFinite) || b.hw <= 0 || b.hd <= 0 || b.y1 <= b.y0) {
      throw new Error(`Collision box is not valid: ${JSON.stringify(b)}`);
    }
    if (this.count === this.vehiclesOnly.length) this.grow();
    this.data.set([b.x, b.z, b.hw, b.hd, Math.cos(b.yaw), Math.sin(b.yaw), b.y0, b.y1], this.count * STRIDE);
    this.vehiclesOnly[this.count++] = b.vehiclesOnly ? 1 : 0;
    this.dirty = true;
  }

  /** Builds the hash. Adding a box later is allowed: the next query rebuilds. */
  finalize(): void {
    const bounds = new Float64Array(this.count * 4);
    const d = this.data;
    for (let i = 0; i < this.count; i++) {
      const o = i * STRIDE;
      const c = Math.abs(d[o + 4]), s = Math.abs(d[o + 5]);
      const ex = c * d[o + 2] + s * d[o + 3], ez = s * d[o + 2] + c * d[o + 3];
      bounds.set([d[o] - ex, d[o + 1] - ez, d[o] + ex, d[o + 1] + ez], i * 4);
    }
    this.grid = buildGrid(this.count, bounds, CELL);
    this.stamp = new Uint32Array(this.count);
    this.query = 0;
    this.dirty = false;
  }

  resolveCircle(x: number, z: number, y: number, radius: number, height: number, isVehicle: boolean, out: Push): boolean {
    const found = this.collect(x, z, radius * 2, y + (isVehicle ? STEP_VEHICLE : STEP_PERSON), y + height, isVehicle);
    let px = x, pz = z, deepest = 0, nx = 0, nz = 0;
    for (let pass = 0; pass < MAX_PUSHES; pass++) {
      if (!this.deepestHit(found, px, pz, radius)) break;
      px += this.hitX * this.hitDepth;
      pz += this.hitZ * this.hitDepth;
      if (this.hitDepth > deepest) { deepest = this.hitDepth; nx = this.hitX; nz = this.hitZ; }
    }
    // Between two walls the total push points out of the corner, which is the useful normal.
    const moved = Math.hypot(px - x, pz - z);
    if (moved > 1e-6 && moved >= deepest * 0.5) { nx = (px - x) / moved; nz = (pz - z) / moved; }
    out.x = px; out.z = pz; out.nx = nx; out.nz = nz; out.depth = deepest;
    return deepest > 0;
  }

  raycast(x: number, y: number, z: number, dx: number, dy: number, dz: number, maxDist: number): number {
    const length = Math.hypot(dx, dy, dz);
    if (length < 1e-9 || maxDist <= 0) return maxDist;
    if (this.dirty) this.finalize();
    return this.walkRay(x, y, z, dx / length, dy / length, dz / length, maxDist);
  }

  /** -Infinity when no box is underneath, so callers can use Math.max(ground, support). */
  supportHeight(x: number, z: number, y: number, maxStep: number): number {
    if (this.dirty) this.finalize();
    const g = this.grid, d = this.data;
    const cx = Math.floor((x - g.minX) / g.cell), cz = Math.floor((z - g.minZ) / g.cell);
    let best = -Infinity;
    if (cx < 0 || cz < 0 || cx >= g.cols || cz >= g.rows) return best;
    const c = cz * g.cols + cx;
    for (let k = g.start[c]; k < g.start[c + 1]; k++) {
      const i = g.items[k], o = i * STRIDE, top = d[o + 7];
      if (this.vehiclesOnly[i] || top <= best || top > y + maxStep) continue;
      const rx = x - d[o], rz = z - d[o + 1];
      if (Math.abs(rx * d[o + 4] - rz * d[o + 5]) <= d[o + 2] && Math.abs(rx * d[o + 5] + rz * d[o + 4]) <= d[o + 3]) best = top;
    }
    return best;
  }

  private grow(): void {
    const data = new Float64Array(this.data.length * 2);
    data.set(this.data);
    this.data = data;
    const flags = new Uint8Array(this.vehiclesOnly.length * 2);
    flags.set(this.vehiclesOnly);
    this.vehiclesOnly = flags;
  }

  private nextQuery(): number {
    if (this.query === 0xffffffff) { this.stamp.fill(0); this.query = 0; }
    return ++this.query;
  }

  /** Gathers boxes near the circle that overlap the height range (bottom, top). */
  private collect(x: number, z: number, reach: number, bottom: number, top: number, isVehicle: boolean): number {
    if (this.dirty) this.finalize();
    const g = this.grid, d = this.data, q = this.nextQuery();
    const x0 = Math.max(0, Math.floor((x - reach - g.minX) / g.cell)), x1 = Math.min(g.cols - 1, Math.floor((x + reach - g.minX) / g.cell));
    const z0 = Math.max(0, Math.floor((z - reach - g.minZ) / g.cell)), z1 = Math.min(g.rows - 1, Math.floor((z + reach - g.minZ) / g.cell));
    let found = 0;
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        const c = cz * g.cols + cx;
        for (let k = g.start[c]; k < g.start[c + 1]; k++) {
          const i = g.items[k], o = i * STRIDE;
          if (this.stamp[i] === q) continue;
          this.stamp[i] = q;
          if ((this.vehiclesOnly[i] && !isVehicle) || d[o + 7] <= bottom || d[o + 6] >= top) continue;
          const span = reach + d[o + 2] + d[o + 3];
          if (Math.abs(x - d[o]) > span || Math.abs(z - d[o + 1]) > span || found === MAX_CANDIDATES) continue;
          this.near[found++] = i;
        }
      }
    }
    return found;
  }

  /** Stores the deepest overlap in hitDepth, hitX, hitZ. */
  private deepestHit(found: number, x: number, z: number, radius: number): boolean {
    this.hitDepth = 1e-5;
    let hit = false;
    for (let k = 0; k < found; k++) if (this.overlap(this.near[k] * STRIDE, x, z, radius)) hit = true;
    return hit;
  }

  private overlap(o: number, x: number, z: number, radius: number): boolean {
    const d = this.data, c = d[o + 4], s = d[o + 5], hw = d[o + 2], hd = d[o + 3];
    const rx = x - d[o], rz = z - d[o + 1];
    const lx = rx * c - rz * s, lz = rx * s + rz * c;
    const gapX = Math.abs(lx) - hw, gapZ = Math.abs(lz) - hd;
    if (gapX >= radius || gapZ >= radius) return false;
    let nx = 0, nz = 0, depth: number;
    if (gapX <= 0 && gapZ <= 0) {
      // The centre is inside: leave through the nearest face.
      if (gapX > gapZ) { nx = lx < 0 ? -1 : 1; depth = radius - gapX; } else { nz = lz < 0 ? -1 : 1; depth = radius - gapZ; }
    } else {
      const ex = Math.max(gapX, 0), ez = Math.max(gapZ, 0), dist = Math.hypot(ex, ez);
      depth = radius - dist;
      nx = (lx < 0 ? -ex : ex) / dist;
      nz = (lz < 0 ? -ez : ez) / dist;
    }
    if (depth <= this.hitDepth) return false;
    this.hitDepth = depth;
    this.hitX = nx * c + nz * s;
    this.hitZ = -nx * s + nz * c;
    return true;
  }

  /** Steps through the grid cells under the ray, nearest first. */
  private walkRay(x: number, y: number, z: number, dx: number, dy: number, dz: number, maxDist: number): number {
    const g = this.grid, q = this.nextQuery();
    const endX = g.minX + g.cols * g.cell, endZ = g.minZ + g.rows * g.cell;
    const invX = dx === 0 ? Infinity : 1 / dx, invZ = dz === 0 ? Infinity : 1 / dz;
    let enter = 0, exit = maxDist;
    if (dx !== 0) { enter = Math.max(enter, Math.min((g.minX - x) * invX, (endX - x) * invX)); exit = Math.min(exit, Math.max((g.minX - x) * invX, (endX - x) * invX)); } else if (x < g.minX || x >= endX) return maxDist;
    if (dz !== 0) { enter = Math.max(enter, Math.min((g.minZ - z) * invZ, (endZ - z) * invZ)); exit = Math.min(exit, Math.max((g.minZ - z) * invZ, (endZ - z) * invZ)); } else if (z < g.minZ || z >= endZ) return maxDist;
    if (enter > exit) return maxDist;
    let cx = Math.min(g.cols - 1, Math.max(0, Math.floor((x + dx * enter - g.minX) / g.cell)));
    let cz = Math.min(g.rows - 1, Math.max(0, Math.floor((z + dz * enter - g.minZ) / g.cell)));
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    let tx = dx === 0 ? Infinity : (g.minX + (cx + (sx > 0 ? 1 : 0)) * g.cell - x) * invX;
    let tz = dz === 0 ? Infinity : (g.minZ + (cz + (sz > 0 ? 1 : 0)) * g.cell - z) * invZ;
    const stepX = Math.abs(g.cell * invX), stepZ = Math.abs(g.cell * invZ);
    let best = maxDist;
    while (cx >= 0 && cz >= 0 && cx < g.cols && cz < g.rows) {
      const c = cz * g.cols + cx;
      for (let k = g.start[c]; k < g.start[c + 1]; k++) {
        const i = g.items[k];
        if (this.stamp[i] === q) continue;
        this.stamp[i] = q;
        if (!this.vehiclesOnly[i]) best = Math.min(best, this.rayBox(i * STRIDE, x, y, z, dx, dy, dz));
      }
      const leave = Math.min(tx, tz);
      if (leave >= best) break;
      if (tx < tz) { cx += sx; tx += stepX; } else { cz += sz; tz += stepZ; }
    }
    return best;
  }

  /** Infinity on a miss. A ray that starts inside a box ignores it, so the camera does not collapse. */
  private rayBox(o: number, x: number, y: number, z: number, dx: number, dy: number, dz: number): number {
    const d = this.data, c = d[o + 4], s = d[o + 5], rx = x - d[o], rz = z - d[o + 1];
    let near = -Infinity, far = Infinity;
    for (let axis = 0; axis < 3; axis++) {
      const origin = axis === 0 ? rx * c - rz * s : axis === 1 ? rx * s + rz * c : y - (d[o + 6] + d[o + 7]) / 2;
      const dir = axis === 0 ? dx * c - dz * s : axis === 1 ? dx * s + dz * c : dy;
      const half = axis === 0 ? d[o + 2] : axis === 1 ? d[o + 3] : (d[o + 7] - d[o + 6]) / 2;
      if (Math.abs(dir) < 1e-12) {
        if (Math.abs(origin) > half) return Infinity;
        continue;
      }
      const t0 = (-half - origin) / dir, t1 = (half - origin) / dir;
      near = Math.max(near, Math.min(t0, t1));
      far = Math.min(far, Math.max(t0, t1));
    }
    return near > far || near < 0 ? Infinity : near;
  }
}

export const createCollision = (): CollisionService => new BoxWorld();
