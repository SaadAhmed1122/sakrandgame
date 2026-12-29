import { AIM, type NoiseEvent } from '../../../core/battle';
import { wrapAngle, yawTo } from '../../../core/contracts';
import { FIGHT, SENSES } from '../../../data/battleBots';
import { gestureOf } from '../body/gesture';
import { reachOf } from './arms';
import type { Fighter } from '../types';
import type { Brain, Mind } from './brain';

/** Seconds between two looks at the same person that still count as watching. */
const PAUSE = 0.5;

/** Eyes and ears. Whatever a bot knows about others comes from here, and from being hit. */
export class Senses {
  /** How sure bot i is that it sees fighter j: 1 is certain. */
  private readonly aware: Float32Array; private readonly lookedAt: Float32Array;
  private readonly n: number;

  constructor(private readonly m: Mind) {
    this.n = m.a.fighters.length;
    this.aware = new Float32Array(m.brains.length * this.n); this.lookedAt = new Float32Array(m.brains.length * this.n).fill(-10);
  }

  look(b: Brain): void {
    const { fighters, time } = this.m.a, { foe } = b;
    this.pain(b);
    if (foe.who && foe.who.mode === 'out') forget(b);
    if (foe.who) {
      const seen = this.see(b, foe.who);
      if (!seen) { foe.visible = false; if (time - foe.seenAt > SENSES.forget) forget(b); }
    }
    for (let k = 0, looks = 0; k < this.n && looks < SENSES.looks; k++) {
      b.scan = (b.scan + 1) % this.n;
      const o = fighters[b.scan];
      if (o === b.f || o === foe.who || o.mode !== 'ground' || !this.inView(b, o)) continue;
      looks++;
      this.see(b, o);
    }
  }

