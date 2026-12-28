import { clamp, makePose, wrapAngle, type CityService, type CollisionService, type Pose } from '../core/contracts';
import type { TrailerTuning } from './tunings';
import { bodyCircles, ContactProbe } from './vehicleContact';

const FOLLOW = 0.3;

/** A trailer pulled by its hitch: the axle rolls only along the trailer, so it cuts corners and jackknifes. */
export class Trailer {
  readonly pose: Pose = makePose();
  /** Displacement the towing vehicle must take because the trailer hit something. */
  pushX = 0;
  pushZ = 0;
  /** Unit normal of the last hit. */
  nx = 0;
  nz = 0;
  /** True while the angle limit holds the trailer back. */
  jackknifed = false;
  private hitchX = 0;
  private hitchZ = 0;
  private readonly probe: ContactProbe;

  constructor(private readonly tuning: TrailerTuning, height: number, private readonly city: CityService, collision: CollisionService) {
    this.probe = new ContactProbe(collision, bodyCircles(tuning.length * 0.86, tuning.width), height);
  }

  reset(tow: Pose): void {
    this.hitchX = tow.x - Math.sin(tow.yaw) * this.tuning.hitchBack;
    this.hitchZ = tow.z - Math.cos(tow.yaw) * this.tuning.hitchBack;
    this.pose.yaw = tow.yaw;
    this.pose.pitch = this.pose.roll = 0;
    this.pose.y = tow.y;
    this.place();
    this.followGround(1);
    this.jackknifed = false;
    copyToPrevious(this.pose);
  }

  /** Call after the towing vehicle moved. Returns true when the trailer touched something. */
  update(tow: Pose): boolean {
    const p = this.pose, t = this.tuning;
    copyToPrevious(p);
    this.followHitch(tow);
    const articulation = wrapAngle(p.yaw - tow.yaw);
    this.jackknifed = Math.abs(articulation) > t.maxAngle;
    if (this.jackknifed) p.yaw = wrapAngle(tow.yaw + clamp(articulation, -t.maxAngle, t.maxAngle));
    this.place();
    const touched = this.resolveContact();
    this.followGround(FOLLOW);
    unwrapPrevious(p);
    return touched;
  }

  /** Moves everything along when the towing vehicle is corrected. */
  shift(dx: number, dz: number): void {
    this.hitchX += dx;
    this.hitchZ += dz;
    this.place();
  }

  private followHitch(tow: Pose): void {
    const p = this.pose, t = this.tuning;
    const hx = tow.x - Math.sin(tow.yaw) * t.hitchBack, hz = tow.z - Math.cos(tow.yaw) * t.hitchBack;
    const dx = hx - this.hitchX, dz = hz - this.hitchZ;
    // Midpoint rule: sideways motion of the eye turns the trailer about its axle.
    const first = (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / t.drawbar;
    const mid = p.yaw + first / 2;
    p.yaw = wrapAngle(p.yaw + clamp((dx * Math.cos(mid) - dz * Math.sin(mid)) / t.drawbar, -0.2, 0.2));
    this.hitchX = hx;
    this.hitchZ = hz;
  }

  private place(): void {
    const half = this.tuning.length / 2;
    this.pose.x = this.hitchX - Math.sin(this.pose.yaw) * half;
    this.pose.z = this.hitchZ - Math.cos(this.pose.yaw) * half;
  }

  /** Swings the trailer away from the obstacle; what swinging cannot fix is passed to the towing vehicle. */
  private resolveContact(): boolean {
    const p = this.pose, sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
    this.pushX = this.pushZ = 0;
    if (!this.probe.test(p.x, p.y, p.z, sin, cos)) return false;
    const { pushX, pushZ, contact } = this.probe;
    const arm = this.tuning.length / 2 - contact.offset;
    const sideways = pushX * cos - pushZ * sin, along = pushX * sin + pushZ * cos;
    const swing = clamp(-sideways / Math.max(arm, 1), -0.04, 0.04);
    p.yaw = wrapAngle(p.yaw + swing);
    const rest = sideways + swing * arm;
    this.pushX = sin * along + cos * rest;
    this.pushZ = cos * along - sin * rest;
    this.nx = contact.nx;
    this.nz = contact.nz;
    this.place();
    return true;
  }

  private followGround(blend: number): void {
    const p = this.pose, half = this.tuning.length * 0.35, sx = Math.sin(p.yaw) * half, sz = Math.cos(p.yaw) * half;
    const front = this.city.groundHeight(p.x + sx, p.z + sz, p.y), rear = this.city.groundHeight(p.x - sx, p.z - sz, p.y);
    p.y += ((front + rear) / 2 - p.y) * blend;
    p.pitch += (-Math.atan2(front - rear, half * 2) - p.pitch) * blend;
  }
}

export function copyToPrevious(p: Pose): void {
  p.px = p.x; p.py = p.y; p.pz = p.z;
  p.pyaw = p.yaw; p.ppitch = p.pitch; p.proll = p.roll;
}

/** yaw is kept within half a turn, so move the old value next to it: a plain lerp is then correct. */
export function unwrapPrevious(p: Pose): void {
  p.pyaw = p.yaw - wrapAngle(p.yaw - p.pyaw);
}
