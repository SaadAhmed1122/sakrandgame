import { expect, it } from 'vitest';
import { battle } from './battleRig';

/** Yards between houses, walled in on all sides. Somebody can come down there with the parachute. */
it.each([[55.5, -327], [-6, 19.7]])('the player can climb out of the yard at %s, %s', (x, z) => {
  const r = battle({ seed: 3 }), me = r.m.me;
  let best = 0;
  for (let k = 0; k < 16 && best < 8; k++) {
    r.m.body.place(me, x, 0, z, 0);
    me.cmd.yaw = (k / 16) * Math.PI * 2; me.cmd.moveY = 1;
    r.step(60 * 8, () => { me.cmd.jump = r.m.tick % 20 === 0; });
    best = Math.max(best, Math.hypot(me.view.pose.x - x, me.view.pose.z - z));
  }
  expect(best).toBeGreaterThan(8);
});
