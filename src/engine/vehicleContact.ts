import type { CollisionService } from '../core/contracts';

/** Circle centres along a body, measured forward from its centre. */
export interface BodyCircles { readonly radius: number; readonly offsets: readonly number[] }

/** Two to four circles that cover a length x width footprint. */
export function bodyCircles(length: number, width: number): BodyCircles {
  const count = Math.min(4, Math.max(2, Math.ceil(length / width)));
  // Long bodies get slightly wider circles so nothing slips between them.
  const radius = Math.max(width / 2, Math.min((length / count) * 0.51, width * 0.54));
  const span = length / 2 - radius;
  return { radius, offsets: Array.from({ length: count }, (_, i) => span * (1 - (2 * i) / (count - 1))) };
}

export interface Contact { x: number; z: number; nx: number; nz: number; depth: number; offset: number }

/** Tests a body made of circles against the static world. */
export class ContactProbe {
  private readonly push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
  readonly contact: Contact = { x: 0, z: 0, nx: 0, nz: 0, depth: 0, offset: 0 };
  /** Correction that frees the body, valid after a hit. */
  pushX = 0;
  pushZ = 0;

  constructor(private readonly collision: CollisionService, private readonly circles: BodyCircles, private readonly height: number) {}

  /** Deepest contact of a body centred at (x, z). The result stays valid until the next call. */
  test(x: number, y: number, z: number, sin: number, cos: number): boolean {
    const { radius, offsets } = this.circles, c = this.contact, p = this.push;
    c.depth = 0;
    for (let i = 0; i < offsets.length; i++) {
      const cx = x + sin * offsets[i], cz = z + cos * offsets[i];
      if (!this.collision.resolveCircle(cx, cz, y, radius, this.height, true, p) || p.depth <= c.depth) continue;
      c.depth = p.depth; c.nx = p.nx; c.nz = p.nz; c.offset = offsets[i];
      c.x = cx - p.nx * radius; c.z = cz - p.nz * radius;
      this.pushX = p.x - cx; this.pushZ = p.z - cz;
    }
    return c.depth > 0;
  }
}
