import type { StringKey } from '../core/i18n';
import type { UiContext } from '../core/types';
import { h } from '../core/dom';
import { icon, type IconName } from '../core/icons';

export type Hold = (on: boolean) => void;
interface Entry { id: number | null; set: Hold; x: number; y: number }

/** Buttons for thumbs. Every finger is tracked by its own pointer id; cancelled touches let go. */
export class Presses {
  private readonly held = new Map<HTMLElement, Entry>();
  constructor(private readonly ctx: UiContext) {}

  private make(label: StringKey, name: IconName, cls: string): HTMLButtonElement {
    const el = h('button', { type: 'button', class: `tbtn t-${cls}`, 'aria-label': this.ctx.i18n.t(label), tabindex: -1 }, icon(name));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return el;
  }

  /** Acts on press, not release: a phone game cannot wait for the finger to lift. */
  tap(label: StringKey, name: IconName, cls: string, go: () => void): HTMLButtonElement {
    const el = this.make(label, name, cls);
    this.onTap(el, go);
    return el;
  }

  /** The same for a button that exists already. */
  onTap(el: HTMLElement, go: () => void): void {
    this.track(el, (on) => { if (on) go(); });
    // Screen readers and switch access send a click without a pointer.
    el.addEventListener('click', (e) => { if (e.detail === 0) go(); });
  }

  /** `look`: the finger that holds the button also turns the view. */
  hold(label: StringKey, name: IconName, cls: string, set: Hold, look = false): HTMLButtonElement {
    const el = this.make(label, name, cls);
    this.track(el, set, look);
    return el;
  }

  private track(el: HTMLElement, set: Hold, look = false): void {
    const entry: Entry = { id: null, set, x: 0, y: 0 };
    this.held.set(el, entry);
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (entry.id !== null) return;
      entry.id = e.pointerId; entry.x = e.clientX; entry.y = e.clientY;
      el.setPointerCapture(e.pointerId);
      el.classList.add('down');
      navigator.vibrate?.(8);
      set(true);
    });
    if (look) el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== entry.id) return;
      this.ctx.input.touch.addLook(e.clientX - entry.x, e.clientY - entry.y);
      entry.x = e.clientX; entry.y = e.clientY;
    });
    const end = (e: PointerEvent): void => { if (e.pointerId === entry.id) this.letGo(el); };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(type, end);
  }

  private letGo(el: HTMLElement): void {
    const entry = this.held.get(el);
    if (!entry || entry.id === null) return;
    entry.id = null;
    el.classList.remove('down');
    entry.set(false);
  }

  release(): void { for (const el of this.held.keys()) this.letGo(el); }
}

/** The free part of the screen: a stick under one thumb, looking around under the other. */
export function lookZones(ctx: UiContext, el: HTMLElement, stick: { readonly active: boolean; down(id: number, x: number, y: number): void; move(id: number, x: number, y: number): boolean; up(id: number): boolean }, canWalk: () => boolean): { clear(): void } {
  const looks = new Map<number, { x: number; y: number }>();
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    const x = e.clientX / window.innerWidth, side = ctx.settings.value.leftHanded ? x > 0.58 : x < 0.42;
    if (side && canWalk() && !stick.active) stick.down(e.pointerId, e.clientX, e.clientY);
    else looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  el.addEventListener('pointermove', (e) => {
    if (stick.move(e.pointerId, e.clientX, e.clientY)) return;
    const last = looks.get(e.pointerId);
    if (!last) return;
    ctx.input.touch.addLook(e.clientX - last.x, e.clientY - last.y);
    last.x = e.clientX; last.y = e.clientY;
  });
  const end = (e: PointerEvent): void => { if (!stick.up(e.pointerId)) looks.delete(e.pointerId); };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(type, end);
  return { clear: () => looks.clear() };
}
