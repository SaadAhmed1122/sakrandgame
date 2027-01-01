import { expect, test } from 'vitest';
import { CAPS, VEHICLES } from '../../src/data/balance';
import { Parked } from '../../src/gameplay/parked';
import { makeSim, moveTo, quiet, run } from './helpers';

const PLACES = ['sabzi_mandi', 'station', 'cng_five_star', 'cinema_chowk'];

test.each(PLACES)('five minutes of traffic at %s stay sane', { timeout: 120_000 }, (place) => {
  const rig = quiet(makeSim({ seed: 5 })), w = rig.sim.world, at = w.places.stand(place);
  moveTo(rig, at.x, at.z);
  const still = new Map<number, number>();
  let samples = 0, off = 0, worstOff = 0, moving = 0, longest = 0, worstJam = 0;
  for (let s = 0; s < 300; s++) {
    run(rig, 1);
    rig.input.camYaw = s * 0.05;
    let jam = 0;
    const seen = new Set<number>();
    for (const v of w.vehicles.list) {
      expect(Number.isFinite(v.pose.x + v.pose.y + v.pose.z + v.pose.yaw + v.speed)).toBe(true);
      if (v.role !== 'traffic' || v.parked) continue;
      seen.add(v.id); samples++;
      const road = w.roads.nearestOnRoad(v.pose.x, v.pose.z, v.pose.y), out = road.dist - (road.edge?.width ?? 0) / 2;
      if (out > 1) off++;
      worstOff = Math.max(worstOff, out);
      const t = v.speed < 0.3 ? (still.get(v.id) ?? 0) + 1 : 0;
      still.set(v.id, t); longest = Math.max(longest, t);
      if (t > 30) jam++; if (t === 0) moving++;
    }
    for (const id of still.keys()) if (!seen.has(id)) still.delete(id);
    worstJam = Math.max(worstJam, jam);
  }
  process.stdout.write(`traffic ${place}: ${samples} samples, ${(moving / samples * 100).toFixed(0)}% moving, off road ${off} (worst ${worstOff.toFixed(1)} m beyond the edge), longest stop ${longest} s, most cars stuck > 30 s at once ${worstJam}\n`);
  expect(samples).toBeGreaterThan(1000);
  expect(moving / samples).toBeGreaterThan(0.6);
  expect(off / samples).toBeLessThan(0.01);
  expect(worstJam).toBeLessThanOrEqual(3);
});

test('parked vehicles leave every lane open, also where streets meet', () => {
  const w = makeSim({ seed: 5 }).sim.world, spots = new Parked(w).spots.filter((s) => !s.queue);
  expect(spots.length).toBeGreaterThan(45);
  // Negative: metres of the vehicle's inner side that stand on a road.
  for (const s of spots) expect(w.city.roadEdge(s.x, s.z) - VEHICLES[s.type].width / 2, `${s.type} at ${s.x.toFixed(0)}, ${(-s.z).toFixed(0)}`).toBeGreaterThanOrEqual(-1.11);
});

test('people stay out of buildings', { timeout: 60_000 }, () => {
  const rig = quiet(makeSim({ seed: 9 })), w = rig.sim.world, push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
  let samples = 0, inside = 0;
  for (const place of ['shahi_bazaar', 'station']) {
    const at = w.places.stand(place);
    moveTo(rig, at.x, at.z);
    for (let s = 0; s < 120; s++) {
      run(rig, 1);
      for (const n of w.people.list) {
        if (!n.visible || n.state === 'sit') continue;
        samples++;
        if (w.collision.resolveCircle(n.pose.x, n.pose.z, n.pose.y, 0.05, 1.7, false, push) && push.depth > 0.1) inside++;
      }
    }
  }
  process.stdout.write(`people: ${samples} samples, ${inside} inside walls\n`);
  expect(samples).toBeGreaterThan(2000);
  expect(inside).toBe(0);
});

test('a step with full streets is cheap', { timeout: 60_000 }, () => {
  const rig = quiet(makeSim({ seed: 11 })), w = rig.sim.world, at = w.places.stand('shahi_bazaar');
  w.clock.advance(120); // 10:00, the busiest hour
  moveTo(rig, at.x, at.z);
  run(rig, 30);
  // Worst case: the list filled to its cap with cars that have full physics.
  for (let k = 0; w.vehicles.list.length < CAPS.vehicles; k++) {
    const node = w.roads.randomNodeNear(at.x, at.z, 60, 200, w.rng.next), q = w.roads.nodePosition(node), v = w.vehicles.spawn('van', q.x, q.y, q.z, k, 'task');
    v.driver = 'man_a'; w.vehicles.promote(v);
  }
  const times: number[] = []; let vehicles = 0, people = 0;
  for (let i = 0; i < 3600; i++) {
    const t = performance.now(); rig.sim.step(rig.input); times.push(performance.now() - t);
    vehicles += w.vehicles.list.length; people += w.people.list.length;
  }
  times.sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b, 0) / times.length, p99 = times[3564]!;
  process.stdout.write(`step: mean ${mean.toFixed(3)} ms, p99 ${p99.toFixed(3)} ms, max ${times[3599]!.toFixed(2)} ms with ${(vehicles / 3600).toFixed(1)} vehicles and ${(people / 3600).toFixed(1)} people\n`);
  expect(vehicles / 3600).toBeGreaterThan(CAPS.vehicles * 0.8);
  expect(people / 3600).toBeGreaterThan(CAPS.people * 0.8);
  expect(mean).toBeLessThan(2);
});
