import type { AmmoId, HealId } from '../../../core/battle';
import { AMMO_IDS } from '../../../core/battle';
import { FIGHT } from '../../../data/battleBots';
import { WEAPONS } from '../../../data/weapons';
import type { Fighter } from '../types';
import type { Brain, Mind } from './brain';
import { stop } from './travel';

/** What helps now, without wasting the big things. */
export function remedy(f: Fighter, late: boolean): HealId | null {
  const has = (id: HealId): boolean => f.bag.count(id) > 0;
  if (f.health < 45 && has('med_kit')) return 'med_kit';
  if (f.health < 55 && has('first_aid')) return 'first_aid';
  if (f.health < 70 && has('bandage')) return 'bandage';
  if (f.health < 70 && has('first_aid')) return 'first_aid';
  if (f.boost < 25 && (late || f.health < 75)) return has('chai') ? 'chai' : has('drink') ? 'drink' : null;
  return null;
}

/** Bandages, first aid and drinks, sitting still. True while it is busy with that. */
export function treat(m: Mind, b: Brain): boolean {
  const { f } = b;
  if (!f.using) {
    const id = remedy(f, m.a.zone.view.phase >= FIGHT.drinkFromPhase);
    if (!id || !f.grounded || f.reloading > 0) return false;
    f.cmd.use = id;
  }
  stop(b);
  b.sprint = false; b.crouch = true;
  return true;
}

/** Puts down rounds that fit none of its guns when the bag is nearly full. */
export function tidy(f: Fighter): void {
  const { bag } = f;
  if (bag.load < bag.room * 0.8) return;
  for (const id of AMMO_IDS) {
    const count = bag.count(id);
    if (!count || fitsAny(f, id)) continue;
    f.cmd.drop = { id, count };
    return;
  }
}

function fitsAny(f: Fighter, id: AmmoId): boolean { for (const g of f.bag.guns) if (g && WEAPONS[g.id].ammo === id) return true; return false; }
