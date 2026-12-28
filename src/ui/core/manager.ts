import type { Screen } from './types';
import { createNav, focusables, type Nav } from './nav';
import { uiSound } from './sound';

interface Entry { screen: Screen; id: string; returnTo: Element | null }

/** A stack of full-screen dialogs. Only the top one can be focused or clicked. */
export class ScreenManager {
  readonly nav: Nav;
  private readonly stack: Entry[] = [];
  /** performance.now() of the last open or close, so one key press cannot close and reopen a screen. */
  changedAt = -1e9;

  constructor(private readonly host: HTMLElement, private readonly onRootBack: () => void, private readonly onChange: () => void) {
    this.nav = createNav(() => this.top?.screen.el ?? null, () => this.back());
  }

  private get top(): Entry | undefined { return this.stack[this.stack.length - 1]; }
  get depth(): number { return this.stack.length; }
  get current(): string | null { return this.top?.id ?? null; }
  has(id: string): boolean { return this.stack.some((e) => e.id === id); }

  open(id: string, screen: Screen): void {
    const under = this.top;
    if (!under) this.nav.padResync();
    if (under) { under.screen.el.inert = true; under.screen.el.classList.add('is-under'); }
    this.stack.push({ id, screen, returnTo: document.activeElement });
    this.host.append(screen.el);
    this.changed();
    this.focusFirst(screen.el);
  }

  /** Replace everything with one screen, or with nothing. */
  reset(id?: string, screen?: Screen): void {
    while (this.stack.length) this.pop(false);
    if (id && screen) this.open(id, screen); else this.changed();
  }

  /** Swap the top screen, for example after a language change. */
  swap(screen: Screen): void {
    const entry = this.top;
    if (!entry) return;
    entry.screen.dispose?.();
    entry.screen.el.replaceWith(screen.el);
    entry.screen = screen;
    this.focusFirst(screen.el);
  }

  close(): void {
    const closed = this.pop(true);
    if (closed) this.changed();
  }

  back(): void {
    const entry = this.top;
    if (!entry || entry.screen.onBack?.()) return;
    uiSound('back');
    if (this.stack.length > 1) this.close(); else this.onRootBack();
  }

  update(dt: number): void {
    if (!this.top) return;
    this.nav.pad(dt);
    this.top?.screen.update?.(dt);
  }

  private pop(restore: boolean): boolean {
    const entry = this.stack.pop();
    if (!entry) return false;
    entry.screen.dispose?.();
    entry.screen.el.remove();
    const under = this.top;
    if (under) { under.screen.el.inert = false; under.screen.el.classList.remove('is-under'); }
    if (restore && entry.returnTo instanceof HTMLElement && entry.returnTo.isConnected) entry.returnTo.focus();
    return true;
  }

  private focusFirst(el: HTMLElement): void {
    const wanted = el.querySelector<HTMLElement>('[data-autofocus]') ?? focusables(el)[0] ?? el;
    if (wanted === el) el.tabIndex = -1;
    wanted.focus({ preventScroll: true });
  }

  private changed(): void {
    this.changedAt = performance.now();
    this.onChange();
  }
}
