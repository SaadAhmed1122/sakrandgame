import type { BattleView, LootView } from '../../core/battle';
import { BATTLE_ITEMS } from '../../data/battleItems';
import { h, textCell, toggleCell } from '../core/dom';
import { icon } from '../core/icons';
import type { UiContext } from '../core/types';
import { itemIcon, itemName } from './items';

/** The nearest thing on the ground. A button on touch screens, a key hint elsewhere. */
export class LootPrompt {
  private readonly key = h('kbd.keycap', null); private readonly name = h('span.name', null); private readonly count = h('span.num', null); private readonly art = h('span.art', null);
  readonly el: HTMLButtonElement;
  private readonly setKey = textCell(this.key); private readonly setName = textCell(this.name); private readonly setCount = textCell(this.count);
  private item = '';

  constructor(private readonly ctx: UiContext) {
    this.el = h('button.loot', { type: 'button', hidden: true, tabindex: -1 }, this.key, this.art, h('span.words', { dir: ctx.i18n.dir }, h('span.verb', null, ctx.i18n.t('battle.take')), this.name), this.count);
  }

  update(near: readonly LootView[], touch: boolean): void {
    const it = near[0];
    if (this.el.hidden === Boolean(it)) this.el.hidden = !it;
    if (!it) return;
    if (it.item !== this.item) { this.item = it.item; this.art.replaceChildren(itemIcon(it.item)); this.el.dataset['tier'] = String(BATTLE_ITEMS[it.item].tier); this.setName(itemName(this.ctx, it.item)); }
    this.setCount(it.count > 1 ? `×${it.count}` : '');
    const key = touch ? '' : this.ctx.input.hint('interact');
    this.key.hidden = !key; this.setKey(key);
  }
}

/** In the aeroplane and in the air: one thing to press, how high, and where to go. */
export class AirPanel {
  private readonly key = h('kbd.keycap', null); private readonly verb = h('span', null); private readonly sign = h('span.sign', null, icon('jump'), icon('parachute'));
  readonly go = h('button.air-go', { type: 'button', tabindex: -1 }, this.key, this.sign, this.verb);
  private readonly metres = h('strong.num', null); private readonly tape = h('div.tape', { 'aria-hidden': 'true' }, h('i', null));
  private readonly needle = this.tape.firstElementChild as HTMLElement;
  private readonly height: HTMLElement; private readonly tip: HTMLElement;
  readonly el: HTMLElement;
  private readonly setKey = textCell(this.key); private readonly setVerb = textCell(this.verb); private readonly setMetres = textCell(this.metres); private readonly falling = toggleCell(this.sign, 'falling');
  private at = -1;

  constructor(private readonly ctx: UiContext) {
    const { t, dir } = ctx.i18n;
    this.height = h('div.height', null, this.tape, h('p', { dir }, h('span', null, t('battle.altitude')), this.metres));
    this.tip = h('p.tip', { dir }, t('battle.steer'));
    this.verb.dir = dir;
    this.el = h('div.air', { hidden: true }, this.height, h('div.air-low', null, this.tip, this.go));
  }

  update(b: BattleView, touch: boolean): void {
    const { mode, altitude } = b.me, up = mode === 'plane' || mode === 'fall' || mode === 'chute', { t } = this.ctx.i18n;
    if (this.el.hidden === up) this.el.hidden = !up;
    if (!up) return;
    this.height.hidden = mode === 'plane'; this.tip.hidden = mode === 'plane';
    this.go.hidden = mode === 'chute'; this.falling(mode === 'fall');
    this.setVerb(t(mode === 'plane' ? 'battle.jump' : 'battle.chute'));
    const key = touch ? '' : this.ctx.input.hint('jump');
    this.key.hidden = !key; this.setKey(key);
    const m = Math.round(altitude / 2) * 2;
    if (m === this.at) return;
    this.at = m;
    this.setMetres(t('fmt.metres', { n: m }));
    this.needle.style.transform = `translateY(${(-Math.min(1, altitude / 260) * 100).toFixed(1)}%)`;
  }
}
