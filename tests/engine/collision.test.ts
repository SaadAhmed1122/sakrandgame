import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { addCityColliders, type ColliderTable } from '../../src/world/colliders';
import { loadCity } from './helpers';
import type { CollisionService, StaticBox } from '../../src/core/contracts';
import { createCollision } from '../../src/engine/collision';
import { createRng } from '../../src/engine/rng';

const box = (over: Partial<StaticBox> = {}): StaticBox => ({ x: 0, z: 0, hw: 5, hd: 2, yaw: 0, y0: 0, y1: 4, vehiclesOnly: false, ...over });
const world = (...boxes: StaticBox[]): CollisionService => {
  const c = createCollision();
  for (const b of boxes) c.addBox(b);
  c.finalize();
  return c;
};
const out = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };

/** Distance from a point to a box outline, negative inside: an independent check. */
function gap(b: StaticBox, x: number, z: number): number {
  const rx = x - b.x, rz = z - b.z;
  const dx = Math.abs(rx * Math.cos(b.yaw) - rz * Math.sin(b.yaw)) - b.hw, dz = Math.abs(rx * Math.sin(b.yaw) + rz * Math.cos(b.yaw)) - b.hd;
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0);
}

describe('resolveCircle', () => {
  it('leaves free circles alone', () => {
    expect(world(box()).resolveCircle(0, 3, 0, 0.5, 1.8, false, out)).toBe(false);
    expect(out).toEqual({ x: 0, z: 3, nx: 0, nz: 0, depth: 0 });
    expect(createCollision().resolveCircle(0, 0, 0, 1, 1, true, out)).toBe(false);
  });

  it('pushes out of a face, a corner and the inside', () => {
    const c = world(box());
    expect(c.resolveCircle(1, 2.3, 0, 0.5, 1.8, false, out)).toBe(true);
    expect(out.x).toBeCloseTo(1); expect(out.z).toBeCloseTo(2.5); expect(out.nz).toBeCloseTo(1); expect(out.depth).toBeCloseTo(0.2);
    c.resolveCircle(5.2, 2.2, 0, 0.5, 1.8, false, out);
    expect(out.nx).toBeCloseTo(Math.SQRT1_2); expect(out.nz).toBeCloseTo(Math.SQRT1_2);
    expect(Math.hypot(out.x - 5, out.z - 2)).toBeCloseTo(0.5);
    c.resolveCircle(0, 1.5, 0, 0.5, 1.8, false, out);
    expect(out.z).toBeCloseTo(2.5);
  });

  it('respects rotation: local x is (cos yaw, -sin yaw)', () => {
    const c = world(box({ yaw: Math.PI / 6 }));
    const alongX = Math.cos(Math.PI / 6), alongZ = -Math.sin(Math.PI / 6);
    expect(c.resolveCircle(alongX * 4.8, alongZ * 4.8, 0, 0.3, 1.8, false, out)).toBe(true);
    expect(c.resolveCircle(alongX * 4.8, -alongZ * 4.8, 0, 0.3, 1.8, false, out)).toBe(false);
  });

  it('slides smoothly along a row of flush shops', () => {
    const c = world(...Array.from({ length: 12 }, (_, i) => box({ x: i * 4, hw: 2, hd: 3.5, z: -3.5 })));
    let x = 0, z = 0.4;
    for (let i = 0; i < 400; i++) {
      c.resolveCircle(x + 0.1, z - 0.05, 0, 0.4, 1.8, false, out);
      expect(out.x - x).toBeCloseTo(0.1, 4);
      expect(out.z).toBeCloseTo(0.4, 4);
      ({ x, z } = out);
    }
  });

  it('frees a circle from an inner corner', () => {
    const a = box({ x: 0, z: -1, hw: 10, hd: 1 }), b = box({ x: -1, z: 0, hw: 1, hd: 10 });
    world(a, b).resolveCircle(0.2, 0.3, 0, 0.5, 1.8, false, out);
    expect(out.x).toBeCloseTo(0.5, 3); expect(out.z).toBeCloseTo(0.5, 3);
    expect(out.nx).toBeGreaterThan(0.5); expect(out.nz).toBeGreaterThan(0.4);
  });

  it('filters by height and by vehicle', () => {
    const c = world(box({ y0: 3, y1: 5 }), box({ x: 30, y1: 0.12 }), box({ x: 60, vehiclesOnly: true }));
    expect(c.resolveCircle(0, 0, 0, 0.5, 1.8, false, out)).toBe(false);
    expect(c.resolveCircle(0, 0, 2, 0.5, 1.8, false, out)).toBe(true);
    expect(c.resolveCircle(30, 0, 0, 0.5, 1.8, true, out)).toBe(false);
    expect(c.resolveCircle(60, 0, 0, 0.5, 1.8, false, out)).toBe(false);
    expect(c.resolveCircle(60, 0, 0, 0.5, 1.8, true, out)).toBe(true);
  });

  it('accepts boxes added after finalize and rejects bad ones', () => {
    const c = world(box());
    c.addBox(box({ x: 500, z: 500 }));
    expect(c.resolveCircle(500, 500, 0, 0.5, 1.8, false, out)).toBe(true);
    expect(() => c.addBox(box({ hw: Number.NaN }))).toThrow();
    expect(() => c.addBox(box({ y1: 0 }))).toThrow();
  });
});

