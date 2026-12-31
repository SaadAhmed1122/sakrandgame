import { expect, test } from 'vitest';
import { isYoung } from '../../src/render/peopleRenderer';
import { makeSim, quiet, run } from '../gameplay/helpers';

const ROW = ['LANDMARK_LaneNorth', 'LANDMARK_FamilyHouse', 'LANDMARK_LaneCorner'] as const, WIDTH = [42.5, 8, 14];

test('the houses of the lane stand wall to wall, with the home between its real neighbours', () => {
  const all = makeSim({ density: 0 }).sim.world.city.json.instances, at = ROW.map((n) => all[n]![0]!);
  for (let i = 1; i < at.length; i++) expect(Math.hypot(at[i]![0] - at[i - 1]![0], at[i]![1] - at[i - 1]![1]), ROW[i]).toBeCloseTo((WIDTH[i]! + WIDTH[i - 1]!) / 2, 0);
  expect(all['LANDMARK_LaneSouth']).toHaveLength(1);
});

test('nothing blocks the lane from the market end to Station Road', () => {
  const rig = quiet(makeSim({ density: 0 })), p = rig.sim.view.player.pose;
  rig.sim.world.player.teleport(24, -336.2, 0);
  rig.input.moveY = 1;
  run(rig, 60, () => { rig.input.camYaw = Math.atan2(94 - p.x, -334 - p.z); return p.x > 92; });
  expect(p.x).toBeGreaterThan(92);
});

test('the young man plays the story, never a battle', () => {
  expect(isYoung('player', false)).toBe(true);
  expect(isYoung('player', true)).toBe(false);
  expect(isYoung('man_a', false)).toBe(false);
});
