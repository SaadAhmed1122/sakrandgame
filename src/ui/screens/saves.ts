import { intents } from '../../core/bus';
import type { Screen, UiContext } from '../core/types';
import { h } from '../core/dom';
import { icon } from '../core/icons';
import { board, confirmScreen, inGame } from '../core/board';

const SLOTS = [0, 1, 2, 3] as const;

function slotRow(ctx: UiContext, slot: number, usable: (filled: boolean) => boolean, go: (filled: boolean) => void): HTMLButtonElement {
  const { t, money, lang } = ctx.i18n;
  const meta = ctx.saves.meta(slot);
  const when = meta ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang === 'ur' ? 'ur-PK-u-nu-latn' : 'en-GB', lang === 'sd' ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : { dateStyle: 'medium', timeStyle: 'short' }).format(meta.savedAt) : '';
  const row = h('button.row', { type: 'button', disabled: !usable(meta !== null) }, icon(meta ? 'save' : 'folder'),
    h('span.grow', null, h('span.name', null, slot === 0 ? t('load.autosave') : t('load.slot', { n: slot })),
      h('p', null, meta ? `${t('load.info', { day: meta.day, chapter: meta.chapter })}` : t('load.empty')), meta ? h('p.small', null, when) : null),
    meta ? h('span.price', null, money(meta.money)) : null);
  row.addEventListener('click', () => go(meta !== null));
  return row;
}

export function loadScreen(ctx: UiContext): Screen {
  const { t } = ctx.i18n;
  const load = (slot: number): void => {
    const go = (): void => intents.emit('continueGame', { slot });
    if (inGame(ctx)) ctx.screens.open('confirm', confirmScreen(ctx, t('load.title'), t('pause.quit_confirm_load'), t('load.title'), go)); else go();
  };
  const any = SLOTS.some((s) => ctx.saves.meta(s));
  return board(ctx, {
    title: t('load.title'), cloth: !inGame(ctx),
    body: any ? [h('div.rows', null, ...SLOTS.map((s) => slotRow(ctx, s, (filled) => filled, () => load(s))))] : [h('p.empty', null, t('load.none'))],
  });
}

export function saveScreen(ctx: UiContext): Screen {
  const { t } = ctx.i18n;
  const save = (slot: number, filled: boolean): void => {
    const go = (): void => { intents.emit('saveGame', { slot }); ctx.screens.close(); };
    if (filled) ctx.screens.open('confirm', confirmScreen(ctx, t('load.save_title'), t('load.replace', { n: slot }), t('load.save_title'), go)); else go();
  };
  return board(ctx, { title: t('load.save_title'), body: [h('div.rows', null, ...[1, 2, 3].map((s) => slotRow(ctx, s, () => true, (filled) => save(s, filled))))] });
}