describe('raycast and support', () => {
  it('hits faces from any side, passes over and misses', () => {
    const c = world(box({ x: 50, yaw: 0.3 }), box({ x: 25, vehiclesOnly: true }));
    const hit = c.raycast(0, 1, 0, 1, 0, 0, 200);
    expect(hit).toBeGreaterThan(44); expect(hit).toBeLessThan(45.5);
    expect(c.raycast(0, 6, 0, 1, 0, 0, 200)).toBe(200);
    expect(c.raycast(0, 1, 0, 0, 0, 1, 200)).toBe(200);
    expect(c.raycast(0, 1, 0, 10, 0, 0, 30)).toBe(30);
    expect(c.raycast(50, 20, 0, 0, -1, 0, 100)).toBeCloseTo(16);
    expect(c.raycast(50, 1, 0, 1, 0, 0, 100)).toBe(100);
  });

  it('finds the highest top within reach', () => {
    const c = world(box({ y1: 0.4 }), box({ y1: 3, hw: 1 }));
    expect(c.supportHeight(0, 0, 0, 0.5)).toBe(0.4);
    expect(c.supportHeight(0, 0, 3, 0.5)).toBe(3);
    expect(c.supportHeight(9, 0, 0, 0.5)).toBe(-Infinity);
  });

  it('agrees with brute force among 110,000 boxes', () => {
    const rng = createRng(5);
    const boxes = Array.from({ length: 110_000 }, () => box({ x: rng() * 7900 - 3780, z: rng() * 7700 - 4080, hw: 2 + rng() * 4, hd: 2 + rng() * 4, yaw: rng() * 6.3 }));
    const c = world(...boxes);
    for (let i = 0; i < 300; i++) {
      const b = boxes[Math.floor(rng() * boxes.length)];
      const x = b.x + rng() * 8 - 4, z = b.z + rng() * 8 - 4;
      const close = boxes.filter((o) => Math.abs(o.x - x) < 72 && Math.abs(o.z - z) < 72);
      expect(c.resolveCircle(x, z, 0, 1, 1.5, true, out)).toBe(close.some((o) => gap(o, x, z) < 1 - 1e-4));
      const angle = rng() * 6.3, dx = Math.sin(angle), dz = Math.cos(angle), t = c.raycast(x, 1, z, dx, 0, dz, 60);
      const outside = close.filter((o) => gap(o, x, z) > 0);
      for (let s = 0; s < t - 0.02; s += 0.5) expect(Math.min(...outside.map((o) => gap(o, x + dx * s, z + dz * s)))).toBeGreaterThan(-0.02);
      if (t < 60) expect(Math.min(...outside.map((o) => Math.abs(gap(o, x + dx * t, z + dz * t))))).toBeLessThan(1e-6);
    }
  });

  it('stays fast in the real town with its authored colliders', () => {
    const root = new URL('../../scripts/blender/', import.meta.url);
    const table: ColliderTable = Object.assign({}, ...readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('colliders.json')).map((f) => JSON.parse(readFileSync(new URL(f, root), 'utf8')) as ColliderTable));
    const city = loadCity(), c = createCollision(), rng = createRng(2);
    const built = performance.now();
    const boxes = addCityColliders(city, table, c);
    const build = performance.now() - built;
    // Beside real shop fronts, where the hash is fullest.
    const shops = Object.entries(city.instances).filter(([id]) => id.startsWith('BLDG_Shop')).flatMap(([, rows]) => rows);
    const points = Array.from({ length: 2000 }, () => {
      const s = shops[Math.floor(rng() * shops.length)], angle = (s[2] * Math.PI) / 180, a = rng() * 6.3;
      return { x: s[0] + Math.sin(angle) * 1.2, z: -s[1] + Math.cos(angle) * 1.2, dx: Math.sin(a), dz: Math.cos(a) };
    });
    const time = (fn: (p: (typeof points)[number]) => void): number => {
      for (const p of points) fn(p);
      const start = performance.now();
      for (let i = 0; i < 50; i++) for (const p of points) fn(p);
      return ((performance.now() - start) * 1000) / (50 * points.length);
    };
    const ray = time((p) => void c.raycast(p.x, 1.5, p.z, p.dx, 0, p.dz, 120));
    const circle = time((p) => void c.resolveCircle(p.x, p.z, 0, 1.2, 1.5, true, out));
    console.info(`[measure] town: ${boxes} boxes built in ${build.toFixed(0)} ms, 120 m ray ${ray.toFixed(2)} us, circle ${circle.toFixed(2)} us`);
    expect(boxes).toBeGreaterThan(20_000);
    expect(ray).toBeLessThan(20);
    expect(circle).toBeLessThan(10);
  });
});
