import * as THREE from 'three';
import { expect, it } from 'vitest';
import { AIM } from '../../src/core/battle';
import type { SimView } from '../../src/core/contracts';
import { BattleCamera } from '../../src/render/battleCamera';
import { realCity } from '../gameplay/helpers';
it('looks along the line of the bullets', () => {
  const { city, collision } = realCity(), cam = new THREE.PerspectiveCamera(70, 1.6, 0.25, 6000), rig = new BattleCamera(city, collision, { value: { fov: 70 } } as never);
  let worst = 0;
  for (const id of ['station', 'shahi_bazaar', 'bus_stop']) for (let k = 0; k < 60; k++) {
    const p = city.placePosition(id), yaw = k * 0.7, pitch = ((k % 9) - 4) * 0.25, x = p.x, z = p.z, y = p.y;
    const pose = { x, y, z, yaw, pitch: 0, roll: 0, px: x, py: y, pz: z, pyaw: yaw, ppitch: 0, proll: 0 }, player = { pose, anim: 'gun_aim' };
    const me = { mode: 'ground', ads: k % 2 === 0, scope: k % 3 === 0 ? 4 : 1, kickYaw: 0.02, kickPitch: 0.03 };
    rig.reset();
    for (let i = 0; i < 90; i++) rig.update(cam, { player, npcs: [] } as unknown as SimView, { me, watching: null } as never, 1, 1 / 60, yaw, pitch, new THREE.Vector3());
    const rx = -Math.cos(yaw), rz = Math.sin(yaw), h = y + AIM.stand, side = Math.min(AIM.side, Math.max(0, collision.raycast(x, h, z, rx, 0, rz, AIM.side + AIM.wallGap) - AIM.wallGap));
    const d = cam.getWorldDirection(new THREE.Vector3()), o = new THREE.Vector3(x + rx * side, h, z + rz * side).sub(cam.position);
    worst = Math.max(worst, o.sub(d.clone().multiplyScalar(o.dot(d))).length());
    expect(Math.asin(d.y)).toBeCloseTo(pitch + 0.03, 3);
  }

  expect(worst).toBeLessThan(0.002);
});

it('stays outside the aeroplane when somebody on board is watched', () => {
  const { city, collision } = realCity(), cam = new THREE.PerspectiveCamera(70, 1.6, 0.25, 6000), rig = new BattleCamera(city, collision, { value: { fov: 70 } } as never);
  const pose = { x: 0, y: 260, z: 0, yaw: 0, pitch: 0, roll: 0, px: 0, py: 260, pz: 0, pyaw: 0, ppitch: 0, proll: 0 }, me = { mode: 'out', ads: false, scope: 1, kickYaw: 0, kickPitch: 0 };
  const far = (visible: boolean, anim: string): number => {
    rig.reset();
    for (let i = 0; i < 240; i++) rig.update(cam, { player: { id: 1, pose, anim: 'out' }, npcs: [{ id: 2, pose, anim, visible }] } as unknown as SimView, { me, watching: 2 } as never, 1, 1 / 60, 0, 0, new THREE.Vector3());
    return Math.hypot(cam.position.x, cam.position.z);
  };
  expect(far(false, 'idle')).toBeGreaterThan(30);
  expect(far(true, 'chute')).toBeGreaterThan(6);
  expect(far(true, 'gun_idle')).toBeLessThan(5);
});
