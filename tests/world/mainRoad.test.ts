import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CityJson, RoadData } from '../../src/core/contracts';
import { createCollision } from '../../src/engine/collision';
import { createRoadGraph } from '../../src/engine/roadGraph';
import { createCity } from '../../src/world/cityData';
import { addCityColliders, type ColliderTable } from '../../src/world/colliders';

const read = (f: string): unknown => JSON.parse(readFileSync(f, 'utf8'));
const table = Object.assign({}, ...['buildings', 'landmarks', 'props'].map((d) => read(`scripts/blender/${d}/colliders.json`))) as ColliderTable;
const json = read('game/data/city.json') as CityJson, city = createCity(json), roads = createRoadGraph(json), walls = createCollision();
const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
addCityColliders(json, table, walls);
const rows = json.dividers ?? [], sides = json.roads.filter((r) => r.divided);

/** Metres from a point to a road, and on which hand of its direction the point lies: positive is left. Data space. */
function beside(r: RoadData, x: number, y: number): { far: number; left: number } {
  let far = Infinity, left = 0;
  for (let i = 1; i < r.pts.length; i++) {
    const [ax, ay] = r.pts[i - 1]!, [bx, by] = r.pts[i]!, dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (l * l))), d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (d < far) { far = d; left = (dx * (y - ay) - dy * (x - ax)) / l; }
  }
  return { far, left };
}
/** Roads that come near the divider: most of the town does not. */
const close = json.roads.filter((r) => !r.divided && r.pts.some((p, i) => { const q = r.pts[i + 1] ?? p, far = Math.hypot(q[0] - p[0], q[1] - p[1]) + 12; return rows.some((d) => Math.hypot(d[0] - p[0], d[1] - p[1]) < far + Math.hypot(d[2] - d[0], d[3] - d[1])); }));
/** Points along the divider, every two metres. */
const along = rows.flatMap(([x0, y0, x1, y1]) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2); return Array.from({ length: n }, (_, k) => [x0 + ((x1 - x0) * (k + 0.5)) / n, y0 + ((y1 - y0) * (k + 0.5)) / n, x1 - x0, y1 - y0] as const); });

describe('Main Road', () => {
  it('has two carriageways, each with the divider on the right of its drivers', () => {
    expect(sides).toHaveLength(2);
    for (const r of sides) expect(r.oneway).toBe(true);
    for (const [x, y] of along) for (const r of sides) {
      const at = beside(r, x, y);
      expect(at.left, `divider at ${x.toFixed(0)}, ${y.toFixed(0)}`).toBeLessThan(0);
      expect(at.far).toBeGreaterThan(r.width / 2); expect(at.far).toBeLessThan(r.width / 2 + 0.6);
    }
  });

  it('is divided for more than a mile, with a way through for every side street', () => {
    const length = rows.reduce((n, d) => n + Math.hypot(d[2] - d[0], d[3] - d[1]), 0);
    expect(length).toBeGreaterThan(1500);
    expect(close.length).toBeGreaterThan(20);
    for (const r of close) {
      const nearest = along.reduce((n, [x, y]) => Math.min(n, beside(r, x, y).far), Infinity);
      expect(nearest, `${r.name || r.id} meets the divider`).toBeGreaterThan(r.width / 2);
    }
    let run = 0;
    rows.forEach((d, i) => {
      const before = rows[i - 1], joined = before && Math.hypot(before[2] - d[0], before[3] - d[1]) < 0.1;
      run = (joined ? run : 0) + Math.hypot(d[2] - d[0], d[3] - d[1]);
      expect(run, 'metres without a gap').toBeLessThan(125);
    });
  });

  it('is paved across the middle where the divider is open, so nothing grows there', () => {
    for (const r of sides) for (let i = 1; i < r.pts.length; i++) {
      const [ax, ay] = r.pts[i - 1]!, [bx, by] = r.pts[i]!, l = Math.hypot(bx - ax, by - ay), out = r.width / 2 + 0.2;
      for (let s = 1; s < l - 1; s += 3) {
        const x = ax + ((bx - ax) * s) / l + ((by - ay) / l) * out, y = ay + ((by - ay) * s) / l - ((bx - ax) / l) * out;
        expect(city.surfaceAt(x, -y), `middle of the street at ${x.toFixed(0)}, ${y.toFixed(0)}`).not.toBe('dirt');
      }
    }
  });

  it('can be crossed on foot everywhere, but not by a vehicle', () => {
    let free = 0;
    for (const [x, y, dx, dy] of along) {
      expect(walls.resolveCircle(x, -y, 0, 0.9, 1.5, true, push), 'a vehicle stands on the divider').toBe(true);
      const l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
      if ([-1.2, -0.6, 0, 0.6, 1.2].every((o) => !walls.resolveCircle(x + nx * o, -(y + ny * o), 0, 0.35, 1.7, false, push))) free++;
    }
    expect(free / along.length).toBeGreaterThan(0.7); // carts and pylons take the rest
  });

  it('lets drivers reach the other side without a long detour', () => {
    const a = sides[0]!, b = sides[1]!;
    for (const [x, y] of a.pts.slice(2, -2)) {
      let to = b.pts[0]!, far = Infinity;
      for (const p of b.pts) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < far) { far = d; to = p; } }
      const path = roads.findPath({ x, y: 0, z: -y }, { x: to[0], y: 0, z: -to[1] });
      const length = path.reduce((n, p, i) => (i ? n + Math.hypot(p.x - path[i - 1]!.x, p.z - path[i - 1]!.z) : 0), 0);
      expect(path.length).toBeGreaterThan(1); expect(length, `from ${x}, ${y}`).toBeLessThan(700);
    }
  });
});

