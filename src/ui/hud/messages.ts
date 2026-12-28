import type { GameEvents, Localized } from '../../core/contracts';
import { intents } from '../../core/bus';
import type { UiContext } from '../core/types';
import { button, h, locSpan, setLoc } from '../core/dom';
import { icon, type IconName } from '../core/icons';

type ToastKind = GameEvents['toast']['kind'] | 'award';
const TOAST_ICON: Readonly<Record<ToastKind, IconName>> = { info: 'info', good: 'check', bad: 'warning', money: 'bank', award: 'star' };
const TOAST_SECONDS = 4, MAX_TOASTS = 3;

export class Toasts {
  readonly el = h('ol.toasts', { role: 'status' });
  private readonly live: { el: HTMLElement; left: number }[] = [];

  show(content: Node | string, kind: ToastKind): void {
    const text = content instanceof Node ? content.textContent : content;
    const same = this.live.find((x) => x.el.textContent === text);
    if (same) { same.left = TOAST_SECONDS; return; }
    const el = h('li', { class: `toast is-${kind}` }, icon(TOAST_ICON[kind]), content);
    this.el.append(el);
    this.live.push({ el, left: TOAST_SECONDS });
    if (this.live.length > MAX_TOASTS) this.live.shift()!.el.remove();
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const it = this.live[i]!;
      it.left -= dt;
      if (it.left < 0.25) it.el.classList.add('leaving');
      if (it.left <= 0) { it.el.remove(); this.live.splice(i, 1); }
    }
  }

  clear(): void { for (const it of this.live) it.el.remove(); this.live.length = 0; }
}

export class DialogueBox {
  private readonly speaker = h('strong', null);
  private readonly text = h('p', null);
  readonly el: HTMLElement;
  private left = 0;
  get open(): boolean { return this.left > 0; }

  constructor(private readonly ctx: UiContext) {
    const next = button(ctx.i18n.t('hud.next'), () => intents.emit('skipDialogue', {}), { kind: 'icon', icon: 'chevron', sound: null });
    next.tabIndex = -1; // E advances dialogue on a keyboard
    this.el = h('section.dialogue.plate', { hidden: true, 'aria-live': 'polite' }, h('div.grow', null, this.speaker, this.text), next);
  }

  set(d: GameEvents['dialogue']): void {
    this.left = d ? d.seconds : 0;
    const visible = Boolean(d) && this.ctx.settings.value.subtitles;
    this.el.hidden = !visible;
    if (!d || !visible) return;
    setLoc(this.speaker, this.ctx.i18n, d.speaker);
    setLoc(this.text, this.ctx.i18n, d.text);
  }

  update(dt: number): void {
    if (this.left <= 0) return;
    this.left -= dt;
    if (this.left <= 0) this.el.hidden = true;
  }
}

interface Card { cls: string; title: Node | string; line: Node | string | null; seconds: number }

/** Mission passed and failed, and chapter cards. One at a time. */
export class Banner {
  readonly el = h('div.banner', { role: 'status' });
  private readonly queue: Card[] = [];
  private left = 0;

  constructor(private readonly ctx: UiContext) {}

  mission(title: Localized, passed: boolean, line: string | Localized | null): void {
    const { t } = this.ctx.i18n;
    const detail = h('span', null, locSpan(this.ctx.i18n, title), line ? h('b', null, typeof line === 'string' ? line : this.ctx.i18n.loc(line)) : null);
    this.queue.push({ cls: passed ? 'passed' : 'failed', title: t(passed ? 'toast.mission_done' : 'toast.mission_failed'), line: detail, seconds: 4.5 });
  }

  chapter(title: Localized): void { this.queue.push({ cls: 'chapter', title: locSpan(this.ctx.i18n, title), line: null, seconds: 4 }); }

  clear(): void { this.queue.length = 0; this.left = 0; this.el.replaceChildren(); }

  update(dt: number): void {
    if (this.left > 0) {
      this.left -= dt;
      if (this.left < 0.3) this.el.firstElementChild?.classList.add('leaving');
      if (this.left <= 0) this.el.replaceChildren();
      return;
    }
    const card = this.queue.shift();
    if (!card) return;
    this.left = card.seconds;
    this.el.replaceChildren(h('div', { class: `card ${card.cls}` }, h('div.hem', null), h('h2', null, card.title), card.line ? h('p', null, card.line) : null, h('div.hem', null)));
  }
}
