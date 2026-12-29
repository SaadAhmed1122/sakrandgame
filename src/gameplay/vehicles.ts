import { clamp, makePose } from '../core/contracts';
import type { Pose, VehicleId, VehicleView } from '../core/contracts';
import { CAPS, DAMAGE, PALETTE, TROLLEY, VEHICLES, HITCH_BACK } from '../data/balance';
import { TUNINGS } from '../engine/tunings';
import { VehicleBody } from '../engine/vehicleBody';
import { Vehicle, keepPrevious, setPose, type VehicleRole } from './entities';
import { distanceToVehicle } from './geometry';
import type { World } from './world';

const REST_SPEED = 0.25;
const REST_SECONDS = 1.5;
const WHEEL_RADIUS = 0.32;
const DRY_GRIP = 1, WET_GRIP = 0.72;
const DIRT_GRIP: Readonly<Record<string, number>> = { asphalt: 1, brick: 0.96, dirt: 0.82, field: 0.68, water: 0.4 };

/** Owns every vehicle: pooling, physics stepping, damage and the shared look of idle vehicles. */
export class Vehicles {
  readonly list: Vehicle[] = [];
  readonly cap: number;
  private readonly pool: Vehicle[] = [];
  private readonly ownPose = new WeakMap<Vehicle, { pose: Pose; trailer: Pose }>();

  constructor(private readonly w: World) { this.cap = Math.round(CAPS.vehicles * w.density); }

  get view(): readonly VehicleView[] { return this.list; }

  get(id: number | null): Vehicle | null {
    if (id === null) return null;
    for (const v of this.list) if (v.id === id) return v;
    return null;
  }

  count(role: VehicleRole): number {
    let n = 0;
    for (const v of this.list) if (v.role === role) n++;
    return n;
  }

  spawn(type: VehicleId, x: number, y: number, z: number, yaw: number, role: VehicleRole): Vehicle {
    const v = this.pool.pop() ?? this.create();
    const rng = this.w.rng;
    v.id = this.w.nextId(); v.type = type; v.spec = VEHICLES[type]; v.role = role;
    v.paint = rng.int(PALETTE.paints); v.variant = rng.int(64);
    v.speed = v.steer = v.wheelSpin = v.swayPitch = v.swayRoll = v.loaded = v.passengers = v.restTime = v.stalled = v.hitCooldown = v.hornTime = v.age = 0;
    v.lights = v.braking = v.beacon = v.horn = v.honked = v.taken = v.parked = false;
    v.health = 1; v.fuel = rng.range(0.35, 0.95); v.driver = null; v.owned = null; v.spot = -1; v.body = null;
    v.controls.throttle = v.controls.brake = v.controls.steer = 0; v.controls.handbrake = false;
    if (v.spec.cargo) v.loaded = 0.7 + (v.variant % 8) * 0.04;
    this.useOwnPose(v);
    this.place(v, x, y, z, yaw);
    this.list.push(v);
    return v;
  }

  remove(v: Vehicle): void {
    const i = this.list.indexOf(v);
    if (i < 0) return;
    const last = this.list.pop();
    if (last && last !== v) this.list[i] = last;
    v.body = null; v.id = 0;
    this.pool.push(v);
  }

  /** Puts a vehicle somewhere at rest, with its trolley straight behind it. */
  place(v: Vehicle, x: number, y: number, z: number, yaw: number): void {
    v.speed = 0;
    if (v.body) { v.body.pose.y = y; v.body.teleport(x, z, yaw); return; }
    setPose(v.pose, x, y, z, yaw);
    if (v.trailer) {
      const back = HITCH_BACK + TROLLEY.drawbar;
      setPose(v.trailer, x - Math.sin(yaw) * back, y, z - Math.cos(yaw) * back, yaw);
    }
  }

  /** Hands a vehicle to the physics body, keeping its motion. */
  promote(v: Vehicle): VehicleBody {
    if (v.body) return v.body;
    const p = v.pose;
    const body = new VehicleBody(v.type, p.x, p.z, p.yaw, this.w.city, this.w.collision);
    // The body looks for the ground near its own height, so tell it when it is up on the flyover.
    if (p.y > 0.5) { body.pose.y = p.y; body.teleport(p.x, p.z, p.yaw); }
    copyPose(p, body.pose);
    if (v.trailer && body.trailer) copyPose(v.trailer, body.trailer);
    body.speed = v.speed; body.wheelSpin = v.wheelSpin;
    v.body = body; v.pose = body.pose; v.trailer = body.trailer; v.restTime = 0;
    return body;
  }

  demote(v: Vehicle): void {
    if (!v.body) return;
    const { pose, trailer } = v;
    v.body = null;
    this.useOwnPose(v);
    copyPose(pose, v.pose);
    if (trailer && v.trailer) copyPose(trailer, v.trailer);
    v.speed = 0; v.steer = 0; v.swayPitch = 0; v.swayRoll = 0;
  }

