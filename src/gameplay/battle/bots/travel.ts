import { yawTo } from '../../../core/contracts';
import { NAV } from '../../../data/battleBots';
import { gestureOf } from '../body/gesture';
import type { Brain, Mind } from './brain';
import { FREE, LOW } from './grid';

const spot = { x: 0, z: 0 };
/** Seconds between two looks whether somebody gets on. */
const LOOK = 0.4;

/** Sets out for a place. The same place again changes nothing. */
export function go(m: Mind, b: Brain, x: number, z: number): void {
  const t = b.travel;
  b.legs = 'way';
  if (t.active && Math.hypot(t.gx - x, t.gz - z) < 1.5) return;
  const free = m.grid.kind(x, z) === FREE || !m.grid.nearFree(x, z, spot), p = b.f.view.pose;
  t.active = true; t.stale = true; t.failed = t.arrived = false; t.count = t.node = 0; t.stuck = t.dead = t.plans = 0; t.cross = false; t.ox = p.x; t.oz = p.z; t.look = 0; t.lx = p.x; t.lz = p.z;
  t.gx = free ? x : spot.x; t.gz = free ? z : spot.z;
}

export function stop(b: Brain): void { b.travel.active = false; b.legs = 'stand'; }

/** Searches the next piece of the way, when it is needed and this tick has time for it. */
export function plan(m: Mind, b: Brain): void {
  const t = b.travel;
  if (!t.active || !t.stale || m.searches <= 0) return;
  m.searches--;
  t.stale = false;
  const p = b.f.view.pose, { grid, streets } = m, d = Math.hypot(t.gx - p.x, t.gz - p.z);
  t.at = 0;
  if (circling(b) && wander(m, b)) return;
  if (d < NAV.direct && grid.clear(p.x, p.z, t.gx, t.gz)) { straight(b, t.gx, t.gz); return; }
  if (d < NAV.local) {
    grid.find(p.x, p.z, t.gx, t.gz, t.way);
    if (t.way.whole) return;
    if (lost(b)) return;
    if (t.way.count && t.node >= t.count && t.dead < 2) return;
  }
  if (t.node >= t.count && !t.cross) {
    t.count = streets.find(p.x, p.z, t.gx, t.gz, t.nodes); t.node = 0;
    // The next bridge is far away: through the fields and, if need be, the canal.
    if (streets.length > d * NAV.roundabout + NAV.local) { t.cross = true; t.count = 0; }
  }
  // As far along the road as one can walk straight on.
  for (let k = Math.min(t.count - 1, t.node + 7); k >= t.node; k--) {
    const x = streets.x[t.nodes[k]], z = streets.z[t.nodes[k]];
    if (Math.hypot(x - p.x, z - p.z) > NAV.direct || !grid.clear(p.x, p.z, x, z)) continue;
    straight(b, x, z);
    t.node = k + 1;
    return;
  }
  while (t.node < t.count - 1 && Math.hypot(streets.x[t.nodes[t.node]] - p.x, streets.z[t.nodes[t.node]] - p.z) < 6) t.node++;
  const road = t.node < t.count;
  grid.find(p.x, p.z, road ? streets.x[t.nodes[t.node]] : t.gx, road ? streets.z[t.nodes[t.node]] : t.gz, t.way);
  if (road) t.node++; else if (!t.way.whole && !t.cross) lost(b);
}

/** Counts ways that end short of the goal. After a few of them the goal is out of reach. */
function lost(b: Brain): boolean {
  const t = b.travel;
  if (++t.dead <= 4) return false;
  t.active = false; t.failed = true;
  return true;
}

/** True when the last few searches all began near the same place: two half ways send it to and fro. */
function circling(b: Brain): boolean {
  const t = b.travel, p = b.f.view.pose;
  if (++t.plans < 6) return false;
  const near = Math.hypot(p.x - t.ox, p.z - t.oz) < 8;
  t.plans = 0; t.ox = p.x; t.oz = p.z;
  return near;
}

/** Out into the open, wherever the free line is longest, and from there again. */
function wander(m: Mind, b: Brain): boolean {
  const p = b.f.view.pose;
  let most = 5, x = 0, z = 0;
  for (let i = 0; i < 12; i++) {
    const turn = m.rng.next() * Math.PI * 2, d = m.rng.range(6, 30), cx = p.x + Math.sin(turn) * d, cz = p.z + Math.cos(turn) * d;
    if (d > most && m.grid.clear(p.x, p.z, cx, cz)) { most = d; x = cx; z = cz; }
  }
  if (most <= 5) return false;
  straight(b, x, z);
  b.travel.count = b.travel.node = 0;
  return true;
}

