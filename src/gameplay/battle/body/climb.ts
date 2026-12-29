import { LOOT } from '../../../data/lootTable';
import { BODY } from '../../../data/weapons';
import { approachAngle } from '../../geometry';
import type { Arena, Fighter } from '../types';
import { gestureOf } from './gesture';
import { clearOf, type Motion } from './motion';

/** The farthest first would jump over a thin wall, so the nearest that carries counts. */
const REACHES = [0.42, 0.55, 0.7, 0.9] as const;

/** Looks for an edge in front that hands can hold, and begins to climb. */
export function startClimb(a: Arena, f: Fighter, m: Motion, yaw: number): boolean {
  const p = f.view.pose, dx = Math.sin(yaw), dz = Math.cos(yaw), reach = f.bot ? LOOT.climb : BODY.climb;
  for (const d of REACHES) {
    const x = p.x + dx * d, z = p.z + dz * d, top = Math.max(a.collision.supportHeight(x, z, p.y, reach), a.city.groundHeight(x, z, p.y));
    if (top <= p.y + BODY.stepUp || top > p.y + reach || a.closed(x, z, BODY.radius) || !clearOf(a, x, z, top)) continue;
    m.climb = 0; m.climbTime = BODY.climbSeconds + BODY.climbPerMetre * (top - p.y);
    m.x0 = p.x; m.y0 = p.y; m.z0 = p.z; m.x1 = x; m.y1 = top; m.z1 = z;
    m.vx = m.vz = 0; f.vy = 0; f.crouched = false;
    gestureOf(f).climbing = true;
    return true;
  }
  return false;
}

/** First up, then over the edge. */
export function climbOn(f: Fighter, m: Motion, dt: number): void {
  const p = f.view.pose, k = Math.min(1, (m.climb += dt) / m.climbTime), up = Math.min(1, k / 0.65), over = Math.max(0, (k - 0.45) / 0.55);
  p.y = m.y0 + (m.y1 - m.y0) * up; p.x = m.x0 + (m.x1 - m.x0) * over; p.z = m.z0 + (m.z1 - m.z0) * over;
  p.yaw = approachAngle(p.yaw, Math.atan2(m.x1 - m.x0, m.z1 - m.z0), BODY.turn * dt);
  f.speed = 0;
  if (k < 1) return;
  m.climb = -1; f.grounded = true;
  gestureOf(f).climbing = false;
}
