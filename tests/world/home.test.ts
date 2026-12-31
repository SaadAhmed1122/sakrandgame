import { expect, test } from 'vitest';
import { degToYaw } from '../../src/core/contracts';
import { makeSim, quiet, run, type Rig } from '../gameplay/helpers';

/** A point of the house model (x right, y backwards from the front line) in the world. */
function inHouse(rig: Rig, x: number, y: number): { x: number; z: number } {
  const home = rig.sim.world.city.place('safehouse'), yaw = degToYaw(home.rot), c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: home.x + x * c - y * s, z: -home.y - x * s - y * c };
}

/** Walks straight to a point with the stick, as a player does. Returns how far away it ended. */
function walk(rig: Rig, x: number, y: number): number {
  const to = inHouse(rig, x, y), p = rig.sim.view.player.pose, far = (): number => Math.hypot(to.x - p.x, to.z - p.z);
  rig.input.moveY = 0.6;
  run(rig, 12, () => { rig.input.camYaw = Math.atan2(to.x - p.x, to.z - p.z); return far() < 0.25; });
  rig.input.moveY = 0; run(rig, 0.3);
  return far();
}

test('the game starts in front of the home, looking at it', () => {
  const rig = makeSim({ density: 0 }), p = rig.sim.view.player.pose, home = rig.sim.world.city.place('safehouse');
  expect(Math.hypot(home.x - 72, home.y - 337.7), 'its place in the row of the lane').toBeLessThan(2);
  expect(Math.hypot(p.x - home.x, p.z + home.y)).toBeLessThan(7);
  const door = inHouse(rig, 0, 2);
  expect(Math.sin(p.yaw) * (door.x - p.x) + Math.cos(p.yaw) * (door.z - p.z)).toBeGreaterThan(0);
});

test('every room of the ground floor can be reached on foot, and left again', () => {
  const rig = quiet(makeSim({ density: 0 })), start = inHouse(rig, 1.6, -1.2);
  rig.sim.world.player.teleport(start.x, start.z, 0);
  const route: [string, number, number][] = [
    ['gate', 1.6, 1.0], ['porch', 1.45, 3.95], ['sitting room', -0.6, 3.95], ['porch again', 1.45, 3.95], ['before the bathroom', 1.35, 6.15],
    ['bathroom', -1.3, 6.2], ['porch, bathroom door', 1.35, 6.15], ['main door', 1.3, 7.4], ['lounge', 0.6, 9.65], ['kitchen', 2.6, 9.65], ['lounge again', 0.6, 9.65],
    ['bedroom door', 0.65, 12.1], ['first bedroom', 0.9, 13.2], ['bedroom door again', 0.65, 12.1], ['lounge, back', 0.2, 10.9], ['lounge, left', -1.45, 11.3], ['second bedroom', -1.45, 14.5],
    ['lounge, way out', -1.45, 11.3], ['lounge, front', 1.2, 9.0], ['main door again', 1.3, 7.2], ['porch, way out', 1.6, 4.4], ['lane', 1.6, -1.2],
  ];
  for (const [name, x, y] of route) expect(walk(rig, x, y), name).toBeLessThan(0.4);
});

test('walls, closed doors and the stair stop the player, and rooms have a ceiling', () => {
  const rig = quiet(makeSim({ density: 0 })), w = rig.sim.world;
  const from = (x: number, y: number, tx: number, ty: number): number => { const p = inHouse(rig, x, y); w.player.teleport(p.x, p.z, 0); return walk(rig, tx, ty); };
  expect(from(-0.6, -1, -0.6, 3), 'barred door').toBeGreaterThan(1.5);
  expect(from(3, -1, 3, 1.8), 'closed leaf of the gate').toBeGreaterThan(0.5);
  expect(from(1.9, 6.2, 3.3, 5.2), 'stair').toBeGreaterThan(0.6);
  const p = inHouse(rig, -0.5, 9.5);
  expect(w.collision.raycast(p.x, 2, p.z, 0, 1, 0, 10)).toBeCloseTo(1.5, 1);
});

test('a game saved inside the home puts the player back on the floor', () => {
  const rig = quiet(makeSim({ density: 0 })), p = inHouse(rig, 0.6, 9.65), pose = rig.sim.view.player.pose;
  rig.sim.world.player.teleport(p.x, p.z, 0); run(rig, 0.5);
  expect(Math.hypot(pose.x - p.x, pose.z - p.z)).toBeLessThan(0.05);
  expect(pose.y).toBeCloseTo(0.35, 2);
});
