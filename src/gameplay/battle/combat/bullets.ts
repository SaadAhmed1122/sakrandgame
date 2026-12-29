import type { GunId } from '../../../core/battle';
import { SHOOTING, WEAPONS } from '../../../data/weapons';
import type { Arena, Combat, Fighter } from '../types';
import { newLine, type Line } from './aim';
import type { People } from './people';

type End = 'none' | 'wall' | 'ground';
interface Bullet {
  by: Fighter; gun: GunId; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number;
  /** When and what it strikes if nobody is in the way. Walls do not move, so this is known at once. */ end: number; strikes: End; /** One noise for all pellets. */ loud: boolean;
}
/** Seconds of flight that count as straight: it sags less than a centimetre. */
const PIECE = 0.08;
/** No bank or bridge is higher. */
const HIGHEST = 9;

/** Bullets in the air. They take their time and fall. */
export class Bullets {
  private readonly pool: Bullet[] = [];
  private live = 0;
  private readonly at = newLine();
  private best = 0;

  constructor(private readonly a: Arena, private readonly people: People, private readonly combat: Pick<Combat, 'hurt'>) {}

  get count(): number { return this.live; }

  /** From a point along a direction; `rise` lifts it so that it meets the sight at the distance aimed at. */
  launch(by: Fighter, gun: GunId, l: Line, rise: number, loud: boolean): void {
    const b = this.take(by), { speed } = WEAPONS[gun];
    b.by = by; b.gun = gun; b.t = 0; b.loud = loud; b.strikes = 'none'; b.end = SHOOTING.range / speed;
    b.x = l.x; b.y = l.y; b.z = l.z; b.vx = l.dx * speed; b.vy = l.dy * speed + rise; b.vz = l.dz * speed;
    const flat = Math.hypot(b.vx, b.vz);
    if (flat > 1e-6) b.end = Math.min(b.end, this.a.closedAlong(b.x, b.z, b.vx / flat, b.vz / flat, SHOOTING.range) / flat);
    const met = this.foresee(b), to = Math.min(met, b.end), drop = WEAPONS[gun].drop;
    this.a.events.emit('tracer', {
      by: by.id, gun, speed, hit: met <= b.end ? 'fighter' : b.strikes, from: { x: b.x, y: b.y, z: b.z }, to: { x: b.x + b.vx * to, y: b.y + b.vy * to - drop * to * to / 2, z: b.z + b.vz * to },
    });
  }

  step(dt: number): void {
    for (let i = this.live - 1; i >= 0; i--) {
      const b = this.pool[i]!, t = Math.min(b.end, b.t + dt), l = this.piece(b, b.t, t), share = this.people.hit(l.x, l.y, l.z, l.dx, l.dy, l.dz, b.by);
      if (share <= 1) this.strike(b, l, share, b.t + (t - b.t) * share);
      else if (t < b.end) { b.t = t; continue; } else this.land(b, l);
      this.pool[i] = this.pool[--this.live]!; this.pool[this.live] = b;
    }
  }

  private strike(b: Bullet, l: Line, share: number, t: number): void {
    const { who, head } = this.people, w = WEAPONS[b.gun], { from, to, least } = w.falloff, metres = t * w.speed;
    if (!who) return;
    const k = metres <= from ? 1 : Math.max(least, 1 - ((metres - from) / (to - from)) * (1 - least));
    const x = l.x + l.dx * share, y = l.y + l.dy * share, z = l.z + l.dz * share;
    if (b.loud) this.a.noise({ kind: 'hit', x, y, z, by: b.by.id, reach: SHOOTING.hitReach });
    this.combat.hurt(who, w.damage * k * (head ? w.head : 1), b.gun, b.by, head, b.by.view.pose);
  }

  private land(b: Bullet, l: Line): void {
    if (!b.loud || b.strikes === 'none') return;
    const x = l.x + l.dx, y = l.y + l.dy, z = l.z + l.dz;
    this.a.noise({ kind: 'impact', x, y, z, by: b.by.id, reach: SHOOTING.impactReach, surface: b.strikes === 'wall' ? 'brick' : this.a.city.surfaceAt(x, z) });
  }

  private take(by: Fighter): Bullet {
    const i = this.live++;
    return this.pool[i] ?? (this.pool[i] = { by, gun: 'pistol', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, end: 0, strikes: 'none', loud: true });
  }

  /** The way between two moments of the flight. */
  private piece(b: Bullet, t0: number, t1: number): Line {
    const l = this.at, d = t1 - t0, { drop } = WEAPONS[b.gun];
    l.x = b.x + b.vx * t0; l.y = b.y + b.vy * t0 - drop * t0 * t0 / 2; l.z = b.z + b.vz * t0;
    l.dx = b.vx * d; l.dy = b.vy * d - drop * (t1 * t1 - t0 * t0) / 2; l.dz = b.vz * d;
    return l;
  }

  /** Finds the wall or ground at the end of the flight. Returns when it meets a fighter who stands in the way now, for the trace only. */
  private foresee(b: Bullet): number {
    let met = Infinity;
    for (let t = 0; t < b.end;) {
      const next = Math.min(b.end, t + PIECE), l = this.piece(b, t, next), len = Math.hypot(l.dx, l.dy, l.dz), last = b.end;
      if (len < 1e-9) return met;
      if (met === Infinity) { const s = this.people.hit(l.x, l.y, l.z, l.dx, l.dy, l.dz, b.by); if (s <= 1) met = t + (next - t) * s; }
      const d = this.a.collision.raycast(l.x, l.y, l.z, l.dx, l.dy, l.dz, len);
      this.best = 1;
      if (d < len) { this.best = d / len; b.strikes = 'wall'; }
      if (Math.min(l.y, l.y + l.dy) < HIGHEST && this.ground(l, len)) b.strikes = 'ground';
      if (b.strikes !== 'none') { b.end = Math.min(last, t + (next - t) * this.best); return met; }
      t = next;
    }
    return met;
  }

  /** Looks along the line, closely where it runs low. Shortens `best` and says yes when it goes into the ground. */
  private ground(l: Line, len: number): boolean {
    const n = Math.ceil((len * this.best) / (Math.min(l.y, l.y + l.dy * this.best) < 1.2 ? 4 : 14));
    let before = 1, at = 0;
    for (let i = 1; i <= n; i++) {
      const s = (this.best * i) / n, y = l.y + l.dy * s, g = this.a.city.groundHeight(l.x + l.dx * s, l.z + l.dz * s, y), above = y - g;
      // Under the deck of the flyover, not in it.
      if (above < 0 && !(g > 3 && above < -1.2)) { this.best = at + (s - at) * (before / (before - above)); return true; }
      before = Math.max(1e-6, above); at = s;
    }
    return false;
  }
}
