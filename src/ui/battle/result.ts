import type { BattleResult } from '../../core/battle';
import { intents } from '../../core/bus';
import { button, h, timerText } from '../core/dom';
import type { Screen, UiContext } from '../core/types';
import { causeIcon, causeName } from './items';

/** The shell leaves a match only from the pause, so the way out is always: pause, then go. */
const leave = (go: () => void): void => { intents.emit('pause', {}); go(); };

export function resultScreen(ctx: UiContext, r: BattleResult, winner: string | null): Screen {
  const { t } = ctx.i18n, won = r.rank === 1;
  const fact = (name: string, value: string): HTMLElement => h('div', null, h('dt', null, name), h('dd.num', null, value));
  const watch = won || winner ? null : button(t('battle.watch'), () => ctx.screens.back(), { icon: 'view', kind: 'quiet' });
  const again = button(t('battle.again'), () => leave(() => intents.emit('battleAgain', {})), { icon: 'rotate' });
  again.dataset['autofocus'] = '';
  const by = r.by && !won ? h('p.by', null, causeIcon(r.by.cause), h('span', null, r.by.name ? t('battle.by', { name: `\u2068${r.by.name}\u2069`, cause: causeName(ctx, r.by.cause) }) : t('battle.by_none', { cause: causeName(ctx, r.by.cause) }))) : null;
  const el = h('section', { class: `screen bt-result ${won ? 'won' : 'lost'}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bt-result' },
    h('div.result-board', null, h('div.hem', null), h('h1', { id: 'bt-result' }, t(won ? 'battle.won' : 'battle.lost')), by, winner && !won ? h('p.by', null, t('battle.winner', { name: `\u2068${winner}\u2069` })) : null,
      h('div.result-row', null,
        h('p.rank', { 'aria-label': `${t('battle.rank')} ${r.rank} / ${r.total}` }, h('b.num', null, `#${r.rank}`), h('span.num', null, `/ ${r.total}`)),
        h('dl.facts', null, fact(t('battle.kills'), String(r.kills)), fact(t('battle.damage'), String(Math.round(r.damage))), fact(t('battle.heads'), String(r.headshots)), fact(t('battle.time'), timerText(r.seconds)))),
      h('div.actions', null, again, watch, button(t('over.menu'), () => leave(() => intents.emit('quitToMenu', {})), { kind: 'quiet', icon: 'door' })), h('div.hem', null)));
  return { el, onBack: () => won };
}
