import { yawTo } from '../../../core/contracts';
import { SENSES } from '../../../data/battleBots';
import { armed, reachOf } from './arms';
import type { Brain, Mind } from './brain';
import { FREE } from './grid';
import { go, stop } from './travel';

/** A noise: turn to it, wait what comes, or go and look. True while it is busy with that. */
export function listen(m: Mind, b: Brain): boolean {
  const { ear, f } = b, now = m.a.time, p = f.view.pose;
  if (ear.handled || now - ear.at > SENSES.remember) return now < b.turnUntil && b.task === 'listen';
  ear.handled = true;
  const d = Math.hypot(ear.x - p.x, ear.z - p.z), ready = armed(f) && f.health > 55;
  if (d < 45 || (ear.shot && d < 90)) { b.turnTo = yawTo(ear.x - p.x, ear.z - p.z); b.turnUntil = now + m.rng.range(1.2, 2.6); }
  if (!ready) return false;
  if (ear.shot && d > 30 && d < 230 && b.done && m.rng.chance(b.nature.hunt * 0.35)) return near(m, b, ear.x, ear.z, d);
  if (ear.shot || d > 28) return false;
  if (m.rng.chance(b.nature.hunt * 0.6)) return near(m, b, ear.x, ear.z, d);
  if (b.travel.active && b.task !== 'hold' && !m.rng.chance(0.4)) return false;
  stop(b);
  b.task = 'listen'; b.sprint = false; b.crouch = m.rng.chance(b.nature.cover);
  return true;
}

/** Goes to where it heard something, not quite up to it. */
function near(m: Mind, b: Brain, x: number, z: number, d: number): boolean {
  if (m.a.zone.outside(x, z)) return false;
  const p = b.f.view.pose, keep = Math.min(d * 0.8, Math.max(4, reachOf(b.f) * 0.3)), k = (d - keep) / d;
  go(m, b, p.x + (x - p.x) * k, p.z + (z - p.z) * k);
  b.task = 'roam'; b.sprint = d > 60; b.crouch = false; b.stayUntil = 0;
  return true;
}

/** Nothing to do: from one hiding place to the next, always inside the coming circle. */
export function roam(m: Mind, b: Brain): void {
  const { travel, f } = b, now = m.a.time;
  if (travel.active && b.task === 'roam') return;
  if (now < b.stayUntil) { stop(b); b.task = 'hold'; b.sprint = false; b.crouch = b.nature.cover > 0.7 && now > b.stayUntil - 60 && m.a.zone.view.phase > 1; return; }
  if (b.task === 'roam' && travel.arrived) {
    travel.arrived = false;
    b.stayUntil = now + (b.done ? m.rng.range(b.nature.stay[0], b.nature.stay[1]) : 0.5);
    return;
  }
  const v = m.a.zone.view, to = v.white ?? v.blue, p = f.view.pose, far = b.done ? 1 : 1.6;
  let best = -1, x = to.x, z = to.z;
  for (let i = 0; i < 8; i++) {
    const turn = m.rng.next() * Math.PI * 2, d = m.rng.range(25, 90) * far, cx = p.x + Math.sin(turn) * d, cz = p.z + Math.cos(turn) * d;
    if (Math.hypot(cx - to.x, cz - to.z) > Math.max(4, to.r * 0.92) || m.grid.kind(cx, cz) !== FREE) continue;
    const good = Math.min(4, m.grid.shelter(cx, cz)) * b.nature.cover + m.rng.next();
    if (good > best) { best = good; x = cx; z = cz; }
  }
  if (best < 0 && Math.hypot(p.x - x, p.z - z) < 8) { stop(b); b.stayUntil = now + 4; b.task = 'hold'; return; }
  travel.failed = false;
  go(m, b, x, z);
  b.task = 'roam'; b.sprint = !b.done || b.nature.hunt > 0.5; b.crouch = false;
}
