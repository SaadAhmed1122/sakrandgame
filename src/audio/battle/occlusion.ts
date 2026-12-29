import type { CollisionService } from '../../core/contracts';
import type { Block, Ear } from './space';

/** Rays that may be cast between two calls of begin(). One look needs at most two. */
const RAYS = 4;
/** A look stays good for this long (s) and for small steps of either side (m). */
const FRESH = 0.4, NEAR = 1.5;
/** The body or wall at the source itself does not hide it. */
const SKIN = 0.6;
/** Sound finds its way over something that ends this much above the ear. */
const OVER = 2.5;
interface Look { at: number; x: number; y: number; z: number; ex: number; ez: number; block: Block }

/** Decides whether something stands between the listener and a sound. Remembers its answers, so that automatic fire costs one look. */
export class Occlusion {
  /** Since the last begin(), for tests. */ rays = 0;
  private now = 0; private turn = 0;
  private readonly looks: Look[] = Array.from({ length: 24 }, () => ({ at: -1e9, x: 0, y: 0, z: 0, ex: 0, ez: 0, block: 0 }));

  constructor(private readonly walls: CollisionService | null) {}

  begin(dt: number): void { this.now += dt; this.rays = 0; }

  /** Null when this frame has no rays left: ask again in the next one. */
  look(ear: Ear, x: number, y: number, z: number): Block | null {
    if (!this.walls) return 0;
    const d = Math.hypot(x - ear.x, y - ear.y, z - ear.z);
    if (d < 1.5) return 0;
    for (const l of this.looks) if (this.now - l.at < FRESH && Math.abs(l.x - x) + Math.abs(l.z - z) < NEAR && Math.abs(l.y - y) < NEAR && Math.abs(l.ex - ear.x) + Math.abs(l.ez - ear.z) < NEAR) return l.block;
    if (this.rays + 2 > RAYS) return null;
    const block: Block = this.open(ear, x, y, z, d, 0) ? 0 : this.open(ear, x, y, z, d, OVER) ? 1 : 2, l = this.looks[this.turn]!;
    this.turn = (this.turn + 1) % this.looks.length;
    l.at = this.now; l.x = x; l.y = y; l.z = z; l.ex = ear.x; l.ez = ear.z; l.block = block;
    return block;
  }

  private open(ear: Ear, x: number, y: number, z: number, d: number, up: number): boolean {
    this.rays++;
    return this.walls!.raycast(ear.x, ear.y + up, ear.z, x - ear.x, y - ear.y, z - ear.z, d) >= d - SKIN;
  }
}
