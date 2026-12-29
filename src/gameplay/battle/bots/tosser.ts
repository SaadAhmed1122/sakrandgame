import type { ThrowId } from '../../../core/battle';
import { wrapAngle, yawTo } from '../../../core/contracts';
import { FIGHT, SENSES } from '../../../data/battleBots';
import { THROWING } from '../../../data/weapons';
import type { Brain, Mind } from './brain';
import { refuge } from './cover';
import { go } from './travel';

/** Share of the way in the air; it rolls the rest. */
const AIR = 0.82, HAND = 1.6;

/** Begins a throw to a place, when the way for it is free. */
export function toss(m: Mind, b: Brain, kind: ThrowId, x: number, z: number): boolean {
  const { f } = b, p = f.view.pose, d = Math.hypot(x - p.x, z - p.z), yaw = yawTo(x - p.x, z - p.z), up = angleFor(d * AIR);
  if (b.toss || !f.bag.count(kind) || f.reloading > 0 || f.using) return false;
  const c = Math.cos(up), look = Math.min(d * 0.6, 8);
  m.rays--;
  if (m.a.collision.raycast(p.x, p.y + HAND, p.z, Math.sin(yaw) * c, Math.sin(up), Math.cos(yaw) * c, look) < look) return false;
  b.toss = 1; b.tossYaw = yaw + m.rng.range(-0.06, 0.06); b.tossPitch = up - THROWING.lift; b.tossAt = b.tossEnd = m.a.time;
  f.cmd.throwId = kind;
  return true;
}

/** Lowest angle that carries so far. */
function angleFor(d: number): number {
  const v = THROWING.speed, g = THROWING.gravity;
  for (let up = -0.2; up < 0.75; up += 0.03) {
    const vy = Math.sin(up) * v;
    if ((Math.cos(up) * v * (vy + Math.sqrt(vy * vy + 2 * g * HAND))) / g >= d) return up;
  }
  return 0.75;
}

/** Every tick while the hand is busy: turn, pin, let go. */
export function stepToss(m: Mind, b: Brain): void {
  if (!b.toss) return;
  const { f } = b, c = f.cmd, now = m.a.time;
  if (b.toss === 1) {
    if (now - b.tossAt > 2.2) { end(b); return; }
    if (f.bag.slot !== 4 || now - b.tossAt < 0.45 || Math.abs(wrapAngle(c.yaw - b.tossYaw)) > 0.05 || Math.abs(c.pitch - b.tossPitch) > 0.05) return;
    c.fire = true; b.toss = 2; b.tossEnd = now + THROWING.release + 0.12;
  } else if (now >= b.tossEnd) end(b);
}

function end(b: Brain): void { b.toss = 0; b.swapAt = 0; b.f.cmd.slot = b.f.bag.guns[0] ? 0 : b.f.bag.guns[1] ? 1 : b.f.bag.guns[2] ? 2 : 3; }

/** Runs from a grenade that it can see or has heard fall close by. */
export function duck(m: Mind, b: Brain): boolean {
  const now = m.a.time;
  if (now < b.avoid) return true;
  const p = b.f.view.pose;
  for (const t of m.a.combat.thrown) {
    if (t.kind === 'smoke') continue;
    const dx = t.pose.x - p.x, dz = t.pose.z - p.z, d = Math.hypot(dx, dz);
    if (d > FIGHT.duck || (d > 4 && Math.abs(wrapAngle(yawTo(dx, dz) - b.f.cmd.yaw)) > SENSES.closeCone)) continue;
    const dy = t.pose.y + 0.2 - p.y - 1.5, len = Math.hypot(d, dy);
    m.rays--;
    if (len > 0.5 && m.a.collision.raycast(p.x, p.y + 1.5, p.z, dx, dy, dz, len) < len - 0.3) continue;
    // Not everybody notices it in time.
    if (!m.rng.chance(0.3 + b.skill.toss * 0.6)) continue;
    const to = refuge(m, b, t.pose.x, t.pose.z, 12);
    if (!to) return false;
    go(m, b, to.x, to.z);
    b.task = 'flee'; b.sprint = true; b.crouch = false; b.hiding = false; b.avoid = now + 1.6;
    return true;
  }
  return false;
}
