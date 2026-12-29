import type { BattleEvents, BattleView, ZoneView } from '../../core/battle';
import { h, setLoc, textCell, timerText, toggleCell } from '../core/dom';
import { icon } from '../core/icons';
import type { UiContext } from '../core/types';
import { causeIcon, causeName, COMMS_ICON } from './items';
import { metresOutside } from './math';

const FEED_SECONDS = 7, MOST = 5;

/** Who put whom out, newest last. The weapon is a picture, so a line reads the same in every language. */
export class KillFeed {
  readonly el = h('ol.kills', null);
  private readonly live: { el: HTMLElement; left: number }[] = [];

  constructor(private readonly ctx: UiContext) {}

  add(e: BattleEvents['killFeed']): void {
    const { t } = this.ctx.i18n, you = t('battle.you');
    const by = e.by === null ? null : e.mine ? you : e.by, who = e.me ? you : e.who;
    const el = h('li', { class: e.mine ? 'mine' : e.me ? 'me' : null }, e.mine || e.me ? icon(e.mine ? 'star' : 'warning') : null, by ? h('b', { dir: 'auto' }, by) : null, causeIcon(e.cause), e.head ? icon('head') : null, h('span', { dir: 'auto' }, who));
    el.setAttribute('aria-label', `${by ?? ''} ${causeName(this.ctx, e.cause)} ${who}`.trim());
    this.el.append(el);
    this.live.push({ el, left: FEED_SECONDS });
    if (this.live.length > MOST) this.live.shift()!.el.remove();
  }

  update(dt: number): void {
    // The oldest is always the first, so one look per frame is enough.
    for (const it of this.live) it.left -= dt;
    const first = this.live[0];
    if (!first) return;
    if (first.left < 0.3) first.el.classList.add('leaving');
    if (first.left <= 0) { first.el.remove(); this.live.shift(); }
  }

  clear(): void { for (const it of this.live) it.el.remove(); this.live.length = 0; }
}

/** One line of text that goes away by itself. */
export class Line {
  private left = 0;
  constructor(readonly el: HTMLElement) { el.hidden = true; }
  show(seconds: number, ...content: (Node | string)[]): void { this.el.replaceChildren(...content); this.el.hidden = false; this.left = seconds; }
  update(dt: number): void { if (this.left > 0 && (this.left -= dt) <= 0) this.el.hidden = true; }
  clear(): void { this.left = 0; this.el.hidden = true; }
}

/** What a fighter says, with the name. Subtitles can be switched off; the mark on the map stays. */
export class Subtitle extends Line {
  constructor(private readonly ctx: UiContext) { super(h('p.said', { role: 'status' })); }
  say(e: BattleEvents['comms'], mine: boolean): void {
    if (!this.ctx.settings.value.subtitles) return;
    const text = h('span', null);
    setLoc(text, this.ctx.i18n, e.text);
    this.show(3.5, icon(COMMS_ICON[e.id]), h('b', { dir: 'auto' }, mine ? this.ctx.i18n.t('battle.you') : e.name), text);
  }
}

/** Time and state of the circle, the way to safety, and who is left. */
export class ZonePlate {
  private readonly time = h('strong.num', null); private readonly state = h('span', null); private readonly step = h('span.num.step', null); private readonly far = h('p.far', { hidden: true });
  private readonly warning: HTMLElement;
  readonly notice = new Line(h('p.notice', { role: 'alert' }));
  readonly el: HTMLElement;
  private readonly setTime = textCell(this.time); private readonly setState = textCell(this.state); private readonly setStep = textCell(this.step); private readonly setFar = textCell(this.far); private readonly moving: (on: boolean) => void;

  constructor(private readonly ctx: UiContext) {
    const { dir, t } = ctx.i18n;
    this.warning = h('p.notice.outside', { hidden: true, role: 'alert', dir }, t('battle.outside'));
    this.notice.el.dir = this.far.dir = dir;
    const plate = h('div.zone-plate', { dir }, icon('zone'), this.step, this.state, this.time);
    this.moving = toggleCell(plate, 'moving');
    this.el = h('div.zone', null, plate, this.far, this.warning, this.notice.el);
  }

  tell(e: BattleEvents['zoneNotice']): void {
    const { t } = this.ctx.i18n;
    this.notice.show(4.5, e.kind === 'soon' ? t('battle.soon', { n: e.seconds }) : t(`battle.${e.kind}`));
  }

  update(b: BattleView, x: number, z: number, dt: number): void {
    const { t, distance } = this.ctx.i18n, zone: ZoneView = b.zone, far = zone.white ? metresOutside(zone.white, x, z) : 0, flying = b.me.mode === 'plane';
    this.moving(zone.shrinking);
    this.setStep(`${zone.phase}/${zone.phases}`);
    this.setState(zone.white ? t(zone.shrinking ? 'battle.zone_move' : 'battle.zone_wait') : t('battle.zone_last'));
    this.setTime(zone.white ? timerText(zone.seconds) : '');
    const show = far > 1 && !flying;
    if (this.far.hidden === show) this.far.hidden = !show;
    if (show) this.setFar(t('battle.zone_far', { d: distance(Math.max(10, far)) }));
    const out = b.me.outside && b.me.mode !== 'out' && !flying;
    if (this.warning.hidden === out) this.warning.hidden = !out;
    this.notice.update(dt);
  }
}

export class Counters {
  private readonly alive = h('strong.num', null); private readonly kills = h('strong.num', null);
  readonly el: HTMLElement;
  private readonly setAlive = textCell(this.alive); private readonly setKills = textCell(this.kills);
  constructor(ctx: UiContext) {
    const { t, dir } = ctx.i18n;
    this.el = h('dl.counts', { dir }, h('div', null, h('dt', null, t('battle.alive')), h('dd', null, this.alive)), h('div', null, h('dt', null, t('battle.kills')), h('dd', null, this.kills)));
  }
  update(b: BattleView): void { this.setAlive(String(b.alive)); this.setKills(String(b.kills)); }
}