  /** Nearest vehicle to a point within `range`, measured to its body. */
  nearest(x: number, z: number, y: number, range: number): Vehicle | null {
    let best: Vehicle | null = null, bestD = range;
    for (const v of this.list) {
      if (Math.abs(v.pose.y - y) > 2.5) continue;
      const d = distanceToVehicle(v, x, z);
      if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  beginTick(): void {
    for (const v of this.list) { keepPrevious(v.pose); if (v.trailer) keepPrevious(v.trailer); }
  }

  step(dt: number): void {
    const night = this.w.clock.view.night > 0.45 || this.w.clock.view.weather === 'dust';
    for (const v of this.list) {
      v.age += dt;
      if (v.hitCooldown > 0) v.hitCooldown -= dt;
      this.stepHorn(v, dt);
      if (v.id !== this.w.player.view.vehicleId) v.lights = night && v.driver !== null && !v.parked && !v.spec.animal;
      if (v.body) this.stepBody(v, v.body, dt);
      else v.wheelSpin += (v.speed * dt) / WHEEL_RADIUS;
    }
  }

  /** `dv` is the speed change in m/s. Returns the health lost. */
  damage(v: Vehicle, dv: number, x: number, z: number, byPlayer: boolean): number {
    const isPlayer = v.id === this.w.player.view.vehicleId;
    if (dv > 0.8) this.w.events.emit('collision', { x, y: v.pose.y + 0.6, z, impulse: dv, player: isPlayer });
    if (dv <= DAMAGE.threshold) return 0;
    const scale = isPlayer ? this.w.scale.damage : 1;
    const lost = v.spec.animal ? 0 : (dv - DAMAGE.threshold) * DAMAGE.perMps * scale;
    v.health = Math.max(0, v.health - lost);
    if (isPlayer) this.w.player.onCrash(dv);
    if (isPlayer || byPlayer) this.w.tasks.onImpact(v, dv);
    if (dv > 4) this.w.people.panic(x, z);
    return lost;
  }

  honk(v: Vehicle, seconds: number): void {
    v.hornTime = Math.max(v.hornTime, seconds);
  }

  private stepHorn(v: Vehicle, dt: number): void {
    v.hornTime = Math.max(0, v.hornTime - dt);
    v.horn = v.hornTime > 0;
    if (v.horn && !v.honked) {
      this.w.events.emit('horn', { x: v.pose.x, z: v.pose.z, type: v.type, id: v.id });
      this.w.people.onHorn(v);
    }
    v.honked = v.horn;
  }

  private stepBody(v: Vehicle, body: VehicleBody, dt: number): void {
    const c = v.controls;
    const isPlayer = v.id === this.w.player.view.vehicleId;
    if (!v.driver) { c.throttle = 0; c.brake = 0; c.steer = 0; c.handbrake = true; }
    if (v.health <= 0) c.throttle = 0;
    const damaged = TUNINGS[v.type].topSpeed * (0.45 + 0.55 * clamp(v.health / 0.6, 0, 1));
    const limit = isPlayer && v.fuel <= 0 ? 5 : damaged;
    if (body.speed > limit) c.throttle = 0;
    const hit = body.step(c, this.grip(v));
    v.speed = body.speed; v.steer = body.steer; v.wheelSpin = body.wheelSpin; v.swayPitch = body.swayPitch; v.swayRoll = body.swayRoll;
    v.braking = c.brake > 0.05 || (c.handbrake && Math.abs(v.speed) > 0.5);
    if (hit) this.damage(v, hit.impulse / this.massOf(v), hit.x, hit.z, isPlayer);
    v.restTime = Math.abs(v.speed) < REST_SPEED ? v.restTime + dt : 0;
    if (!v.driver && v.restTime > REST_SECONDS) this.demote(v);
  }

  massOf(v: Vehicle): number { return TUNINGS[v.type].mass; }

  private grip(v: Vehicle): number {
    const wet = this.w.clock.view.weather === 'rain' ? WET_GRIP : DRY_GRIP;
    // Surface queries are only worth it for the vehicle the player feels.
    if (v.id !== this.w.player.view.vehicleId) return wet;
    return wet * (v.body && !v.body.onGround ? 1 : DIRT_GRIP[this.w.city.surfaceAt(v.pose.x, v.pose.z)] ?? 1);
  }

  private create(): Vehicle {
    const v = new Vehicle();
    this.ownPose.set(v, { pose: v.pose, trailer: makePose() });
    return v;
  }

  private useOwnPose(v: Vehicle): void {
    const own = this.ownPose.get(v);
    if (!own) throw new Error('Vehicle was not created by Vehicles');
    v.pose = own.pose;
    v.trailer = v.spec.trailer > 0 ? own.trailer : null;
  }
}

export function copyPose(from: Pose, to: Pose): void {
  to.x = from.x; to.y = from.y; to.z = from.z; to.yaw = from.yaw; to.pitch = from.pitch; to.roll = from.roll;
  to.px = from.px; to.py = from.py; to.pz = from.pz; to.pyaw = from.pyaw; to.ppitch = from.ppitch; to.proll = from.proll;
}
