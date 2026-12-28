import type { GameEvents } from '../../core/contracts';
import { h, setLoc } from '../core/dom';
import type { UiContext } from '../core/types';

/** What people in the street say to each other, above the head of the speaker. */
export class Bubble {
  readonly el = h('div.bubble.plate', { hidden: true });
  private actor: number | null = null;

  constructor(private readonly ctx: UiContext) {}

  set(e: GameEvents['overheard']): void {
    this.actor = e && this.ctx.settings.value.subtitles ? e.actor : null;
    if (e && this.actor !== null) setLoc(this.el, this.ctx.i18n, e.text);
    this.update();
  }

  update(): void {
    const at = this.actor === null ? null : this.ctx.overHead?.(this.actor) ?? null;
    if (this.el.hidden === Boolean(at)) this.el.hidden = !at;
    if (at) this.el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`;
  }
}
