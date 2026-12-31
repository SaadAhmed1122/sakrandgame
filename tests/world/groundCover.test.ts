import { describe, expect, it } from 'vitest';
import type { CityService, CollisionService } from '../../src/core/contracts';
import { COVER, COVER_STRIDE, GroundCover, PATCH } from '../../src/world/groundCover';

type City = Pick<CityService, 'surfaceAt' | 'groundHeight' | 'roadEdge'>;
type Walls = Pick<CollisionService, 'resolveCircle'>;
/** Open soil with a road for x < 0 and a wall for z < 0. */
const city: City = { surfaceAt: (x) => (x < 0 ? 'road' : 'dirt') as ReturnType<City['surfaceAt']>, groundHeight: () => 2, roadEdge: (x) => x };
const walls: Walls = { resolveCircle: (_x, z, _y, r) => z - r < 0 };

function all(cover: GroundCover, from = -3, to = 6): number[][] {
  const out: number[][] = [];
  for (let i = from; i < to; i++) for (let j = from; j < to; j++) {
    const p = cover.patch(i, j);
    for (let k = 0; k < p.length; k += COVER_STRIDE) out.push([...p.subarray(k, k + COVER_STRIDE)]);
  }
  return out;
}

describe('ground cover', () => {
  it('is the same every time', () => {
    expect(all(new GroundCover(city, walls, []))).toEqual(all(new GroundCover(city, walls, [])));
  });

  it('leaves only litter where people walk all day', () => {
    const lot = { x: 30, z: 30, hw: 20, hd: 20, yaw: 0, trodden: true }, rows = all(new GroundCover(city, walls, [lot])).filter(([x, , z]) => Math.abs(x! - 30) < 19 && Math.abs(z! - 30) < 19);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r[5]).toBe(COVER.litter);
  });

  it('stays off roads and out of walls', () => {
    const rows = all(new GroundCover(city, walls, []));
    expect(rows.length).toBeGreaterThan(50);
    for (const [x, y, z] of rows) { expect(x).toBeGreaterThanOrEqual(0); expect(z).toBeGreaterThanOrEqual(0); expect(y).toBe(2); }
  });

  it('keeps turned courtyards clean', () => {
    const lot = { x: 30, z: 30, hw: 14, hd: 6, yaw: Math.PI / 2 }, rows = all(new GroundCover(city, walls, [lot]));
    expect(rows.some(([x, , z]) => Math.abs(x! - 30) < 5.9 && Math.abs(z! - 30) < 13.9)).toBe(false);
    expect(rows.some(([x, , z]) => Math.abs(x! - 30) > 7 && Math.abs(x! - 30) < 14 && Math.abs(z! - 30) < 6)).toBe(true);
  });

  it('leaves most of the ground bare and grows more along roads and walls', () => {
    const rows = all(new GroundCover(city, walls, []), 0, 8), side = PATCH * 8, density = rows.length / (side * side);
    expect(density).toBeGreaterThan(0.03); expect(density).toBeLessThan(0.6);
    const verge = rows.filter(([x]) => x! < 2.4).length / (2.4 * side);
    expect(verge).toBeGreaterThan(density);
  });
});
