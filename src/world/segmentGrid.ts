/** Spatial hash of 2D segments in world space (x, z). Queries do not allocate. */
export interface Hit { index: number; dist: number; t: number; x: number; z: number }

const CELL = 48;

export class SegmentGrid {
  private readonly cells = new Map<number, number[]>();
  private readonly ax: number[] = []; private readonly az: number[] = [];
  private readonly bx: number[] = []; private readonly bz: number[] = [];
  private readonly pad: number;
  private readonly best: Hit = { index: -1, dist: Infinity, t: 0, x: 0, z: 0 };

  /** pad: queries are only guaranteed to find segments within this distance. */
  constructor(pad: number) { this.pad = pad; }

  get count(): number { return this.ax.length; }

  add(ax: number, az: number, bx: number, bz: number): number {
    const i = this.ax.length;
    this.ax.push(ax); this.az.push(az); this.bx.push(bx); this.bz.push(bz);
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL * 0.5)));
    const r = Math.ceil(this.pad / CELL);
    const seen = new Set<number>();
    for (let k = 0; k <= n; k++) {
      const cx = Math.floor((ax + ((bx - ax) * k) / n) / CELL), cz = Math.floor((az + ((bz - az) * k) / n) / CELL);
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) seen.add(key(cx + dx, cz + dz));
    }
    for (const c of seen) { const list = this.cells.get(c); if (list) list.push(i); else this.cells.set(c, [i]); }
    return i;
  }

  /** Nearest segment; the returned object is reused. Filter returns false to skip a segment. With `half`, the half width of every segment, the nearest edge counts and `dist` is negative inside. */
  nearest(x: number, z: number, accept?: (index: number, t: number) => boolean, half?: readonly number[]): Hit {
    const h = this.best;
    h.index = -1; h.dist = Infinity;
    const list = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return h;
    for (const i of list) {
      const ax = this.ax[i]!, az = this.az[i]!, dx = this.bx[i]! - ax, dz = this.bz[i]! - az;
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2));
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz) - (half ? half[i]! : 0);
      if (d < h.dist && (!accept || accept(i, t))) { h.index = i; h.dist = d; h.t = t; h.x = px; h.z = pz; }
    }
    return h;
  }

  yaw(i: number): number { return Math.atan2(this.bx[i]! - this.ax[i]!, this.bz[i]! - this.az[i]!); }
}

const key = (x: number, z: number): number => (x + 4096) * 8192 + (z + 4096);
