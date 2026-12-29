import type { GunState } from '../../../core/battle';
import type { Vec3 } from '../../../core/contracts';
import { SHOOTING, WEAPONS, type GunSpec } from '../../../data/weapons';
import type { Rng } from '../../random';
import { gestureOf } from '../body/gesture';
import { capacity } from '../inventory/bag';
import type { Arena, Fighter } from '../types';
import { aimDistance, aimLine, muzzleOf, newLine } from './aim';
import type { Bullets } from './bullets';
import type { Hands } from './hands';
import type { People } from './people';

const DEG = Math.PI / 180;

/** Trigger, recoil, spread and reloading of the gun in hand. */
export class Firing {
  private readonly line = newLine();
  private readonly shot = newLine();
  private readonly muzzle: Vec3 = { x: 0, y: 0, z: 0 };

  constructor(private readonly a: Arena, private readonly people: People, private readonly bullets: Bullets, private readonly rng: Rng) {}

  /** The view comes back after the kick, the cone closes. For every fighter, whatever is in the hands. */
  settle(f: Fighter, h: Hands, dt: number): void {
    const g = gestureOf(f);
    g.sinceShot += dt;
    const back = Math.exp(-dt * (g.sinceShot > SHOOTING.restAfter ? SHOOTING.returnRest : SHOOTING.returnFiring));
    f.kickYaw = Math.abs(f.kickYaw) < 1e-5 ? 0 : f.kickYaw * back;
    f.kickPitch = Math.abs(f.kickPitch) < 1e-5 ? 0 : f.kickPitch * back;
    h.bloom *= Math.exp(-dt * SHOOTING.settle);
    if (g.sinceShot > 0.3) h.shots = 0;
  }

  step(f: Fighter, h: Hands, gun: GunState, dt: number): void {
    const w = WEAPONS[gun.id], { cmd } = f, clicked = cmd.fire && !h.pulled;
    if (cmd.nextMode) { gun.mode = w.modes[(w.modes.indexOf(gun.mode) + 1) % w.modes.length]!; h.burst = 0; }
    this.raise(f, h, w, dt);
    f.spread = this.cone(f, h, w);
    h.early = clicked ? SHOOTING.early : Math.max(0, h.early - dt);
    if (cmd.reload) this.reload(f, h, gun);
    if (f.reloading > 0) { this.load(f, gun, w, dt); if (f.reloading > 0) return; }
    if (h.early > 0 && gun.mode === 'burst' && h.burst === 0 && h.cool <= 0) h.burst = w.burst;
    // More than one shot in a tick keeps the rate right for any weapon.
    while (h.cool <= 0 && (gun.mode === 'auto' ? cmd.fire || h.early > 0 : gun.mode === 'burst' ? h.burst > 0 : h.early > 0)) {
      if (gun.mag <= 0) { this.empty(f, h, gun, clicked); return; }
      if (!this.allowed(f, clicked)) { h.burst = 0; h.early = 0; return; }
      this.fire(f, h, gun, w);
      h.early = 0;
      if (h.burst > 0) h.burst--;
      h.cool += 1 / w.perSecond;
    }
    if (h.cool < 0) h.cool = 0;
  }

  private allowed(f: Fighter, clicked: boolean): boolean {
    const p = f.view.pose;
    if (gestureOf(f).climbing) return false;
    if (!this.a.closed(p.x, p.z)) return true;
    if (clicked && f === this.a.me) this.a.events.emit('battleHint', { id: 'closed_ground' });
    return false;
  }

  private raise(f: Fighter, h: Hands, w: GunSpec, dt: number): void {
    const up = f.cmd.ads && f.reloading === 0 && f.grounded && !gestureOf(f).climbing && h.heal === null;
    f.ads = Math.min(1, Math.max(0, f.ads + (up ? dt : -dt) / w.raise));
  }

  private cone(f: Fighter, h: Hands, w: GunSpec): number {
    let k = 1 + SHOOTING.moving * f.speed;
    if (!f.grounded) k *= SHOOTING.air; else if (f.crouched && f.speed < 0.2) k *= SHOOTING.crouched;
    if (f.stunned > 0) k *= SHOOTING.dizzy;
    return (w.hip + (w.ads - w.hip) * f.ads) * k + h.bloom * (1 - 0.5 * f.ads);
  }

