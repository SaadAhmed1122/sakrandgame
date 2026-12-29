import { AMMO_IDS, GEAR_IDS, GUN_IDS, HEAL_IDS, THROW_IDS, type AmmoId, type CommsId, type DamageCause, type GunId, type HealId, type ItemId, type ThrowId } from '../../core/battle';
import type { Localized } from '../../core/contracts';
import { BATTLE_ITEMS, SLOT_NAMES } from '../../data/battleItems';
import type { UiContext } from '../core/types';
import { icon, type IconName } from '../core/icons';

const NS = 'http://www.w3.org/2000/svg';
/** Side views of the weapons, drawn for this game on a 64 x 24 grid. Types, not makes. */
const ART: Readonly<Record<GunId | 'bat', string>> = {
  pistol: 'M19 6h27v6H33.500l-1.200 3.500h-4.600L26 22h-7.500l2.200-10H19z',
  smg: 'M4 9h8V7h24v2h9v3.500h-9V14h-6l-1 9h-5.500l1-9H20l-1.500 6h-5.500l1.200-6H12v-1H4z',
  rifle: 'M1.500 9.500L13 8h4V6h20v2h8V6.500h2V9h15v2.500H47V14h-9.500c.2 3.200 1.200 5.500 3 7.800L35 23.500c-3-2.800-4.200-6-4.300-9.500H26l-1.500 5.500h-5L20.700 14l-5.200.5L1.500 18z',
  carbine: 'M5 8h9v2h4V7h22v2h16v2.500H40V14h-8l1 9h-6.200l-1-9H22l-1.500 5.500h-5L16.800 14H14v1H5z',
  shotgun: 'M1.500 10.500L14 8h10V6.500h38V9H50v3H34v1.500h-9L17.500 15l-2 3h-5l1-2.500-10 3z',
  sniper: 'M1.500 11.500L13 9.500h8V7h-2V3.500h17V7h-2v2.500h8v1h20.500v2H42V14H28l-1 4.500h-5.200l1-4-7.300.5-14 4z',
  bat: 'M1.500 13.800L19 9.500l1.500 4.300L3 18zM20 8.500L57 2.500c3-.5 5 1 5.500 3.200.5 2.300-.7 4-3.300 4.800L22 16z',
};

export function gunArt(id: GunId | 'bat'): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 64 24'); svg.setAttribute('class', 'gun-art'); svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', ART[id]);
  svg.append(path);
  return svg;
}

const has = <T extends string>(list: readonly T[], id: string): id is T => (list as readonly string[]).includes(id);
export const isGun = (id: string): id is GunId => has(GUN_IDS, id);
export const isThrow = (id: string): id is ThrowId => has(THROW_IDS, id);
export const isHeal = (id: string): id is HealId => has(HEAL_IDS, id);
export const isAmmo = (id: string): id is AmmoId => has(AMMO_IDS, id);

export function itemIcon(id: ItemId): SVGSVGElement {
  if (isGun(id)) return gunArt(id);
  if (has(GEAR_IDS, id)) return icon(id.startsWith('helmet') ? 'helmet' : id.startsWith('vest') ? 'vest' : 'bag');
  return icon(id);
}
export const itemName = (ctx: UiContext, id: ItemId): string => ctx.i18n.loc(BATTLE_ITEMS[id].name);

/** What the player lays down with one press: a handful of rounds, one of anything else. */
export const handful = (id: ItemId, count: number): number => Math.min(count, isAmmo(id) ? (id === 'ammo_light' || id === 'ammo_heavy' ? 30 : 10) : 1);

export function causeIcon(cause: DamageCause): SVGSVGElement {
  if (isGun(cause)) return gunArt(cause);
  if (cause === 'melee') return gunArt('bat');
  if (isThrow(cause)) return icon(cause);
  return icon(cause === 'zone' ? 'zone' : cause === 'fall' ? 'put' : 'vehicle');
}

export function causeName(ctx: UiContext, cause: DamageCause): string {
  const { t, loc } = ctx.i18n;
  if (cause === 'zone' || cause === 'fall' || cause === 'vehicle') return t(`battle.cause_${cause}`);
  const name: Localized = cause === 'melee' ? SLOT_NAMES[3] : BATTLE_ITEMS[cause].name;
  return loc(name);
}

export const COMMS_ICON: Readonly<Record<CommsId, IconName>> = {
  enemy: 'warning', help: 'hand', follow: 'step', wait: 'pause', need_ammo: 'ammo_heavy', need_heal: 'bandage', thanks: 'heart', loot: 'bag', zone: 'zone', yes: 'check', no: 'close', well_played: 'star',
};
