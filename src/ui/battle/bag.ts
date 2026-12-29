import { ATTACH_IDS, type BagAction, type BagView, type BattleView, type GunState, type ItemId } from '../../core/battle';
import { intents } from '../../core/bus';
import { WEAPONS } from '../../data/weapons';
import { SLOT_NAMES } from '../../data/battleItems';
import { button, h, ratio, textCell, toggleCell, varCell } from '../core/dom';
import { icon, type IconName } from '../core/icons';
import type { Screen, UiContext } from '../core/types';
import { dropButton, ItemRow, RowList } from './bagRows';
import { gunArt, handful, isHeal, isThrow, itemName } from './items';
import { countOf } from './math';

const EVERY = 0.1; // seconds between looks at the bag
const act = (a: BagAction): void => intents.emit('bagAction', a);

/** One of the three places for guns, with what is mounted on it. */
class GunPlace {
  private readonly art = h('span.art', null); private readonly name = h('span.name', null); private readonly rounds = h('span.num.count', null);
  private readonly parts = ATTACH_IDS.map((id) => { const el = icon(id); el.classList.add('part'); return el; });
  readonly el: HTMLElement;
  private readonly setName = textCell(this.name); private readonly setRounds = textCell(this.rounds); private readonly empty: (on: boolean) => void; private readonly held: (on: boolean) => void;
  private shown = '';

  constructor(private readonly ctx: UiContext, private readonly slot: 0 | 1 | 2) {
    const { t, loc } = ctx.i18n, place = loc(SLOT_NAMES[slot]);
    this.el = h('li.gun-place', { 'aria-label': place }, this.art, h('span.words', null, this.name, h('span.parts', { 'aria-hidden': 'true' }, ...this.parts)), this.rounds, dropButton(`${t('battle.drop')}: ${place}`, () => act({ dropGun: slot })));
    this.empty = toggleCell(this.el, 'empty'); this.held = toggleCell(this.el, 'held');
  }

  update(bag: BagView): void {
    const g: GunState | null = bag.guns[this.slot], { loc } = this.ctx.i18n;
    const key = g ? `${g.id}${g.scope}${g.muzzle}${g.magazine}` : 'none';
    this.empty(!g); this.held(bag.slot === this.slot);
    if (key !== this.shown) {
      this.shown = key;
      this.art.replaceChildren(g ? gunArt(g.id) : '');
      (this.el.lastElementChild as HTMLButtonElement).hidden = !g;
      ATTACH_IDS.forEach((id, i) => {
        const el = this.parts[i]!, on = Boolean(g && (id === 'muzzle' ? g.muzzle : id === 'magazine' ? g.magazine : g.scope === id));
        el.classList.toggle('on', on); el.style.display = g && (on || (WEAPONS[g.id].fits.includes(id) && !(id.startsWith('scope') && g.scope))) ? '' : 'none';
      });
    }
    this.setName(g ? itemName(this.ctx, g.id) : loc(SLOT_NAMES[this.slot]));
    this.setRounds(g ? `${g.mag} / ${countOf(bag, WEAPONS[g.id].ammo)}` : '');
  }
}

/** Helmet, vest and backpack that are worn. */
class Worn {
  private readonly text = h('span', null); private readonly bar = h('span.wear', null, h('i', null));
  readonly el: HTMLElement;
  private readonly setText = textCell(this.text); private readonly setBar = varCell(this.bar, '--v', 0.05); private readonly none: (on: boolean) => void;
  constructor(private readonly ctx: UiContext, sign: IconName, private readonly name: string) { this.el = h('li.worn', null, icon(sign), h('span.words', null, h('b', null, name), this.text), this.bar); this.none = toggleCell(this.el, 'empty'); }
  update(level: number, left: number | null): void {
    const { t } = this.ctx.i18n;
    this.none(level === 0);
    this.setText(level === 0 ? t('battle.empty') : left === null ? t('battle.level', { n: level }) : `${t('battle.level', { n: level })}, ${t('battle.left', { n: Math.round(left * 100) })}`);
    this.bar.style.visibility = level === 0 || left === null ? 'hidden' : '';
    this.setBar(ratio(left ?? 0));
    this.el.title = this.name;
  }
}

