import { expect, test } from 'vitest';
import { CLOCK } from '../../src/data/balance';
import { shutterOpen } from '../../src/data/shopHours';
import { BOARDING, CRICKET, TEA } from '../../src/data/streetLife';
import type { LaneCricket } from '../../src/gameplay/laneCricket';
import type { Npc } from '../../src/gameplay/entities';
import { makeSim, moveTo, quiet, run } from './helpers';

interface Inside { pitches: { x: number; z: number; ux: number; uz: number; half: number }[]; pitch: Inside['pitches'][number] | null; phase: string; team: Npc[] }
const inside = (c: LaneCricket): Inside => c as unknown as Inside;
const at = (minutes: number, now: number): number => (minutes - now + 1440) % 1440;

test('shop shutters go up in the morning and down at night, one after another', () => {
  for (let seed = 0; seed < 200; seed++) {
    expect(shutterOpen(seed, 12 * 60)).toBe(1); expect(shutterOpen(seed, 3 * 60)).toBe(0);
    expect(shutterOpen(seed, CLOCK.open + 6)).toBe(1); expect(shutterOpen(seed, CLOCK.nightBazaarClose)).toBe(0);
  }
  const half = Array.from({ length: 200 }, (_, i) => shutterOpen(i, CLOCK.open - 25));
  expect(half.filter((k) => k === 0).length).toBeGreaterThan(40); expect(half.filter((k) => k === 1).length).toBeGreaterThan(40);
});

test('young men play cricket in a lane and clear it for a vehicle', { timeout: 120_000 }, () => {
  const rig = quiet(makeSim({ seed: 5 })), w = rig.sim.world, c = w.life.cricket, i = inside(c);
  process.stdout.write(`cricket: ${i.pitches.length} lanes\n`);
  expect(i.pitches.length).toBeGreaterThan(12);
  w.clock.advance(at(16 * 60, w.clock.view.minutes));
  w.clock.view.weather = 'clear';
  const q = i.pitches[3]!;
  moveTo(rig, q.x + q.ux * 45, q.z + q.uz * 45, Math.atan2(q.ux, q.uz));
  rig.input.camYaw = Math.atan2(q.ux, q.uz); // a match never begins in full view
  let hits = 0, worst = 0;
  rig.events.on('streetSound', () => { hits++; });
  for (let s = 0; s < 150; s++) {
    run(rig, 1);
    if (!c.active || !c.ball.visible) continue;
    const p = i.pitch!, dx = c.ball.pose.x - p.x, dz = c.ball.pose.z - p.z;
    worst = Math.max(worst, Math.abs(dx * p.uz - dz * p.ux) - p.half);
    expect(Number.isFinite(c.ball.pose.y)).toBe(true);
  }
  process.stdout.write(`cricket: ${hits} hits in 150 s, ball at most ${worst.toFixed(1)} m beyond the lane\n`);
  expect(c.active).toBe(true); expect(hits).toBeGreaterThan(5); expect(worst).toBeLessThan(12);
  const p = i.pitch!, v = w.vehicles.spawn('sedan', p.x, 0, p.z, Math.atan2(p.ux, p.uz), 'task');
  run(rig, 5);
  expect(c.ball.visible).toBe(false);
  for (const n of i.team) expect(Math.abs((n.pose.x - p.x) * p.uz - (n.pose.z - p.z) * p.ux)).toBeGreaterThan(0.95);
  w.vehicles.remove(v);
  const far = w.places.stand('station'); moveTo(rig, far.x, far.z); run(rig, 2);
  expect(i.pitch).not.toBe(p); expect(w.people.list.filter((n) => n.carrying === 'bat').length).toBeLessThanOrEqual(1);
});

test('a waiter carries tea to guests and comes back for more', { timeout: 60_000 }, () => {
  const rig = quiet(makeSim({ seed: 6 })), w = rig.sim.world, hotel = w.places.stand(TEA.hotels[0]!);
  w.clock.advance(at(11 * 60, w.clock.view.minutes));
  moveTo(rig, hotel.x + 14, hotel.z);
  const waits = new Set<string>(); let away = 0, seen = 0;
  for (let s = 0; s < 150; s++) {
    run(rig, 1); rig.input.camYaw = s * 0.7;
    const n = w.people.list.find((o) => o.carrying === 'tray');
    if (!n) continue;
    seen++; waits.add(n.anim);
    if (Math.hypot(n.pose.x - hotel.x, n.pose.z - hotel.z) > 3) away++;
  }
  process.stdout.write(`tea: seen ${seen} s, away from the hotel ${away} s, clips ${[...waits].join(', ')}\n`);
  expect(seen).toBeGreaterThan(60); expect(waits).toContain('carry_walk'); expect(waits).toContain('carry'); expect(away).toBeGreaterThan(5);
});

test('people get in and out at stops, and traffic drives on', { timeout: 120_000 }, () => {
  let boarded = 0, stops = 0;
  for (const place of ['bus_stop', 'station', 'sabzi_mandi']) {
    const rig = quiet(makeSim({ seed: 12 })), w = rig.sim.world, p = w.places.stand(place), b = w.life.boarding;
    moveTo(rig, p.x, p.z);
    const before = new Map<number, number>(); let open = 0, longest = 0;
    for (let s = 0; s < 360; s++) {
      run(rig, 0.5); rig.input.camYaw = s * 0.1;
      if (b.count > open) stops += b.count - open;
      longest = b.count ? longest + 0.5 : 0; open = b.count;
      for (const v of w.vehicles.list) { const old = before.get(v.id); if (old !== undefined && v.passengers > old) boarded++; before.set(v.id, v.passengers); expect(v.passengers).toBeLessThanOrEqual(v.spec.seats); expect(v.passengers).toBeGreaterThanOrEqual(0); }
    }
    expect(longest).toBeLessThan(BOARDING.longest * 4);
  }
  process.stdout.write(`boarding: ${stops} stops, ${boarded} people got in\n`);
  expect(stops).toBeGreaterThan(4); expect(boarded).toBeGreaterThan(1);
});

test('after loading nobody of the old street is left at work', () => {
  const rig = quiet(makeSim({ seed: 4 })), w = rig.sim.world;
  w.life.reset();
  expect(w.people.list.some((n) => n.state === 'busy')).toBe(false);
  expect(CRICKET.near).toBeLessThan(CRICKET.far); expect(CRICKET.far).toBeLessThan(CRICKET.end);
});
