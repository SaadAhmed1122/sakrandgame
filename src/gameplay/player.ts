import { ANIM_SPEED, clamp } from '../core/contracts';
import type { AnimId, Pose } from '../core/contracts';
import { PLAYER } from '../data/balance';
import { TEXT } from './content/text';
import { PlayerEntity, keepPrevious, setPose, type Vehicle } from './entities';
import { approach, approachAngle } from './geometry';
import { PlayerDriving } from './playerDriving';
import type { World } from './world';

export type PlayerMode = 'foot' | 'entering' | 'driving' | 'down' | 'getup' | 'held';

const FOOTSTEP_WALK = 0.75, FOOTSTEP_RUN = 1.35;
const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };

/** The player on foot, health, stamina and respawning. Driving lives in PlayerDriving. */
export class Player {
  readonly view = new PlayerEntity();
  readonly driving: PlayerDriving;
  mode: PlayerMode = 'foot';
  /** Seconds left in a timed mode. */
  timer = 0;
  vy = 0;
  grounded = true;
  private vx = 0; private vz = 0;
  private slideX = 0; private slideZ = 0;
  private sinceHurt = 99;
  private stepDistance = 0;
  private food = 1;
  private modeBeforeHold: PlayerMode = 'foot';

  constructor(private readonly w: World) { this.driving = new PlayerDriving(w, this); }

  get pos(): Pose { return this.view.pose; }
  get vehicle(): Vehicle | null { return this.w.vehicles.get(this.view.vehicleId); }
  /** Standing in the street where vehicles can touch the player. */
  get solid(): boolean { return this.mode === 'foot' || this.mode === 'held' && this.view.onFoot; }
  get speed(): number { const v = this.vehicle; return v ? Math.abs(v.speed) : Math.hypot(this.vx, this.vz); }
  get horizontalSpeed(): number { return Math.hypot(this.vx, this.vz); }

  beginTick(): void { keepPrevious(this.view.pose); }

  step(dt: number): void {
    this.stepNeeds(dt);
    switch (this.mode) {
      case 'foot': this.stepFoot(dt); break;
      case 'entering': this.driving.stepEntering(dt); break;
      case 'driving': this.driving.stepDriving(dt); break;
      case 'down': this.stepDown(dt); break;
      case 'getup': this.stepGetUp(dt); break;
      case 'held': this.stepHeld(dt); break;
    }
  }

  /** Runs after vehicles moved, so the player sits exactly in the car. */
  lateStep(): void {
    if (this.mode === 'driving' || (this.mode === 'held' && !this.view.onFoot)) this.driving.follow();
  }

  /** Moves the player and drops any motion. The player must be on foot. */
  teleport(x: number, z: number, yaw: number, y?: number): void {
    const ground = this.w.city.groundHeight(x, z, y ?? 0);
    const support = this.w.collision.supportHeight(x, z, ground, PLAYER.stepUp);
    setPose(this.view.pose, x, Math.max(ground, support), z, yaw);
    this.vx = this.vz = this.vy = 0; this.grounded = true;
    if (this.mode !== 'held') this.mode = 'foot';
  }

  hold(): void {
    if (this.mode === 'held') return;
    this.modeBeforeHold = this.mode === 'driving' ? 'driving' : 'foot';
    this.mode = 'held';
  }

  release(): void { if (this.mode === 'held') this.mode = this.modeBeforeHold; }

  knockDown(speed: number, vx: number, vz: number): void {
    if (this.mode === 'down' || this.mode === 'getup' || this.mode === 'driving') return;
    this.mode = 'down'; this.timer = PLAYER.downSeconds;
    this.slideX = vx * 0.7; this.slideZ = vz * 0.7; this.vx = this.vz = 0;
    this.w.events.emit('knockdown', { x: this.pos.x, y: this.pos.y, z: this.pos.z });
    this.hurt(Math.max(0, speed - 1.5) * PLAYER.damagePerMps * this.w.scale.damage);
  }

  hurt(amount: number): void {
    this.view.health = Math.max(0, this.view.health - amount);
    this.sinceHurt = 0;
    if (this.view.health <= 0) this.passOut();
  }

  heal(amount: number): void { this.view.health = Math.min(1, this.view.health + amount); }
  eat(amount: number): void { this.food = Math.min(1, this.food + amount); this.w.progress.set('food', this.food); }
  setFood(value: number): void { this.food = clamp(value, 0, 1); }

