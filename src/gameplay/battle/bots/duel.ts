import { yawTo } from '../../../core/contracts';
import { BOT_GUN, FIGHT } from '../../../data/battleBots';
import { WEAPONS } from '../../../data/weapons';
import { armed, chooseGun, gunIn, lowOnRounds, reachOf } from './arms';
import type { Brain, Mind } from './brain';
import { findCover, refuge } from './cover';
import { treat } from './keeper';
import { forget } from './senses';
import { toss } from './tosser';
import { go, stop } from './travel';

/** What to do about somebody whom it knows about. False when it goes on with what it was doing. */
export function fight(m: Mind, b: Brain): boolean {
  const { f, foe } = b;
  if (!foe.who) { b.hiding = b.covered = false; return false; }
  const p = f.view.pose, now = m.a.time, d = Math.hypot(foe.x - p.x, foe.z - p.z), hurt = now - b.hurtAt < 4;
  b.crouch = false; b.sprint = false;
  if (!armed(f)) return helpless(m, b, d);
  if (b.toss) { stop(b); return true; }
  if (hurt || d < FIGHT.brush) b.spares = b.judged.spares = false;
  if (b.spares) return false;
  chooseGun(m, b, d);
  const reach = reachOf(f) * b.nature.range;
  if (foe.visible && d > reach && !(hurt && d < reach * 1.4)) return hurt && escape(m, b);
  b.task = 'fight';
  if (b.hiding) return hide(m, b, now);
  if (f.health < b.nature.weak && hurt && now > b.coverAgain && breakOff(m, b, d)) return true;
  if (foe.visible) { engage(m, b, d, now); return true; }
  return missing(m, b, d, now);
}

/** No gun: the bat when somebody is close, otherwise away. */
function helpless(m: Mind, b: Brain, d: number): boolean {
  const { f, foe } = b;
  if (f.bag.slot !== 3) f.cmd.slot = 3;
  if (foe.visible && d < FIGHT.bat) {
    b.task = 'fight'; b.sprint = d > 3;
    go(m, b, foe.x, foe.z);
    return true;
  }
  return foe.visible && d < FIGHT.fear && escape(m, b);
}

/** Away from the danger for a few seconds, as fast as possible. */
function escape(m: Mind, b: Brain): boolean {
  if (b.task === 'flee' && b.travel.active) { b.sprint = true; return true; }
  const to = refuge(m, b, b.foe.x, b.foe.z, 32);
  if (!to) return false;
  go(m, b, to.x, to.z);
  b.task = 'flee'; b.sprint = true;
  return true;
}

/** Hurt: smoke in between, then a wall, or just run. */
function breakOff(m: Mind, b: Brain, d: number): boolean {
  const { f, foe } = b, p = f.view.pose;
  if (d > 12 && f.bag.count('smoke') && m.a.time - b.tossAt > FIGHT.tossAgain && m.rng.chance(b.skill.toss)) {
    if (toss(m, b, 'smoke', p.x + (foe.x - p.x) * 0.35, p.z + (foe.z - p.z) * 0.35)) return true;
  }
  const found = findCover(m, b, foe.x, foe.y, foe.z);
  if (found) { takeCover(m, b); return true; }
  return found === false && escape(m, b);
}

function takeCover(m: Mind, b: Brain): void {
  const p = b.f.view.pose;
  b.hiding = true; b.covered = false; b.coverAgain = m.a.time + 6; b.peekX = p.x; b.peekZ = p.z; b.waitUntil = 0;
  b.sprint = true;
  go(m, b, b.coverX, b.coverZ);
}

/** Somebody is in sight: sideways, still, nearer or behind a wall, changing every second or two. */
function engage(m: Mind, b: Brain, d: number, now: number): void {
  const { f, foe } = b, gun = gunIn(f);
  if (now < b.modeUntil || !gun) { if (b.legs === 'stand') b.crouch = d > 18; return; }
  const s = BOT_GUN[gun.id], { rng } = m, empty = gun.mag === 0;
  if (empty || (f.health < 70 && rng.chance(b.nature.cover)) || rng.chance(b.nature.cover * 0.4)) {
    const found = findCover(m, b, foe.x, foe.y, foe.z);
    if (found) { takeCover(m, b); return; }
    if (found === null && !empty) { strafe(m, b, 0.1, now); b.modeUntil = now; return; }
  }
  if (d > FIGHT.toss[0] && d < FIGHT.toss[1] && now - b.tossAt > FIGHT.tossAgain && rng.chance(b.skill.toss * 0.3)) {
    const kind = f.bag.count('stun') ? 'stun' : f.bag.count('frag') ? 'frag' : null;
    if (kind && toss(m, b, kind, foe.x, foe.z)) { stop(b); return; }
  }
  if (d > s.far * 1.1 && rng.chance(0.4 + b.nature.push * 0.5)) { go(m, b, foe.x, foe.z); b.modeUntil = now + rng.range(1, 2); return; }
  if (d > 30 && rng.chance(0.7)) { stop(b); b.crouch = true; b.modeUntil = now + rng.range(FIGHT.hold[0], FIGHT.hold[1]); return; }
  strafe(m, b, d > s.far * 0.6 ? 0.5 : d < s.near ? -0.7 : rng.range(-0.35, 0.45), now);
}

