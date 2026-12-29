import type { CloudView, ThrowId, ThrownView } from '../../../core/battle';
import { clamp, makePose, wrapAngle, yawTo } from '../../../core/contracts';
import { THROWING as T, THROWS } from '../../../data/weapons';
import type { Arena, Combat, Fighter } from '../types';
import { aimLine, newLine } from './aim';

interface Thrown extends ThrownView { by: Fighter; vx: number; vy: number; vz: number; fuse: number; rests: boolean }
interface Cloud extends CloudView { x: number; y: number; z: number; r: number; density: number; age: number }
const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
const SPIN = 9, STEP_UP = 0.35;

/** Things that are thrown, and what comes of them: explosion, smoke, dizziness. */
export class Grenades {
  readonly thrown: Thrown[] = [];
  readonly clouds: Cloud[] = [];
  private readonly line = newLine();
  private lastId = 0;

  constructor(private readonly a: Arena, private readonly combat: Pick<Combat, 'hurt'>) {}

  throw(f: Fighter, kind: ThrowId): void {
    const l = aimLine(this.a, f, this.line), soft = f.cmd.ads, speed = soft ? T.soft : T.speed, up = Math.asin(clamp(l.dy, -1, 1)) + T.lift, flat = Math.hypot(l.dx, l.dz) || 1, c = Math.cos(up) * speed;
    const at = f.view.pose, y = at.y + (f.crouched ? 1 : soft ? 0.9 : 1.6), beside = this.a.closed(l.x, l.z, T.size) ? at : l, p = makePose(beside.x, y, beside.z, f.cmd.yaw);
    this.thrown.push({ id: ++this.lastId, kind, by: f, pose: p, vx: (l.dx / flat) * c, vy: Math.sin(up) * speed, vz: (l.dz / flat) * c, fuse: THROWS[kind].fuse, rests: false });
  }

