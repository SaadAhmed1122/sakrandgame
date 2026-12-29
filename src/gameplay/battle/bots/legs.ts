import { wrapAngle, yawTo } from '../../../core/contracts';
import { NAV } from '../../../data/battleBots';
import type { Brain, Mind } from './brain';
import { FREE } from './grid';
import { heading } from './travel';

/** Every tick: legs and eyes. Writes the moving part of the command. */
export function move(m: Mind, b: Brain, dt: number): void {
  const c = b.f.cmd, way = b.legs === 'way' ? heading(m, b, dt) : b.legs === 'strafe' ? sideways(m, b) : null;
  b.f.cmd.moveX = c.moveY = 0;
  c.crouch = b.crouch && way === null;
  c.sprint = b.sprint;
  gaze(m, b, way);
  if (way === null) return;
  const off = wrapAngle(way - c.yaw);
  c.moveY = Math.cos(off); c.moveX = -Math.sin(off);
}

/** Beside the line to the target, a little nearer or farther. Turns round at walls. */
function sideways(m: Mind, b: Brain): number | null {
  const p = b.f.view.pose, { foe } = b;
  if (!foe.who) return null;
  const to = yawTo(foe.x - p.x, foe.z - p.z);
  for (let k = 0; k < 2; k++) {
    const way = to + Math.atan2(b.strafe, b.ahead);
    if (m.grid.kind(p.x + Math.sin(way) * NAV.cell, p.z + Math.cos(way) * NAV.cell) === FREE) return way;
    b.strafe = -b.strafe;
  }
  return null;
}

/** Looks where it goes and glances aside; somebody who stands still looks all around. */
function gaze(m: Mind, b: Brain, way: number | null): void {
  const now = m.a.time;
  if (now < b.turnUntil && b.task !== 'circle') { b.look = b.turnTo; return; }
  if (now > b.glanceAt) {
    b.glanceAt = now + m.rng.range(0.9, 2.2);
    if (way !== null) b.glance = m.rng.chance(0.45) ? m.rng.range(-0.95, 0.95) : 0;
    else if (b.task !== 'fight' && b.task !== 'search') { b.look = wrapAngle(b.look + m.rng.range(-1.7, 1.7)); }
  }
  if (way !== null && b.task !== 'search') b.look = wrapAngle(way + b.glance);
}
