import type { NoiseEvent } from '../../../core/battle';
import { wrapAngle } from '../../../core/contracts';
import { BODY, BOOST } from '../../../data/weapons';
import { approach, approachAngle } from '../../geometry';
import type { Arena, Body, Fighter } from '../types';
import { climbOn, startClimb } from './climb';
import { glide, ride } from './flight';
import { gestureOf } from './gesture';
import { dress, isUp } from './look';
import { advance, newMotion, type Motion } from './motion';

export function createBody(a: Arena): Body { return new FighterBody(a); }

class FighterBody implements Body {
  private readonly motions = new Map<number, Motion>();

  constructor(private readonly a: Arena) {}

  place(f: Fighter, x: number, y: number, z: number, yaw: number): void {
    const p = f.view.pose, m = this.motion(f);
    p.x = p.px = x; p.y = p.py = y; p.z = p.pz = z; p.yaw = p.pyaw = yaw;
    m.vx = m.vz = 0; m.climb = -1; f.vy = 0; f.speed = 0;
    gestureOf(f).climbing = false;
    if (f.mode === 'out') return;
    f.mode = 'ground'; f.grounded = true; f.view.visible = true;
  }

  step(f: Fighter, dt: number): void {
    const m = this.motion(f);
    if (m.quiet > 0) m.quiet -= dt;
    if (f.mode === 'out') { this.vanish(f, m, dt); return; }
    if (f.mode === 'plane') ride(this.a, f, m);
    else if (f.mode === 'ground') this.walk(f, m, dt);
    else if (glide(this.a, f, m, dt)) {
      f.mode = 'ground'; f.grounded = true;
      this.land(f);
    }
    // A fall may have ended it.
    if (f.mode !== ('out' as Fighter['mode'])) dress(f, dt);
  }

  private motion(f: Fighter): Motion {
    let m = this.motions.get(f.id);
    if (!m) this.motions.set(f.id, (m = newMotion()));
    return m;
  }

  /** Sinks down, then nothing is left but the box. */
  private vanish(f: Fighter, m: Motion, dt: number): void {
    const v = f.view;
    v.anim = 'out'; v.animRate = 1; v.gun = null; v.chute = false; v.pose.pitch = 0; f.speed = 0; f.ads = 0;
    if ((m.gone += dt) >= BODY.outSeconds) v.visible = false;
    const ground = this.ground(f);
    if (v.pose.y > ground) { f.vy -= BODY.gravity * dt; v.pose.y = Math.max(ground, v.pose.y + f.vy * dt); }
  }

  private ground(f: Fighter): number { const p = f.view.pose; return Math.max(this.a.city.groundHeight(p.x, p.z, p.y), this.a.collision.supportHeight(p.x, p.z, p.y, BODY.stepUp)); }

  private walk(f: Fighter, m: Motion, dt: number): void {
    if (m.climb >= 0) { climbOn(f, m, dt); return; }
    const p = f.view.pose, { cmd: c } = f, size = Math.min(1, Math.hypot(c.moveX, c.moveY)), sin = Math.sin(c.yaw), cos = Math.cos(c.yaw);
    f.crouched = c.crouch && f.grounded;
    const speed = size < 0.08 ? 0 : this.pace(f, size), k = size > 0 ? speed / Math.hypot(c.moveX, c.moveY) : 0;
    const tx = (sin * c.moveY - cos * c.moveX) * k, tz = (cos * c.moveY + sin * c.moveX) * k;
    if (c.jump && f.grounded) {
      if (startClimb(this.a, f, m, speed > 0 ? Math.atan2(tx, tz) : c.yaw)) return;
      if (!f.crouched) { f.vy = BODY.jump; f.grounded = false; }
    }
    const step = (f.grounded ? BODY.accel : BODY.airAccel) * dt, x0 = p.x, z0 = p.z;
    m.vx = approach(m.vx, tx, step); m.vz = approach(m.vz, tz, step);
    advance(this.a, f, m, dt, p.y);
    const moved = Math.hypot(p.x - x0, p.z - z0);
    f.speed = Math.min(moved / dt, Math.hypot(m.vx, m.vz));
    this.fall(f, dt);
    this.turn(f, speed > 0 ? Math.atan2(tx, tz) : c.yaw, dt);
    if (f.grounded && f.mode === 'ground') this.steps(f, m, moved);
  }

