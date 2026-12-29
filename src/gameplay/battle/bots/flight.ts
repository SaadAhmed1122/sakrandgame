import { yawTo } from '../../../core/contracts';
import { LANDING, NAV } from '../../../data/battleBots';
import { LANDMARK_LOOT, RICH_PLACES } from '../../../data/lootTable';
import { FLIGHT } from '../../../data/weapons';
import type { Brain, Mind } from './brain';
import { newWay } from './grid';

interface Target { x: number; z: number; hot: boolean; taken: number; /** Metres along the line of the plane, and beside it. */ along: number; off: number }
const spot = { x: 0, z: 0 }, way = newWay();

/** Shares the town out before the jump: busy places near landmarks for some, quiet lanes for the others. */
export function planLandings(m: Mind): void {
  const { route } = m.a.planes, length = Math.hypot(route.to.x - route.from.x, route.to.z - route.from.z) || 1, dx = (route.to.x - route.from.x) / length, dz = (route.to.z - route.from.z) / length;
  const targets = places(m).filter((t) => {
    const x = t.x - route.from.x, z = t.z - route.from.z;
    t.along = x * dx + z * dz; t.off = Math.abs(x * dz - z * dx);
    return t.off < LANDING.long && t.along > 150 && t.along < length - 330;
  });
  for (const b of m.brains) {
    const t = choose(m, b, targets);
    if (!t) { b.jumpAt = route.start + (length * m.rng.range(0.35, 0.7)) / route.speed; continue; }
    t.taken++;
    settle(m, b, t);
    b.jumpAt = route.start + (t.along - LANDING.before + m.rng.range(-35, 35)) / route.speed;
  }
}

/** A spot beside the middle of the place from which a street can be reached: many yards between houses have no way out. */
function settle(m: Mind, b: Brain, t: Target): void {
  const road = m.a.roads.nearestOnRoad(t.x, t.z, 0);
  b.tx = road.x; b.tz = road.z;
  for (let i = 0; i < 6; i++) {
    if (!m.grid.nearFree(t.x + m.rng.range(-LANDING.spread, LANDING.spread), t.z + m.rng.range(-LANDING.spread, LANDING.spread), spot)) continue;
    const { x, z } = spot, r = m.a.roads.nearestOnRoad(x, z, 0);
    if (r.dist > NAV.local) continue;
    m.grid.find(x, z, r.x, r.z, way);
    if (!way.whole && (!way.count || Math.hypot(way.at[way.count * 2 - 2] - r.x, way.at[way.count * 2 - 1] - r.z) > 3)) continue;
    b.tx = x; b.tz = z;
    return;
  }
}

function places(m: Mind): Target[] {
  const { area, city } = m.a, out: Target[] = [], add = (x: number, z: number, hot: boolean): void => {
    if (Math.hypot(x - area.x, z - area.z) < area.r * 0.9 && !m.a.closed(x, z, 8)) out.push({ x, z, hot, taken: 0, along: 0, off: 0 });
  };
  for (const p of city.json.places) if (RICH_PLACES.includes(p.kind)) add(p.x, -p.y, true);
  for (const asset of Object.keys(LANDMARK_LOOT)) for (const [x, y] of city.json.instances[asset] ?? []) add(x, -y, true);
  for (let i = 0; i < 160; i++) {
    const at = m.rng.next() * Math.PI * 2, d = Math.sqrt(m.rng.next()) * area.r * 0.85, r = m.a.roads.nearestOnRoad(area.x + Math.sin(at) * d, area.z + Math.cos(at) * d, 0);
    if (r.dist < 60) add(r.x, r.z, false);
  }
  return out;
}

/** The best of a few random ones: each kind of person values company differently. */
function choose(m: Mind, b: Brain, targets: readonly Target[]): Target | null {
  if (!targets.length) return null;
  const wantsHot = m.rng.chance(b.nature.crowd);
  let best: Target | null = null, most = -Infinity;
  for (let i = 0; i < 12; i++) {
    const t = m.rng.pick(targets);
    let near = 0;
    for (const o of targets) if (o.taken && Math.hypot(o.x - t.x, o.z - t.z) < LANDING.crowdRadius) near += o.taken;
    const score = (t.hot === wantsHot ? 3 : 0) - Math.max(0, near - (wantsHot ? LANDING.hot : LANDING.quiet) + 1) * 2 - t.off / 200 + m.rng.next();
    if (score > most) { most = score; best = t; }
  }
  return best;
}

/** Every tick in the plane and in the air. */
export function fly(m: Mind, b: Brain): void {
  const { f } = b, c = f.cmd, p = f.view.pose;
  c.moveX = 0; c.sprint = c.crouch = c.fire = c.ads = false; c.pitch = 0;
  if (f.mode === 'plane') { c.moveY = 0; c.jump = m.a.time >= b.jumpAt; return; }
  const dx = b.tx - p.x, dz = b.tz - p.z, d = Math.hypot(dx, dz);
  c.yaw = b.look = d > 1 ? yawTo(dx, dz) : b.look;
  c.moveY = Math.min(1, d / 6);
  if (f.mode === 'fall') c.jump = (p.y / FLIGHT.chute) * LANDING.glide < d + 30;
}
