import { expect, it } from 'vitest';
import { createBus } from '../../src/core/bus';
import { AIM, GUN_IDS } from '../../src/core/battle';
import type { GameEvents, Intents } from '../../src/core/contracts';
import { createBattle } from '../../src/gameplay/battle';
import { idleInput } from '../../src/gameplay/world';
import { realCity } from './helpers';

it('hits what the crosshair shows, through the input of the player, in the real town', () => {
  const missed: string[] = [];
  let shots = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { city, collision, roads } = realCity(), sim = createBattle({ city, collision, roads, events: createBus<GameEvents>(), intents: createBus<Intents>(), difficulty: 'normal', seed, density: 1 }), m = sim.match, me = m.me, foe = m.fighters[1]!;
    m.bots = { step: () => undefined, hear: () => undefined };
    const gun = GUN_IDS[seed % GUN_IDS.length]!, metres = gun === 'shotgun' ? 8 : 8 + seed * 3, n = roads.nearestOnRoad(m.area.x + seed * 17, m.area.z, 0);
    m.body.place(me, n.x, n.y, n.z, n.yaw); me.bag.add(gun, 1); me.cmd.slot = gun === 'pistol' ? 2 : 0;
    const x = n.x + Math.sin(n.yaw) * metres, z = n.z + Math.cos(n.yaw) * metres, y = city.groundHeight(x, z, n.y);
    m.body.place(foe, x, y, z, n.yaw + Math.PI);
    if (collision.raycast(n.x, n.y + 1.2, n.z, Math.sin(n.yaw), 0, Math.cos(n.yaw), metres) < metres) continue;
    const input = { ...idleInput(), camYaw: n.yaw, battle: { camPitch: 0, fire: false, ads: true, reload: false, nextMode: false, heal: false, slot: null } };
    for (let i = 0; i < 60; i++) sim.step(input);
    // As a player does: put the middle of the picture on the chest.
    const p = me.view.pose, q = foe.view.pose;
    for (let k = 0; k < 4; k++) { const ox = p.x - Math.cos(input.camYaw) * AIM.side, oz = p.z + Math.sin(input.camYaw) * AIM.side; input.camYaw = Math.atan2(q.x - ox, q.z - oz); input.battle.camPitch = Math.atan2(q.y + 1.2 - (p.y + AIM.stand), Math.hypot(q.x - ox, q.z - oz)); }
    for (let i = 0; i < 90; i++) { input.battle.fire = i % 40 < 2; sim.step(input); }
    shots++;
    if (foe.health >= 100) missed.push(`seed ${seed} ${gun} ${metres} m`);
    sim.dispose();
  }
  expect(shots).toBeGreaterThan(8);
  expect(missed).toEqual([]);
});
