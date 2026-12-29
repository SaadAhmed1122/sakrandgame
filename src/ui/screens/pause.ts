import { intents } from '../../core/bus';
import type { Localized } from '../../core/contracts';
import type { Screen, UiContext } from '../core/types';
import { button, h, locSpan } from '../core/dom';
import type { IconName } from '../core/icons';
import { confirmScreen } from '../core/board';
import { menuScene } from '../core/scene';
import { loadScreen, saveScreen } from './saves';
import { mapScreen } from './map';
import { phoneScreen } from './phone';
import { settingsScreen } from './settings';
import { controlsScreen } from '../battle/setup';

/** A battle has no saves, no missions and no telephone. */
export function pauseScreen(ctx: UiContext): Screen {
  const { t } = ctx.i18n, battle = Boolean(ctx.sim()?.view.battle);
  const onMission = Boolean(ctx.sim()?.view.hud.mission);
  const plank = (text: string, name: IconName, go: () => void): HTMLButtonElement => button(text, go, { kind: 'plank', icon: name });
  const ask = (title: string, text: string, go: () => void): void => ctx.screens.open('confirm', confirmScreen(ctx, title, text, title, go));
  const el = h('section.screen.pause', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pause-title' },
    h('h1', { id: 'pause-title' }, t('pause.title')), h('div.hem', null),
    h('nav.planks', { 'aria-labelledby': 'pause-title' },
      plank(t('pause.resume'), 'play', () => ctx.resume()),
      battle ? null : plank(t('pause.map'), 'map', () => ctx.screens.open('map', mapScreen(ctx))),
      battle ? plank(t('battle.controls'), 'info', () => ctx.screens.open('controls', controlsScreen(ctx))) : null,
      battle ? null : plank(t('pause.phone'), 'phone', () => ctx.screens.open('phone', phoneScreen(ctx))),
      battle ? null : plank(t('pause.save'), 'save', () => ctx.screens.open('save', saveScreen(ctx))),
      battle ? null : plank(t('menu.load'), 'folder', () => ctx.screens.open('load', loadScreen(ctx))),
      plank(t('menu.settings'), 'gear', () => ctx.screens.open('settings', settingsScreen(ctx))),
      onMission ? plank(t('pause.restart'), 'rotate', () => ask(t('pause.restart'), t('pause.restart_confirm'), () => intents.emit('restartCheckpoint', {}))) : null,
      onMission ? plank(t('pause.abort'), 'close', () => ask(t('pause.abort'), t('pause.abort_confirm'), () => { ctx.resume(); intents.emit('abortMission', {}); })) : null,
      plank(t('pause.menu'), 'door', () => ask(t('pause.menu'), t(battle ? 'battle.leave' : 'pause.quit_confirm'), () => intents.emit('quitToMenu', {})))));
  return { el };
}

export function gameOverScreen(ctx: UiContext, reason: Localized | null): Screen {
  const { t } = ctx.i18n;
  const el = h('section.screen.verdict.lost', { role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'over-title' },
    h('h1', { id: 'over-title' }, t('over.title')), h('div.hem', null), reason ? h('p', null, locSpan(ctx.i18n, reason)) : null,
    h('div.actions', null, button(t('over.retry'), () => intents.emit('restartCheckpoint', {}), { icon: 'rotate' }), button(t('over.menu'), () => intents.emit('quitToMenu', {}), { kind: 'quiet' })));
  return { el, onBack: () => true };
}

export function victoryScreen(ctx: UiContext): Screen {
  const { t } = ctx.i18n;
  const el = h('section.screen.victory', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'win-title' });
  el.innerHTML = menuScene();
  el.append(h('div.victory-words', null, h('h1', { id: 'win-title' }, t('win.title')), h('div.hem', null), h('p', null, t('win.text')),
    h('div.actions', null, button(t('win.roam'), () => ctx.resume(), { icon: 'play' }), button(t('over.menu'), () => intents.emit('quitToMenu', {}), { kind: 'quiet' }))));
  return { el, onBack: () => true };
}
