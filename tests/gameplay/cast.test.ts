import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ANIMATIONS, CHARACTER_IDS, VEHICLE_IDS } from '../../src/core/contracts';
import { makeSim, moveTo, quiet, run } from './helpers';

interface Pack { meshes: Record<string, unknown>; vehicles: Record<string, { empties: Record<string, unknown>; parts: Record<string, unknown> }>; characters: { base: { clips: Record<string, unknown> } } }
const pack = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8')) as Pack;

test('every vehicle, person and animation is in the packed models', () => {
  for (const id of VEHICLE_IDS) {
    for (const name of [`VEH_${id}`, `VEH_${id}_LOD1`]) expect(name in pack.meshes, name).toBe(true);
    expect('Seat_Driver' in pack.vehicles[id]!.empties, id).toBe(true);
  }
  for (const id of CHARACTER_IDS) for (const name of [`CHAR_${id}`, `CHAR_${id}_LOD1`]) expect(name in pack.meshes, name).toBe(true);
  for (const a of ANIMATIONS) expect(a in pack.characters.base.clips, a).toBe(true);
  for (const leg of ['Leg_FL', 'Leg_FR', 'Leg_RL', 'Leg_RR']) expect(leg in pack.vehicles['donkey_cart']!.parts, leg).toBe(true);
});

test('a donkey is never hurt and needs no fuel', () => {
  const rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world, at = w.city.placeRoadside('sabzi_mandi');
  const cart = w.vehicles.spawn('donkey_cart', at.x, at.y, at.z, at.yaw, 'owned'), car = w.vehicles.spawn('sedan', at.x + 40, at.y, at.z + 40, at.yaw, 'owned');
  moveTo(rig, at.x + 2, at.z); w.player.driving.takeSeat(cart);
  expect(rig.sim.view.player.anim).toBe('sit');
  const fuel = cart.fuel;
  rig.input.throttle = 1; run(rig, 5);
  expect(cart.speed).toBeGreaterThan(1.5); expect(cart.speed * 3.6).toBeLessThan(25);
  expect(w.vehicles.damage(cart, 12, cart.pose.x, cart.pose.z, true)).toBe(0);
  expect(cart.health).toBe(1); expect(cart.fuel).toBe(fuel); expect(cart.lights).toBe(false);
  expect(w.vehicles.damage(car, 12, car.pose.x, car.pose.z, true)).toBeGreaterThan(0);
});

test('carts and loaders carry goods', () => {
  const w = quiet(makeSim({ density: 0.2 })).sim.world;
  for (const type of ['loader', 'donkey_cart'] as const) expect(w.vehicles.spawn(type, 0, 0, 0, 0, 'traffic').loaded).toBeGreaterThan(0.5);
  expect(w.vehicles.spawn('sedan', 9, 0, 0, 0, 'traffic').loaded).toBe(0);
});

test('a small crowd on a phone keeps to fewer kinds of people, and a full one shows all', () => {
  const kinds = (density: number): number => {
    const rig = quiet(makeSim({ density })), at = rig.sim.world.places.stand('station');
    rig.sim.world.clock.view.minutes = 660;
    moveTo(rig, at.x, at.z);
    let most = 0;
    for (let i = 0; i < 20; i++) { run(rig, 2); most = Math.max(most, new Set(rig.sim.world.people.list.map((n) => n.char)).size); }
    return most;
  };
  expect(kinds(0.325)).toBeLessThanOrEqual(11);
  expect(kinds(1)).toBeGreaterThan(11);
});