  step(dt: number): void {
    for (let i = this.thrown.length - 1; i >= 0; i--) {
      const g = this.thrown[i]!;
      this.fly(g, dt);
      if ((g.fuse -= dt) > 0) continue;
      this.thrown.splice(i, 1);
      this.burst(g);
    }
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i]!;
      c.age += dt;
      c.r = THROWS.smoke.radius * Math.min(1, 0.25 + 0.75 * Math.sqrt(c.age / T.smokeGrow));
      c.density = Math.min(1, c.age / 1.2, (T.smokeSeconds - c.age) / T.smokeFade);
      if (c.age >= T.smokeSeconds) this.clouds.splice(i, 1);
    }
  }

  /** Counts the metres of the line inside smoke. */
  hidden(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    if (!this.clouds.length) return false;
    const dx = bx - ax, dy = by - ay, dz = bz - az, a = dx * dx + dy * dy + dz * dz;
    if (a < 1e-6) return false;
    let thick = 0;
    for (const c of this.clouds) {
      const x = ax - c.x, y = ay - c.y, z = az - c.z, b = x * dx + y * dy + z * dz, d = b * b - a * (x * x + y * y + z * z - c.r * c.r);
      if (d <= 0) continue;
      const s = Math.sqrt(d), t0 = Math.max(0, (-b - s) / a), t1 = Math.min(1, (-b + s) / a);
      if (t1 > t0) thick += (t1 - t0) * Math.sqrt(a) * c.density;
    }
    return thick > T.smokeHides;
  }

  private fly(g: Thrown, dt: number): void {
    const p = g.pose, { city, collision } = this.a;
    p.px = p.x; p.py = p.y; p.pz = p.z; p.pyaw = p.yaw; p.ppitch = p.pitch; p.proll = p.roll;
    if (g.rests) return;
    this.across(g, dt);
    g.vy -= T.gravity * dt;
    const y = p.y + g.vy * dt, floor = Math.max(city.groundHeight(p.x, p.z, p.y), collision.supportHeight(p.x, p.z, p.y, 0.05)) + T.size;
    p.pitch = wrapAngle(p.pitch + SPIN * dt);
    if (y > floor) { p.y = y; return; }
    p.y = floor;
    if (g.vy < -1.2) this.knock(g);
    g.vy = g.vy < -1.2 ? -g.vy * T.bounce : 0;
    g.vx *= T.grip; g.vz *= T.grip;
    g.rests = g.vy === 0 && Math.hypot(g.vx, g.vz) < 0.4;
  }

  /** Level part of the way: back from walls, and down at the edge of a courtyard. */
  private across(g: Thrown, dt: number): void {
    const p = g.pose, { collision } = this.a, step = Math.hypot(g.vx, g.vz) * dt;
    if (step < 1e-6) return;
    const dx = (g.vx * dt) / step, dz = (g.vz * dt) / step, free = collision.raycast(p.x, p.y, p.z, dx, 0, dz, step + T.size), go = Math.min(step, Math.max(0, free - T.size * 0.5));
    let x = p.x + dx * go, z = p.z + dz * go;
    if (this.a.closed(x, z, T.size)) { g.vx = g.vz = 0; return; }
    if (collision.resolveCircle(x, z, p.y - STEP_UP, T.size, STEP_UP + T.size, false, push)) {
      x = push.x; z = push.z;
      const into = g.vx * push.nx + g.vz * push.nz;
      if (into < 0) { g.vx -= (1 + T.bounce) * into * push.nx; g.vz -= (1 + T.bounce) * into * push.nz; if (into < -1.5) this.knock(g); }
    }
    p.x = x; p.z = z;
  }

  private knock(g: Thrown): void { this.a.noise({ kind: 'bounce', x: g.pose.x, y: g.pose.y, z: g.pose.z, by: g.by.id, reach: T.bounceReach, surface: this.a.city.surfaceAt(g.pose.x, g.pose.z) }); }

  private burst(g: Thrown): void {
    const { a } = this, { x, y, z } = g.pose, kind = g.kind;
    a.events.emit('burst', { kind, x, y, z });
    a.noise({ kind: kind === 'frag' ? 'explosion' : kind, x, y, z, by: g.by.id, reach: THROWS[kind].reach });
    if (kind === 'smoke') { this.clouds.push({ id: g.id, x, y: y + 1.4, z, r: 1, density: 0, age: 0 }); return; }
    for (const f of a.fighters) {
      if (f.mode !== 'ground') continue;
      const p = f.view.pose, d = Math.hypot(p.x - x, p.y + 0.9 - y, p.z - z);
      if (d >= THROWS[kind].radius || !this.reaches(x, y + 0.25, z, f)) continue;
      if (kind === 'stun') this.dazzle(f, d, x, z);
      else this.combat.hurt(f, T.fragDamage * (1 - Math.max(0, d - T.fragFull) / (THROWS.frag.radius - T.fragFull)), 'frag', g.by, false, g.pose);
    }
  }

  private dazzle(f: Fighter, d: number, x: number, z: number): void {
    const p = f.view.pose, behind = Math.abs(wrapAngle(yawTo(x - p.x, z - p.z) - f.cmd.yaw)) > Math.PI / 2;
    f.stunned = Math.max(f.stunned, T.stunSeconds * (1 - (d / THROWS.stun.radius) * 0.6) * (behind ? T.stunBehind : 1));
  }

  /** Head or knees in the open is enough. A courtyard in between shields like a wall. */
  private reaches(x: number, y: number, z: number, f: Fighter): boolean {
    const p = f.view.pose, dx = p.x - x, dz = p.z - z, flat = Math.hypot(dx, dz), high = f.crouched ? 1 : 1.5;
    if (flat > 0.01 && this.a.closedAlong(x, z, dx / flat, dz / flat, flat) < flat) return false;
    for (let k = 0; k < 2; k++) {
      const dy = p.y + (k ? 0.45 : high) - y, len = Math.hypot(dx, dy, dz);
      if (len < 0.05 || this.a.collision.raycast(x, y, z, dx, dy, dz, len) >= len - 0.02) return true;
    }
    return false;
  }
}