  private empty(f: Fighter, h: Hands, gun: GunState, clicked: boolean): void {
    h.burst = 0; h.early = 0;
    if (f.bag.count(WEAPONS[gun.id].ammo)) { this.reload(f, h, gun); return; }
    if (!clicked) return;
    const p = f.view.pose;
    this.a.noise({ kind: 'dry', x: p.x, y: p.y + 1.3, z: p.z, by: f.id, gun: gun.id, reach: SHOOTING.dryReach });
    if (f === this.a.me) this.a.events.emit('battleHint', { id: 'no_ammo' });
  }

  private reload(f: Fighter, h: Hands, gun: GunState): void {
    if (f.reloading > 0 || h.heal || gun.mag >= capacity(gun)) return;
    const p = f.view.pose;
    if (!f.bag.count(WEAPONS[gun.id].ammo)) { if (f === this.a.me) this.a.events.emit('battleHint', { id: 'no_ammo' }); return; }
    f.reloading = 1e-4; h.burst = 0;
    this.a.noise({ kind: 'reload', x: p.x, y: p.y + 1.3, z: p.z, by: f.id, gun: gun.id, reach: SHOOTING.reloadReach });
  }

  private load(f: Fighter, gun: GunState, w: GunSpec, dt: number): void {
    f.reloading += dt / w.reload;
    if (f.reloading < 1) return;
    f.reloading = 0;
    gun.mag += f.bag.remove(w.ammo, capacity(gun) - gun.mag);
  }

  private fire(f: Fighter, h: Hands, gun: GunState, w: GunSpec): void {
    const { a, muzzle: m, line: l, shot: s } = this;
    aimLine(a, f, l); muzzleOf(a, f, gun.id, m);
    const d = aimDistance(a, this.people, l, f);
    let dx = l.x + l.dx * d - m.x, dy = l.y + l.dy * d - m.y, dz = l.z + l.dz * d - m.z;
    let far = Math.hypot(dx, dy, dz);
    // What touches the muzzle, or lies beside it, is shot at straight ahead.
    if (far < 0.3 || dx * l.dx + dy * l.dy + dz * l.dz < 0.5 * far) { dx = l.dx; dy = l.dy; dz = l.dz; far = 1; }
    const rise = w.drop * Math.min(far, w.zero) / w.speed / 2;
    for (let i = 0; i < w.pellets; i++) {
      this.scatter(dx / far, dy / far, dz / far, f.spread);
      s.x = m.x; s.y = m.y; s.z = m.z;
      this.bullets.launch(f, gun.id, s, rise, i === 0);
    }
    gun.mag--;
    const g = gestureOf(f);
    g.sinceShot = 0;
    a.noise({ kind: 'shot', x: m.x, y: m.y, z: m.z, by: f.id, gun: gun.id, muffled: gun.muzzle, reach: gun.muzzle ? SHOOTING.muffledReach : w.reach });
    this.kick(f, h, gun, w);
  }

  /** Even over the disc of the cone. */
  private scatter(dx: number, dy: number, dz: number, spread: number): void {
    const s = this.shot, r = Math.sqrt(this.rng.next()) * Math.tan(spread), turn = this.rng.next() * Math.PI * 2, u = Math.cos(turn) * r, v = Math.sin(turn) * r;
    const flat = Math.hypot(dx, dz), sx = flat > 1e-6 ? -dz / flat : 1, sz = flat > 1e-6 ? dx / flat : 0;
    // The second axis is upright to the line and to the first one.
    const x = dx + sx * u - sz * dy * v, y = dy + (sz * dx - sx * dz) * v, z = dz + sz * u + sx * dy * v, len = Math.hypot(x, y, z);
    s.dx = x / len; s.dy = y / len; s.dz = z / len;
  }

  private kick(f: Fighter, h: Hands, gun: GunState, w: GunSpec): void {
    const n = w.kicks.length, i = h.shots < n ? h.shots : n - 3 + ((h.shots - n) % 3), [left, up] = w.kicks[i]!, wild = SHOOTING.kickRandom;
    const k = DEG * (gun.muzzle ? SHOOTING.kickMuzzle : 1) * (f.crouched ? SHOOTING.kickCrouch : 1) * (SHOOTING.kickHip + (1 - SHOOTING.kickHip) * f.ads);
    f.kickYaw += k * (left + this.rng.range(-wild, wild) * up);
    f.kickPitch += k * up * (1 + this.rng.range(-wild, wild));
    h.shots++;
    h.bloom = Math.min(w.bloom * SHOOTING.bloomMost, h.bloom + w.bloom);
  }
}
