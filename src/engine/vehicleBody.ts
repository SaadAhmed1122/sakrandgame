import { clamp, makePose, TICK, wrapAngle, type CityService, type CollisionService, type Pose, type VehicleId } from '../core/contracts';
import { TUNINGS, type VehicleTuning } from './tunings';
import { bodyCircles, ContactProbe } from './vehicleContact';
import { VehicleEngine } from './vehicleEngine';
import { Suspension } from './vehicleSuspension';
import { copyToPrevious, Trailer, unwrapPrevious } from './vehicleTrailer';
import { sidewaysMotion, steerLimit, type SidewaysState } from './vehicleTyres';

export interface VehicleControls { throttle: number; brake: number; steer: number; handbrake: boolean }
/** impulse in N*s along the contact normal; divide by TUNINGS[type].mass for the change of speed in m/s. */
export interface VehicleImpact { impulse: number; x: number; z: number }

const GRAVITY = 9.81;
const STILL = 0.25;
/** Holding the brake at a standstill selects reverse after this time, if pressed harder than REVERSE_BRAKE. */
const REVERSE_DELAY = 0.3;
const REVERSE_BRAKE = 0.5;
const BOUNCE = 0.12;
const WALL_FRICTION = 0.08;
/** Touches slower than this are not reported. */
const REPORT_SPEED = 0.4;
const SCRAPE_SECONDS = 0.2;
const MAX_YAW_RATE = 4;
/** Closer to head on than this (radians from the wall), the wall simply stops the vehicle. */
const ALIGN_LIMIT = 1.35;
const ALIGN_RATE = 1.3;

/** Not a number counts as released. */
const pedal = (v: number): number => (v > 0 ? Math.min(v, 1) : 0);

/**
 * Arcade vehicle dynamics on a height field. steer (the wheel angle) is positive to the left like yaw,
 * while the steer control is positive to the right.
 */
export class VehicleBody {
  readonly pose: Pose;
  readonly trailer: Pose | null;
  steer = 0;
  wheelSpin = 0;
  braking = false;
  private vx = 0;
  private vz = 0;
  private yawRate = 0;
  private reverseTimer = 0;
  private reversing = false;
  private scrape = 0;
  private forwardAcc = 0;
  private leftAcc = 0;
  private readonly tuning: VehicleTuning;
  private readonly inertia: number;
  private readonly engine: VehicleEngine;
  private readonly suspension: Suspension;
  private readonly probe: ContactProbe;
  private readonly tow: Trailer | null;
  private readonly sideways: SidewaysState = { velocity: 0, yawRate: 0 };
  private readonly impact: VehicleImpact = { impulse: 0, x: 0, z: 0 };

  constructor(readonly type: VehicleId, x: number, z: number, yaw: number, city: CityService, collision: CollisionService) {
    const t = TUNINGS[type];
    this.tuning = t;
    this.inertia = (t.mass * (t.length ** 2 + t.width ** 2)) / 12;
    this.engine = new VehicleEngine(t);
    this.suspension = new Suspension(t, city);
    this.probe = new ContactProbe(collision, bodyCircles(t.length, t.width), t.height);
    this.tow = t.trailer ? new Trailer(t.trailer, t.height, city, collision) : null;
    this.trailer = this.tow?.pose ?? null;
    this.pose = makePose(x, 0, z, yaw);
    this.teleport(x, z, yaw);
  }

  /** Metres per second along the body, negative in reverse. Assigning keeps the sideways part. */
  get speed(): number { return this.vx * Math.sin(this.pose.yaw) + this.vz * Math.cos(this.pose.yaw); }
  set speed(value: number) {
    const change = value - this.speed;
    this.vx += Math.sin(this.pose.yaw) * change;
    this.vz += Math.cos(this.pose.yaw) * change;
  }

  /** Sideways speed, positive to the left: use it for skid marks and tyre noise. */
  get slip(): number { return this.vx * Math.cos(this.pose.yaw) - this.vz * Math.sin(this.pose.yaw); }
  get rpm(): number { return this.engine.rpm; }
  get gear(): number { return this.reversing ? -1 : this.engine.gear + 1; }
  get onGround(): boolean { return this.suspension.onGround; }
  get swayPitch(): number { return this.suspension.swayPitch; }
  get swayRoll(): number { return this.suspension.swayRoll; }

  /** Stops the vehicle at a new place. The height is found starting from the current one. */
  teleport(x: number, z: number, yaw: number): void {
    const p = this.pose;
    p.x = x; p.z = z; p.yaw = wrapAngle(yaw);
    this.vx = this.vz = this.yawRate = this.steer = this.forwardAcc = this.leftAcc = this.scrape = 0;
    this.reversing = false;
    this.reverseTimer = 0;
    this.engine.reset();
    this.suspension.settle(p);
    copyToPrevious(p);
    this.tow?.reset(p);
  }

