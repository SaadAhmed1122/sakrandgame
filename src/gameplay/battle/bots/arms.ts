import type { GunId, GunState } from '../../../core/battle';
import { BOT_GUN, type BotGun } from '../../../data/battleBots';
import { WEAPONS } from '../../../data/weapons';
import { capacity } from '../inventory/bag';
import type { Fighter } from '../types';
import type { Brain, Mind } from './brain';

const SLOTS = [0, 1, 2] as const;
/** Seconds between two changes of the weapon. */
const SWAP = 2.5;

export const gunIn = (f: Fighter): GunState | null => (f.bag.slot < 3 ? f.bag.guns[f.bag.slot as 0 | 1 | 2] : null);
export const usable = (f: Fighter, g: GunState | null): boolean => g !== null && (g.mag > 0 || f.bag.count(WEAPONS[g.id].ammo) > 0);
export const armed = (f: Fighter): boolean => usable(f, f.bag.guns[0]) || usable(f, f.bag.guns[1]) || usable(f, f.bag.guns[2]);
export const wayOf = (id: GunId): BotGun => BOT_GUN[id];

/** 0..1: how good this gun is at this distance. A scope helps far away. */
function fit(g: GunState, d: number): number {
  const s = BOT_GUN[g.id], far = s.far * (g.scope === 'scope4' ? 1.5 : g.scope === 'scope2' ? 1.2 : 1);
  const base = g.id === 'pistol' ? 0.55 : g.id === 'shotgun' ? 0.95 : 1;
  return base * (d < s.near ? 0.4 + (0.6 * d) / s.near : d < far ? 1 : Math.max(0, 1 - (d - far) / Math.max(10, s.most - far)));
}

/** Farthest distance at which any gun of this fighter still makes sense. */
export function reachOf(f: Fighter): number {
  let most = 0;
  for (const s of SLOTS) { const g = f.bag.guns[s]; if (g && usable(f, g)) most = Math.max(most, BOT_GUN[g.id].most * (g.scope === 'scope4' ? 1.3 : g.scope ? 1.1 : 1)); }
  return most;
}

/** Takes the gun that suits the distance. An empty one close by is changed instead of loaded. */
export function chooseGun(m: Mind, b: Brain, d: number): void {
  const { f } = b, { bag } = f, now = gunIn(f);
  if (f.reloading > 0 && !b.foe.visible) return;
  let best: 0 | 1 | 2 | null = null, most = 0;
  for (const s of SLOTS) {
    const g = bag.guns[s];
    if (!g || !usable(f, g)) continue;
    const score = fit(g, d) * (g.mag > 0 ? 1 : b.foe.visible && d < 25 ? 0.25 : 0.7) + (s === bag.slot ? 0.18 : 0) + 0.02;
    if (score > most) { most = score; best = s; }
  }
  if (best === null || best === bag.slot) { if (best === null && bag.slot !== 3) f.cmd.slot = 3; return; }
  if (now && usable(f, now) && now.mag > 0 && m.a.time < b.swapAt) return;
  f.cmd.slot = best; b.swapAt = m.a.time + SWAP; b.burst = 0;
}

export function lowOnRounds(f: Fighter, share: number): boolean {
  const g = gunIn(f);
  return !!g && f.reloading === 0 && g.mag < capacity(g) * share && f.bag.count(WEAPONS[g.id].ammo) > 0;
}
