import type { BagView, FighterStatus, GunState } from '../../core/battle';
import { BATTLE_ITEMS } from '../../data/battleItems';
import { WEAPONS } from '../../data/weapons';
import { h, ratio, textCell, toggleCell, varCell } from '../core/dom';
import { icon, type IconName } from '../core/icons';
import type { UiContext } from '../core/types';
import { gunArt, itemIcon } from './items';
import { countOf } from './math';

/** Level and wear of one piece of armour. */
class Armour {
  private readonly level = h('b.num', null); private readonly bar = h('span.wear', null, h('i', null));
  readonly el: HTMLElement;
  private readonly setLevel = textCell(this.level); private readonly setWear = varCell(this.bar, '--v', 0.05); private readonly setLow = toggleCell(this.bar, 'low');

  constructor(sign: IconName) { this.el = h('span.armour', { hidden: true, 'aria-hidden': 'true' }, icon(sign), this.level, this.bar); }

  update(a: { level: number; left: number } | null): void {
    if (this.el.hidden === Boolean(a)) this.el.hidden = !a;
    if (!a) return;
    this.setLevel(String(a.level)); this.setWear(ratio(a.left)); this.setLow(a.left < 0.34);
  }
}

/** Health, and the energy above it in four parts. */
export class Vitals {
  private readonly health = h('div.life', { role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i.lost', null), h('i.now', null));
  private readonly number = h('span.num', null);
  private readonly boost = h('div.boost', { role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100 }, ...Array.from({ length: 4 }, () => h('span', null, h('i', null))));
  private readonly parts = [...this.boost.children].map((el) => varCell(el as HTMLElement, '--v', 0.02));
  private readonly helmet = new Armour('helmet'); private readonly vest = new Armour('vest');
  readonly el: HTMLElement;
  private readonly setHealth = varCell(this.health, '--v'); private readonly setNumber = textCell(this.number); private readonly low = toggleCell(this.health, 'low');
  private told = -1;

  constructor(ctx: UiContext) {
    this.health.setAttribute('aria-label', ctx.i18n.t('hud.health')); this.boost.setAttribute('aria-label', ctx.i18n.t('battle.boost'));
    this.health.append(this.number);
    this.el = h('div.vitals', null, h('div.armours', null, this.helmet.el, this.vest.el), h('div.bars', null, this.boost, this.health));
  }

  update(me: FighterStatus): void {
    const hp = Math.ceil(me.health);
    this.setHealth(ratio(me.health / 100)); this.setNumber(String(hp)); this.low(me.health < 30);
    for (let i = 0; i < 4; i++) this.parts[i]!(ratio((me.boost - i * 25) / 25));
    if (hp !== this.told) { this.told = hp; this.health.setAttribute('aria-valuenow', String(hp)); this.boost.setAttribute('aria-valuenow', String(Math.round(me.boost))); }
    this.helmet.update(me.bag.helmet); this.vest.update(me.bag.vest);
  }
}

const SLOTS = [0, 1, 2, 3, 4] as const;

/** What is in the hands, and small signs for everything else that could be. */
export class WeaponCard {
  private readonly art = h('span.art', null); private readonly mag = h('strong.num', null); private readonly rest = h('span.num.rest', null); private readonly modeText = h('span', null);
  readonly mode = h('button.fire-mode', { type: 'button', tabindex: -1 }, this.modeText);
  readonly hand = h('button.in-hand', { type: 'button', tabindex: -1 }, this.art, h('span.rounds', null, this.mag, this.rest));
  private readonly slots = SLOTS.map((s) => h('li', null, h('kbd.num', null, String(s + 1)), h('span.art', null)));
  readonly el: HTMLElement;
  private readonly setMag = textCell(this.mag); private readonly setRest = textCell(this.rest); private readonly setMode = textCell(this.modeText); private readonly dry = toggleCell(this.mag, 'dry');
  private shown = ''; private rack = '';

  constructor(private readonly ctx: UiContext) {
    this.hand.setAttribute('aria-label', ctx.i18n.t('act.next_gun')); this.mode.setAttribute('aria-label', ctx.i18n.t('act.fire_mode'));
    this.el = h('div.weapon', null, h('ol.slots', { 'aria-hidden': 'true' }, ...this.slots), h('div.card-now', null, this.hand, this.mode));
  }

  update(bag: BagView): void {
    const gun = bag.slot < 3 ? bag.guns[bag.slot as 0 | 1 | 2] : null;
    this.setHand(bag, gun);
    const rack = `${bag.guns[0]?.id}|${bag.guns[1]?.id}|${bag.guns[2]?.id}|${bag.throwId}|${bag.slot}`;
    if (rack !== this.rack) { this.rack = rack; this.setRack(bag); }
  }

  private setHand(bag: BagView, gun: GunState | null): void {
    const id = gun?.id ?? (bag.slot === 4 ? bag.throwId ?? 'none' : 'bat');
    if (id !== this.shown) { this.shown = id; this.art.replaceChildren(id === 'none' ? '' : id === 'bat' ? gunArt('bat') : itemIcon(id)); }
    this.mode.hidden = !gun;
    if (gun) { this.setMag(String(gun.mag)); this.setRest(String(countOf(bag, WEAPONS[gun.id].ammo))); this.setMode(this.ctx.i18n.t(`battle.${gun.mode}`)); this.dry(gun.mag === 0); return; }
    this.dry(false); this.setRest('');
    this.setMag(bag.slot === 4 && bag.throwId ? `×${countOf(bag, bag.throwId)}` : '');
  }

  private setRack(bag: BagView): void {
    this.slots.forEach((el, i) => {
      const id = i < 3 ? bag.guns[i as 0 | 1 | 2]?.id ?? null : i === 3 ? 'bat' : bag.throwId;
      el.classList.toggle('on', i === bag.slot); el.classList.toggle('none', !id);
      el.lastElementChild!.replaceChildren(id ? (id === 'bat' ? gunArt('bat') : itemIcon(id)) : '');
      if (id && id !== 'bat') el.title = this.ctx.i18n.loc(BATTLE_ITEMS[id].name);
    });
  }
}