  /** World impulse in N*s at a world point, for example from another vehicle. */
  applyImpulse(ix: number, iz: number, atX: number, atZ: number): void {
    this.vx += ix / this.tuning.mass;
    this.vz += iz / this.tuning.mass;
    const spin = ((atZ - this.pose.z) * ix - (atX - this.pose.x) * iz) / this.inertia;
    this.yawRate = clamp(this.yawRate + spin, -MAX_YAW_RATE, MAX_YAW_RATE);
  }

  /** One TICK. grip is 1 on dry asphalt, lower on dirt, fields and wet roads. The result is reused. */
  step(c: VehicleControls, grip: number): VehicleImpact | null {
    copyToPrevious(this.pose);
    this.impact.impulse = 0;
    this.scrape = Math.max(0, this.scrape - TICK);
    this.turnWheels(c, grip);
    if (this.onGround) this.applyTyres(c, grip);
    else this.forwardAcc = this.leftAcc = 0;
    this.pose.yaw = wrapAngle(this.pose.yaw + this.yawRate * TICK);
    this.move();
    if (this.tow) this.pullTrailer(this.tow);
    this.suspension.update(this.pose, this.forwardAcc, this.leftAcc);
    unwrapPrevious(this.pose);
    this.wheelSpin = (this.wheelSpin + (this.speed / this.tuning.wheelRadius) * TICK) % (Math.PI * 2000);
    return this.impact.impulse > REPORT_SPEED * this.tuning.mass ? this.impact : null;
  }

  private turnWheels(c: VehicleControls, grip: number): void {
    const t = this.tuning, u = this.speed, v = this.slip;
    const limit = steerLimit(t, u, grip);
    const wanted = Number.isFinite(c.steer) ? -clamp(c.steer, -1, 1) * limit : 0;
    // In a slide the front wheels point partly along the motion, so keys and buttons can catch it.
    const drift = u > 5 ? clamp(Math.atan2(v, u) * 0.6, -0.35, 0.35) : 0;
    const target = clamp(wanted + (Math.abs(drift) > 0.05 ? drift : 0), -t.maxSteer, t.maxSteer);
    const returning = Math.abs(target) < Math.abs(this.steer) || target * this.steer < 0;
    const rate = ((limit + 0.06) / t.steerTime) * (returning ? 1.8 : 1) * TICK;
    this.steer += clamp(target - this.steer, -rate, rate);
  }

  private applyTyres(c: VehicleControls, grip: number): void {
    const u = this.speed, sin = Math.sin(this.pose.yaw), cos = Math.cos(this.pose.yaw);
    const next = this.driveForward(u, c, grip);
    this.forwardAcc += ((next - u) / TICK - this.forwardAcc) * 0.3;
    const s = this.sideways;
    s.velocity = this.slip;
    s.yawRate = this.yawRate;
    const lengthwise = Math.abs(next - u) / (TICK * GRAVITY);
    sidewaysMotion(this.tuning, next, this.steer, grip, lengthwise, c.handbrake, this.scrape > 0, s);
    this.yawRate = clamp(s.yawRate, -MAX_YAW_RATE, MAX_YAW_RATE);
    this.leftAcc += (next * this.yawRate - this.leftAcc) * 0.25;
    this.vx = sin * next + cos * s.velocity;
    this.vz = cos * next - sin * s.velocity;
  }

  /** New forward speed after engine, brakes, drag and slope. */
  private driveForward(u: number, c: VehicleControls, grip: number): number {
    const t = this.tuning, throttle = pedal(c.throttle), brake = pedal(c.brake);
    this.chooseDirection(u, throttle, brake, c.handbrake);
    const go = this.reversing ? brake : throttle;
    // Pushed backwards with the throttle down, the driver brakes as well.
    const stop = this.reversing || u < -STILL ? Math.max(throttle, this.reversing ? 0 : brake) : brake;
    this.braking = stop > 0.02;
    this.engine.update(u, go);
    const traction = GRAVITY * grip * t.gripRear * 0.75;
    let drive = 0;
    if (this.reversing) drive = u > -t.reverseSpeed ? -Math.min(t.launch * 0.6, traction) * go : 0;
    else drive = Math.min(this.engine.pull(u, go), traction);
    const slope = -GRAVITY * Math.sin(this.suspension.slope);
    let hold = this.engine.resistance(u, go, grip) + Math.min(t.brake, GRAVITY * grip * t.gripRear) * stop;
    if (c.handbrake) hold += GRAVITY * grip * t.gripRear * 0.42;
    // Parked vehicles stay put on slopes.
    if (go === 0 && Math.abs(u) < STILL) hold += Math.abs(slope) + 1;
    const free = u + (drive + slope) * TICK;
    return free > 0 ? Math.max(0, free - hold * TICK) : Math.min(0, free + hold * TICK);
  }

