import type { LootView } from '../../../core/battle';
import { BATTLE_ITEMS } from '../../../data/battleItems';
import { LOOTING } from '../../../data/battleBots';
import { LOOT } from '../../../data/lootTable';
import { WEAPONS } from '../../../data/weapons';
import type { Fighter } from '../types';
import { armed } from './arms';
import type { Brain, Mind } from './brain';
import { WALL } from './grid';
import { go, stop } from './travel';

/** Looks for things and takes them. False when there is nothing left to do here. */
export function loot(m: Mind, b: Brain): boolean {
  if (gather(m, b)) return true;
  const { f, travel } = b, now = m.a.time;
  if (b.lootId || b.crateId) {
    if (travel.active && now < b.lootUntil) { b.task = 'loot'; b.sprint = true; return true; }
    if (b.lootId) refuse(b, b.lootId);
    b.lootId = b.crateId = 0;
  }
  if (box(m, b)) return true;
  b.done = complete(f) || (now - b.landedAt > LOOTING.longest && armed(f));
  const next = pick(m, b, b.done ? 18 : LOOTING.near) ?? (b.done ? null : pick(m, b, LOOTING.wide));
  if (!next) return false;
  const p = f.view.pose;
  b.lootId = next.id; b.lootUntil = now + LOOTING.patience + Math.hypot(next.x - p.x, next.z - p.z) / 3;
  go(m, b, next.x, next.z);
  b.task = 'loot'; b.sprint = true; b.crouch = false;
  return true;
}

/** Takes what lies at its feet, one thing with each thought. */
export function gather(m: Mind, b: Brain): boolean {
  const { f } = b, p = f.view.pose;
  for (const it of m.a.loot.near(p.x, p.y, p.z, LOOT.reach)) {
    if (!wanted(b, it) || refused(b, it.id)) continue;
    if (b.lootTries++ > 3) { refuse(b, it.id); b.lootTries = 0; continue; }
    f.cmd.take = it.id;
    b.task = 'loot';
    if (b.lootId === it.id) stop(b);
    return true;
  }
  b.lootTries = 0;
  return false;
}

/** The nearest good thing. Without a gun only guns count, as long as one lies about. */
function pick(m: Mind, b: Brain, reach: number): LootView | null {
  const { f } = b, p = f.view.pose, bare = !armed(f);
  let other: LootView | null = null;
  for (const it of m.a.loot.spotsAround(p.x, p.z, reach)) {
    if (!wanted(b, it) || refused(b, it.id) || m.a.zone.outside(it.x, it.z) || it.y > 1.5) continue;
    // Beside a wall is fine, inside of one it is out of reach.
    if (m.grid.kind(it.x, it.z) === WALL && m.grid.shelter(it.x, it.z) === 8) { refuse(b, it.id); continue; }
    if (!bare || BATTLE_ITEMS[it.item].kind === 'gun') return it;
    other ??= it;
  }
  return other;
}

function wanted(b: Brain, it: LootView): boolean { return b.f.bag.wants(it.item); }

/** Boxes of those who are out, and supply crates: risky, so not everybody goes. */
function box(m: Mind, b: Brain): boolean {
  const { crates } = m.a.loot, p = b.f.view.pose;
  if (b.lastCrate >= crates.length || !armed(b.f)) return false;
  const c = crates[b.lastCrate], d = Math.hypot(c.pose.x - p.x, c.pose.z - p.z), supply = c.kind === 'supply';
  if (supply && !c.landed) return false;
  b.lastCrate++;
  if (d > LOOTING.crate * (supply ? 1.6 : 0.5) || m.a.zone.outside(c.pose.x, c.pose.z) || !m.rng.chance(LOOTING.crateChance + b.nature.push * 0.3)) return false;
  b.crateId = c.id; b.lootUntil = m.a.time + LOOTING.patience + d / 3;
  go(m, b, c.pose.x, c.pose.z);
  b.task = 'loot'; b.sprint = true; b.crouch = false;
  return true;
}

/** A long gun with rounds, some armour and something to heal. */
export function complete(f: Fighter): boolean {
  const { bag } = f, long = [bag.guns[0], bag.guns[1]].some((g) => g && g.mag + bag.count(WEAPONS[g.id].ammo) >= (g.id === 'shotgun' || g.id === 'sniper' ? 15 : LOOTING.rounds));
  return long && (bag.vest !== null || bag.helmet !== null) && bag.count('bandage') / 4 + bag.count('first_aid') + bag.count('med_kit') * 2 >= LOOTING.heals / 3;
}

function refused(b: Brain, id: number): boolean { for (let i = 0; i < b.refused.length; i++) if (b.refused[i] === id) return true; return false; }
function refuse(b: Brain, id: number): void { b.refused[b.refusedAt] = id; b.refusedAt = (b.refusedAt + 1) % b.refused.length; }
