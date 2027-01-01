import { expect, test } from 'vitest';
import { HEAT } from '../../src/data/balance';
import { makeSim, moveTo, of, quiet, run, type Rig } from './helpers';

test('crimes raise the stars step by step', () => {
  // How many cars arrive within 12 s depends on the streets nearby: one to five, with this seed five.
  const rig = quiet(makeSim({ seed: 3 })), w = rig.sim.world;
  w.wanted.crime(HEAT.crash, 'crash');
  expect(w.wanted.stars).toBe(0);
  const seen: number[] = [];
  for (let i = 0; i < 12; i++) { w.wanted.crime(HEAT.crash * 1.5, 'crash'); seen.push(w.wanted.stars); }
  expect(new Set(seen)).toEqual(new Set([1, 2, 3, 4, 5]));
  expect(rig.sim.view.hud.stars).toBeLessThanOrEqual(5);
  run(rig, 12);
  expect(w.police.units.length).toBeGreaterThan(1);
});

test('stars fade when nobody sees the player', { timeout: 30_000 }, () => {
  const rig = quiet(makeSim({ density: 0.3 })), w = rig.sim.world;
  w.wanted.setStars(1, 'report');
  // Out in the fields, far from the officers.
  moveTo(rig, 2600, -400);
  run(rig, 120, () => w.wanted.stars === 0);
  expect(w.wanted.stars).toBe(0);
  expect(w.progress.get('evaded')).toBe(1);
});

test('standing still ends in an arrest: refusing the bribe costs the fine', { timeout: 60_000 }, () => {
  // The police need a free way: two times in three they arrive, mostly before a star is lost. Only a stop with both stars counts here.
  const caught = (seed: number): Rig => {
    const r = quiet(makeSim({ seed })), at = r.sim.world.places.stand('sabzi_mandi');
    r.sim.world.economy.earn(5000);
    moveTo(r, at.x, at.z);
    r.sim.world.wanted.setStars(2, 'report');
    run(r, 120, () => of(r, 'bribeOffer').length > 0);
    return r;
  };
  let rig = caught(2);
  for (let seed = 3; seed < 10 && of(rig, 'bribeOffer')[0]?.amount !== 2 * HEAT.bribePerStar; seed++) rig = caught(seed);
  const w = rig.sim.world, before = w.economy.money;
  expect(of(rig, 'bribeOffer')).toEqual([{ amount: 2 * HEAT.bribePerStar }]);
  rig.intents.emit('bribe', { accept: false });
  run(rig, 1);
  expect(of(rig, 'busted')).toEqual([{ fine: 2 * HEAT.finePerStar }]);
  expect(w.economy.money).toBe(before - 2 * HEAT.finePerStar);
  expect(w.wanted.stars).toBe(0);
  const p = w.city.placePosition('police');
  expect(Math.hypot(p.x - w.player.pos.x, p.z - w.player.pos.z)).toBeLessThan(25);
});

test('a police car that drives into the player is not the player\'s crime', () => {
  for (const [mine, theirs, guilty] of [[0, 12, false], [12, 0, true]] as const) {
    const rig = quiet(makeSim({ density: 0.2 })), w = rig.sim.world, at = w.city.placeRoadside('sabzi_mandi');
    const s = Math.sin(at.yaw), c = Math.cos(at.yaw);
    const car = w.vehicles.spawn('sedan', at.x, at.y, at.z, at.yaw, 'task');
    w.player.driving.takeSeat(car);
    const cop = w.vehicles.spawn('police_pickup', at.x + s * 9, at.y, at.z + c * 9, at.yaw + Math.PI, 'police');
    cop.driver = 'police';
    w.vehicles.promote(cop).speed = theirs; cop.speed = theirs;
    w.vehicles.promote(car).speed = mine; car.speed = mine;
    let hit = false;
    rig.events.on('collision', () => { hit = true; });
    run(rig, 1.5, () => hit);
    expect(hit).toBe(true);
    expect(w.wanted.heat > 0).toBe(guilty);
  }
});
