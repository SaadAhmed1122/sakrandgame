import type { BattleEvents, CloudView, DamageCause, HealId, ThrownView } from '../../../core/battle';
import { wrapAngle, yawTo } from '../../../core/contracts';
import { ARMOUR, BAT, BOOST, HEALS, SHOOTING, THROWING, WEAPONS } from '../../../data/weapons';
import { Rng } from '../../random';
import { gestureOf } from '../body/gesture';
import type { Arena, Combat, Drop, Fighter } from '../types';
import { Bullets } from './bullets';
import { Firing } from './firing';
import { Grenades } from './grenades';
import { gunOf, newHands, type Hands } from './hands';
import { People } from './people';

export function createCombat(a: Arena): Combat { return new Fight(a, new Rng(a.rng.int(0x7fffffff))); }

const RESTFUL = 0.01;

class Fight implements Combat {
  readonly thrown: readonly ThrownView[]; readonly clouds: readonly CloudView[];
  private readonly people: People; private readonly bullets: Bullets; private readonly grenades: Grenades; private readonly firing: Firing;
  private readonly hands = new Map<number, Hands>();
  private seen = -1;
  /** Hits of one tick count as one for the screen: eight pellets are one mark and one sound. */
  private readonly marker: BattleEvents['hitMarker'] = { damage: 0, head: false, armour: false, out: false };
  private readonly pain: BattleEvents['hurt'] = { damage: 0, yaw: null, cause: 'fall' };
  private worst = 0;

  constructor(private readonly a: Arena, rng: Rng) {
    this.people = new People(a.fighters);
    this.bullets = new Bullets(a, this.people, this); this.grenades = new Grenades(a, this);
    this.firing = new Firing(a, this.people, this.bullets, rng);
    this.thrown = this.grenades.thrown; this.clouds = this.grenades.clouds;
  }

