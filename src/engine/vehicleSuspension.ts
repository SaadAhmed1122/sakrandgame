import { clamp, TICK, type CityService, type Pose } from '../core/contracts';
import type { VehicleTuning } from './tunings';

const GRAVITY = 9.81;
const DAMPING = 0.5;
const MAX_TILT = 0.13;
const MAX_LEAN = 0.85;
/** How fast height and slope follow the ground, 1/s. */
const HEIGHT_FOLLOW = 42;
const SLOPE_FOLLOW = 24;
const AIR_GAP = 0.06;
const MAX_RISE = 5;

/**
 * Height, slope and body tilt.
 * pose.pitch and pose.roll are rotations about the local x and z axes (Euler order YXZ):
 * pitch > 0 is nose down, roll > 0 raises the left side.
 */
export class Suspension {
  onGround = true;
  /** Slope along the vehicle, radians, positive uphill. */
  slope = 0;
  private vy = 0;
  private bank = 0;
  private side = 0;
  private sideHeight = 0;
  private roll = 0;
  private rollRate = 0;
  private pitch = 0;
  private pitchRate = 0;

  constructor(private readonly tuning: VehicleTuning, private readonly city: CityService) {}

  /** Tilt of the body on its springs, without the slope of the ground. A two-wheeler leans as a whole, so its lean is not sway. */
  get swayPitch(): number { return this.pitch; }
  get swayRoll(): number { return this.tuning.leans ? 0 : this.roll; }

  /** Puts the vehicle on the ground with no motion. */
  settle(pose: Pose): void {
    this.vy = this.roll = this.rollRate = this.pitch = this.pitchRate = this.bank = 0;
    this.side = 0;
    this.onGround = true;
    pose.y = this.city.groundHeight(pose.x, pose.z, pose.y);
    pose.y = this.sampleSlope(pose, 1);
    pose.pitch = -this.slope;
    pose.roll = 0;
  }

  /** forwardAcc and leftAcc in m/s². Returns the landing speed, 0 when nothing landed. */
  update(pose: Pose, forwardAcc: number, leftAcc: number): number {
    const ground = this.sampleSlope(pose, this.onGround ? 1 - Math.exp(-SLOPE_FOLLOW * TICK) : 0);
    this.sampleBank(pose);
    const landing = this.moveVertically(pose, ground, 1 - Math.exp(-HEIGHT_FOLLOW * TICK));
    this.tilt(forwardAcc, leftAcc);
    const lean = this.tuning.leans;
    pose.pitch = this.pitch - this.slope;
    pose.roll = lean ? this.roll : this.roll + this.bank;
    return landing;
  }

  private sampleSlope(pose: Pose, blend: number): number {
    const half = this.tuning.wheelbase / 2, sx = Math.sin(pose.yaw) * half, sz = Math.cos(pose.yaw) * half;
    const front = this.city.groundHeight(pose.x + sx, pose.z + sz, pose.y);
    const rear = this.city.groundHeight(pose.x - sx, pose.z - sz, pose.y);
    const slope = clamp(Math.atan2(front - rear, half * 2), -0.6, 0.6);
    this.slope += (slope - this.slope) * blend;
    return (front + rear) / 2;
  }

  /** One side per tick keeps the cost at three ground queries. */
  private sampleBank(pose: Pose): void {
    const half = this.tuning.width / 2;
    const sign = this.side === 0 ? 1 : -1;
    const height = this.city.groundHeight(pose.x + Math.cos(pose.yaw) * half * sign, pose.z - Math.sin(pose.yaw) * half * sign, pose.y);
    if (this.side === 0) this.sideHeight = height;
    else {
      const bank = clamp(Math.atan2(this.sideHeight - height, this.tuning.width), -0.5, 0.5);
      this.bank += (bank - this.bank) * 0.5;
    }
    this.side = 1 - this.side;
  }

  private moveVertically(pose: Pose, ground: number, follow: number): number {
    const ballistic = pose.y + (this.vy - GRAVITY * TICK) * TICK;
    if (ballistic > ground + AIR_GAP) {
      this.vy -= GRAVITY * TICK;
      pose.y = ballistic;
      this.onGround = false;
      return 0;
    }
    const landing = this.onGround ? 0 : Math.max(0, -this.vy);
    const before = pose.y;
    pose.y += (ground - pose.y) * (landing > 0 ? 1 : follow);
    this.vy = clamp((pose.y - before) / TICK, -MAX_RISE, MAX_RISE);
    if (landing > 0) { this.vy = 0; this.pitchRate += landing * 0.12; }
    this.onGround = true;
    return landing;
  }

  private tilt(forwardAcc: number, leftAcc: number): void {
    const t = this.tuning;
    const rollTarget = t.leans ? clamp(-Math.atan(leftAcc / GRAVITY), -MAX_LEAN, MAX_LEAN) : clamp(leftAcc * t.rollGain, -MAX_TILT, MAX_TILT);
    const pitchTarget = clamp(-forwardAcc * t.pitchGain, -MAX_TILT, MAX_TILT);
    const rate = t.springRate * TICK;
    const damping = t.leans ? 0.95 : DAMPING;
    this.rollRate += ((rollTarget - this.roll) * t.springRate - 2 * damping * this.rollRate) * rate;
    this.roll += this.rollRate * TICK;
    this.pitchRate += ((pitchTarget - this.pitch) * t.springRate - 2 * DAMPING * this.pitchRate) * rate;
    this.pitch += this.pitchRate * TICK;
  }
}
