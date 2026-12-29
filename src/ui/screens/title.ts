import type { Difficulty } from '../../core/contracts';
import { intents } from '../../core/bus';
import type { Screen, UiContext } from '../core/types';
import { button, h } from '../core/dom';
import { icon } from '../core/icons';
import { LANGUAGES } from '../core/i18n';
import { board, confirmScreen } from '../core/board';
import { creditsScreen } from './credits';
import { loadScreen } from './saves';
import { settingsScreen } from './settings';
import { fullscreenButton } from './fullscreen';
import { battleSetupScreen } from '../battle/setup';

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];
export const SLOTS = [0, 1, 2, 3] as const;

/** Newest save, or null when there is none. */
export function latestSlot(ctx: UiContext): number | null {
  let best: number | null = null, newest = -1;
  for (const slot of SLOTS) {
    const meta = ctx.saves.meta(slot);
    if (meta && meta.savedAt > newest) { newest = meta.savedAt; best = slot; }
  }
  return best;
}

export function titleScreen(ctx: UiContext): Screen {
  const { t } = ctx.i18n;
  const slot = latestSlot(ctx);
  const plank = (text: string, name: Parameters<typeof icon>[0], go: () => void): HTMLButtonElement => button(text, go, { kind: 'plank', icon: name });
  const battle = plank(t('battle.title'), 'parachute', () => ctx.screens.open('battle', battleSetupScreen(ctx)));
  battle.classList.add('btn-battle');
  const planks = h('nav.planks', { 'aria-label': t('game.title') },
    slot === null ? null : plank(t('menu.continue'), 'play', () => intents.emit('continueGame', { slot })),
    slot === null ? null : battle,
    plank(t('menu.new_game'), slot === null ? 'play' : 'flag', () => ctx.screens.open('new', newGameScreen(ctx))),
    slot === null ? battle : null,
    plank(t('menu.load'), 'folder', () => ctx.screens.open('load', loadScreen(ctx))),
    plank(t('menu.settings'), 'gear', () => ctx.screens.open('settings', settingsScreen(ctx))),
    plank(t('menu.credits'), 'info', () => ctx.screens.open('credits', creditsScreen(ctx))));
  const langs = h('div.langs', { role: 'group', 'aria-label': t('set.language') }, ...LANGUAGES.map((l) => {
    const b = button(l.name, () => ctx.settings.set('language', l.id), { kind: 'quiet' });
    b.lang = l.id;
    b.setAttribute('aria-pressed', String(l.id === ctx.i18n.lang));
    return b;
  }));
  const panel = h('div.title-panel', null, h('div.title-hem', null),
    h('h1.title-name', { id: 'title-name' }, t('game.title')), h('p.title-tag', null, t('game.tagline')),
    planks, h('div.title-foot', null, langs, fullscreenButton(ctx)));
  const el = h('section.screen.title', { role: 'dialog', 'aria-labelledby': 'title-name' }, panel);
  return { el, onBack: () => true };
}

/** Easy, normal or hard, each with a line about what it means in the story or in a battle. */
export function difficultyRows(ctx: UiContext, about: 'new' | 'battle'): { el: HTMLElement; choice(): Difficulty } {
  const { t } = ctx.i18n;
  let choice: Difficulty = ctx.settings.value.difficulty;
  const rows = DIFFICULTIES.map((d) => {
    const row = h('button.row', { type: 'button', role: 'radio', 'aria-checked': String(d === choice), 'data-autofocus': d === choice },
      h('span.radio-dot', null), h('span.grow', null, h('span.name', null, t(`new.${d}`)), h('p', null, t(`${about}.${d}_info`))));
    row.addEventListener('click', () => {
      choice = d;
      rows.forEach((r, i) => r.setAttribute('aria-checked', String(DIFFICULTIES[i] === d)));
    });
    return row;
  });
  return { el: h('div.rows', { role: 'radiogroup', 'aria-label': t('set.difficulty') }, ...rows), choice: () => choice };
}

function newGameScreen(ctx: UiContext): Screen {
  const { t } = ctx.i18n, rows = difficultyRows(ctx, 'new');
  const begin = (): void => {
    const difficulty = rows.choice();
    ctx.settings.set('difficulty', difficulty);
    intents.emit('newGame', { difficulty });
  };
  const start = button(t('common.start'), () => {
    if (ctx.saves.meta(0)) ctx.screens.open('confirm', confirmScreen(ctx, t('new.title'), t('new.overwrite'), t('common.start'), begin));
    else begin();
  }, { icon: 'play' });
  return board(ctx, { title: t('new.title'), cls: 'new-game', cloth: true, foot: [start], body: [h('p.lead', null, t('new.lead')), rows.el] });
}
