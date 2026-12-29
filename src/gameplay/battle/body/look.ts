import { ANIM_SPEED, type AnimId } from '../../../core/contracts';
import { SHOOTING, WEAPONS } from '../../../data/weapons';
import { approach } from '../../geometry';
import type { Fighter } from '../types';
import { gestureOf } from './gesture';

const RELOAD_CLIP = 2, STILL = 0.12;

/** Everything that the drawing needs to know about a fighter. */
export function dress(f: Fighter, dt: number): void {
  const { view: v, bag } = f, busy = f.mode !== 'ground' || f.using !== null;
  v.helmet = bag.helmet?.level ?? 0; v.vest = bag.vest?.level ?? 0; v.pack = bag.pack;
  v.chute = f.mode === 'chute';
  v.gun = busy ? null : bag.slot === 3 ? 'bat' : bag.slot === 4 ? bag.throwId : bag.guns[bag.slot]?.id ?? null;
  const armed = !busy && bag.slot < 3 && v.gun !== null;
  v.pose.pitch = approach(v.pose.pitch, armed && isUp(f) ? f.cmd.pitch + f.kickPitch : 0, 8 * dt);
  if (f.mode === 'fall' || f.mode === 'chute') { set(f, f.mode === 'fall' ? 'skydive' : 'chute', 1); return; }
  if (f.mode === 'ground') posture(f, armed);
}

/** The weapon is at the shoulder: aiming, or a shot not long ago. */
export const isUp = (f: Fighter): boolean => (f.ads > 0.05 || f.cmd.ads || gestureOf(f).sinceShot < SHOOTING.upAfterShot) && f.bag.slot < 3 && f.reloading === 0;

function posture(f: Fighter, armed: boolean): void {
  const g = gestureOf(f), { speed } = f, gun = f.bag.slot < 3 ? f.bag.guns[f.bag.slot as 0 | 1 | 2] : null;
  if (g.climbing || !f.grounded) set(f, armed ? 'gun_jump' : g.climbing || f.vy > 0 ? 'jump' : 'fall', 1);
  else if (f.using) set(f, 'heal', 1);
  else if (g.kind) set(f, g.kind, 1);
  else if (f.reloading > 0 && gun) set(f, 'gun_reload', RELOAD_CLIP / WEAPONS[gun.id].reload);
  else if (f.crouched) pace(f, armed ? 'gun_crouch' : 'crouch_idle', armed ? 'gun_crouch_walk' : 'crouch_walk', speed);
  else if (armed && isUp(f) && speed < 2.6) pace(f, 'gun_aim', 'gun_aim_walk', speed);
  else if (armed) pace(f, 'gun_idle', speed < 2.4 ? 'gun_walk' : speed < 4.7 ? 'gun_run' : 'gun_sprint', speed);
  else pace(f, f.view.gun === 'bat' ? 'bat_wait' : 'idle', speed < 2.4 ? 'walk' : speed < 4.7 ? 'run' : 'sprint', speed);
}

/** The feet stay on the ground: the clip plays as fast as the body moves. */
function pace(f: Fighter, still: AnimId, moving: AnimId, speed: number): void {
  if (speed < STILL) set(f, still, 1); else set(f, moving, speed / (ANIM_SPEED[moving] ?? 1));
}
function set(f: Fighter, anim: AnimId, rate: number): void { f.view.anim = anim; f.view.animRate = rate; }
