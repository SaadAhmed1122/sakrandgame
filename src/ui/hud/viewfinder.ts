import type { Language } from '../../core/contracts';
import { events, intents } from '../../core/bus';
import type { UiContext } from '../core/types';
import { button, h } from '../core/dom';
import { uiSound } from '../core/sound';
import type { Toasts } from './messages';

/** Photo mode: a frame over the live view. The simulation decides what was in the picture. */
export class Viewfinder {
  readonly el: HTMLElement;
  private readonly flash = h('div.flash', null);
  private readonly off: () => void;

  constructor(private readonly ctx: UiContext, toasts: Toasts) {
    const { t } = ctx.i18n;
    const shutter = button(t('photo.shutter'), () => this.shoot(), { kind: 'icon', icon: 'camera', sound: null });
    shutter.classList.add('shutter');
    const exit = button(t('photo.exit'), () => this.close(), { kind: 'icon', icon: 'close', sound: 'back' });
    exit.classList.add('photo-exit');
    this.el = h('section.viewfinder', { hidden: true, 'aria-label': t('act.photo_mode') }, h('i.frame', null), h('p.photo-hint.plate', null, t('hud.photo_hint')), shutter, exit, this.flash);
    this.off = events.on('photo', (e) => {
      if (e.place) toasts.show(t('toast.photo', { name: this.name(e.place, ctx.i18n.lang) }), 'good'); else toasts.show(t('photo.none'), 'info');
    });
  }

  private name(id: string, lang: Language): string {
    try { return this.ctx.city.placeName(id, lang); } catch (err) { console.warn(`Photo of an unknown place "${id}"`, err); return id; }
  }

  get open(): boolean { return !this.el.hidden; }
  show(): void { this.el.hidden = false; }
  close(): void { this.el.hidden = true; }

  shoot(): void {
    uiSound('shutter');
    this.flash.classList.remove('go');
    void this.flash.offsetWidth; // restart the flash
    this.flash.classList.add('go');
    intents.emit('takePhoto', {});
  }

  dispose(): void { this.off(); this.el.remove(); }
}
