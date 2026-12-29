import { AIM, type GunId } from '../../../core/battle';
import type { Vec3 } from '../../../core/contracts';
import { SHOOTING, WEAPONS } from '../../../data/weapons';
import type { Arena, Fighter } from '../types';
import type { People } from './people';

export interface Line { x: number; y: number; z: number; dx: number; dy: number; dz: number }
export const newLine = (): Line => ({ x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1 });

/** The aiming line of core/battle.ts, with the kick: what the crosshair of this fighter covers. */
export function aimLine(a: Arena, f: Fighter, out: Line): Line {
  const p = f.view.pose, { yaw } = f.cmd, up = f.crouched ? AIM.crouch : AIM.stand, rx = -Math.cos(yaw), rz = Math.sin(yaw);
  const side = Math.min(AIM.side, Math.max(0, a.collision.raycast(p.x, p.y + up, p.z, rx, 0, rz, AIM.side + AIM.wallGap) - AIM.wallGap));
  out.x = p.x + rx * side; out.y = p.y + up; out.z = p.z + rz * side;
  const y = yaw + f.kickYaw, pitch = f.cmd.pitch + f.kickPitch, c = Math.cos(pitch);
  out.dx = Math.sin(y) * c; out.dy = Math.sin(pitch); out.dz = Math.cos(y) * c;
  return out;
}

/** Metres along the line to the first thing it meets: wall, ground, fighter, or the range. */
export function aimDistance(a: Arena, people: People, l: Line, except: Fighter): number {
  let d = a.collision.raycast(l.x, l.y, l.z, l.dx, l.dy, l.dz, SHOOTING.range);
  if (l.dy < 0) {
    // Two looks at the height are enough: the ground is flat but for banks and the flyover.
    for (let i = 0, g = 0; i < 2; i++) {
      const down = Math.min(d, (l.y - g) / -l.dy);
      g = a.city.groundHeight(l.x + l.dx * down, l.z + l.dz * down, l.y);
      if (i === 1) d = Math.max(0, Math.min(d, (l.y - g) / -l.dy));
    }
  }
  const t = people.hit(l.x, l.y, l.z, l.dx * d, l.dy * d, l.dz * d, except);
  return t <= 1 ? t * d : d;
}

/** Where the bullet leaves the weapon. A wall between body and muzzle pulls it back, so nobody shoots through walls. */
export function muzzleOf(a: Arena, f: Fighter, gun: GunId, out: Vec3): Vec3 {
  const p = f.view.pose, { yaw, pitch } = f.cmd, [up, ahead] = WEAPONS[gun].muzzle, c = Math.cos(pitch), s = Math.sin(pitch), h = f.crouched ? SHOOTING.crouch : SHOOTING.stand;
  const forward = SHOOTING.handForward + ahead * c - up * s, rise = ahead * s + up * c, sin = Math.sin(yaw), cos = Math.cos(yaw);
  const dx = sin * forward - cos * SHOOTING.handRight, dz = cos * forward + sin * SHOOTING.handRight, y = p.y + h, len = Math.hypot(dx, rise, dz);
  const free = a.collision.raycast(p.x, y, p.z, dx, rise, dz, len), k = free < len ? Math.max(0, free - 0.03) / len : 1;
  out.x = p.x + dx * k; out.y = y + rise * k; out.z = p.z + dz * k;
  return out;
}