  onCrash(dv: number): void {
    if (dv > 4) this.w.progress.add('crashes');
    if (dv > 5) this.hurt((dv - 5) * 0.022 * this.w.scale.damage);
    this.driving.onCrash(dv);
  }

  private passOut(): void {
    this.driving.leaveNow();
    const at = this.w.city.placePosition('hospital');
    this.mode = 'foot';
    this.teleport(at.x, at.z, this.w.city.placeYaw('hospital'));
    this.view.health = 0.6; this.view.stamina = 1;
    const fee = this.w.economy.takeUpTo(PLAYER.hospitalFee);
    this.w.progress.add('hospital');
    this.w.wanted.clear();
    this.w.toast({ en: `${TEXT.passedOut.en} Rs ${fee}`, ur: `${TEXT.passedOut.ur} Rs ${fee}`, sd: `${TEXT.passedOut.sd} Rs ${fee}` }, 'bad');
    this.w.tasks.onPassedOut();
  }

  private stepNeeds(dt: number): void {
    this.sinceHurt += dt;
    if (this.sinceHurt > PLAYER.regenDelay) this.heal(PLAYER.regenPerSecond * dt);
    this.food = Math.max(0, this.food - dt / PLAYER.foodSeconds);
    const stats = this.w.progress;
    stats.set('food', this.food);
    stats.set('time', stats.get('time') + dt);
  }

  private get staminaCap(): number { return this.food <= 0 ? 0.5 : 1; }

  private stepFoot(dt: number): void {
    const i = this.w.input, v = this.view;
    if (this.w.tasks.minigameOpen) { this.move(0, 0, 0, dt); this.animate(0, false); return; }
    if (i.enterExit && this.driving.tryEnter()) return;
    const mag = Math.min(1, Math.hypot(i.moveX, i.moveY));
    const sprinting = i.sprint && mag > 0.5 && !i.crouch && v.stamina > 0.02 && this.grounded;
    v.stamina = sprinting
      ? Math.max(0, v.stamina - dt / PLAYER.sprintSeconds)
      : Math.min(this.staminaCap, v.stamina + dt / PLAYER.sprintRefill);
    let speed: number = i.crouch ? PLAYER.crouch : sprinting ? PLAYER.sprint : mag < 0.55 ? PLAYER.walk : PLAYER.jog;
    if (mag < 0.08) speed = 0;
    if (speed > 0 && this.inWater()) speed *= PLAYER.wadeFactor;
    const sin = Math.sin(i.camYaw), cos = Math.cos(i.camYaw);
    const dx = mag > 0 ? (sin * i.moveY - cos * i.moveX) / Math.hypot(i.moveX, i.moveY) : 0;
    const dz = mag > 0 ? (cos * i.moveY + sin * i.moveX) / Math.hypot(i.moveX, i.moveY) : 0;
    if (i.jump && this.grounded && !i.crouch) { this.vy = PLAYER.jump; this.grounded = false; }
    this.move(dx * speed, dz * speed, PLAYER.accel, dt);
    this.animate(this.horizontalSpeed, i.crouch);
  }

  private inWater(): boolean { return this.grounded && this.pos.y < 0.4 && this.w.city.isWater(this.pos.x, this.pos.z); }

  /** Shared by walking, sliding and standing still: accelerate, collide, fall. */
  private move(tx: number, tz: number, accel: number, dt: number): void {
    const p = this.pos;
    const step = (this.grounded ? accel || PLAYER.accel : PLAYER.accel * 0.25) * dt;
    this.vx = approach(this.vx, tx, step); this.vz = approach(this.vz, tz, step);
    const x0 = p.x, z0 = p.z;
    const nx = x0 + this.vx * dt, nz = z0 + this.vz * dt;
    if (this.w.collision.resolveCircle(nx, nz, p.y, PLAYER.radius, PLAYER.height, false, push)) {
      p.x = push.x; p.z = push.z;
      const into = this.vx * push.nx + this.vz * push.nz;
      if (into < 0) { this.vx -= into * push.nx; this.vz -= into * push.nz; }
    } else { p.x = nx; p.z = nz; }
    const b = this.w.city.json.bounds;
    p.x = clamp(p.x, b[0] + 5, b[2] - 5); p.z = clamp(p.z, -b[3] + 5, -b[1] - 5);
    this.fall(dt);
    if (tx * tx + tz * tz > 0.04) p.yaw = approachAngle(p.yaw, Math.atan2(tx, tz), PLAYER.turnRate * dt);
    const moved = Math.hypot(p.x - x0, p.z - z0);
    this.w.progress.stats['walked'] = this.w.progress.get('walked') + moved;
    if (this.grounded) this.footsteps(moved);
  }

