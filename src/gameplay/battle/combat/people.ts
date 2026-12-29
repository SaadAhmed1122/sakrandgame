import { HITBOX } from '../../../data/weapons';
import type { Fighter } from '../types';

const STRIDE = 4;

/** Finds the first fighter on a line. Sorted from west to east, so that a short line looks at few of them. */
export class People {
  who: Fighter | null = null;
  head = false;
  private readonly order: Fighter[] = [];
  /** x, z, feet, crouched. */
  private readonly at: Float64Array;
  private count = 0;

  constructor(private readonly fighters: readonly Fighter[]) { this.at = new Float64Array(Math.max(1, fighters.length) * STRIDE); }

  /** Reads all places again. Call after people moved. */
  update(): void {
    const { order, at } = this;
    let n = 0;
    for (const f of this.fighters) {
      if (f.mode !== 'ground') continue;
      const { x } = f.view.pose;
      let i = n++;
      for (; i > 0 && order[i - 1]!.view.pose.x > x; i--) order[i] = order[i - 1]!;
      order[i] = f;
    }
    this.count = n; order.length = n;
    for (let i = 0; i < n; i++) {
      const f = order[i]!, p = f.view.pose, o = i * STRIDE;
      at[o] = p.x; at[o + 1] = p.z; at[o + 2] = p.y; at[o + 3] = f.crouched ? 1 : 0;
    }
  }

  /** Share of the way 0..1 to the first fighter hit, or 2. Sets `who` and `head`. */
  hit(x: number, y: number, z: number, dx: number, dy: number, dz: number, except: Fighter | null): number {
    const { at, order } = this, r = HITBOX.radius, west = Math.min(x, x + dx) - r, east = Math.max(x, x + dx) + r, south = Math.min(z, z + dz) - r, north = Math.max(z, z + dz) + r;
    let best = 2;
    this.who = null; this.head = false;
    for (let i = this.first(west); i < this.count; i++) {
      const o = i * STRIDE, px = at[o]!, pz = at[o + 1]!;
      if (px > east) break;
      if (pz < south || pz > north || order[i] === except || order[i]!.mode !== 'ground') continue;
      const low = at[o + 3] === 1, feet = at[o + 2]!, rx = x - px, rz = z - pz;
      const body = cylinder(rx, y - feet, rz, dx, dy, dz, low ? HITBOX.crouchTop : HITBOX.top), head = sphere(rx, y - feet - (low ? HITBOX.crouchHeadUp : HITBOX.headUp), rz, dx, dy, dz);
      const t = Math.min(body, head);
      if (t >= best) continue;
      best = t; this.who = order[i]!; this.head = head < body;
    }
    return best;
  }

  private first(west: number): number {
    let lo = 0, hi = this.count;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.at[mid * STRIDE]! < west) lo = mid + 1; else hi = mid; }
    return lo;
  }
}

/** Entry into an upright cylinder on the ground, 0 when the line starts inside, 2 for a miss. */
function cylinder(x: number, y: number, z: number, dx: number, dy: number, dz: number, top: number): number {
  let near = 0, far = 1;
  const a = dx * dx + dz * dz, c = x * x + z * z - HITBOX.radius ** 2;
  if (a < 1e-12) { if (c > 0) return 2; } else {
    const b = x * dx + z * dz, d = b * b - a * c;
    if (d < 0) return 2;
    const s = Math.sqrt(d);
    near = Math.max(near, (-b - s) / a); far = Math.min(far, (-b + s) / a);
  }
  if (Math.abs(dy) < 1e-12) { if (y < 0 || y > top) return 2; } else {
    const t0 = -y / dy, t1 = (top - y) / dy;
    near = Math.max(near, Math.min(t0, t1)); far = Math.min(far, Math.max(t0, t1));
  }
  return near > far ? 2 : near;
}

function sphere(x: number, y: number, z: number, dx: number, dy: number, dz: number): number {
  const a = dx * dx + dy * dy + dz * dz, b = x * dx + y * dy + z * dz, c = x * x + y * y + z * z - HITBOX.headRadius ** 2;
  if (c <= 0) return 0;
  const d = b * b - a * c;
  if (d < 0 || b >= 0 || a < 1e-12) return 2;
  const t = (-b - Math.sqrt(d)) / a;
  return t > 1 ? 2 : t;
}