  private chooseDirection(u: number, throttle: number, brake: number, handbrake: boolean): void {
    if (throttle > 0.05 && u > -STILL) this.reversing = false;
    const wantsBack = brake > REVERSE_BRAKE && throttle <= 0.05 && !handbrake;
    this.reverseTimer = wantsBack && Math.abs(u) < STILL ? this.reverseTimer + TICK : 0;
    if (this.reverseTimer > REVERSE_DELAY) this.reversing = true;
    if (u > STILL) this.reversing = false;
  }

  /** Moves in parts no longer than the body circles, so thin walls are never jumped. */
  private move(): void {
    const distance = Math.hypot(this.vx, this.vz) * TICK;
    const parts = Math.max(1, Math.ceil(distance / (this.tuning.width * 0.45)));
    for (let i = 0; i < parts; i++) {
      this.pose.x += (this.vx * TICK) / parts;
      this.pose.z += (this.vz * TICK) / parts;
      this.resolveWalls();
    }
  }

  private resolveWalls(): void {
    const p = this.pose, probe = this.probe;
    // The second pass frees the other end of the body in corners.
    for (let pass = 0; pass < 2; pass++) {
      if (!probe.test(p.x, p.y, p.z, Math.sin(p.yaw), Math.cos(p.yaw))) return;
      p.x += probe.pushX;
      p.z += probe.pushZ;
      const { x, z, nx, nz, offset } = probe.contact;
      this.bounce(x, z, nx, nz);
      if (offset * this.speed > 0) this.turnAlong(nx, nz);
    }
  }

  /** Rigid-body impulse at the contact: turns the body along the wall and keeps the sliding speed. */
  private bounce(x: number, z: number, nx: number, nz: number): void {
    const rx = x - this.pose.x, rz = z - this.pose.z, mass = this.tuning.mass;
    const vx = this.vx + this.yawRate * rz, vz = this.vz - this.yawRate * rx;
    const closing = vx * nx + vz * nz;
    if (closing >= 0) return;
    this.scrape = SCRAPE_SECONDS;
    const arm = rz * nx - rx * nz;
    const impulse = (-(1 + BOUNCE) * closing) / (1 / mass + (arm * arm) / this.inertia);
    this.applyImpulse(nx * impulse, nz * impulse, x, z);
    const tx = -nz, tz = nx, along = vx * tx + vz * tz;
    const rub = clamp(-along * mass, -WALL_FRICTION * impulse, WALL_FRICTION * impulse);
    this.vx += (tx * rub) / mass;
    this.vz += (tz * rub) / mass;
    this.report(impulse, x, z);
  }

  /** Swings the leading end away from a wall that is not met head on, so nobody gets stuck at a slant. */
  private turnAlong(nx: number, nz: number): void {
    const sin = Math.sin(this.pose.yaw), cos = Math.cos(this.pose.yaw), way = this.speed < 0 ? -1 : 1;
    // Angle between the direction of travel and the wall, positive when the wall runs to the left.
    const into = -(sin * nx + cos * nz) * way, along = (cos * nx - sin * nz) * way;
    const angle = Math.asin(clamp(into, 0, 1));
    if (angle > ALIGN_LIMIT) return;
    const wanted = Math.sign(along) * Math.min(angle * 4, ALIGN_RATE);
    if (wanted * this.yawRate < wanted * wanted) this.yawRate += (wanted - this.yawRate) * 0.3;
  }

  private pullTrailer(tow: Trailer): void {
    if (tow.update(this.pose)) {
      this.pose.x += tow.pushX;
      this.pose.z += tow.pushZ;
      tow.shift(tow.pushX, tow.pushZ);
      const closing = this.vx * tow.nx + this.vz * tow.nz;
      if (closing < 0) {
        // Swinging absorbs part of the blow; the rest reaches the tractor.
        const share = Math.min(1, Math.hypot(tow.pushX, tow.pushZ) / Math.max(-closing * TICK, 1e-6));
        this.vx -= tow.nx * closing * share;
        this.vz -= tow.nz * closing * share;
        this.report(-closing * share * this.tuning.mass, tow.pose.x, tow.pose.z);
      }
    }
    // A jackknifed trailer blocks the way back.
    if (tow.jackknifed && this.speed < 0) this.speed *= 0.8;
  }

  private report(impulse: number, x: number, z: number): void {
    if (impulse <= this.impact.impulse) return;
    this.impact.impulse = impulse;
    this.impact.x = x;
    this.impact.z = z;
  }
}
