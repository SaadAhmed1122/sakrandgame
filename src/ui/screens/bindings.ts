import type { UiContext } from '../core/types';
import { button, h } from '../core/dom';
import { uiSound } from '../core/sound';

const NAMES: Readonly<Record<string, string>> = {
  Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', Escape: 'Esc', CapsLock: 'Caps',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse0: 'Mouse 1', Mouse1: 'Mouse 3', Mouse2: 'Mouse 2',
};
export const keyName = (code: string): string => NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');

const snake = (id: string): string => id.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
/** Engine action names that differ from the string table. */
const ALIAS: Readonly<Record<string, string>> = { forward: 'move_forward', back: 'move_back', backward: 'move_back', left: 'move_left', right: 'move_right', lights: 'headlights', camera: 'camera_mode', photo: 'photo_mode', quick_save: 'quicksave', walk: 'walk_toggle', up: 'move_forward', down: 'move_back' };

export function actionLabel(ctx: UiContext, action: string): string {
  const id = snake(action);
  return ctx.i18n.dynamic(`act.${ALIAS[id] ?? id}`, id.replaceAll('_', ' '));
}

/** One row per key binding: press the button, then the new key. */
export function bindingRows(ctx: UiContext): HTMLElement[] {
  const { t } = ctx.i18n;
  const note = h('p.small', { role: 'status' }, t('set.rebind_hint'));
  const rows: { action: string; paint(): void }[] = [];
  let stop: (() => void) | null = null;
  const listen = (action: string, b: HTMLButtonElement): void => {
    stop?.();
    b.classList.add('listening');
    b.textContent = t('set.rebind');
    const done = (message: string): void => {
      window.removeEventListener('keydown', onKey, true);
      b.removeEventListener('blur', cancel);
      b.classList.remove('listening');
      for (const r of rows) r.paint();
      note.textContent = message;
      stop = null;
    };
    const cancel = (): void => done(t('set.rebind_hint'));
    const onKey = (e: KeyboardEvent): void => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Escape') return cancel();
      const ok = ctx.input.rebind(action, e.code);
      uiSound(ok ? 'select' : 'error');
      done(ok ? t('set.rebind_hint') : t('set.rebind_failed'));
    };
    stop = cancel;
    window.addEventListener('keydown', onKey, true);
    b.addEventListener('blur', cancel);
  };
  const out: HTMLElement[] = [note];
  for (const action of Object.keys(ctx.input.bindings())) {
    if (action === 'reload') out.push(h('h2.group', null, t('set.keys_battle')));
    const label = actionLabel(ctx, action);
    const b = button('', () => listen(action, b), { kind: 'quiet' });
    b.classList.add('bind');
    const paint = (): void => {
      const key = keyName(ctx.input.bindings()[action] ?? '');
      b.replaceChildren(h('span.num', null, key || t('common.none')));
      b.setAttribute('aria-label', `${label}: ${key}`);
    };
    rows.push({ action, paint });
    paint();
    out.push(h('div.setting', null, h('span', null, label), h('div.control', null, b)));
  }
  return out;
}