/** What lies near, what the player carries, and what is in the backpack. The match goes on behind it. */
export function bagScreen(ctx: UiContext): Screen {
  const { t } = ctx.i18n;
  const near = new RowList(t('battle.near'), t('battle.near_none')), pack = new RowList(t('battle.pack'), t('battle.pack_none'));
  const guns = ([0, 1, 2] as const).map((s) => new GunPlace(ctx, s));
  const helmet = new Worn(ctx, 'helmet', t('battle.helmet')), vest = new Worn(ctx, 'vest', t('battle.vest')), worn = new Worn(ctx, 'bag', t('battle.pack'));
  const loadText = h('span.small', null), loadBar = h('div.bar.load', null, h('i', null));
  const setLoad = textCell(loadText), setBar = varCell(loadBar, '--v'), full = toggleCell(loadBar, 'low');
  const close = button(t('common.close'), () => ctx.screens.back(), { kind: 'icon', icon: 'close', sound: null });
  close.classList.add('bag-close');
  const panel = h('div.bag-panel', null, h('div.hem', null),
    h('section.bag-near', null, h('h2', null, t('battle.near')), near.el),
    h('section.bag-mine', null, h('h2', null, t('battle.mine')), h('ul.bag-list', null, ...guns.map((g) => g.el), helmet.el, vest.el, worn.el)),
    h('section.bag-pack', null, h('h2', null, t('battle.pack')), h('div.load-line', null, loadBar, loadText), pack.el), close);
  const el = h('section.screen.bt-bag', { role: 'dialog', 'aria-label': t('battle.pack') }, panel);
  // A tap beside the bag closes it: the quickest way back for a thumb.
  el.addEventListener('pointerdown', (e) => { if (e.target === el) ctx.screens.back(); });

  const update = (b: BattleView): void => {
    const { bag, using } = b.me;
    near.begin();
    for (const it of b.near) near.put(`${it.id}:${it.item}`, () => new ItemRow(ctx, { id: it.item, act: { text: t('battle.take'), go: () => act({ take: it.id }) } })).setCount(it.count > 1 ? `×${it.count}` : '');
    near.end();
    pack.begin();
    for (const s of bag.items) {
      const row = pack.put(s.id, () => packRow(ctx, s.id));
      row.setCount(`×${countOf(bag, s.id)}`); // one line for all stacks of a kind
      row.setDone(using?.id === s.id ? ratio(using.done) : 0);
    }
    pack.end();
    for (const g of guns) g.update(bag);
    helmet.update(bag.helmet?.level ?? 0, bag.helmet?.left ?? 0); vest.update(bag.vest?.level ?? 0, bag.vest?.left ?? 0); worn.update(bag.pack, null);
    setLoad(t('battle.load', { a: Math.round(bag.load), b: bag.room })); setBar(ratio(bag.load / bag.room)); full(bag.load > bag.room * 0.9);
  };
  let wait = 0;
  const look = (dt: number): void => {
    if ((wait -= dt) > 0) return;
    wait = EVERY;
    const b = ctx.sim()?.view.battle;
    if (b) update(b);
  };
  look(0);
  return { el, update: look };
}

function packRow(ctx: UiContext, id: ItemId): ItemRow {
  const { t } = ctx.i18n, held = (): number => { const b = ctx.sim()?.view.battle; return b ? countOf(b.me.bag, id) : 0; };
  const drop = { text: t('battle.drop'), go: () => { const n = handful(id, held()); if (n) act({ drop: { id, count: n } }); } };
  if (isHeal(id)) return new ItemRow(ctx, { id, drop, act: { text: t('battle.use'), go: () => act({ use: id }) } });
  if (isThrow(id)) return new ItemRow(ctx, { id, drop, act: { text: t('battle.hold'), go: () => act({ throwId: id }) } });
  return new ItemRow(ctx, { id, drop });
}
