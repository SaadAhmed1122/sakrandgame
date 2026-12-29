import type { Circle } from '../../../core/battle';
import { yawTo } from '../../../core/contracts';
import { ZONE_PHASES } from '../../../data/zonePhases';
import type { Brain, Mind } from './brain';
import { FREE } from './grid';
import { go } from './travel';

/** Metres of real way for one metre of straight line, and metres per second on it. */
const DETOUR = 1.4, SPEED = 5.2;
/** Once on the way, it does not turn back for this many seconds of spare time. */
const FIRM = 25;

/** Time to leave for the next circle? Counts the way and how soon the edge gets here. */
export function mustGo(m: Mind, b: Brain): boolean {
  const p = b.f.view.pose, { zone } = m.a, v = zone.view, { white } = v;
  if (zone.outside(p.x, p.z)) return true;
  if (!white) return Math.hypot(p.x - v.blue.x, p.z - v.blue.z) > 2;
  const way = Math.hypot(p.x - white.x, p.z - white.z) - white.r * 0.95;
  if (way <= (white.r > 0 ? 0 : 2)) return false;
  const inside = Math.max(0, -zone.beyond(p.x, p.z)), share = inside / (inside + way), { shrink } = ZONE_PHASES[v.phase - 1];
  const left = v.shrinking ? v.seconds * share : v.seconds + shrink * share;
  return (way * DETOUR) / SPEED + b.nature.early * b.luck + (b.task === 'circle' ? FIRM : 0) > left;
}

/** To a place of its own in the white circle, on the side it comes from, with a wall beside it. */
export function goIn(m: Mind, b: Brain): void {
  const v = m.a.zone.view, to = v.white ?? v.blue;
  // Somebody who cannot get to one place tries another.
  if (b.circleR !== to.r || b.travel.failed) { b.circleR = to.r; b.travel.failed = false; place(m, b, to); }
  go(m, b, b.circleX, b.circleZ);
}

function place(m: Mind, b: Brain, to: Circle): void {
  const p = b.f.view.pose, from = yawTo(p.x - to.x, p.z - to.z), { rng, grid } = m;
  let best = -1;
  b.circleX = to.x; b.circleZ = to.z;
  for (let i = 0; i < 10; i++) {
    const turn = from + rng.range(-1, 1), d = to.r * rng.range(to.r < 45 ? 0.05 : 0.35, 0.85), x = to.x + Math.sin(turn) * d, z = to.z + Math.cos(turn) * d;
    if (grid.kind(x, z) !== FREE) continue;
    const good = Math.min(3, grid.shelter(x, z)) + rng.next();
    if (good > best) { best = good; b.circleX = x; b.circleZ = z; }
  }
}
