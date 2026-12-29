import { clamp } from '../../../core/contracts';
import { NAV } from '../../../data/battleBots';
import { LOOT } from '../../../data/lootTable';
import { BODY } from '../../../data/weapons';
import type { Arena } from '../types';
import { Heap } from './heap';

/** What a square of the ground is: not looked at yet, free, solid, low enough to climb, or a canal that one can wade through. */
export const FREE = 1, WALL = 2, LOW = 3, WATER = 4;
/** Most corners of a way that are kept. */
export const CORNERS = 24;
export interface Way { readonly at: Float64Array; count: number; /** False when it ends short of the goal. */ whole: boolean }
export const newWay = (): Way => ({ at: new Float64Array(CORNERS * 2), count: 0, whole: false });

const step = { x: 0, z: 0 };
const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
const W = NAV.window, DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], SQRT2 = Math.SQRT2;

/** The ground of the match in small squares. A square is looked at when somebody first needs it, so starting costs nothing. */
export class WalkGrid {
  private readonly n: number; private readonly x0: number; private readonly z0: number;
  private readonly cells: Uint8Array;
  private readonly cost = new Float32Array(W * W); private readonly from = new Int32Array(W * W); private readonly mark = new Uint32Array(W * W); private readonly shut = new Uint32Array(W * W);
  private readonly heap = new Heap(NAV.open * 8); private readonly trail = new Int32Array(W * W);
  private run = 0;

  constructor(private readonly a: Arena) {
    const half = a.area.r + NAV.margin;
    this.n = Math.ceil((half * 2) / NAV.cell); this.x0 = a.area.x - half; this.z0 = a.area.z - half;
    this.cells = new Uint8Array(this.n * this.n);
  }

  kind(x: number, z: number): number { return this.cell(Math.floor((x - this.x0) / NAV.cell), Math.floor((z - this.z0) / NAV.cell)); }

  /** Something stands here that nobody saw before. */
  block(x: number, z: number): void {
    const i = Math.floor((x - this.x0) / NAV.cell), j = Math.floor((z - this.z0) / NAV.cell);
    if (i >= 0 && j >= 0 && i < this.n && j < this.n) this.cells[j * this.n + i] = WALL;
  }

  /** Walls next to this place, 0..8. */
  shelter(x: number, z: number): number {
    let n = 0;
    for (let k = 0; k < 8; k++) if (this.kind(x + DX[k] * NAV.cell, z + DZ[k] * NAV.cell) === WALL) n++;
    return n;
  }

