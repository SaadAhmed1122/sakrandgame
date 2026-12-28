import type { Localized } from '../../core/contracts';
import { icon, type IconName } from './icons';
import type { I18n } from './i18n';
import { uiSound } from './sound';

type Child = Node | string | null | undefined | false;
type Attrs = Readonly<Record<string, string | number | boolean | null | undefined>>;

/** Small element builder: h('div.panel.wide', { role: 'group' }, child, 'text'). */
export function h<K extends keyof HTMLElementTagNameMap>(spec: K | `${K}.${string}`, attrs?: Attrs | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag as K);
  if (classes.length) el.className = classes.join(' ');
  if (attrs) {
    for (const [name, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === false) continue;
      el.setAttribute(name, value === true ? '' : String(value));
    }
  }
  append(el, children);
  return el;
}

export function append(el: Element, children: readonly Child[]): void {
  for (const c of children) if (c) el.append(c);
}

/** Localised game text. Falls back to English, which then gets its own language and direction. */
export function locSpan(i18n: I18n, text: Localized, cls = ''): HTMLSpanElement {
  const el = h('span', { class: cls || null });
  setLoc(el, i18n, text);
  return el;
}

export function setLoc(el: HTMLElement, i18n: I18n, text: Localized): void {
  const translated = Boolean(text[i18n.lang]);
  const lang = translated ? i18n.lang : 'en';
  el.textContent = i18n.loc(text);
  el.lang = lang;
  el.dir = lang === 'en' ? 'ltr' : 'rtl';
}

export interface ButtonOptions { icon?: IconName; kind?: 'main' | 'quiet' | 'plank' | 'icon'; label?: string; disabled?: boolean; sound?: 'select' | 'back' | null }

export function button(text: string, onClick: () => void, o: ButtonOptions = {}): HTMLButtonElement {
  const kind = o.kind ?? 'main';
  const el = h('button', { type: 'button', class: `btn btn-${kind}`, 'aria-label': o.label ?? (kind === 'icon' ? text : null), disabled: o.disabled ?? false });
  if (o.icon) el.append(icon(o.icon));
  if (kind !== 'icon') el.append(h('span.btn-text', null, text));
  el.addEventListener('click', () => {
    if (o.sound !== null) uiSound(o.sound ?? 'select');
    onClick();
  });
  return el;
}

/** Text node writer that skips unchanged values, for per-frame HUD updates. */
export function textCell(el: HTMLElement): (value: string) => void {
  let last: string | null = null;
  return (value) => {
    if (value === last) return;
    last = value;
    el.textContent = value;
  };
}

export function toggleCell(el: Element, cls: string): (on: boolean) => void {
  let last: boolean | null = null;
  return (on) => {
    if (on === last) return;
    last = on;
    el.classList.toggle(cls, on);
  };
}

/** Writes a CSS custom property only when it changes by at least `step`. */
export function varCell(el: HTMLElement, name: string, step = 0.01): (value: number) => void {
  let last = NaN;
  return (value) => {
    const v = Math.round(value / step) * step;
    if (v === last) return;
    last = v;
    el.style.setProperty(name, v.toFixed(3));
  };
}

export const ratio = (value: number): number => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);

export function clockText(minutes: number): string {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function timerText(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
