import type { Difficulty } from '../../core/contracts';
import { intents } from '../../core/bus';
import { FIGHTERS } from '../../gameplay/battle/arena';
import { button, h } from '../core/dom';
import { board } from '../core/board';
import { icon, type IconName } from '../core/icons';
import type { StringKey } from '../core/i18n';
import type { Screen, UiContext } from '../core/types';
import { keyName } from '../screens/bindings';
import { difficultyRows } from '../screens/title';

export function battleSetupScreen(ctx: UiContext): Screen {
  const { t } = ctx.i18n, rows = difficultyRows(ctx, 'battle');
  const start = button(t('battle.start'), () => {
    const difficulty: Difficulty = rows.choice();
    ctx.settings.set('difficulty', difficulty);
    intents.emit('startBattle', { difficulty });
  }, { icon: 'plane' });
  return board(ctx, {
    title: t('battle.title'), cls: 'new-game battle-setup', cloth: true, foot: [start],
    body: [h('p.lead', null, t('battle.lead')), h('p.honest', null, h('b', null, t('battle.fighters', { n: FIGHTERS })), ' ', t('battle.bots', { n: FIGHTERS - 1 }), ' ', t('battle.story_safe')), rows.el],
  });
}

const KEYS = ['moveForward', 'moveBack', 'moveLeft', 'moveRight', 'sprint', 'jump', 'crouch', 'interact', 'fire', 'ads', 'reload', 'fireMode', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'heal', 'bag', 'comms', 'map', 'pause'] as const;
const LABEL = { moveForward: 'move_forward', moveBack: 'move_back', moveLeft: 'move_left', moveRight: 'move_right', fireMode: 'fire_mode' } as const;

const THUMBS: readonly (readonly [StringKey, IconName])[] = [['act.fire', 'fire'], ['act.ads', 'aim'], ['act.jump', 'jump'], ['act.crouch', 'crouch'], ['act.reload', 'reload'], ['act.heal', 'bandage'], ['act.slot5', 'frag'], ['act.next_gun', 'swap'], ['act.bag', 'bag'], ['act.comms', 'message'], ['act.map', 'map'], ['act.pause', 'pause']];
const row = (label: string, value: Node): HTMLElement => h('div', null, h('dt', null, label), h('dd', null, value));

/** Every control of the battle for the device in use, reached from the pause menu. */
export function controlsScreen(ctx: UiContext): Screen {
  const { t, dynamic } = ctx.i18n, keys = ctx.input.bindings(), pad = ctx.input.lastDevice === 'gamepad';
  const mouse: Readonly<Record<string, string>> = { fire: keyName('Mouse0'), ads: keyName('Mouse2') };
  const rows = ctx.root.hasAttribute('data-touch') ? THUMBS.map(([label, sign]) => row(t(label), icon(sign))) : KEYS.map((k) => {
    const key = pad ? ctx.input.hint(k) : mouse[k] ?? keyName(keys[k] ?? '');
    if (!key) return null;
    const id = k in LABEL ? LABEL[k as keyof typeof LABEL] : k;
    return row(dynamic(`act.${id}`, id), h('kbd.keycap', null, key));
  });
  return board(ctx, { title: t('battle.controls'), size: 'wide', cls: 'controls', body: [h('dl.key-list', null, ...rows)] });
}