  hidden(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean { return this.grenades.hidden(ax, ay, az, bx, by, bz); }

  act(f: Fighter, dt: number): void {
    if (f.mode === 'out') return;
    if (this.seen !== this.a.tick) { this.seen = this.a.tick; this.people.update(); }
    let h = this.hands.get(f.id);
    if (!h) this.hands.set(f.id, (h = newHands(f)));
    this.live(f, dt);
    this.firing.settle(f, h, dt);
    if (f.mode !== 'ground') { this.rest(f, h); h.pulled = f.cmd.fire; return; }
    this.choose(f);
    this.changed(f, h);
    h.cool -= dt;
    this.treat(f, h, dt);
    const gun = gunOf(f);
    if (gun) this.firing.step(f, h, gun, dt);
    else {
      f.ads = 0; f.spread = 0;
      if (f.bag.slot === 3) this.bat(f, h, dt); else if (f.bag.slot === 4) this.toss(f, h, dt);
      if (h.cool < 0) h.cool = 0;
    }
    const g = gestureOf(f);
    if (g.kind && (g.left -= dt) <= 0) g.kind = null;
    h.pulled = f.cmd.fire;
  }

  step(dt: number): void {
    this.people.update();
    this.bullets.step(dt);
    this.grenades.step(dt);
    this.report();
  }

  hurt(who: Fighter, amount: number, cause: DamageCause, by: Fighter | null, head = false, from?: { x: number; z: number }): void {
    // The last one standing has won.
    if (who.mode === 'out' || who.mode === 'plane' || !(amount > 0) || this.a.alive() <= 1) return;
    const own = by === who, plain = cause === 'zone' || cause === 'fall', kept = plain ? 0 : this.armour(who, amount, head), damage = Math.min(who.health, amount - kept);
    who.health -= damage; who.lastHurt = this.a.time;
    // The circle does not break off a treatment, or nobody could heal outside of it.
    if (cause !== 'zone') this.stopHealing(who);
    if (by && !own) by.damage += damage;
    const out = who.health <= RESTFUL;
    if (by === this.a.me && !own) { const m = this.marker; m.damage += damage; m.head ||= head; m.armour ||= kept > 0; m.out ||= out; }
    if (who === this.a.me) this.feel(who, damage, cause, from ?? (own ? undefined : by?.view.pose));
    if (out) this.a.out(who, by, cause, head);
  }

  /** What the helmet or the vest takes. A piece that is used up is gone. */
  private armour(who: Fighter, amount: number, head: boolean): number {
    const part = head ? 'helmet' : 'vest', worn = who.bag[part];
    if (!worn) return 0;
    const kept = Math.min(amount * ARMOUR.share[worn.level], worn.left * ARMOUR[part][worn.level]);
    worn.left -= kept / ARMOUR[part][worn.level];
    if (worn.left < 1e-3) who.bag[part] = null;
    return kept;
  }

  private feel(who: Fighter, damage: number, cause: DamageCause, from: { x: number; z: number } | undefined): void {
    const e = this.pain, p = who.view.pose;
    e.damage += damage;
    if (damage < this.worst) return;
    this.worst = damage; e.cause = cause; e.yaw = from ? yawTo(from.x - p.x, from.z - p.z) : null;
  }

  private report(): void {
    const { marker: m, pain: e } = this;
    if (m.damage > 0) { this.a.events.emit('hitMarker', { ...m }); m.damage = 0; m.head = m.armour = m.out = false; }
    if (e.damage > 0) { this.a.events.emit('hurt', { ...e }); e.damage = 0; e.yaw = null; this.worst = 0; }
  }

  /** Drinks wear off and heal a little meanwhile. */
  private live(f: Fighter, dt: number): void {
    f.stunned = Math.max(0, f.stunned - dt);
    if (f.boost <= 0) return;
    f.health = Math.min(100, f.health + (BOOST.heal * dt * f.boost) / 100);
    f.boost = Math.max(0, f.boost - BOOST.drain * dt);
  }

  /** What was asked for with a key or in the bag. */
  private choose(f: Fighter): void {
    const { cmd: c, bag, id } = f, { loot } = this.a, p = f.view.pose;
    if (c.take !== null) loot.take(c.take, f);
    if (c.drop) loot.put(this.drops(f, c.drop), p.x, p.y, p.z);
    if (c.throwId && bag.count(c.throwId)) { bag.throwId = c.throwId; bag.slot = 4; }
    if (c.slot !== null && (c.slot === 3 || (c.slot === 4 ? bag.throwId : bag.guns[c.slot]))) bag.slot = c.slot;
    if (c.use) this.startHealing(f, this.hands.get(id)!, c.use);
  }

  private drops(f: Fighter, d: NonNullable<Fighter['cmd']['drop']>): Drop[] {
    const { bag } = f;
    if ('gun' in d) return bag.dropGun(d.gun);
    const slot = bag.guns.findIndex((g) => g?.id === d.id);
    if (slot >= 0) return bag.dropGun(slot as 0 | 1 | 2);
    const worn = d.id.startsWith('helmet') ? bag.helmet : d.id.startsWith('vest') ? bag.vest : null, count = bag.remove(d.id, d.count);
    if (!count && bag.count(d.id) && f === this.a.me) this.a.events.emit('battleHint', { id: 'bag_full' });
    return count ? [{ id: d.id, count, ...(worn ? { state: { left: worn.left } } : {}) }] : [];
  }

  /** Another weapon in hand: everything begun with the old one is over. */
  private changed(f: Fighter, h: Hands): void {
    const gun = gunOf(f), { bag } = f;
    if (bag.slot === 4 && !bag.throwId && gestureOf(f).kind !== 'throw') bag.slot = bag.guns[0] ? 0 : bag.guns[1] ? 1 : bag.guns[2] ? 2 : 3;
    if (bag.slot === h.slot && gun === h.gun) return;
    const drawn = bag.slot !== h.slot;
    this.rest(f, h);
    if (drawn) this.stopHealing(f);
    h.slot = bag.slot; h.gun = gunOf(f); h.cool = Math.max(h.cool, SHOOTING.draw); h.bloom = 0;
  }

  private rest(f: Fighter, h: Hands): void {
    f.reloading = 0; f.ads = 0;
    h.burst = h.shots = h.early = 0; h.swing = h.release = h.pin = -1;
    gestureOf(f).kind = null;
  }

  // -------------------------------------------------------------- healing

  private startHealing(f: Fighter, h: Hands, id: HealId): void {
    const s = HEALS[id], p = f.view.pose;
    if (h.heal === id || !f.bag.count(id)) return;
    if (s.boost ? f.boost >= 99 : f.health >= s.upTo) { if (f === this.a.me) this.a.events.emit('battleHint', { id: f.health >= 100 || s.boost ? 'full_health' : 'cannot_here' }); return; }
    this.rest(f, h);
    h.heal = id; h.healed = 0; f.using = { id, done: 0 };
    this.a.noise({ kind: 'heal', x: p.x, y: p.y + 1, z: p.z, by: f.id, reach: BOOST.healReach });
  }

  private stopHealing(f: Fighter): void {
    const h = this.hands.get(f.id);
    if (h) h.heal = null;
    f.using = null;
  }

  private treat(f: Fighter, h: Hands, dt: number): void {
    if (!h.heal || !f.using) return;
    const s = HEALS[h.heal], { cmd: c } = f;
    if (c.fire || (c.sprint && Math.hypot(c.moveX, c.moveY) > 0.5) || !f.grounded) { this.stopHealing(f); return; }
    h.healed += dt;
    f.using.done = Math.min(1, h.healed / s.seconds);
    if (h.healed < s.seconds) return;
    if (f.bag.remove(h.heal, 1)) { f.health = Math.max(f.health, Math.min(s.upTo, f.health + s.health)); f.boost = Math.min(100, f.boost + s.boost); }
    this.stopHealing(f);
  }

  // -------------------------------------------------------------- bat and throwing

  private bat(f: Fighter, h: Hands, dt: number): void {
    const p = f.view.pose, g = gestureOf(f);
    if (h.swing >= 0) {
      const before = h.swing;
      h.swing += dt;
      if (before < BAT.hitAt && h.swing >= BAT.hitAt) this.blow(f);
      if (h.swing >= BAT.seconds) h.swing = -1;
    }
    if (!f.cmd.fire || h.cool > 0 || h.heal || g.climbing || this.a.closed(p.x, p.z)) return;
    h.swing = 0; h.cool = BAT.again; g.kind = 'swing'; g.left = BAT.seconds;
    this.a.noise({ kind: 'swing', x: p.x, y: p.y + 1.1, z: p.z, by: f.id, reach: BAT.swingReach });
  }

  private blow(f: Fighter): void {
    const p = f.view.pose;
    let best: Fighter | null = null, near: number = BAT.reach;
    for (const o of this.a.fighters) {
      if (o === f || o.mode !== 'ground') continue;
      const q = o.view.pose, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (d >= near || Math.abs(dy) > 1.2 || (d > 0.5 && Math.abs(wrapAngle(yawTo(dx, dz) - f.cmd.yaw)) > BAT.cone)) continue;
      const len = Math.hypot(dx, dy, dz);
      if (len > 0.05 && this.a.collision.raycast(p.x, p.y + 1, p.z, dx, dy, dz, len) < len) continue;
      if (d > 0.01 && this.a.closedAlong(p.x, p.z, dx / d, dz / d, d) < d) continue;
      best = o; near = d;
    }
    if (!best) return;
    const q = best.view.pose;
    this.a.noise({ kind: 'hit', x: q.x, y: q.y + 1, z: q.z, by: f.id, reach: BAT.hitReach });
    this.hurt(best, BAT.damage, 'melee', f, false, p);
  }

  /** The pin comes out when the button goes down; letting go throws. */
  private toss(f: Fighter, h: Hands, dt: number): void {
    const kind = f.bag.throwId, p = f.view.pose, g = gestureOf(f);
    if (!kind || h.heal || g.climbing) return;
    if (h.release >= 0) {
      if ((h.release += dt) < THROWING.release) return;
      h.release = -1;
      if (!this.a.closed(p.x, p.z) && f.bag.remove(kind, 1)) this.grenades.throw(f, kind);
      return;
    }
    if (h.pin >= 0) {
      if (f.cmd.fire && (h.pin += dt) < THROWING.longest) return;
      h.pin = -1; h.release = 0; h.cool = THROWING.again; g.kind = 'throw'; g.left = 0.8;
      return;
    }
    if (!f.cmd.fire || h.pulled || h.cool > 0) return;
    h.pin = 0;
    this.a.noise({ kind: 'pin', x: p.x, y: p.y + 1.3, z: p.z, by: f.id, reach: THROWING.pinReach });
  }
}

/** Metres at which a shot of this gun is heard: bots ask before they fire. */
export const shotReach = (f: Fighter): number => { const g = gunOf(f); return !g ? 0 : g.muzzle ? SHOOTING.muffledReach : WEAPONS[g.id].reach; };
