import type { UiContext } from './types';
import { button, h } from './dom';
import { icon } from './icons';

/** A strip along the bottom in portrait. Menus above it stay readable, and it can be put away. */
export function rotatePrompt(ctx: UiContext): HTMLElement {
  const { t } = ctx.i18n;
  return h('aside.rotate', { role: 'note' }, icon('rotate'), h('span', null, t('rotate.text')),
    button(t('common.close'), () => { ctx.root.dataset['rotate'] = 'off'; }, { kind: 'icon', icon: 'close' }));
}