  /** A noise in the world: rough direction and distance for everyone close enough. */
  hear(n: NoiseEvent): void {
    if (n.kind === 'plane' || n.kind === 'crate' || n.kind === 'impact' || n.kind === 'bounce') return;
    const { a, brains } = this.m;
    for (const b of brains) {
      const { f, ear } = b;
      if (n.by === f.id || f.mode !== 'ground') continue;
      const p = f.view.pose, dx = n.x - p.x, dz = n.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 >= n.reach * n.reach) continue;
      if (n.kind === 'hit' && d2 < 0.5) { this.struck(b, n.by); continue; }
      const loud = n.kind === 'shot' || n.kind === 'explosion', d = Math.sqrt(d2), fresh = a.time - ear.at;
      let level = (1 - d / n.reach) * (loud ? 1 : 0.8);
      // A sound that adds nothing new costs nothing.
      if (level <= ear.level * (1 - fresh / SENSES.remember) && fresh < SENSES.remember) { if (loud === ear.shot || !loud) continue; }
      if (fresh < SENSES.deaf && level < ear.level + 0.2) continue;
      if (!loud && d > 2) {
        if (this.m.rays <= 0) continue;
        this.m.rays--;
        const y = p.y + AIM.stand, dy = n.y + 0.8 - y, len = Math.hypot(d, dy);
        if (a.collision.raycast(p.x, y, p.z, dx, dy, dz, len) < len - 0.3) { level = (1 - d / (n.reach * SENSES.wall)) * 0.8; if (level <= 0) continue; }
      }
      this.note(b, dx, dz, d, d / n.reach, level, loud);
    }
  }

  private note(b: Brain, dx: number, dz: number, d: number, share: number, level: number, shot: boolean): void {
    const { rng, a } = this.m, p = b.f.view.pose, [t0, t1] = SENSES.turnError, [f0, f1] = SENSES.farError, e = b.ear;
    const yaw = yawTo(dx, dz) + bell(rng.next(), rng.next()) * (t0 + (t1 - t0) * share), far = d * (1 + bell(rng.next(), rng.next()) * (f0 + (f1 - f0) * share));
    e.x = p.x + Math.sin(yaw) * far; e.z = p.z + Math.cos(yaw) * far; e.at = a.time; e.level = level; e.shot = shot; e.handled = false;
  }

  /** Hit: it knows about where that came from, like the player who sees the red arrow. */
  private struck(b: Brain, by: number): void {
    const o = this.m.a.byId.get(by), { foe } = b;
    if (!o || o === b.f || foe.visible) return;
    const p = b.f.view.pose, q = o.view.pose, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    this.note(b, dx, dz, d, 0.15, 1, true);
    b.turnTo = yawTo(b.ear.x - p.x, b.ear.z - p.z); b.turnUntil = this.m.a.time + 2.5;
    this.aware[b.i * this.n + this.index(o)] += 0.35;
  }

  private pain(b: Brain): void {
    const { health } = b.f;
    if (health < b.health - 0.5 && b.f.lastHurt > b.hurtAt) b.hurtAt = b.f.lastHurt;
    b.health = health;
  }

  private index(o: Fighter): number { return o.id - 1; }

  private inView(b: Brain, o: Fighter): boolean {
    const p = b.f.view.pose, q = o.view.pose, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    if (d > b.skill.sight * SENSES.shooting * SENSES.scope) return false;
    return Math.abs(wrapAngle(yawTo(dx, dz) - b.f.cmd.yaw)) < (d < SENSES.close ? SENSES.closeCone : SENSES.cone);
  }

  /** How far this one can be seen now. */
  private range(b: Brain, o: Fighter): number {
    const shoots = gestureOf(o).sinceShot < 0.6, scoped = b.f.ads > 0.5 && b.f.bag.slot < 3 && b.f.bag.guns[b.f.bag.slot as 0 | 1 | 2]?.scope;
    return b.skill.sight * (o.crouched ? SENSES.crouched : 1) * (o.speed < 0.3 ? SENSES.still : 1) * (shoots ? SENSES.shooting : 1) * (scoped ? SENSES.scope : 1);
  }

  /** One look at one person. True when they are seen and recognised now. */
  private see(b: Brain, o: Fighter): boolean {
    const { m } = this, now = m.a.time, k = b.i * this.n + this.index(o), gap = now - this.lookedAt[k], dt = gap > PAUSE ? 0.1 : gap, known = b.foe.who === o;
    this.lookedAt[k] = now;
    // Out of view for a while: it has to be noticed anew.
    if (gap > PAUSE) this.aware[k] = Math.max(0, this.aware[k] - gap * SENSES.fade);
    const p = b.f.view.pose, q = o.view.pose, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), range = this.range(b, o);
    const off = Math.abs(wrapAngle(yawTo(dx, dz) - b.f.cmd.yaw)), cone = d < SENSES.close ? SENSES.closeCone : SENSES.cone;
    const up = b.f.stunned > 2 || d > range || off > cone || m.rays <= 0 ? 0 : this.shows(b, o, d);
    if (!up) { this.aware[k] = Math.max(0, this.aware[k] - dt * SENSES.fade); return false; }
    const share = d / range, slow = SENSES.least + b.skill.notice * share * share * (off < SENSES.centre ? 1 : 1.8);
    if (this.aware[k] < 1) this.aware[k] += d < SENSES.close ? 1 : dt / slow;
    if (this.aware[k] < 1) return false;
    this.aware[k] = 1.3;
    if (known || this.better(b, o, d)) this.keep(b, o, up);
    return true;
  }

  /** Height of the part that is not behind a wall or smoke: chest, else head, else 0. */
  private shows(b: Brain, o: Fighter, d: number): number {
    const { m } = this, p = b.f.view.pose, q = o.view.pose, y = p.y + (b.f.crouched ? AIM.crouch : AIM.stand), low = o.crouched;
    for (let k = 0; k < 2; k++) {
      const up = k ? (low ? 1.05 : 1.55) : low ? 0.65 : 1.05, dy = q.y + up - y, len = Math.hypot(d, dy);
      m.rays--;
      if (m.a.collision.raycast(p.x, y, p.z, q.x - p.x, dy, q.z - p.z, len) < len - 0.05) continue;
      return m.a.combat.hidden(p.x, y, p.z, q.x, q.y + up, q.z) ? 0 : up;
    }
    return 0;
  }

  /** Near ones first, and whoever is shooting. It does not change its mind for a small difference. */
  private better(b: Brain, o: Fighter, d: number): boolean {
    const { foe, f } = b, p = f.view.pose;
    if (!foe.who) return true;
    const now = Math.hypot(foe.x - p.x, foe.z - p.z) * (foe.visible ? 0.7 : 1.5);
    return d * (gestureOf(o).sinceShot < 1 ? 0.8 : 1) < now;
  }

  /** Fight or let pass? One answer for one person, so that nobody asks himself again at every corner. */
  private judge(b: Brain, o: Fighter): void {
    const { time } = this.m.a, { judged } = b, p = b.f.view.pose, q = o.view.pose, [near, far] = b.nature.start;
    if (judged.id !== o.id || time > judged.until) {
      const share = Math.min(1, Math.hypot(q.x - p.x, q.z - p.z) / Math.max(20, reachOf(b.f)));
      judged.spares = !this.m.rng.chance((near + (far - near) * share) * (b.done ? 1 : FIGHT.busy) / this.mercy(b, o)); judged.id = o.id;
    }
    judged.until = time + SENSES.judged;
    b.spares = judged.spares;
  }

  private mercy(b: Brain, o: Fighter): number { return o === this.m.a.me ? b.skill.mercy : 1; }

  private keep(b: Brain, o: Fighter, up: number): void {
    const { foe } = b, { time } = this.m.a, q = o.view.pose, dt = time - foe.seenAt, again = foe.who === o;
    if (!again || dt > 1.5) {
      foe.vx = foe.vz = 0; foe.since = time;
      b.fireAt = time + this.m.rng.range(b.skill.reaction[0], b.skill.reaction[1]) * b.luck * this.mercy(b, o); b.aimedAt = time; b.modeUntil = 0;
      b.pushes = this.m.rng.chance(b.nature.push); b.waitUntil = this.m.rng.range(FIGHT.wait[0], FIGHT.wait[1]);
      this.judge(b, o);
    } else if (dt > 0.02) {
      const k = Math.min(1, dt * 6);
      foe.vx += ((q.x - foe.x) / dt - foe.vx) * k; foe.vz += ((q.z - foe.z) / dt - foe.vz) * k;
    }
    foe.who = o; foe.visible = true; foe.seenAt = time; foe.x = q.x; foe.y = q.y; foe.z = q.z; foe.up = up;
  }
}

export function forget(b: Brain): void { b.foe.who = null; b.foe.visible = false; b.foe.seenAt = -1e9; }

/** Roughly a bell curve from two even numbers, about -1..1. */
export const bell = (u: number, v: number): number => u + v - 1;