function strafe(m: Mind, b: Brain, ahead: number, now: number): void {
  b.travel.active = false; b.legs = 'strafe'; b.ahead = ahead;
  if (m.rng.chance(0.65)) b.strafe = -b.strafe as 1 | -1;
  b.modeUntil = now + m.rng.range(FIGHT.strafe[0], FIGHT.strafe[1]);
}

/** Behind a wall, or on the way there: load, bandage, then look out again. */
function hide(m: Mind, b: Brain, now: number): boolean {
  const { f, foe, travel } = b;
  if (!b.covered) {
    if (travel.active) { b.sprint = !foe.visible || f.reloading > 0; return true; }
    if (foe.visible || travel.failed) { b.hiding = false; b.modeUntil = 0; return true; }
    b.covered = true; b.waitUntil = now + m.rng.range(FIGHT.hide[0], FIGHT.hide[1]);
  }
  if (foe.visible) { b.hiding = b.covered = false; b.modeUntil = 0; return true; }
  stop(b);
  b.crouch = true;
  if (f.reloading > 0) return true;
  if (lowOnRounds(f, 0.8) && !f.using) { f.cmd.reload = true; return true; }
  if (treat(m, b)) return true;
  if (now < b.waitUntil) return true;
  // Out again where it stood before, or somewhere else.
  b.hiding = b.covered = false; b.crouch = false;
  b.waitUntil = m.rng.range(FIGHT.wait[0], FIGHT.wait[1]);
  foe.seenAt = Math.max(foe.seenAt, now - 1.5);
  if (m.rng.chance(0.75)) go(m, b, b.peekX, b.peekZ); else flank(m, b);
  b.modeUntil = now + m.rng.range(FIGHT.peek[0], FIGHT.peek[1]);
  return true;
}

/** To the side of somebody who stays behind a wall. */
function flank(m: Mind, b: Brain): void {
  const { foe } = b, p = b.f.view.pose, dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz) || 1, side = m.rng.chance(0.5) ? 1 : -1, off = Math.min(18, 6 + d * 0.5);
  go(m, b, foe.x - (dx / d) * 4 - (dz / d) * side * off, foe.z - (dz / d) * 4 + (dx / d) * side * off);
}

/** Out of sight: watch the place, throw something, go there or let it be. */
function missing(m: Mind, b: Brain, d: number, now: number): boolean {
  const { f, foe } = b, age = now - foe.seenAt, p = f.view.pose;
  if (now < b.modeUntil && b.travel.active) return true;
  if (age < b.waitUntil) {
    stop(b);
    b.crouch = d > 10; b.look = yawTo(foe.x - p.x, foe.z - p.z);
    if (age > 0.7 && lowOnRounds(f, 0.6)) f.cmd.reload = true;
    else if (age > FIGHT.tossAfter[0] && age < FIGHT.tossAfter[1] && d > FIGHT.toss[0] && d < FIGHT.toss[1] && now - b.tossAt > FIGHT.tossAgain) {
      const kind = f.bag.count('frag') ? 'frag' : f.bag.count('stun') ? 'stun' : null;
      if (kind && m.rng.chance(b.skill.toss * 0.6)) toss(m, b, kind, foe.x, foe.z);
    }
    return true;
  }
  if (!b.pushes || f.health < b.nature.weak || !hasRounds(b) || m.a.zone.outside(foe.x, foe.z)) { forget(b); b.stayUntil = now + 2; return false; }
  b.task = 'search';
  if (d < 3.5) { forget(b); stop(b); b.stayUntil = now + 3; return true; }
  if (!b.travel.active) { if (b.travel.failed) { b.travel.failed = false; forget(b); return false; } if (d > 12 && m.rng.chance(0.45)) flank(m, b); else go(m, b, foe.x, foe.z); }
  b.sprint = d > 30; b.look = yawTo(foe.x - p.x, foe.z - p.z);
  return true;
}

function hasRounds(b: Brain): boolean { const g = gunIn(b.f); return !!g && g.mag + b.f.bag.count(WEAPONS[g.id].ammo) > 5; }
