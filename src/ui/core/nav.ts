import { uiSound } from './sound';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]';
type Dir = 'up' | 'down' | 'left' | 'right';
const KEY_DIR: Readonly<Record<string, Dir>> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null && !el.closest('[inert]'));
}

/** The next control in a direction, by distance with sideways offset penalised. */
function nearest(list: readonly HTMLElement[], from: HTMLElement, dir: Dir): HTMLElement | null {
  const a = from.getBoundingClientRect();
  const horizontal = dir === 'left' || dir === 'right';
  const sign = dir === 'right' || dir === 'down' ? 1 : -1;
  let best: HTMLElement | null = null, bestCost = Infinity;
  for (const el of list) {
    if (el === from) continue;
    const b = el.getBoundingClientRect();
    const dx = (b.left + b.right - a.left - a.right) / 2, dy = (b.top + b.bottom - a.top - a.bottom) / 2;
    const forward = (horizontal ? dx : dy) * sign;
    if (forward < 2) continue;
    const overlap = horizontal ? Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) : Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right));
    const cost = forward + overlap * 4 + Math.abs(horizontal ? dy : dx) * 0.3;
    if (cost < bestCost) { bestCost = cost; best = el; }
  }
  return best;
}

export interface Nav {
  /** Returns true when the key was used. */
  key(e: KeyboardEvent): boolean;
  /** Poll the gamepad: call once per frame while a screen is open. */
  pad(dt: number): void;
  /** Ignore the button that is down now, because it opened this screen. */
  padResync(): void;
}

/** Arrow keys, Tab trap and gamepad for whatever screen `top()` returns. */
export function createNav(top: () => HTMLElement | null, back: () => void): Nav {
  const move = (dir: Dir): void => {
    const root = top();
    if (!root) return;
    const list = focusables(root);
    const active = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement : null;
    const next = active ? nearest(list, active, dir) : list[0] ?? null;
    if (next) { next.focus(); next.scrollIntoView({ block: 'nearest', inline: 'nearest' }); uiSound('move'); }
  };
  const slide = (el: HTMLInputElement, dir: Dir): void => {
    const flip = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    if ((dir === 'right') === (flip > 0)) el.stepUp(); else el.stepDown();
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const trap = (e: KeyboardEvent, root: HTMLElement): void => {
    const list = focusables(root);
    if (!list.length) return void e.preventDefault();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const next = e.shiftKey ? (at <= 0 ? list.length - 1 : at - 1) : at === list.length - 1 ? 0 : at + 1;
    e.preventDefault();
    list[next]!.focus();
  };
  const pad = createPadReader((p) => {
    const root = top();
    if (!root) return;
    const el = document.activeElement;
    if (p === 'ok') { if (el instanceof HTMLElement && root.contains(el)) el.click(); else move('down'); }
    else if (p === 'back') back();
    else if (el instanceof HTMLInputElement && el.type === 'range' && (p === 'left' || p === 'right')) slide(el, p);
    else move(p);
  });
  return {
    pad: pad.poll,
    padResync: pad.resync,
    key(e) {
      const root = top();
      if (!root) return false;
      if (e.key === 'Escape') { back(); return true; }
      if (e.key === 'Tab') { trap(e, root); return true; }
      const dir = KEY_DIR[e.key];
      const el = document.activeElement;
      if (!dir || e.altKey || e.ctrlKey || e.metaKey) return false;
      if (el instanceof HTMLInputElement && el.type === 'range' && (dir === 'left' || dir === 'right')) return false;
      if (el instanceof HTMLSelectElement) return false;
      move(dir);
      e.preventDefault();
      return true;
    },
  };
}

type PadEvent = Dir | 'ok' | 'back';

function createPadReader(emit: (e: PadEvent) => void): { poll(dt: number): void; resync(): void } {
  let held: PadEvent | null = null, wait = 0, fresh = true;
  const read = (): PadEvent | null => {
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p?.connected) continue;
      const on = (i: number): boolean => p.buttons[i]?.pressed ?? false;
      const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0;
      if (on(0)) return 'ok';
      if (on(1) || on(9)) return 'back'; // B, or Menu, which also opened the pause screen
      if (on(12) || y < -0.6) return 'up';
      if (on(13) || y > 0.6) return 'down';
      if (on(14) || x < -0.6) return 'left';
      if (on(15) || x > 0.6) return 'right';
    }
    return null;
  };
  const poll = (dt: number): void => {
    const now = read();
    if (fresh) { fresh = false; held = now; wait = 0.6; return; }
    if (now !== held) {
      held = now;
      wait = 0.4;
      if (now) emit(now);
      return;
    }
    if (!now || now === 'ok' || now === 'back') return;
    wait -= dt;
    if (wait <= 0) { wait = 0.12; emit(now); }
  };
  return { poll, resync: () => { fresh = true; } };
}
