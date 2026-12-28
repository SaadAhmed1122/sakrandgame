import { clamp, wrapAngle } from '../core/contracts';
import type { Vec3 } from '../core/contracts';
import type { Controls } from './entities';

const LOOK_BASE = 4.5, LOOK_PER_MPS = 0.55;
const STUCK_SECONDS = 1.3, REVERSE_SECONDS = 4.5, REVERSE_METRES = 4;

export interface PilotState { x: number; z: number; yaw: number; speed: number }
export interface PilotLimits { maxSpeed: number; brake: number; lateral: number; wheelbase: number }

/** Steers a physical vehicle along a polyline: pure pursuit, speed from curvature, reverses when stuck. */
export class Autopilot {
  path: readonly Vec3[] = [];
  /** Metres to keep left of the path. Routes follow road centre lines. */
  keepLeft = 0;
  /** Shortens the look-ahead: below 1 in lanes where cutting a corner means hitting a wall. */
  lookScale = 1;
  private index = 0;
  /** Progress on the current segment, 0..1. It never goes back, so that a U-turn in the path is not driven for ever. */
  private done = 0;
  private stuck = 0;
  private reverse = 0;
  private side = 1;
  private backed = 0;
  private readonly aim = { x: 0, z: 0 };

  setPath(path: readonly Vec3[]): void { this.path = path; this.index = 0; this.done = 0; }
  get remaining(): number { return this.path.length - this.index; }

  /** Drives towards the end of the path, stopping there when `stopAtEnd`. */
  drive(p: PilotState, lim: PilotLimits, stopAtEnd: boolean, out: Controls, dt: number): void {
    out.handbrake = false; out.throttle = 0; out.brake = 0; out.steer = 0;
    if (this.path.length === 0) { out.brake = p.speed > 0.3 ? 1 : 0; out.handbrake = p.speed <= 0.3; return; }
    const look = (LOOK_BASE + Math.abs(p.speed) * LOOK_PER_MPS + lim.wheelbase * 0.6) * this.lookScale;
    this.advance(p, look);
    const angle = wrapAngle(Math.atan2(this.aim.x - p.x, this.aim.z - p.z) - p.yaw);
    if (this.recover(p, angle, out, dt)) return;
    out.steer = clamp(-angle * 2.1, -1, 1);
    const end = this.path[this.path.length - 1]!;
    let target = Math.min(lim.maxSpeed, this.cornerSpeed(p, lim));
    if (Math.abs(angle) > 0.5) target = Math.min(target, 5.5 - Math.min(2.5, Math.abs(angle)));
    if (stopAtEnd) target = Math.min(target, Math.sqrt(2 * lim.brake * Math.max(0, Math.hypot(end.x - p.x, end.z - p.z) - 2.5)));
    if (p.speed < target) out.throttle = clamp((target - p.speed) * 0.55, 0.12, 1);
    else if (p.speed > target + 0.6) out.brake = clamp((p.speed - target) * 0.3, 0.1, 1);
    if (stopAtEnd && target < 0.4) { out.throttle = 0; out.brake = p.speed > 0.3 ? 1 : 0; out.handbrake = p.speed <= 0.3; }
    this.stuck = target > 1.5 && Math.abs(p.speed) < 0.5 ? this.stuck + dt : 0;
  }

  private recover(p: PilotState, angle: number, out: Controls, dt: number): boolean {
    if (this.reverse > 0) {
      this.reverse -= dt;
      this.backed -= Math.min(0, p.speed) * dt;
      out.steer = this.side;
      const enough = this.backed > REVERSE_METRES || (this.backed > 1 && Math.abs(angle) < 0.3);
      if (!enough && this.reverse > 0) { out.brake = p.speed > 0.3 ? 1 : 0.85; return true; }
      // Stand still before steering the other way, or the nose swings straight back.
      out.throttle = p.speed < -0.2 ? 0.6 : 0;
      this.reverse = p.speed < -0.2 ? Math.max(this.reverse, dt) : 0;
      return true;
    }
    if (this.stuck < STUCK_SECONDS) return false;
    this.stuck = 0; this.reverse = REVERSE_SECONDS; this.backed = 0;
    // Reversing with the wheel away from the target swings the nose towards it.
    this.side = angle > 0 ? 1 : -1;
    return true;
  }

  /** Moves the aim point `look` metres ahead of the closest part of the path. */
  private advance(p: PilotState, look: number): void {
    const n = this.path.length;
    let best = Infinity, bestI = this.index, bestT = 0;
    for (let i = this.index; i < Math.min(n - 1, this.index + 14); i++) {
      const a = this.path[i]!, b = this.path[i + 1]!;
      const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / l2, i === this.index ? this.done : 0, 1);
      const d = Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
      if (d < best - 0.01) { best = d; bestI = i; bestT = t; }
    }
    this.index = bestI; this.done = bestT;
    let left = look;
    for (let i = bestI; i < n - 1; i++) {
      const a = this.path[i]!, b = this.path[i + 1]!;
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, from = i === bestI ? bestT * l : 0;
      if (from + left <= l || i === n - 2) {
        const t = Math.min(1, (from + left) / l), off = i === n - 2 && t >= 1 ? 0 : this.keepLeft;
        this.aim.x = a.x + dx * t + (dz / l) * off; this.aim.z = a.z + dz * t - (dx / l) * off;
        return;
      }
      left -= l - from;
    }
    const last = this.path[n - 1]!;
    this.aim.x = last.x; this.aim.z = last.z;
  }

  /** Slowest speed needed for the bends within braking distance. */
  private cornerSpeed(p: PilotState, lim: PilotLimits): number {
    let along = 0, limit = Infinity, px = p.x, pz = p.z;
    const range = (p.speed * p.speed) / (2 * lim.brake) + 12;
    for (let i = this.index + 1; i < this.path.length - 1 && along < range; i++) {
      const a = this.path[i]!, b = this.path[i + 1]!;
      const inX = a.x - (this.path[i - 1]?.x ?? px), inZ = a.z - (this.path[i - 1]?.z ?? pz);
      along += Math.hypot(a.x - px, a.z - pz);
      px = a.x; pz = a.z;
      const outL = Math.hypot(b.x - a.x, b.z - a.z), inL = Math.hypot(inX, inZ);
      if (outL < 0.5 || inL < 0.5) continue;
      const turn = Math.abs(wrapAngle(Math.atan2(b.x - a.x, b.z - a.z) - Math.atan2(inX, inZ)));
      if (turn < 0.06) continue;
      const radius = Math.max(2.5, Math.min(Math.min(inL, outL) + 5, 14) / turn);
      const v = Math.sqrt(lim.lateral * radius);
      limit = Math.min(limit, Math.sqrt(v * v + 2 * lim.brake * 0.75 * Math.max(0, along - 3)));
    }
    return limit;
  }
}