  private fall(dt: number): void {
    const p = this.pos;
    const ground = Math.max(this.w.city.groundHeight(p.x, p.z, p.y), this.w.collision.supportHeight(p.x, p.z, p.y, PLAYER.stepUp));
    if (this.grounded && p.y - ground < 0.5) {
      // Follow slopes and steps smoothly instead of popping.
      p.y = ground > p.y ? Math.min(ground, p.y + 4 * dt) : Math.max(ground, p.y - 5 * dt);
      this.vy = 0;
      return;
    }
    this.grounded = false;
    this.vy -= PLAYER.gravity * dt;
    p.y += this.vy * dt;
    if (p.y > ground || this.vy > 0) return;
    const impact = -this.vy;
    p.y = ground; this.vy = 0; this.grounded = true;
    if (impact > PLAYER.fallDamageSpeed) this.knockDown(impact - PLAYER.fallDamageSpeed + 3, this.vx, this.vz);
  }

  private footsteps(moved: number): void {
    this.stepDistance += moved;
    const run = this.horizontalSpeed > 2.6;
    if (this.stepDistance < (run ? FOOTSTEP_RUN : FOOTSTEP_WALK)) return;
    this.stepDistance = 0;
    const p = this.pos;
    this.w.events.emit('footstep', { x: p.x, y: p.y, z: p.z, surface: this.w.city.surfaceAt(p.x, p.z), run });
  }

  private animate(speed: number, crouch: boolean): void {
    const v = this.view;
    if (!this.grounded) { setAnim(v, this.vy > 0 ? 'jump' : 'fall', 1); return; }
    if (crouch) { if (speed > 0.12) setAnim(v, 'crouch_walk', speed / 1.0); else setAnim(v, 'crouch_idle', 1); return; }
    locomotion(v, speed);
    if (v.anim === 'idle' && this.w.dialogue.line?.you) setAnim(v, 'talk', 1);
  }

  private stepDown(dt: number): void {
    this.slideX = approach(this.slideX, 0, 7 * dt); this.slideZ = approach(this.slideZ, 0, 7 * dt);
    this.vx = this.slideX; this.vz = this.slideZ;
    const yaw = this.pos.yaw;
    this.move(this.slideX, this.slideZ, 100, dt);
    this.pos.yaw = yaw;
    setAnim(this.view, 'knockdown', 1);
    this.timer -= dt;
    if (this.timer <= 0 && this.mode === 'down') { this.mode = 'getup'; this.timer = PLAYER.getUpSeconds; }
  }

  private stepGetUp(dt: number): void {
    setAnim(this.view, 'get_up', 1);
    this.move(0, 0, 100, dt);
    this.timer -= dt;
    if (this.timer <= 0) this.mode = 'foot';
  }

  private stepHeld(dt: number): void {
    if (this.view.onFoot) { this.move(0, 0, 60, dt); setAnim(this.view, 'idle', 1); return; }
    const v = this.vehicle;
    if (v) { v.controls.throttle = 0; v.controls.brake = Math.abs(v.speed) > 0.3 ? 1 : 0; v.controls.handbrake = true; v.controls.steer = 0; }
  }
}

export function setAnim(v: { anim: AnimId; animRate: number }, anim: AnimId, rate: number): void { v.anim = anim; v.animRate = rate; }

/** Picks the clip for a ground speed and the rate that keeps the feet planted. */
export function locomotion(v: { anim: AnimId; animRate: number }, speed: number): void {
  if (speed < 0.12) { setAnim(v, 'idle', 1); return; }
  const anim: AnimId = speed < 2.4 ? 'walk' : speed < 4.7 ? 'run' : 'sprint';
  setAnim(v, anim, speed / (ANIM_SPEED[anim] ?? 1));
}
