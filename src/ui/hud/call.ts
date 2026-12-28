import type { GameEvents } from '../../core/contracts';
import { intents } from '../../core/bus';
import type { UiContext } from '../core/types';
import { button, h, setLoc } from '../core/dom';
import { icon } from '../core/icons';

/** A ringing phone: who calls and why. Doing nothing lets it ring out, at no cost. */
export class CallCard {
  private readonly name = h('strong', null);
  private readonly text = h('p', null);
  private readonly key = h('kbd.keycap', null);
  private readonly yes: HTMLButtonElement;
  readonly el: HTMLElement;

  constructor(private readonly ctx: UiContext) {
    const { t } = ctx.i18n;
    this.yes = button(t('call.answer'), () => intents.emit('answerCall', { accept: true }), { icon: 'phone', sound: null });
    const no = button(t('call.decline'), () => intents.emit('answerCall', { accept: false }), { kind: 'icon', icon: 'close', sound: null });
    this.yes.tabIndex = no.tabIndex = -1; // the answer key works everywhere
    this.yes.prepend(this.key);
    this.el = h('section.call.plate', { hidden: true, role: 'alert' }, h('div.call-face', null, icon('phone')), h('div.grow', null, this.name, this.text), h('div.call-do', null, this.yes, no));
  }

  set(e: GameEvents['call'], touch: boolean): void {
    this.el.hidden = !e;
    if (!e) return;
    const key = touch ? '' : this.ctx.input.hint('answer');
    this.key.hidden = !key;
    this.key.textContent = key;
    setLoc(this.name, this.ctx.i18n, e.name);
    setLoc(this.text, this.ctx.i18n, e.text);
  }
}
