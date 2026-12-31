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

test('the home is locked: gate, barred door, window and sides keep the player out', () => {
  const rig = quiet(makeSim({ density: 0 }));
  const from = (x: number, y: number, tx: number, ty: number): number => { const p = inHouse(rig, x, y); rig.sim.world.player.teleport(p.x, p.z, 0); return walk(rig, tx, ty); };
  for (const [name, x] of [['left leaf of the gate', 1.6], ['right leaf of the gate', 3], ['barred door', -0.6], ['window', -2.5]] as const) expect(from(x, -1.2, x, 3), name).toBeGreaterThan(1.8);
});

test('a game saved where the house stands puts the player back outside', () => {
  const rig = quiet(makeSim({ density: 0 })), p = inHouse(rig, 0.6, 9.65), at = rig.sim.world.places.free(p.x, p.z, 0);
  const home = rig.sim.world.city.place('safehouse'), yaw = degToYaw(home.rot), dx = at.x - home.x, dz = at.z + home.y;
  const x = dx * Math.cos(yaw) - dz * Math.sin(yaw), y = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
  expect(Math.abs(x) > 4 || y < 0.9 || y > 17, `${x.toFixed(1)}, ${y.toFixed(1)}`).toBe(true);
});
