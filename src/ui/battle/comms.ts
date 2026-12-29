import { COMMS_IDS, type CommsId } from '../../core/battle';
import { intents } from '../../core/bus';
import { COMMS } from '../../gameplay/content/battle';
import { button, h, locSpan } from '../core/dom';
import { icon } from '../core/icons';
import type { Screen, UiContext } from '../core/types';
import { COMMS_ICON } from './items';

/** Twelve messages around a rosette: four on each side, two above and two below. Digits choose the first ten. */
export function commsScreen(ctx: UiContext): Screen & { digit(code: string): boolean } {
  const { t } = ctx.i18n;
  const send = (id: CommsId): void => { intents.emit('sendComms', { id }); ctx.screens.back(); };
  const petals = COMMS_IDS.map((id, i) => {
    const b = h('button.petal', { type: 'button', style: `--i:${i}`, class: `petal p${i}` }, icon(COMMS_ICON[id]), locSpan(ctx.i18n, COMMS[id].man.text, 'grow'), i < 10 ? h('kbd.num', { 'aria-hidden': 'true' }, String((i + 1) % 10)) : null);
    b.addEventListener('click', () => send(id));
    return b;
  });
  const hub = button(t('common.close'), () => ctx.screens.back(), { kind: 'icon', icon: 'close', sound: null });
  hub.classList.add('hub');
  const el = h('section.screen.bt-comms', { role: 'dialog', 'aria-label': t('battle.message') }, h('div.wheel-of-words', null, ...petals, hub));
  el.addEventListener('pointerdown', (e) => { if (e.target === el || e.target === el.firstElementChild) ctx.screens.back(); });
  return {
    el,
    digit: (code) => {
      const n = /^(?:Digit|Numpad)(\d)$/.exec(code), id = n ? COMMS_IDS[(Number(n[1]) + 9) % 10] : undefined;
      if (id) send(id);
      return Boolean(id);
    },
  };
}
