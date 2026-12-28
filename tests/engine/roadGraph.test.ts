import { describe, expect, it } from 'vitest';
import { wrapAngle, yawTo, type Vec3 } from '../../src/core/contracts';
import { createRng } from '../../src/engine/rng';
import { createRoadGraph } from '../../src/engine/roadGraph';
import { loadCity } from './helpers';

const city = loadCity();
const roads = createRoadGraph(city);
const nodeCount = city.graph.nodes.length;
const at = (id: string): Vec3 => {
  const p = city.places.find((q) => q.id === id);
  if (!p) throw new Error(`no place ${id}`);
  return { x: p.road[0], y: 0, z: -p.road[1] };
};
const flat = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);

describe('graph', () => {
  it('has a directed edge for each legal direction', () => {
    let edges = 0;
    for (let n = 0; n < nodeCount; n++) for (const e of roads.edgesFrom(n)) { expect(e.a).toBe(n); edges++; }
    const expected = city.graph.edges.reduce((sum, e) => sum + (city.roads[e[4]].oneway ? 1 : 2), 0);
    expect(edges).toBe(expected);
    expect(() => roads.edgesFrom(-1)).toThrow();
  });

  it('connects every place to every other place', () => {
    const places = city.places.map((p) => at(p.id));
    for (const p of places) {
      expect(roads.findPath(places[0], p).length).toBeGreaterThan(1);
      expect(roads.findPath(p, places[0]).length).toBeGreaterThan(1);
    }
  });

  it('finds the same nearest node and road as brute force, on and off the map', () => {
    const rng = createRng(1);
    for (let i = 0; i < 300; i++) {
      const x = rng() * 12000 - 6000, z = rng() * 12000 - 6000;
      const best = Math.min(...city.graph.nodes.map((n) => Math.hypot(n[0] - x, -n[1] - z)));
      expect(flat(roads.nodePosition(roads.nearestNode(x, z)), { x, y: 0, z })).toBeCloseTo(best, 6);
      const hit = roads.nearestOnRoad(x, z);
      expect(hit.dist).toBeLessThanOrEqual(best + 1e-9);
      const brute = Math.min(...city.graph.edges.map(([a, b]) => {
        const p = city.graph.nodes[a], q = city.graph.nodes[b], dx = q[0] - p[0], dy = q[1] - p[1];
        const t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (-z - p[1]) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(p[0] + dx * t - x, p[1] + dy * t + z);
      }));
      expect(hit.dist).toBeCloseTo(brute, 6);
    }
  });

  it('uses height to tell the flyover from the road beneath', () => {
    const x = -2275, z = -1907;
    const above = roads.nearestOnRoad(x, z, 6.6), below = roads.nearestOnRoad(x, z, 0);
    expect(above.y).toBeGreaterThan(6); expect(above.dist).toBeLessThan(10);
    expect(below.y).toBeLessThan(0.5); expect(below.dist).toBeLessThan(15);
    expect(roads.nodePosition(roads.nearestNode(-2289.1, -1876.6, 0)).y).toBeLessThan(1);
  });

  it('picks random nodes inside the ring that traffic can leave', () => {
    const rng = createRng(9), c = at('dargah'), seen = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const node = roads.randomNodeNear(c.x, c.z, 60, 200, rng), d = flat(roads.nodePosition(node), c);
      expect(d).toBeGreaterThanOrEqual(60); expect(d).toBeLessThanOrEqual(200);
      expect(roads.edgesFrom(node).length).toBeGreaterThan(0);
      seen.add(node);
    }
    expect(seen.size).toBeGreaterThan(20);
    expect(roads.randomNodeNear(50000, 0, 1, 2, rng)).toBeGreaterThanOrEqual(0);
  });
});

describe('lanes', () => {
  it('puts two-way traffic on the left, inside the road', () => {
    const p: Vec3 = { x: 0, y: 0, z: 0 };
    for (let n = 0; n < nodeCount; n++) {
      for (const e of roads.edgesFrom(n)) {
        const a = roads.nodePosition(e.a), b = roads.nodePosition(e.b), length = flat(a, b);
        roads.lanePoint(e, 0.5, 0, p);
        const right = ((p.x - (a.x + b.x) / 2) * -(b.z - a.z) + (p.z - (a.z + b.z) / 2) * (b.x - a.x)) / length;
        expect(Math.abs(right)).toBeLessThan(e.width / 2);
        if (!city.roads[e.road].oneway || e.lanes > 1) expect(right).toBeLessThan(-0.5);
      }
    }
  });

  it('has two separate lanes on trunk carriageways and one on other two-way roads', () => {
    const p: Vec3 = { x: 0, y: 0, z: 0 }, q: Vec3 = { x: 0, y: 0, z: 0 };
    for (let n = 0; n < nodeCount; n++) {
      for (const e of roads.edgesFrom(n)) {
        if (e.cls === 'trunk') expect(flat(roads.lanePoint(e, 0.5, 0, p), roads.lanePoint(e, 0.5, 1, q))).toBeCloseTo(3.5);
        else if (!city.roads[e.road].oneway) expect(e.lanes).toBe(1);
      }
    }
  });
});

