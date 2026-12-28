import type { Screen, UiContext } from './types';
import { append, button, h } from './dom';

let nextId = 0;

export interface BoardOptions {
  title: string; size?: 'narrow' | 'wide'; cloth?: boolean;
  /** Hide the back button when the only ways out are the buttons in the foot. */
  noBack?: boolean; head?: (Node | null)[]; body: (Node | string | null)[]; foot?: (Node | null)[]; cls?: string;
}

/** The painted board most screens use: title row, ajrak hem, scrolling body, action row. */
export function board(ctx: UiContext, o: BoardOptions): { el: HTMLElement; body: HTMLElement } {
  const id = `board-${nextId++}`;
  const back = o.noBack ? null : button(ctx.i18n.t('common.back'), () => ctx.screens.back(), { icon: 'chevron', kind: 'icon', sound: null });
  back?.classList.add('btn-back');
  const body = h('div.board-body', null);
  append(body, o.body);
  const head = h('header.board-head', null, back, h('h1', { id }, o.title), ...(o.head ?? []));
  const foot = o.foot?.length ? h('footer.board-foot', null, ...o.foot) : null;
  const panel = h('div', { class: `board ${o.size ?? ''}` }, head, h('div.hem', null), body, foot);
  const el = h('section', { class: `screen ${o.cloth ? 'on-cloth' : ''} ${o.cls ?? ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id }, panel);
  return { el, body };
}

/** Whether a game is running behind the menus. */
export const inGame = (ctx: UiContext): boolean => ctx.sim() !== null;

export function confirmScreen(ctx: UiContext, title: string, text: string, confirm: string, onConfirm: () => void): Screen {
  const { t } = ctx.i18n;
  const no = button(t('common.cancel'), () => ctx.screens.back(), { kind: 'quiet', sound: null });
  no.dataset['autofocus'] = '';
  const yes = button(confirm, () => { ctx.screens.close(); onConfirm(); });
  return board(ctx, { title, size: 'narrow', cls: 'dialog', body: [h('p', null, text)], foot: [no, yes] });
}
