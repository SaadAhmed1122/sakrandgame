import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CityJson } from '../../src/core/contracts';
import { createCity } from '../../src/world/cityData';

const json = JSON.parse(readFileSync('game/data/city.json', 'utf8')) as CityJson;
const city = createCity(json);

describe('city data', () => {
  it('knows every place and puts people off the carriageway', () => {
    for (const p of json.places) {
      const q = city.placePosition(p.id);
      expect(Number.isFinite(q.x + q.y + q.z)).toBe(true);
    }
    expect(() => city.place('nowhere')).toThrow();
    expect(city.place('district:azeem').kind).toBe('district');
  });
  it('has the real shops where they are in the town', () => {
    const at = (id: string, lat: number, lon: number): number => { const p = city.place(id); return Math.hypot(p.x - (lon - 68.27306) * 99_935, p.y - (lat - 26.13806) * 110_800); };
    expect(json.shops.length).toBeGreaterThan(120);
    expect(new Set([...json.places, ...json.shops].map((p) => p.id)).size).toBe(json.places.length + json.shops.length);
    for (const p of json.shops) for (const name of [p.name, p.name_ur, p.name_sd]) expect(name.trim().length, p.id).toBeGreaterThan(0);
    expect(at('faqeer_grocery', 26.139584, 68.273405)).toBeLessThan(8);
    expect(at('meezan_bank', 26.13864, 68.27276)).toBeLessThan(40);
    expect(at('al_safe', 26.1464, 68.27472)).toBeLessThan(45);
    // The board over the door carries the shop's own cell of the sign atlas.
    const shop = city.place('faqeer_grocery');
    const front = Object.entries(json.instances).filter(([k]) => k.startsWith('BLDG_Shop')).flatMap(([, r]) => r).sort((a, b) => Math.hypot(a[0] - shop.x, a[1] - shop.y) - Math.hypot(b[0] - shop.x, b[1] - shop.y))[0]!;
    expect(front[4]).toBe(64);
  });
  it('paves every road up to its edge, also beside a side street', () => {
    let seen = 0;
    for (const r of json.roads) if (r.surface !== 'dirt') for (let i = 1; i < r.pts.length; i++) {
      const [ax, ay] = r.pts[i - 1]!, [bx, by] = r.pts[i]!, l = Math.hypot(bx - ax, by - ay) || 1;
      for (let s = 1; s < l; s += 2) for (const o of [r.width / 2 - 0.1, 0.1 - r.width / 2]) {
        const x = ax + ((bx - ax) * s) / l - ((by - ay) / l) * o, y = ay + ((by - ay) * s) / l + ((bx - ax) / l) * o;
        expect(city.roadEdge(x, -y)).toBeLessThan(0); seen++;
      }
    }
    expect(seen).toBeGreaterThan(20_000);
  });
  it('separates the flyover deck from the road below', () => {
    const b = json.roads.find((r) => r.bridge && r.pts[0]![2] > 6)!, x = b.pts[0]![0], z = -b.pts[0]![1];
    expect(city.groundHeight(x, z, 6.6)).toBeCloseTo(6.6, 1);
    expect(city.groundHeight(x, z, 0)).toBe(0);
  });
  it('stops vehicles on the road near each place, place on the left', () => {
    for (const p of json.places) {
      const s = city.placeRoadside(p.id);
      expect(['asphalt', 'brick', 'dirt']).toContain(city.surfaceAt(s.x, s.z));
    }
  });
  it('has canal banks and water', () => {
    const c = json.canals.find((k) => k.pts.length > 5)!; let water = 0, bank = 0;
    for (const p of c.pts) { if (city.isWater(p[0], -p[1])) water++; for (let a = 0; a < 6.28; a += 0.4) if (city.groundHeight(p[0] + Math.cos(a) * (c.width / 2 + 1), -p[1] + Math.sin(a) * (c.width / 2 + 1)) > 0.5) bank++; }
    expect(water).toBeGreaterThan(0); expect(bank).toBeGreaterThan(0);
  });
});
