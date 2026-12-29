import { expect, it } from 'vitest';
import { AREA_RADIUS, CENTRES } from '../../src/gameplay/battle/arena';
import { ClosedGround } from '../../src/gameplay/battle/ground';
import { createLoot } from '../../src/gameplay/battle/loot/loot';
import type { Arena } from '../../src/gameplay/battle/types';
import { createZone } from '../../src/gameplay/battle/zone/zone';
import { Rng } from '../../src/gameplay/random';
import { realCity } from './helpers';

const s = realCity(), ground = new ClosedGround(s.city.json);
function arena(id: string, seed: number): Arena {
  const rng = new Rng(seed), p = s.city.placePosition(id);
  const part = {
    ...s, events: { emit: () => undefined }, rng, area: { x: p.x + rng.range(-120, 120), z: p.z + rng.range(-120, 120), r: AREA_RADIUS }, time: 0, tick: 0,
    closed: (x: number, z: number, m = 0) => ground.contains(x, z, m), noise: () => undefined,
  };
  return part as unknown as Arena;
}

it.each([...CENTRES])('%s has good circles and enough loot', (id) => {
  let circles = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const zone = createZone(arena(id, seed));
    let last = '';
    for (let t = 0; t < 760; t++) {
      const w = zone.view.white, key = w ? `${w.x},${w.z},${w.r}` : '';
      if (w && key !== last) { circles++; expect(ground.contains(w.x, w.z, 20), `seed ${seed}`).toBe(false); expect(s.city.isWater(w.x, w.z), `seed ${seed}`).toBe(false); }
      last = key;
      zone.step(1);
    }
    expect(zone.view.blue.r).toBeLessThan(0.01);
  }
  expect(circles).toBe(60 * 6);
  const a = arena(id, 1), loot = createLoot(a);
  loot.spawnAll();
  const n = loot.near(a.area.x, 0, a.area.z, AREA_RADIUS).length;
  expect(n).toBeGreaterThan(900);
  expect(n).toBeLessThan(1400);
});