describe('paths', () => {
  const onRoad = (p: Vec3): number => roads.nearestOnRoad(p.x, p.z, p.y).dist;

  it('stays on roads, has the exact ends and is no shorter than a straight line', { timeout: 20_000 }, () => {
    const rng = createRng(3);
    let checked = 0;
    for (let i = 0; i < 120; i++) {
      const a = roads.nodePosition(roads.randomNodeNear(-500, -500, 0, 4000, rng)), b = roads.nodePosition(roads.randomNodeNear(-500, -500, 0, 4000, rng));
      const from = { x: a.x + 3, y: a.y, z: a.z - 2 }, to = { x: b.x - 4, y: b.y, z: b.z + 1 };
      const path = roads.findPath(from, to);
      expect(path[0]).toEqual(from);
      expect(path[path.length - 1]).toEqual(to);
      let length = 0;
      for (let k = 1; k < path.length; k++) {
        const p = path[k - 1], q = path[k];
        length += flat(p, q);
        expect(flat(p, q)).toBeGreaterThan(0);
        for (let t = 0; t <= 1; t += 0.25) expect(onRoad({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t })).toBeLessThan(5.1);
        checked++;
      }
      expect(length).toBeGreaterThanOrEqual(flat(from, to) - 1e-6);
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it('is as quick as plain Dijkstra and obeys one-way roads', () => {
    const rng = createRng(8);
    const seconds = (nodes: number[]): number => nodes.slice(1).reduce((sum, b, i) => {
      const options = roads.edgesFrom(nodes[i]).filter((e) => e.b === b);
      expect(options.length).toBeGreaterThan(0);
      return sum + Math.min(...options.map((e) => e.length / e.speed));
    }, 0);
    for (let i = 0; i < 6; i++) {
      const a = roads.randomNodeNear(0, 0, 0, 4000, rng), b = roads.randomNodeNear(0, 0, 0, 4000, rng);
      const best = new Float64Array(nodeCount).fill(Infinity);
      best[a] = 0;
      for (let changed = true; changed;) {
        changed = false;
        for (let n = 0; n < nodeCount; n++) for (const e of roads.edgesFrom(n)) if (best[n] + e.length / e.speed < best[e.b] - 1e-12) { best[e.b] = best[n] + e.length / e.speed; changed = true; }
      }
      expect(seconds(roads.findNodePath(a, b))).toBeCloseTo(best[b], 6);
    }
    expect(roads.findNodePath(5, 5)).toEqual([5]);
  });

  it('handles both points on one road segment, also against a one-way road', () => {
    const edge = city.graph.edges.findIndex((e) => e[3] === 'trunk' && e[2] > 12);
    const [a, b] = city.graph.edges[edge], p = roads.nodePosition(a), q = roads.nodePosition(b);
    const point = (t: number): Vec3 => ({ x: p.x + (q.x - p.x) * t, y: p.y, z: p.z + (q.z - p.z) * t });
    expect(roads.findPath(point(0.2), point(0.8))).toHaveLength(2);
    expect(roads.findPath(point(0.8), point(0.2)).length).toBeGreaterThan(3);
  });

  it('breaks one-way rules only when there is no legal route', () => {
    const start = roads.nodePosition(roads.nearestNode(0, 0));
    let fallbacks = 0;
    for (let n = 0; n < nodeCount && fallbacks < 5; n++) {
      if (roads.findNodePath(n, roads.nearestNode(0, 0)).length > 0 || roads.nearestNode(roads.nodePosition(n).x, roads.nodePosition(n).z) !== n) continue;
      if (roads.findPath(roads.nodePosition(n), start).length > 1) fallbacks++;
    }
    expect(fallbacks).toBeGreaterThan(0);
  });

  it('finds a cross-town path in under 5 ms', () => {
    const from = { x: -3700, y: 0, z: 3500 }, to = { x: 4100, y: 0, z: -4000 };
    for (let i = 0; i < 20; i++) roads.findPath(from, to);
    const times = Array.from({ length: 50 }, () => { const s = performance.now(); roads.findPath(from, to); return performance.now() - s; }).sort((x, y) => x - y);
    const path = roads.findPath(from, to);
    console.info(`[measure] cross-town path: median ${times[25].toFixed(2)} ms, worst ${times[49].toFixed(2)} ms, ${path.length} points`);
    expect(path.length).toBeGreaterThan(50);
    expect(times[25]).toBeLessThan(5);
  });

  it('reports the yaw of the road', () => {
    const hit = roads.nearestOnRoad(-2275, -1907, 6.6);
    const a = roads.nodePosition(hit.edge?.a ?? -1), b = roads.nodePosition(hit.edge?.b ?? -1);
    expect(wrapAngle(hit.yaw - yawTo(b.x - a.x, b.z - a.z))).toBeCloseTo(0);
  });
});
