import { clamp, TICK } from '../core/contracts';
import type { VehicleTuning } from './tunings';

const GRAVITY = 9.81;
/** Slip (radians, about) where a tyre gives most of its grip. */
const PEAK_SLIP = 0.09;
/** Below the first speed tyres simply roll; above the second the full slip model runs. */
const ROLL_SPEED = 2;
const SLIP_SPEED = 6;
const MIN_SLIP_SPEED = 3;

export interface SidewaysState { velocity: number; yawRate: number }

/** Largest useful wheel angle: full lock when slow, just past the grip limit when fast. */
export function steerLimit(t: VehicleTuning, speed: number, grip: number): number {
  const v2 = Math.max(speed * speed, 1);
  const cornering = Math.atan((t.wheelbase * t.gripFront * grip * GRAVITY) / v2);
  return Math.min(t.maxSteer, cornering + PEAK_SLIP * 0.9);
}

/** Sideways tyre force per unit of grip for a slip value: linear, then saturating. */
const tyreCurve = (slip: number): number => slip / Math.sqrt(1 + slip * slip);

/**
 * Bicycle model: advances sideways velocity (left positive) and yaw rate by one TICK.
 * lengthwise is the braking or driving force in g, which uses up part of the grip.
 */
export function sidewaysMotion(
  t: VehicleTuning, u: number, steer: number, grip: number, lengthwise: number, handbrake: boolean, scraping: boolean, s: SidewaysState,
): void {
  const half = t.wheelbase / 2, v = s.velocity, r = s.yawRate;
  const total = Math.hypot(u, v);
  const used = Math.sqrt(1 - Math.min(0.6, (lengthwise / Math.max(grip * t.gripFront, 0.1)) ** 2 * 0.6));
  // Along a wall the tyres give way, so the body turns and slides instead of digging in.
  const hold = GRAVITY * grip * used * (scraping ? 0.35 : 1);
  const front = hold * t.gripFront, rear = hold * t.gripRear * (handbrake && total > ROLL_SPEED ? t.handbrakeGrip : 1);

  const reference = Math.max(Math.abs(u), MIN_SLIP_SPEED) * PEAK_SLIP;
  const cos = Math.cos(steer);
  const frontForce = -front * 0.5 * tyreCurve(((v + half * r) * cos - u * Math.sin(steer)) / reference);
  const rearForce = -rear * 0.5 * tyreCurve((v - half * r) / reference);
  const spin = (12 * half) / (t.length ** 2 + t.width ** 2);
  const slidingV = v + (frontForce * cos + rearForce) * TICK;
  const slidingR = r + (frontForce * cos - rearForce) * spin * TICK;

  // The rear axle rolls without slipping, limited by grip so a shunt still pushes the body sideways.
  const rollingRate = (u * Math.tan(steer)) / t.wheelbase;
  const rollingR = r + (rollingRate - r) * (scraping ? 0.06 : 0.25);
  const rollingV = v + clamp(half * rollingRate - v, -rear * TICK * 1.5, rear * TICK * 1.5);

  const blend = clamp((total - ROLL_SPEED) / (SLIP_SPEED - ROLL_SPEED), 0, 1);
  s.velocity = rollingV + (slidingV - rollingV) * blend;
  s.yawRate = rollingR + (slidingR - rollingR) * blend;
}
