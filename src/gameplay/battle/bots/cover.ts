import { AIM } from '../../../core/battle';
import { yawTo } from '../../../core/contracts';
import { FIGHT } from '../../../data/battleBots';
import type { Brain, Mind } from './brain';
import { FREE } from './grid';

/** First away from the danger, then sideways, last towards it. */
const TURNS = [0, 0.8, -0.8, 1.5, -1.5, 2.2, -2.2, Math.PI] as const;
const spot = { x: 0, z: 0 };

/** Looks for a place near by that somebody at (x, z) cannot see. Goes on in the next thought when the rays are used up: null means not yet. */
export function findCover(m: Mind, b: Brain, x: number, y: number, z: number): boolean | null {
  const p = b.f.view.pose, away = yawTo(p.x - x, p.z - z), all = TURNS.length * FIGHT.cover.length;
  for (let rays = 0; b.coverTry < all; ) {
    const k = b.coverTry++, turn = away + TURNS[k % TURNS.length], d = FIGHT.cover[Math.floor(k / TURNS.length)], cx = p.x + Math.sin(turn) * d, cz = p.z + Math.cos(turn) * d;
    if (m.grid.kind(cx, cz) !== FREE || m.a.zone.outside(cx, cz) || !m.grid.clear(p.x, p.z, cx, cz)) continue;
    if (hides(m, cx, p.y, cz, x, y, z)) { b.coverX = cx; b.coverZ = cz; b.coverTry = 0; return true; }
    if (++rays >= FIGHT.coverRays || m.rays <= 0) return null;
  }
  b.coverTry = 0;
  return false;
}

/** A wall stands between a crouched person here and the eyes of somebody there. */
export function hides(m: Mind, cx: number, cy: number, cz: number, x: number, y: number, z: number): boolean {
  const dx = x - cx, dy = y + AIM.stand - cy - 1, dz = z - cz, d = Math.hypot(dx, dy, dz);
  m.rays--;
  return m.a.collision.raycast(cx, cy + 1, cz, dx, dy, dz, d) < d - 0.8;
}

/** A free place some way off from a danger, inside the circle. */
export function refuge(m: Mind, b: Brain, x: number, z: number, metres: number): { x: number; z: number } | null {
  const p = b.f.view.pose, away = yawTo(p.x - x, p.z - z), v = m.a.zone.view, to = v.white ?? v.blue, far = Math.max(to.r * 0.9, Math.hypot(p.x - to.x, p.z - to.z));
  for (let i = 0; i < 12; i++) {
    const turn = away + m.rng.range(-0.25, 0.25) * i, d = metres * m.rng.range(0.6, 1.1), cx = p.x + Math.sin(turn) * d, cz = p.z + Math.cos(turn) * d;
    // Never out of the coming circle, or it would have to turn round at once.
    if (m.grid.kind(cx, cz) !== FREE || Math.hypot(cx - to.x, cz - to.z) > far) continue;
    spot.x = cx; spot.z = cz;
    return spot;
  }
  return null;
}