  /** A person can walk straight from one point to the other. */
  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const dx = bx - ax, dz = bz - az, n = Math.ceil(Math.hypot(dx, dz) / (NAV.cell * 0.5));
    if (this.kind(ax, az) !== FREE) return false;
    for (let i = 1; i <= n; i++) if (this.kind(ax + (dx * i) / n, az + (dz * i) / n) !== FREE) return false;
    return true;
  }

  /** The nearest free square to a point. */
  nearFree(x: number, z: number, out: { x: number; z: number }): boolean {
    const i = Math.floor((x - this.x0) / NAV.cell), j = Math.floor((z - this.z0) / NAV.cell);
    for (let r = 0; r <= 14; r++) for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v += Math.abs(u) === r ? 1 : Math.max(1, 2 * r)) {
      if (this.cell(i + u, j + v) !== FREE) continue;
      out.x = this.x0 + (i + u + 0.5) * NAV.cell; out.z = this.z0 + (j + v + 0.5) * NAV.cell;
      return true;
    }
    return false;
  }

  /** Way around houses between points at most half a window apart. When there is none it leads as near as it gets. */
  find(ax: number, az: number, bx: number, bz: number, out: Way): void {
    // Whoever leans on a wall stands in its square: first to the free one beside it.
    const leans = this.kind(ax, az) !== FREE && this.beside(ax, az);
    this.route(leans ? step.x : ax, leans ? step.z : az, bx, bz, out);
    if (!leans || out.count === CORNERS) return;
    out.at.copyWithin(2, 0, out.count * 2);
    out.at[0] = step.x; out.at[1] = step.z; out.count++;
  }

  /** The closest free square around a point, into `step`. */
  private beside(x: number, z: number): boolean {
    let best = Infinity;
    const i = Math.floor((x - this.x0) / NAV.cell), j = Math.floor((z - this.z0) / NAV.cell);
    for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) {
      const cx = this.x0 + (i + u + 0.5) * NAV.cell, cz = this.z0 + (j + v + 0.5) * NAV.cell, d = Math.hypot(cx - x, cz - z);
      if (d < best && this.cell(i + u, j + v) === FREE && this.slips(x, z, cx, cz)) { best = d; step.x = cx; step.z = cz; }
    }
    return best < Infinity;
  }

  /** A body fits through all the way, measured exactly and not by squares. */
  private slips(ax: number, az: number, bx: number, bz: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25), y = this.a.city.groundHeight(ax, az, 0);
    for (let i = 1; i <= n; i++) if (this.a.collision.resolveCircle(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, y, BODY.radius - 0.02, BODY.height, false, push)) return false;
    return true;
  }

  private route(ax: number, az: number, bx: number, bz: number, out: Way): void {
    const { cell } = NAV, half = W / 2 - 2, i0 = Math.floor((ax - this.x0) / cell), j0 = Math.floor((az - this.z0) / cell);
    const gi = clamp(Math.floor((bx - this.x0) / cell), i0 - half, i0 + half), gj = clamp(Math.floor((bz - this.z0) / cell), j0 - half, j0 + half);
    // The window lies around the middle of the way.
    const ox = Math.floor((i0 + gi) / 2) - W / 2, oz = Math.floor((j0 + gj) / 2) - W / 2, start = (j0 - oz) * W + i0 - ox, goal = (gj - oz) * W + gi - ox;
    const end = this.search(start, goal, ox, oz);
    out.whole = end === goal;
    this.straighten(ax, az, start, end, ox, oz, out);
    if (out.whole && out.count && this.kind(bx, bz) === FREE) { out.at[out.count * 2 - 2] = bx; out.at[out.count * 2 - 1] = bz; }
  }

  private cell(i: number, j: number): number {
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return WALL;
    const k = j * this.n + i;
    return this.cells[k] || (this.cells[k] = this.examine(this.x0 + (i + 0.5) * NAV.cell, this.z0 + (j + 0.5) * NAV.cell));
  }

  private examine(x: number, z: number): number {
    const { a } = this, y = a.city.groundHeight(x, z, 0);
    if (a.closed(x, z, NAV.yard)) return WALL;
    if (!a.collision.resolveCircle(x, z, y, NAV.body, BODY.height, false, push)) return a.city.isWater(x, z) ? WATER : FREE;
    const top = a.collision.supportHeight(x, z, y, LOOT.climb - 0.1);
    return top > y + BODY.stepUp && !a.collision.resolveCircle(x, z, top, NAV.body, BODY.height, false, push) ? LOW : WALL;
  }

  private search(start: number, goal: number, ox: number, oz: number): number {
    const { cost, from, mark, shut, heap } = this, run = ++this.run, gx = goal % W, gz = Math.floor(goal / W);
    heap.size = 0;
    mark[start] = run; cost[start] = 0; from[start] = -1;
    heap.push(start, 0);
    let best = start, nearest = Infinity;
    for (let open = 0; heap.size && open < NAV.open;) {
      const k = heap.pop();
      if (shut[k] === run) continue;
      shut[k] = run; open++;
      if (k === goal) return k;
      const x = k % W, z = Math.floor(k / W), far = octile(x - gx, z - gz), kind = this.cell(ox + x, oz + z);
      if (far < nearest && kind === FREE) { nearest = far; best = k; }
      for (let d = 0; d < 8; d++) {
        const nx = x + DX[d], nz = z + DZ[d], n = nz * W + nx;
        if (nx < 0 || nz < 0 || nx >= W || nz >= W || shut[n] === run) continue;
        const to = this.cell(ox + nx, oz + nz);
        if (to === WALL || (d > 3 && (to !== FREE || this.cell(ox + nx, oz + z) !== FREE || this.cell(ox + x, oz + nz) !== FREE))) continue;
        const enters = to !== kind && to !== FREE, c = cost[k] + (d > 3 ? SQRT2 : to === WATER ? NAV.wade : 1) + (enters ? (to === LOW ? NAV.climb : NAV.shore) / NAV.cell : 0);
        if (mark[n] === run && cost[n] <= c) continue;
        mark[n] = run; cost[n] = c; from[n] = k;
        heap.push(n, c + octile(nx - gx, nz - gz) * 1.05);
      }
    }
    return best;
  }

  /** Keeps only the corners. Before and after a climb every square is kept. */
  private straighten(ax: number, az: number, start: number, end: number, ox: number, oz: number, out: Way): void {
    const { trail } = this, wx = (k: number): number => this.x0 + (ox + (k % W) + 0.5) * NAV.cell, wz = (k: number): number => this.z0 + (oz + Math.floor(k / W) + 0.5) * NAV.cell;
    let n = 0;
    for (let k = end; k !== start && k >= 0; k = this.from[k]) trail[n++] = k;
    let x = ax, z = az;
    out.count = 0;
    for (let i = n - 1; i >= 0 && out.count < CORNERS;) {
      let far = i;
      for (let step = 16; step >= 1; step >>= 1) while (far - step >= 0 && i - far + step < 70 && this.clear(x, z, wx(trail[far - step]), wz(trail[far - step]))) far -= step;
      x = wx(trail[far]); z = wz(trail[far]);
      out.at[out.count * 2] = x; out.at[out.count * 2 + 1] = z; out.count++;
      i = far - 1;
    }
  }
}

const octile = (x: number, z: number): number => { const u = Math.abs(x), v = Math.abs(z); return u > v ? u + (SQRT2 - 1) * v : v + (SQRT2 - 1) * u; };
