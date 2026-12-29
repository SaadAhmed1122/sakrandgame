import { AIM } from '../../../core/battle';
import { clamp, wrapAngle } from '../../../core/contracts';
import { BOT_GUN, FIGHT } from '../../../data/battleBots';
import { BAT, HITBOX, WEAPONS } from '../../../data/weapons';
import { approachAngle } from '../../geometry';
import { aimLine, newLine } from '../combat/aim';
import type { Fighter } from '../types';
import { gunIn } from './arms';
import type { Brain, Mind } from './brain';
import { bell } from './senses';

const line = newLine();
/** Seconds that it goes on aiming at the place where somebody went out of sight, and shooting there. */
const HOLD = 1.6, BLIND = 0.3;
/** Nobody guesses farther ahead than this. */
const GUESS = 0.45;

/** With every thought: how large the error of the aim is now, and whether the bullet's way is free. */
export function sight(m: Mind, b: Brain): void {
  const { f, foe, skill } = b, p = f.view.pose, gun = gunIn(f);
  if (!foe.who || m.a.time - foe.seenAt > HOLD) return;
  const d = Math.max(1, Math.hypot(foe.x - p.x, foe.z - p.z)), calm = 1 + (skill.first - 1) * Math.exp(-(m.a.time - b.aimedAt) / (skill.settle * b.luck));
  const size = Math.hypot(skill.aim, skill.wobble / d) * calm * b.luck * (1 + 0.12 * f.speed) * (f.stunned > 0 ? 4 : 1) * (foe.who === m.a.me ? skill.mercy : 1);
  const lead = (skill.lead * Math.hypot(foe.vx, foe.vz)) / d * 0.5;
  b.wx = bell(m.rng.next(), m.rng.next()) * (size + lead) * 1.6; b.wy = bell(m.rng.next(), m.rng.next()) * size * 1.3;
  aimLine(m.a, f, line);
  b.side = Math.hypot(line.x - p.x, line.z - p.z);
  const dx = foe.x - p.x, dz = foe.z - p.z, flat = Math.hypot(dx, dz) || 1, len = Math.hypot(flat, foe.y + foe.up - line.y);
  // What the eyes see beside a corner the muzzle may not reach.
  b.clear = gun !== null && m.a.closedAlong(p.x, p.z, dx / flat, dz / flat, flat) >= flat && m.a.collision.raycast(line.x, line.y, line.z, foe.x - line.x, foe.y + foe.up - line.y, foe.z - line.z, len) > len - 0.6;
}

/** Every tick: turns the weapon to where it should point. */
export function aim(m: Mind, b: Brain, dt: number): void {
  const { f, foe, skill } = b, c = f.cmd, now = m.a.time, age = now - foe.seenAt;
  let yaw = b.look, pitch = 0;
  b.onTarget = foe.who !== null && !b.spares && age < HOLD;
  if (b.toss) { yaw = b.tossYaw; pitch = b.tossPitch; } else if (b.onTarget) {
    b.ex += (b.wx - b.ex) * Math.min(1, dt * 7); b.ey += (b.wy - b.ey) * Math.min(1, dt * 7);
    point(b, Math.min(age, GUESS));
    yaw = b.wantYaw + b.ex - f.kickYaw * skill.kick; pitch = b.wantPitch + b.ey - f.kickPitch * skill.kick;
  }
  const off = wrapAngle(yaw - c.yaw), step = Math.min(skill.turn * dt, Math.abs(off) * Math.min(1, dt * (b.onTarget ? 14 : 8)) + 0.002);
  c.yaw = wrapAngle(approachAngle(c.yaw, yaw, step));
  c.pitch = clamp(c.pitch + clamp(pitch - c.pitch, -skill.turn * dt * 0.6, skill.turn * dt * 0.6), -1.2, 1.2);
}

/** Direction from the shoulder to the target, with the flight and the fall of the bullet. */
function point(b: Brain, age: number): void {
  const { f, foe } = b, p = f.view.pose, gun = gunIn(f), up = p.y + (f.crouched ? AIM.crouch : AIM.stand), w = gun && WEAPONS[gun.id];
  const far = Math.hypot(foe.x - p.x, foe.z - p.z), t = age + (w ? far / w.speed : 0), x = foe.x + foe.vx * t, z = foe.z + foe.vz * t;
  let yaw = f.cmd.yaw, d = far;
  for (let i = 0; i < 2; i++) { const dx = x - p.x + Math.cos(yaw) * b.side, dz = z - p.z - Math.sin(yaw) * b.side; yaw = Math.atan2(dx, dz); d = Math.hypot(dx, dz); }
  const sag = w && d > w.zero ? (w.drop / 2 / w.speed ** 2) * d * (d - w.zero) : 0;
  b.wantYaw = yaw; b.wantPitch = Math.atan2(foe.y + foe.up + sag - up, Math.max(0.5, d));
}

/** Every tick: sight, trigger and rests between bursts. */
export function shoot(m: Mind, b: Brain, dt: number): void {
  const { f, foe } = b, c = f.cmd, now = m.a.time, gun = gunIn(f);
  c.fire = false; c.ads = false;
  if (b.toss || !foe.who || b.spares || f.reloading > 0) { b.burst = 0; return; }
  const p = f.view.pose, d = Math.hypot(foe.x - p.x, foe.z - p.z), age = now - foe.seenAt;
  if (!gun) { if (f.bag.slot === 3) swing(b, foe.who, d); return; }
  const s = BOT_GUN[gun.id];
  if (age > HOLD || d > s.most * 1.5) { b.burst = 0; return; }
  c.ads = d > FIGHT.hip && b.task !== 'flee';
  b.pull -= dt;
  if (now < b.fireAt || age > BLIND || !b.clear || d > s.most * 1.35) { b.burst = 0; return; }
  if (c.ads && f.ads < 0.85) return;
  if (b.burst <= 0) {
    if (now < b.rest || !aligned(b, d, f)) return;
    const share = clamp((d - 8) / 60, 0, 1);
    b.burst = Math.max(1, Math.round((s.burst[0] + (s.burst[1] - s.burst[0]) * share) * b.skill.burst * m.rng.range(0.7, 1.3))); b.mag = gun.mag;
  }
  if (gun.mag < b.mag) { b.burst -= b.mag - gun.mag; b.mag = gun.mag; if (b.burst <= 0) { b.rest = now + m.rng.range(b.skill.rest[0], b.skill.rest[1]) * b.luck; return; } }
  if (gun.mag <= 0) { c.fire = true; b.burst = 0; return; }
  if (s.pull === 0) { c.fire = true; return; }
  // One click for one shot: down for a tick, then up.
  if (b.pull <= 0 && aligned(b, d, f)) { c.fire = true; b.pull = s.pull * m.rng.range(0.9, 1.35) * b.luck; }
}

/** The bot believes that it points at the target: its own error is unknown to it. */
function aligned(b: Brain, d: number, f: Fighter): boolean {
  const near = Math.max(0.012, (HITBOX.radius * 1.5) / d);
  return Math.abs(wrapAngle(b.wantYaw + b.ex - f.kickYaw * b.skill.kick - f.cmd.yaw)) < near && Math.abs(b.wantPitch + b.ey - f.kickPitch * b.skill.kick - f.cmd.pitch) < near * 1.6;
}

function swing(b: Brain, who: Fighter, d: number): void { if (d < BAT.reach + 0.2 && who.mode === 'ground') b.f.cmd.fire = true; }