function straight(b: Brain, x: number, z: number): void { const { way } = b.travel; way.at[0] = x; way.at[1] = z; way.count = 1; way.whole = true; }

/** Direction of the next step, or null when there is none to take. */
export function heading(m: Mind, b: Brain, dt: number): number | null {
  const t = b.travel, p = b.f.view.pose, { way } = t;
  if (!t.active) return null;
  if (t.side > 0) { t.side -= dt; return t.sideYaw; }
  const high = p.y > m.a.city.groundHeight(p.x, p.z, p.y) + 1.6;
  while (t.at < way.count && !t.stale && Math.hypot(way.at[t.at * 2] - p.x, way.at[t.at * 2 + 1] - p.z) < NAV.arrive) t.at++;
  if (Math.hypot(t.gx - p.x, t.gz - p.z) < NAV.arrive) { t.active = false; t.arrived = true; return null; }
  if (t.at >= way.count && !t.stale) t.stale = true;
  watch(m, b, dt);
  if (!t.active) return null;
  if (high) return down(m, b);
  t.down = false;
  if (t.at >= way.count) return null;
  const yaw = yawTo(way.at[t.at * 2] - p.x, way.at[t.at * 2 + 1] - p.z);
  climb(m, b, yaw);
  return yaw;
}

/** From a roof over the edge on the side of the street. In the yards behind many houses there is no way out. */
function down(m: Mind, b: Brain): number {
  const t = b.travel, p = b.f.view.pose;
  if (!t.down || Math.hypot(t.dx - p.x, t.dz - p.z) < 1) { const r = m.a.roads.nearestOnRoad(p.x, p.z, 0); t.down = true; t.dx = r.dist < 1.5 ? t.gx : r.x; t.dz = r.dist < 1.5 ? t.gz : r.z; }
  t.stale = true; t.count = t.node = 0;
  return yawTo(t.dx - p.x, t.dz - p.z);
}

/** Hands on the edge when the next square is a low wall or roof. */
function climb(m: Mind, b: Brain, yaw: number): void {
  const { f } = b, p = f.view.pose;
  if (!f.grounded || f.speed > 3 || gestureOf(f).climbing) return;
  const x = p.x + Math.sin(yaw) * 0.75, z = p.z + Math.cos(yaw) * 0.75;
  if (m.grid.kind(x, z) === LOW && m.a.collision.supportHeight(x, z, p.y, 1.45) > p.y + 0.36) f.cmd.jump = true;
}

/** Notices when it runs against something: jump, then another way, then something else to do. */
function watch(m: Mind, b: Brain, dt: number): void {
  const t = b.travel, { f } = b, p = f.view.pose;
  if ((t.look += dt) < LOOK) return;
  const moved = Math.hypot(p.x - t.lx, p.z - t.lz);
  t.lx = p.x; t.lz = p.z; t.look = 0;
  if (moved > 0.45 || gestureOf(f).climbing) { t.stuck = Math.max(0, t.stuck - LOOK); return; }
  t.stuck += LOOK;
  if (t.stuck > NAV.giveUp) { t.active = false; t.failed = true; t.stuck = 0; return; }
  if (t.at >= t.way.count) { t.stale = true; return; }
  const yaw = yawTo(t.way.at[t.at * 2] - p.x, t.way.at[t.at * 2 + 1] - p.z);
  if (t.stuck > NAV.detour) {
    const wx = t.way.at[t.at * 2], wz = t.way.at[t.at * 2 + 1];
    // The square ahead cannot be entered after all, or the next corner is too tight.
    if (Math.hypot(wx - p.x, wz - p.z) < NAV.cell * 2) m.grid.block(wx, wz);
    else if (m.grid.kind(p.x, p.z) === FREE) m.grid.block(p.x + Math.sin(yaw) * NAV.cell, p.z + Math.cos(yaw) * NAV.cell);
    t.stale = true; t.count = t.node = 0; t.side = 0.45; t.sideYaw = yaw + (m.rng.chance(0.5) ? 1.7 : -1.7);
  } else if (t.stuck >= NAV.jump) f.cmd.jump = true;
}
