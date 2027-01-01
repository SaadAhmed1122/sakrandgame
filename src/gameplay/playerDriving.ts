import type { Vec3 } from '../core/contracts';
import { DAMAGE, FUEL, HEAT, KMH, PLAYER, postureOf } from '../data/balance';
import { TEXT } from './content/text';
import { setPose, type Vehicle } from './entities';
import { approachAngle, distance, localForward, localRight, offsetPoint } from './geometry';
import { locomotion, type Player } from './player';
import type { World } from './world';

const RADIO_STATIONS = 5; // index 0 is off
const point: Vec3 = { x: 0, y: 0, z: 0 };
const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
/** Places to step out, tried in order: [forward, sides of the vehicle to the right]. */
const EXITS: readonly (readonly [number, number])[] = [[0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

/** Getting in and out, and turning input into vehicle controls. */
export class PlayerDriving {
  radio = 1;
  private entering: Vehicle | null = null;
  private walkTime = 0;
  private sitTime = 0;
  private stuck = 0;
  private wantsOut = false;
  private lowFuelWarned = false;

  constructor(private readonly w: World, private readonly p: Player) {}

  /** The vehicle that `enterExit` would use now. */
  candidate(): Vehicle | null {
    const pos = this.p.pos;
    const v = this.w.vehicles.nearest(pos.x, pos.z, pos.y, PLAYER.enterRange);
    return v && Math.abs(v.speed) < 3.5 && v.role !== 'roadblock' ? v : null;
  }

  tryEnter(): boolean {
    const v = this.candidate();
    if (!v) return false;
    this.entering = v; this.walkTime = this.stuck = 0; this.sitTime = -1;
    this.p.mode = 'entering';
    return true;
  }

  stepEntering(dt: number): void {
    const v = this.entering;
    if (!v || v.id === 0) { this.entering = null; this.p.mode = 'foot'; return; }
    this.holdStill(v);
    if (this.sitTime >= 0) {
      this.sitTime += dt;
      if (this.sitTime >= PLAYER.enterSeconds) this.takeSeat(v);
      return;
    }
    this.walkTime += dt;
    offsetPoint(v.pose, v.spec.door, v.spec.width / 2 + 0.42, point);
    const pos = this.p.pos, d = distance(pos.x, pos.z, point.x, point.z);
    if (d < 0.25 || this.stuck > PLAYER.enterStuck || this.walkTime > PLAYER.enterWalkTimeout) {
      if (v.driver) this.w.people.ejectDriver(v);
      this.sitTime = 0; locomotion(this.p.view, 0);
      return;
    }
    this.goRound(v);
    const speed = Math.min(PLAYER.jog, d / dt);
    const yaw = Math.atan2(point.x - pos.x, point.z - pos.z), x = pos.x, z = pos.z;
    pos.x += Math.sin(yaw) * speed * dt; pos.z += Math.cos(yaw) * speed * dt;
    if (this.w.collision.resolveCircle(pos.x, pos.z, pos.y, PLAYER.radius, PLAYER.height, false, push)) { pos.x = push.x; pos.z = push.z; }
    this.slideAlong(v);
    // A cart or a wall beside the vehicle can close the way to the door: then the player climbs over.
    this.stuck = distance(x, z, pos.x, pos.z) < speed * dt * 0.3 ? this.stuck + dt : 0;
    pos.yaw = approachAngle(pos.yaw, yaw, PLAYER.turnRate * dt);
    locomotion(this.p.view, speed);
  }

  /** Puts the player at the wheel at once. Used at checkpoints. */
  takeSeat(v: Vehicle): void {
    const stolen = !v.taken && v.owned === null && v.role !== 'task';
    v.taken = true;
    if (v.role !== 'task' && v.role !== 'owned') v.role = 'abandoned';
    v.spot = -1; v.parked = false; v.driver = 'player';
    this.w.vehicles.promote(v);
    this.entering = null; this.wantsOut = false; this.lowFuelWarned = false;
    const view = this.p.view;
    view.vehicleId = v.id; view.onFoot = false; view.visible = false;
    view.anim = postureOf(v.type); view.animRate = 1;
    this.p.mode = 'driving';
    v.lights = this.w.clock.view.night > 0.45 && !v.spec.animal;
    this.w.events.emit('playerVehicle', { type: v.type });
    if (stolen) this.w.wanted.crime(HEAT.theft, 'theft');
  }

  stepDriving(dt: number): void {
    const v = this.p.vehicle, i = this.w.input;
    if (!v) { this.leaveNow(); return; }
    if (i.enterExit) this.wantsOut = true;
    if (this.wantsOut && (i.throttle > 0.3 && !i.enterExit)) this.wantsOut = false;
    const c = v.controls, blocked = this.w.tasks.minigameOpen;
    if (this.wantsOut || blocked) {
      c.throttle = 0; c.steer = i.steer; c.handbrake = true; c.brake = v.speed > 0.4 ? 1 : 0;
      if (this.wantsOut && Math.abs(v.speed) < PLAYER.exitSpeed) this.stepOut(v);
      return;
    }
    c.throttle = i.throttle; c.brake = i.brake; c.steer = i.steer; c.handbrake = i.handbrake;
    if (i.lights && !v.spec.animal) v.lights = !v.lights;
    if (i.radioNext && !v.spec.animal) this.radio = (this.radio + 1) % RADIO_STATIONS;
    if (i.horn) this.w.vehicles.honk(v, 0.12);
    this.burnFuel(v, dt);
    const stats = this.w.progress;
    stats.stats['driven'] = stats.get('driven') + Math.abs(v.speed) * dt;
    stats.max('top_speed', Math.abs(v.speed) * KMH);
  }

  follow(): void {
    const v = this.p.vehicle;
    if (!v) return;
    const a = this.p.pos, b = v.pose;
    a.x = b.x; a.y = b.y; a.z = b.z; a.yaw = b.yaw;
  }

  onCrash(dv: number): void {
    const v = this.p.vehicle;
    if (!v || v.type !== 'motorbike' || dv < DAMAGE.fallOff) return;
    const vx = Math.sin(v.pose.yaw) * v.speed, vz = Math.cos(v.pose.yaw) * v.speed;
    this.leaveNow();
    this.p.knockDown(Math.min(dv, 9), vx, vz);
  }

  /** Leaves the vehicle without waiting for it to stop. */
  leaveNow(): void {
    this.entering = null;
    const v = this.p.vehicle;
    if (v) this.stepOut(v);
    else if (!this.p.view.onFoot) this.standUp();
  }

  private stepOut(v: Vehicle): void {
    v.driver = null;
    this.standUp();
    for (const [f, r] of EXITS) {
      offsetPoint(v.pose, v.spec.door + f * (v.spec.length / 2 + 0.8), r * (v.spec.width / 2 + 0.55), point);
      if (this.isFree(v, point)) break;
    }
    // The last candidate is used even when crowded; the next tick pushes the player clear.
    const y = Math.max(this.w.city.groundHeight(point.x, point.z, v.pose.y), this.w.collision.supportHeight(point.x, point.z, v.pose.y, PLAYER.stepUp));
    this.p.teleport(point.x, point.z, v.pose.yaw, y);
    setPose(this.p.pos, point.x, y, point.z, v.pose.yaw);
    this.w.events.emit('playerVehicle', { type: null });
  }

  private standUp(): void {
    const view = this.p.view;
    view.vehicleId = null; view.onFoot = true; view.visible = true;
    this.wantsOut = false;
    this.p.mode = 'foot';
  }

  private isFree(v: Vehicle, at: Vec3): boolean {
    if (this.w.collision.resolveCircle(at.x, at.z, v.pose.y, PLAYER.radius, PLAYER.height, false, push)) return false;
    // No wall may stand between the seat and the exit point.
    if (!this.w.lineOfSight(v.pose.x, v.pose.y + 1, v.pose.z, at.x, v.pose.y + 1, at.z)) return false;
    const other = this.w.vehicles.nearest(at.x, at.z, v.pose.y, PLAYER.radius);
    return other === null || other === v;
  }

  private burnFuel(v: Vehicle, dt: number): void {
    if (v.spec.animal) return;
    const use = (0.35 + 0.65 * v.controls.throttle) * dt;
    v.fuel = Math.max(0, v.fuel - use / FUEL.tankSeconds);
    if (v.fuel < 0.1 && !this.lowFuelWarned) { this.lowFuelWarned = true; this.w.toast(TEXT.lowFuel, 'bad'); }
  }

  private holdStill(v: Vehicle): void {
    v.lane.pause = Math.max(v.lane.pause, 0.5);
    if (v.body) { v.controls.throttle = 0; v.controls.brake = Math.abs(v.speed) > 0.3 ? 1 : 0; v.controls.handbrake = true; }
  }

  /** From the passenger side, aims `point` round the nearer end of the vehicle instead of through it. */
  private goRound(v: Vehicle): void {
    const pos = this.p.pos, f = localForward(v.pose, pos.x, pos.z), r = localRight(v.pose, pos.x, pos.z);
    const half = v.spec.width / 2 + 0.25, len = v.spec.length / 2 + 0.45;
    if (r > half) return;
    // A trolley closes the way round the back.
    const end = v.trailer || f >= 0 ? 1 : -1;
    if (f * end < len - 0.1) offsetPoint(v.pose, end * (len + 0.1), Math.min(r, -half - 0.1), point);
    else offsetPoint(v.pose, end * (len + 0.1), half + 0.3, point);
  }

  /** Keeps the player outside the body while walking round to the door. */
  private slideAlong(v: Vehicle): void {
    const pos = this.p.pos, half = v.spec.width / 2 + 0.3, len = v.spec.length / 2 + 0.3;
    const s = Math.sin(v.pose.yaw), c = Math.cos(v.pose.yaw), dx = pos.x - v.pose.x, dz = pos.z - v.pose.z;
    const f = dx * s + dz * c, r = -dx * c + dz * s;
    if (Math.abs(f) >= len || Math.abs(r) >= half) return;
    const nf = r < half - 0.05 && Math.abs(f) > len - 0.6 ? Math.sign(f) * len : f;
    const nr = nf === f ? Math.sign(r || 1) * half : r;
    pos.x = v.pose.x + s * nf - c * nr; pos.z = v.pose.z + c * nf + s * nr;
  }
}
