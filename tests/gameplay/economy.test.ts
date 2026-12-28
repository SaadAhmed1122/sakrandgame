import { expect, test } from 'vitest';
import { ECONOMY, PLAYER } from '../../src/data/balance';
import { SHOPS } from '../../src/data/shops';
import { makeSim, of, quiet, run, type Rig } from './helpers';

/** Walks up to a marker's position and presses the interact key. */
function use(rig: Rig, marker: string): void {
  run(rig, 0.1);
  const m = rig.sim.view.markers.find((k) => k.id === marker);
  if (!m) throw new Error(`No marker ${marker}`);
  rig.sim.world.player.teleport(m.x, m.z, 0, m.y);
  run(rig, 0.1);
  rig.input.interact = true;
  run(rig, 0.1);
}

test('every shop opens at its marker in opening hours', () => {
  const rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world;
  w.clock.advance(180);
  for (const s of SHOPS) {
    rig.log.length = 0;
    use(rig, `shop_${s.id}`);
    expect(of(rig, 'shop').map((e) => e.id), s.id).toEqual([s.id]);
    rig.intents.emit('closeShop', {});
  }
});

test('buying takes the exact price, and nothing without money', () => {
  const rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world;
  use(rig, 'shop_tea_stall');
  rig.intents.emit('buy', { shop: 'tea_stall', item: 'tea' });
  expect(w.economy.money).toBe(PLAYER.startMoney - 50);
  w.economy.takeUpTo(1e9);
  rig.intents.emit('buy', { shop: 'tea_stall', item: 'tea' });
  expect(w.economy.money).toBe(0);
  // A shop that is not open cannot be bought from.
  w.economy.earn(500_000);
  rig.intents.emit('buy', { shop: 'dealer', item: 'buy_van' });
  expect(w.economy.money).toBe(500_000);
});

test('a bought vehicle is delivered and can be driven', () => {
  const rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world;
  w.clock.advance(120); w.economy.earn(100_000);
  use(rig, 'shop_dealer');
  rig.intents.emit('buy', { shop: 'dealer', item: 'buy_motorbike' });
  expect(w.economy.owned.entries.map((e) => e.type)).toEqual(['motorbike']);
  run(rig, 1);
  expect(w.economy.owned.find(w.economy.owned.entries[0]!.key)).not.toBeNull();
});

test('the shop property pays every morning and cannot be bought twice', () => {
  const rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world;
  w.clock.advance(120); w.economy.earn(200_000);
  use(rig, 'shop_estate_shop');
  rig.intents.emit('buy', { shop: 'estate_shop', item: 'property_shop' });
  const after = w.economy.money;
  expect(after).toBe(PLAYER.startMoney + 200_000 - 60_000);
  rig.intents.emit('buy', { shop: 'estate_shop', item: 'property_shop' });
  expect(w.economy.money).toBe(after);
  w.clock.advance(1440); run(rig, 0.2);
  expect(w.economy.money).toBe(after + ECONOMY.shopIncome);
});

test('fuel and repair are priced by what is missing', () => {
  const rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world, at = w.city.placeRoadside('garage');
  w.clock.advance(120); w.economy.earn(10_000);
  const v = w.vehicles.spawn('sedan', at.x, at.y, at.z, at.yaw, 'task');
  w.player.driving.takeSeat(v); v.health = 0.5;
  run(rig, 0.2);
  const before = w.economy.money;
  w.economy.openShop('garage');
  rig.intents.emit('buy', { shop: 'garage', item: 'repair' });
  expect(v.health).toBe(1);
  expect(before - w.economy.money).toBe(1000);
});
