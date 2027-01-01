import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CityJson, StaticBox } from '../../src/core/contracts';
import { createCity } from '../../src/world/cityData';
import { addCityColliders } from '../../src/world/colliders';
import { doorLamps, entryWall, housesOf, solidParts, yardPieces } from '../../src/world/houses';

const json = JSON.parse(readFileSync('game/data/city.json', 'utf8')) as CityJson;
const list = housesOf(json), houses = [...list], yards = json.yards ?? [], city = createCity(json);
const area = (p: [number, number][]): number => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const inside = (p: [number, number][], x: number, y: number): boolean => p.reduce((c, a, i) => { const b = p[(i + 1) % p.length]!; return (a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0] ? !c : c; }, false);

describe('houses with real outlines', () => {
  it('fill the whole town', () => {
    expect(houses.length).toBeGreaterThan(15000);
    for (const h of houses) {
      expect(area(h.pts), 'corners run counter-clockwise').toBeGreaterThan(0.8);
      expect(h.face).toMatch(new RegExp(`^[0-3]{${h.pts.length}}$`));
      expect(h.h).toBeGreaterThan(2); expect(h.h).toBeLessThan(12);
      expect(h.floors).toBeGreaterThan(0); expect(h.floors).toBeLessThan(4); expect(h.style).toBeLessThan(5); expect(h.tint).toBeLessThan(60);
    }
    for (const i of [0, 5000, houses.length - 1]) { expect(list.x(i)).toBe(houses[i]!.pts[0]![0]); expect(list.y(i)).toBe(houses[i]!.pts[0]![1]); }
  });

  it('stay off every road', () => {
    for (const h of houses) for (const [i, a] of h.pts.entries()) {
      const b = h.pts[(i + 1) % h.pts.length]!, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      for (let k = 0; k < n; k++) expect(city.roadEdge(a[0] + ((b[0] - a[0]) * k) / n, -(a[1] + ((b[1] - a[1]) * k) / n))).toBeGreaterThan(0.3);
    }
    for (const w of yards) expect(city.roadEdge((w[0] + w[2]) / 2, -(w[1] + w[3]) / 2)).toBeGreaterThan(0.2);
  });

  it('leave shops, their fronts and landmarks alone', () => {
    for (const [name, rows] of Object.entries(json.instances)) {
      if (!/^(BLDG|LANDMARK)_/.test(name)) continue;
      for (const [x, y, rot] of rows) {
        const a = (rot * Math.PI) / 180;
        for (const d of [-0.6, 0.6, 3]) { const px = x - Math.sin(a) * d, py = y + Math.cos(a) * d; for (const h of houses) if (Math.abs(h.pts[0]![0] - px) < 60 && inside(h.pts, px, py)) expect.fail(`${name} at ${x}, ${y} is walled in`); }
      }
    }
    for (const s of json.shops) expect(houses.some((h) => inside(h.pts, s.x, s.y)), s.id).toBe(false);
  });

  it('are as solid as they look', () => {
    const boxes: StaticBox[] = [], out = { addBox: (b: StaticBox) => { boxes.push(b); }, finalize: () => undefined } as unknown as Parameters<typeof addCityColliders>[2];
    addCityColliders({ ...json, instances: {}, dividers: [], piers: [] }, {}, out);
    expect(boxes.length).toBe(houses.reduce((n, h) => n + solidParts(h.pts).length, 0) + yards.reduce((n, w) => n + yardPieces(w).length + (w[5] ? 1 : 0), 0));
    expect(boxes.filter((b) => b.vehiclesOnly).length, 'sills of gates').toBe(yards.filter((w) => w[5]).length);
    for (const h of houses) {
      const real = area(h.pts); if (real < 12) continue; // store rooms in odd corners
      const solid = solidParts(h.pts).reduce((s, b) => s + b[2] * b[3] * 4, 0);
      expect(solid / real, `house at ${h.pts[0]}`).toBeGreaterThan(0.85); expect(solid / real).toBeLessThan(1.15);
    }
  });

  it('have a way in, and lamps only on the street side', () => {
    expect(houses.filter((h) => entryWall(h) < 0).length / houses.length).toBeLessThan(0.12);
    const lamps = doorLamps(list);
    expect(lamps.length).toBeGreaterThan(40);
    for (const l of lamps) expect(city.roadEdge(l.x + l.nx * 2, l.z + l.nz * 2)).toBeLessThan(5.5);
  });

  it('do not touch the home of the family', () => {
    const home = json.instances.LANDMARK_FamilyHouse![0]!;
    for (const h of houses) for (const [x, y] of h.pts) if (Math.hypot(x - home[0], y - home[1]) < 44.5) expect.fail('a house stands in the lane of the family');
  });
});
