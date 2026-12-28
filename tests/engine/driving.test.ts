import { expect, it } from 'vitest';
import { clamp, TICK, VEHICLE_IDS, wrapAngle, yawTo } from '../../src/core/contracts';
import { createCity } from '../../src/world/cityData';
import { addCityColliders } from '../../src/world/colliders';
import { createCollision } from '../../src/engine/collision';
import { createRoadGraph } from '../../src/engine/roadGraph';
import { TUNINGS } from '../../src/engine/tunings';
import { VehicleBody } from '../../src/engine/vehicleBody';
import { fakeCity, loadCity } from './helpers';

/** The whole engine together: a simple driver follows GPS routes on the real streets. */
it.each(VEHICLE_IDS)('%s follows a real route through town without leaving the road', (id) => {
  const city = loadCity(), roads = createRoadGraph(city), t = TUNINGS[id];
  const place = (name: string): { x: number; y: number; z: number } => {
    const p = city.places.find((q) => q.id === name);
    if (!p) throw new Error(name);
    return { x: p.road[0], y: 0, z: -p.road[1] };
  };
  const path = roads.findPath(place('dargah'), place('university'));
  const v = new VehicleBody(id, path[0].x, path[0].z, yawTo(path[1].x - path[0].x, path[1].z - path[0].z), fakeCity(), createCollision());
  // Distance along the route and the sharpest bend that starts within the next few metres.
  const bendAhead = (from: number, range: number): number => {
    let sum = 0, run = 0;
    for (let i = from; i > 0 && i < path.length - 1 && run < range; i++) {
      const a = path[i - 1], p = path[i], b = path[i + 1];
      sum = Math.max(sum, Math.abs(wrapAngle(yawTo(b.x - p.x, b.z - p.z) - yawTo(p.x - a.x, p.z - a.z))) / Math.max(1, run / 8));
      run += Math.hypot(b.x - p.x, b.z - p.z);
    }
    return sum;
  };
  const reach = t.wheelbase * 0.8 + 1.5;
  let next = 1, seconds = 0, worst = 0;
  while (next < path.length && seconds < 1500) {
    while (next < path.length && Math.hypot(path[next].x - v.pose.x, path[next].z - v.pose.z) < reach + Math.abs(v.speed) * 0.25) next++;
    const aim = path[Math.min(next, path.length - 1)];
    const error = wrapAngle(yawTo(aim.x - v.pose.x, aim.z - v.pose.z) - v.pose.yaw);
    const wanted = Math.min(t.topSpeed, clamp(13 - Math.max(bendAhead(next, 35), Math.abs(error)) * 12, 2.5, 13));
    v.step({ throttle: v.speed < wanted ? 0.8 : 0, brake: v.speed > wanted + 0.5 ? 0.5 : 0, steer: clamp(-error * 2.5, -1, 1), handbrake: false }, 1);
    worst = Math.max(worst, roads.nearestOnRoad(v.pose.x, v.pose.z).dist);
    seconds += TICK;
  }
  console.info(`[measure] ${id}: dargah to university in ${seconds.toFixed(0)} s, at most ${worst.toFixed(1)} m from a centreline`);
  expect(next).toBe(path.length);
  expect(worst).toBeLessThan(5);
});

it.each(['sedan', 'truck', 'bus', 'tractor_trolley'] as const)('%s crosses the real flyover on the real height field, then passes beneath it', (id) => {
  const json = loadCity(), city = createCity(json), roads = createRoadGraph(json), collision = createCollision(), t = TUNINGS[id];
  addCityColliders(json, {}, collision);
  const follow = (path: { x: number; y: number; z: number }[]): { highest: number; flights: number; micros: number; hits: number; jolt: number } => {
    const v = new VehicleBody(id, path[0].x, path[0].z, yawTo(path[1].x - path[0].x, path[1].z - path[0].z), city, collision);
    let next = 1, highest = 0, flights = 0, hits = 0, ticks = 0, jolt = 0;
    const start = performance.now();
    for (; next < path.length && ticks < 60 * 300; ticks++) {
      while (next < path.length && Math.hypot(path[next].x - v.pose.x, path[next].z - v.pose.z) < t.wheelbase + 3 + v.speed * 0.25) next++;
      const aim = path[Math.min(next, path.length - 1)];
      const error = wrapAngle(yawTo(aim.x - v.pose.x, aim.z - v.pose.z) - v.pose.yaw);
      if (v.step({ throttle: v.speed < 14 ? 1 : 0, brake: 0, steer: clamp(-error * 2.5, -1, 1), handbrake: false }, 1)) hits++;
      if (!v.onGround) flights++;
      highest = Math.max(highest, v.pose.y);
      jolt = Math.max(jolt, Math.abs(v.pose.y - v.pose.py));
    }
    expect(next).toBe(path.length);
    return { highest, flights, hits, jolt, micros: ((performance.now() - start) * 1000) / ticks };
  };
  const points = (road: number): { x: number; y: number; z: number }[] => json.roads[road].pts.map(([x, y, h]) => ({ x, y: h, z: -y }));
  const over = follow([...points(10).slice(12), ...points(12).slice(1), ...points(595).slice(1)]);
  expect(over.highest).toBeCloseTo(6.6, 1);
  expect(over.hits).toBe(0);
  expect(over.flights).toBe(0);
  expect(over.jolt).toBeLessThan(0.06);
  // The lower carriageway runs under both decks between these two points.
  const under = follow(roads.findPath({ x: -2294.2, y: 0, z: -1934.2 }, { x: -2239.2, y: 0, z: -1867.9 }));
  console.info(`[measure] ${id}: flyover top ${over.highest.toFixed(2)} m, underpass top ${under.highest.toFixed(2)} m, ${over.micros.toFixed(1)} us per step with the real city`);
  expect(under.highest).toBeLessThan(1);
});
