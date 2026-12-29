import { clamp } from '../../../core/contracts';
import { BODY } from '../../../data/weapons';
import type { Arena, Fighter } from '../types';

/** What the body remembers about one fighter between ticks. */
export interface Motion {
  vx: number; vz: number; /** Metres since the last footstep. */ walked: number; /** Seconds in the pose of somebody who is out. */ gone: number;
  /** Climbing: seconds since the hands took hold, -1 otherwise; from here to there. */ climb: number; climbTime: number; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number;
  /** Where the parachute goes to by itself when the ground below is not free. */ aimed: boolean; tx: number; tz: number; look: number; /** Seconds it could not land. */ stuck: number;
  /** Seconds until the next message that this ground is closed. */ quiet: number;
}
export const newMotion = (): Motion => ({ vx: 0, vz: 0, walked: 0, gone: 0, climb: -1, climbTime: 1, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, aimed: false, tx: 0, tz: 0, look: 0, stuck: 0, quiet: 0 });

const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };

/** Walks or glides one tick: out of walls, not into courtyards, not off the map. `p.y` is not changed. */
export function advance(a: Arena, f: Fighter, m: Motion, dt: number, foot: number): void {
  const p = f.view.pose, x0 = p.x, z0 = p.z;
  let x = x0 + m.vx * dt, z = z0 + m.vz * dt;
  if (a.collision.resolveCircle(x, z, foot, BODY.radius, BODY.height, false, push)) {
    x = push.x; z = push.z;
    const into = m.vx * push.nx + m.vz * push.nz;
    if (into < 0) { m.vx -= into * push.nx; m.vz -= into * push.nz; }
  }
  const b = a.city.json.bounds, e = BODY.edge;
  x = clamp(x, b[0] + e, b[2] - e); z = clamp(z, -b[3] + e, -b[1] - e);
  if (f.mode === 'ground' && a.closed(x, z, BODY.radius)) {
    tell(a, f, m);
    if (a.closed(x0, z0, BODY.radius)) leaveYard(a, f, m);
    else if (!a.closed(x, z0, BODY.radius) && clearOf(a, x, z0, foot)) { p.x = x; m.vz = 0; }
    else if (!a.closed(x0, z, BODY.radius) && clearOf(a, x0, z, foot)) { p.z = z; m.vx = 0; }
    else m.vx = m.vz = 0;
    return;
  }
  p.x = x; p.z = z;
}

export const clearOf = (a: Arena, x: number, z: number, y: number): boolean => !a.collision.resolveCircle(x, z, y, BODY.radius - 0.02, BODY.height, false, push);

function tell(a: Arena, f: Fighter, m: Motion): void {
  if (f !== a.me || m.quiet > 0) return;
  m.quiet = 4;
  a.events.emit('battleHint', { id: 'closed_ground' });
}

/** Somebody stands inside after all: out by the nearest way. */
function leaveYard(a: Arena, f: Fighter, m: Motion): void {
  const p = f.view.pose;
  m.vx = m.vz = 0;
  if (freeSpot(a, p.x, p.z, p.y, m)) { p.x = m.tx; p.z = m.tz; }
}

/** May somebody stand or land here? */
export function isFree(a: Arena, x: number, z: number, y: number, keepOff: number): boolean {
  const b = a.city.json.bounds, e = BODY.edge, w = keepOff * 0.7;
  if (x < b[0] + e || x > b[2] - e || z < -b[3] + e || z > -b[1] - e || a.closed(x, z, keepOff)) return false;
  const { city } = a;
  if (Math.max(0, a.collision.supportHeight(x, z, y, BODY.stepUp)) > 0.6) return true;
  return !city.isWater(x, z) && !city.isWater(x + w, z) && !city.isWater(x - w, z) && !city.isWater(x, z + w) && !city.isWater(x, z - w);
}

const TURN = 2.399963;
/** Nearest free ground, in a spiral. Writes to tx and tz. */
export function freeSpot(a: Arena, x: number, z: number, y: number, m: Motion): boolean {
  for (let i = 1; i <= 500; i++) {
    const d = 3.2 * Math.sqrt(i), px = x + Math.sin(i * TURN) * d, pz = z + Math.cos(i * TURN) * d;
    if (isFree(a, px, pz, y, 1.5) && clearOf(a, px, pz, y)) { m.tx = px; m.tz = pz; return true; }
  }
  return false;
}
