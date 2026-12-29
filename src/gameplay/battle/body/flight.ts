import { clamp, wrapAngle } from '../../../core/contracts';
import { BODY, FLIGHT } from '../../../data/weapons';
import { approach, approachAngle } from '../../geometry';
import type { Arena, Fighter } from '../types';
import { advance, clearOf, freeSpot, isFree, type Motion } from './motion';

/** Seconds of trying before a landing place between walls is given up. */
const STUCK = 2, CRAWL = 2;

/** Sits in the aeroplane until the jump, at the latest near the end of the line or the edge of the map. */
export function ride(a: Arena, f: Fighter, m: Motion): void {
  const { from, to, speed, start } = a.planes.route, p = f.view.pose, length = Math.hypot(to.x - from.x, to.z - from.z) || 1, dx = (to.x - from.x) / length, dz = (to.z - from.z) / length;
  const metres = clamp((a.time - start) * speed, 0, length);
  p.x = from.x + dx * metres; p.y = from.y; p.z = from.z + dz * metres; p.yaw = Math.atan2(dx, dz);
  f.speed = 0; f.vy = 0; f.grounded = false; f.view.visible = false;
  if (!overTown(a, p.x, p.z)) return;
  const last = length - FLIGHT.lastJump;
  if (!f.cmd.jump && metres < last && (metres < length / 2 || overTown(a, p.x + dx * speed, p.z + dz * speed))) return;
  // Those who jump together leave side by side.
  const side = (((f.id * 7) % 11) - 5) * 1.6;
  p.x -= dz * side; p.z += dx * side;
  p.px = p.x; p.py = p.y; p.pz = p.z; p.pyaw = p.yaw;
  m.vx = dx * FLIGHT.fallSteer * 0.6; m.vz = dz * FLIGHT.fallSteer * 0.6;
  f.mode = 'fall'; f.cmd.jump = false; f.view.visible = true;
}

function overTown(a: Arena, x: number, z: number): boolean {
  const b = a.city.json.bounds, e = FLIGHT.edge;
  return x > b[0] + e && x < b[2] - e && z > -b[3] + e && z < -b[1] - e;
}

/** Free fall and parachute. True when the feet are on the ground. */
export function glide(a: Arena, f: Fighter, m: Motion, dt: number): boolean {
  const p = f.view.pose, below = under(a, p.x, p.z, p.y), high = p.y - below, chute = f.mode === 'chute';
  if (!chute && (f.cmd.jump || high < FLIGHT.opensAt)) {
    f.mode = 'chute';
    a.noise({ kind: 'chute', x: p.x, y: p.y, z: p.z, by: f.id, reach: FLIGHT.chuteReach });
  }
  steer(a, f, m, high, dt);
  const x0 = p.x, z0 = p.z;
  // Between walls too close for a person: straight to the free place.
  if (m.stuck > STUCK) { p.x += m.vx * dt; p.z += m.vz * dt; } else advance(a, f, m, dt, p.y);
  const free = high > FLIGHT.careful || fits(a, p.x, p.z, p.y, 0.8), fast = f.mode === 'chute' ? FLIGHT.chute : FLIGHT.fall;
  if (high < FLIGHT.hover && !free && Math.hypot(p.x - x0, p.z - z0) < CRAWL * dt) m.stuck += dt;
  // Over water or a courtyard it hangs in the air until the wind has carried it aside.
  f.vy = approach(f.vy, high < FLIGHT.hover && !free ? 0 : -fast, (chute ? FLIGHT.chuteAccel : FLIGHT.fallAccel) * dt);
  const ground = under(a, p.x, p.z, p.y);
  p.y += f.vy * dt;
  f.speed = Math.hypot(m.vx, m.vz);
  p.yaw = wrapAngle(approachAngle(p.yaw, f.cmd.yaw, 4 * dt));
  if (p.y > ground) return false;
  p.y = ground;
  if (!fits(a, p.x, p.z, p.y, 0.5)) return false;
  m.stuck = 0;
  m.vx = m.vz = 0; f.vy = 0; f.speed = 0;
  return true;
}

const fits = (a: Arena, x: number, z: number, y: number, keepOff: number): boolean => isFree(a, x, z, y, keepOff) && clearOf(a, x, z, y);

/** Ground or a roof below. Poles, trees and other narrow things do not carry anybody; one slides off beside them. */
function under(a: Arena, x: number, z: number, y: number): number {
  const ground = a.city.groundHeight(x, z, y), { collision } = a, top = collision.supportHeight(x, z, y, 0.05), e = 0.4;
  if (top <= ground) return ground;
  let sides = 0;
  for (let i = 0; i < 4; i++) if (collision.supportHeight(x + (i === 0 ? e : i === 1 ? -e : 0), z + (i === 2 ? e : i === 3 ? -e : 0), y, 0.05) > top - BODY.stepUp) sides++;
  return sides >= 2 ? top : ground;
}

function steer(a: Arena, f: Fighter, m: Motion, high: number, dt: number): void {
  const p = f.view.pose, { cmd } = f, fast = f.mode === 'chute' ? FLIGHT.chuteSteer : FLIGHT.fallSteer, sin = Math.sin(cmd.yaw), cos = Math.cos(cmd.yaw);
  let tx = (sin * cmd.moveY - cos * cmd.moveX) * fast, tz = (cos * cmd.moveY + sin * cmd.moveX) * fast;
  if (high < FLIGHT.careful) {
    if ((m.look -= dt) <= 0) {
      m.look = 0.25;
      // Looks at the place where this course ends, and at the one right below.
      const time = high / FLIGHT.chute, wanted = isFree(a, p.x + tx * time, p.z + tz * time, p.y, FLIGHT.keepOff) && fits(a, p.x, p.z, p.y, FLIGHT.keepOff);
      if (wanted) m.aimed = false; else if (!m.aimed || !fits(a, m.tx, m.tz, p.y, 1)) m.aimed = freeSpot(a, p.x, p.z, p.y, m);
    }
    if (m.aimed) {
      const dx = m.tx - p.x, dz = m.tz - p.z, d = Math.hypot(dx, dz), v = Math.min(fast, d * 1.5);
      tx = d > 0.1 ? (dx / d) * v : 0; tz = d > 0.1 ? (dz / d) * v : 0;
    }
  }
  m.vx = approach(m.vx, tx, FLIGHT.steerAccel * dt); m.vz = approach(m.vz, tz, FLIGHT.steerAccel * dt);
}
