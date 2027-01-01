import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { CityJson } from '../../src/core/contracts';
import { createCollision } from '../../src/engine/collision';
import { createCity } from '../../src/world/cityData';
import { addCityColliders, type ColliderTable } from '../../src/world/colliders';

const read = (f: string): unknown => JSON.parse(readFileSync(f, 'utf8'));
const table = Object.assign({}, ...['buildings', 'landmarks', 'props'].map((d) => read(`scripts/blender/${d}/colliders.json`))) as ColliderTable;
const STEP = 0.5, BODY = 0.35;
/** Quarters of different kinds: west, north, east, south in world space. Together they take a second or two; the whole town takes half a minute. */
const QUARTERS: Readonly<Record<string, readonly [number, number, number, number]>> = {
  'the old quarter': [-300, -262, 12, 212], 'the bazaar and its lanes': [-260, -600, 60, -262], 'the western colony': [-700, -780, -330, -330],
  'the northern colony': [-120, -1100, 120, -780], 'the southern colony': [60, 380, 330, 700], 'a village in the fields': [-2000, -3000, -1700, -2700],
};
const json = read('game/data/city.json') as CityJson, city = createCity(json), walls = createCollision(), push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
addCityColliders(json, table, walls);

/** Free places that no way leads to, as "x,z". */
function closedIn([x0, z0, x1, z1]: readonly [number, number, number, number]): { open: number; lost: string[] } {
  const w = Math.round((x1 - x0) / STEP), d = Math.round((z1 - z0) / STEP), free = new Uint8Array(w * d), seen = new Uint8Array(w * d), stack: number[] = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
    const x = x0 + i * STEP, z = z0 + j * STEP;
    if (walls.resolveCircle(x, z, 0, BODY, 1.7, false, push)) continue;
    free[i * d + j] = 1;
    if (city.roadEdge(x, z) < 0 || !i || !j || i === w - 1 || j === d - 1) { seen[i * d + j] = 1; stack.push(i * d + j); }
  }
  while (stack.length) {
    const k = stack.pop()!, i = Math.floor(k / d), j = k % d;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) { const n = a * d + b; if (a >= 0 && b >= 0 && a < w && b < d && free[n] && !seen[n]) { seen[n] = 1; stack.push(n); } }
  }
  const lost: string[] = []; let open = 0;
  for (let k = 0; k < w * d; k++) if (free[k]) { open++; const x = x0 + Math.floor(k / d) * STEP, z = z0 + (k % d) * STEP; if (!seen[k] && !cabin(x, z)) lost.push(`${x},${z}`); }
  return { open, lost };
}

/** The small cabins have a yard of their own behind them, with a wall that is low enough to climb: tests/gameplay/battleYards.test.ts. */
const cabins = json.instances.BLDG_Shop_11!.map(([x, y, rot]) => ({ x, y, c: Math.cos((rot * Math.PI) / 180), s: Math.sin((rot * Math.PI) / 180) }));
const cabin = (x: number, z: number): boolean => cabins.some((q) => { const dx = x - q.x, dy = -z - q.y, u = dx * q.c + dy * q.s, v = -dx * q.s + dy * q.c; return Math.abs(u) < 2 && v > 0 && v < 7; });

/** Somebody may land anywhere with the parachute, and may follow any alley. Places that no person fits through are closed by walls, not by surprise. */
it.each(Object.entries(QUARTERS))('every open place in %s can be left on foot', (_, area) => {
  const { open, lost } = closedIn(area);
  expect(open).toBeGreaterThan(40000);
  expect(lost.length / open, `${lost.length} of ${open} places are closed in`).toBeLessThan(0.0025); // before the real houses: 0.0012 in the old quarter, all of them slits
  expect(largest(lost), 'square metres of the largest closed place').toBeLessThan(12); // a corner inside the plot of the bank
});

/** For map makers: SHOW_LOST="west,north,east,south" lists the closed places of any area. */
it.runIf(process.env.SHOW_LOST)('closed places', () => { console.log(closedIn(process.env.SHOW_LOST!.split(',').map(Number) as [number, number, number, number]).lost.join(' ')); }, 300000);

/** Area of the largest group of neighbouring places. */
function largest(list: readonly string[]): number {
  const left = new Set(list); let best = 0;
  for (const first of list) {
    if (!left.delete(first)) continue;
    const group = [first];
    for (const p of group) { const [x, z] = p.split(',').map(Number) as [number, number]; for (const [a, b] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]] as const) { const n = `${x + a},${z + b}`; if (left.delete(n)) group.push(n); } }
    best = Math.max(best, group.length * STEP * STEP);
  }
  return best;
}