describe('real places', () => {
  it('stand where the street pictures show them', () => {
    const chowk = city.place('cinema_chowk'), gate = city.place('town_committee'), office = city.place('town_office');
    expect(Math.hypot(chowk.x - 21, chowk.y + 226)).toBeLessThan(8);
    expect(Math.hypot(gate.x - 44, gate.y + 219)).toBeLessThan(16);
    expect(Math.hypot(gate.x - office.x, gate.y - office.y), 'the gate is beside the offices').toBeLessThan(22);
    for (const [x, y] of along) expect(Math.hypot(x - chowk.x, y - chowk.y), 'the square is open').toBeGreaterThan(24);
  });

  it('leave the way through the gate free', () => {
    const [x, y, rot] = json.instances.LANDMARK_TownCommitteeGate![0]!, a = ((rot - 90) * Math.PI) / 180;
    for (let d = -24; d <= 6; d += 0.5) expect(walls.resolveCircle(x + Math.cos(a) * d, -(y + Math.sin(a) * d), 0, 1.1, 1.7, true, push), `${d} m in front of the gate`).toBe(false);
  });

  it('pave Station Road with blocks', () => {
    const r = json.roads.find((o) => o.name === 'Station Road')!, [x, y] = r.pts[6]!;
    expect(r.surface).toBe('brick'); expect(city.surfaceAt(x, -y)).toBe('brick');
  });

  it('keep the highway free between the columns of the flyover', () => {
    const piers = json.piers ?? [], low = json.roads.filter((r) => r.cls === 'trunk' && r.pts.every((p) => p[2] < 0.05));
    expect(piers).toHaveLength(10);
    for (const [x, y] of piers) for (const r of low) expect(beside(r, x, y).far).toBeGreaterThan(r.width / 2 + 1);
    for (const r of low) for (let i = 1; i < r.pts.length; i++) {
      const [ax, ay] = r.pts[i - 1]!, [bx, by] = r.pts[i]!, n = Math.ceil(Math.hypot(bx - ax, by - ay) / 3);
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n;
        if (piers.some((p) => Math.hypot(p[0] - x, p[1] - y) < 40)) expect(walls.resolveCircle(x, -y, 0, 3, 4, true, push), `highway at ${x.toFixed(0)}, ${y.toFixed(0)}`).toBe(false);
      }
    }
  });
});