  private pace(f: Fighter, size: number): number {
    const { cmd: c } = f, p = f.view.pose, g = gestureOf(f), quick = 1 + BOOST.faster * Math.max(0, Math.min(1, (f.boost - BOOST.fastFrom) / (100 - BOOST.fastFrom)));
    let v: number = f.crouched ? BODY.crouch : this.sprints(f, size) ? BODY.sprint : size < 0.55 ? BODY.walk : BODY.run;
    if (f.using) v = Math.min(v, BODY.healing);
    else if (f.bag.slot < 3 && c.ads && f.reloading === 0) v = Math.min(v, BODY.aim);
    else if (g.sinceShot < 0.35 || g.kind) v = Math.min(v, BODY.firing);
    if (f.stunned > 0) v *= BODY.dizzy;
    if (f.grounded && p.y < 0.4 && this.a.city.isWater(p.x, p.z)) v *= BODY.wade;
    return v * quick;
  }

  /** Forward only, and not with the finger on the trigger. */
  private sprints(f: Fighter, size: number): boolean { const { cmd: c } = f; return c.sprint && size > 0.5 && c.moveY > 0.3 && !c.fire && !c.ads && f.grounded; }

  /** Faces the target while the weapon is up, otherwise the way it goes. */
  private turn(f: Fighter, way: number, dt: number): void {
    const p = f.view.pose, g = gestureOf(f), aims = isUp(f) || g.kind !== null || f.cmd.fire;
    p.yaw = wrapAngle(approachAngle(p.yaw, aims ? f.cmd.yaw : way, BODY.turn * dt));
  }

  private fall(f: Fighter, dt: number): void {
    const p = f.view.pose, ground = this.ground(f);
    if (f.grounded && p.y - ground < 0.5) {
      // Follows slopes and steps smoothly instead of popping.
      p.y = ground > p.y ? Math.min(ground, p.y + 4 * dt) : Math.max(ground, p.y - 5 * dt);
      f.vy = 0;
      return;
    }
    f.grounded = false;
    f.vy -= BODY.gravity * dt;
    p.y += f.vy * dt;
    if (p.y > ground || f.vy > 0) return;
    const impact = -f.vy;
    p.y = ground; f.vy = 0; f.grounded = true;
    if (impact > 5.5) this.land(f);
    if (impact > BODY.safeLanding) this.a.combat.hurt(f, (impact - BODY.safeLanding) * BODY.hurtPerMps, 'fall', null);
  }

  private land(f: Fighter): void {
    const p = f.view.pose;
    this.a.noise({ kind: 'land', x: p.x, y: p.y, z: p.z, by: f.id, reach: BODY.landReach, surface: this.surface(f) });
  }

  private surface(f: Fighter): NoiseEvent['surface'] {
    const p = f.view.pose;
    return p.y > this.a.city.groundHeight(p.x, p.z, p.y) + 0.1 ? 'roof' : this.a.city.surfaceAt(p.x, p.z);
  }

  /** One noise per step. Slow and low is quiet. */
  private steps(f: Fighter, m: Motion, moved: number): void {
    m.walked += moved;
    const gait = f.crouched ? 'crouch' : f.speed < 2.6 ? 'walk' : f.speed < 4.8 ? 'run' : 'sprint';
    if (m.walked < BODY.stride[gait]) return;
    m.walked = 0;
    const p = f.view.pose;
    this.a.noise({ kind: 'step', x: p.x, y: p.y, z: p.z, by: f.id, reach: BODY.reach[gait], surface: this.surface(f), gait: gait === 'run' ? 'walk' : gait });
  }
}
