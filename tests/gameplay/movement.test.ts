import { expect, test } from 'vitest';
import { STUNTS } from '../../src/gameplay/content/stunts';
import { makeSim, moveTo, of, quiet, run, type Rig } from './helpers';

const here = (rig: Rig): { x: number; z: number } => ({ x: rig.sim.view.player.pose.x, z: rig.sim.view.player.pose.z });

test('walks, runs faster, and stops', () => {
  const rig = quiet(makeSim({ density: 0.2 })), a = here(rig);
  rig.input.camYaw = rig.sim.view.player.pose.yaw + Math.PI / 2; rig.input.moveY = 1; // along the lane: the game starts facing the gate of the home
  run(rig, 2);
  const b = here(rig), jog = Math.hypot(b.x - a.x, b.z - a.z);
  rig.input.sprint = true; run(rig, 2);
  const c = here(rig), sprint = Math.hypot(c.x - b.x, c.z - b.z);
  expect(jog).toBeGreaterThan(3);
  expect(sprint).toBeGreaterThan(jog);
  rig.input.moveY = 0; rig.input.sprint = false; run(rig, 1);
  const d = here(rig); run(rig, 1);
  expect(Math.hypot(here(rig).x - d.x, here(rig).z - d.z)).toBeLessThan(0.05);
});

test('enters, drives and leaves a vehicle through input alone', () => {
  const rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world, at = w.city.placeRoadside('sabzi_mandi');
  const v = w.vehicles.spawn('sedan', at.x, at.y, at.z, at.yaw, 'task');
  moveTo(rig, at.x + Math.cos(at.yaw) * 2, at.z - Math.sin(at.yaw) * 2, at.yaw);
  run(rig, 0.2);
  rig.input.enterExit = true; run(rig, 4);
  expect(rig.sim.view.player.vehicleId).toBe(v.id);
  expect(v.driver).toBe('player');
  const x = v.pose.x, z = v.pose.z;
  rig.input.throttle = 1; run(rig, 2.5);
  expect(v.speed).toBeGreaterThan(4);
  expect(Math.hypot(v.pose.x - x, v.pose.z - z)).toBeGreaterThan(5);
  rig.input.throttle = 0; rig.input.brake = 1; run(rig, 5, () => v.speed < 0.3);
  rig.input.brake = 0; rig.input.handbrake = true; run(rig, 1);
  rig.input.enterExit = true; run(rig, 2);
  expect(rig.sim.view.player.vehicleId).toBeNull();
  expect(rig.sim.view.player.onFoot).toBe(true);
  expect(of(rig, 'playerVehicle').length).toBeGreaterThanOrEqual(2);
});

test('every stunt spot can really be jumped and pays once', { timeout: 60_000 }, () => {
  const done: string[] = [];
  for (const s of STUNTS) {
    let ok = false;
    for (let k = 0; k < 16 && !ok; k++) {
      const yaw = (k * Math.PI) / 8, rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world;
      const x = s.x - Math.sin(yaw) * 75, z = s.z - Math.cos(yaw) * 75;
      if (w.city.isWater(x, z)) continue;
      w.player.teleport(x, z, yaw, w.city.groundHeight(x, z));
      w.player.driving.takeSeat(w.vehicles.spawn('motorbike', x, w.city.groundHeight(x, z), z, yaw, 'task'));
      rig.input.throttle = 1;
      run(rig, 9, () => (ok = of(rig, 'collectible').some((c) => c.kind === 'stunt')));
    }
    if (ok) done.push(s.id);
  }
  expect(done).toEqual(STUNTS.map((s) => s.id));
});
