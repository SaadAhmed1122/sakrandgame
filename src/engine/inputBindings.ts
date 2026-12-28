import { hasBindingStore } from './settings';
import type { SettingsService } from '../core/contracts';

export const ACTIONS = ['moveForward', 'moveBack', 'moveLeft', 'moveRight', 'jump', 'sprint', 'crouch', 'interact', 'enterExit', 'horn', 'lights', 'radioNext', 'camera', 'map', 'phone', 'photo', 'answer', 'nextTrack', 'pause'] as const;
export type InputAction = (typeof ACTIONS)[number];
export type TapAction = 'pause' | 'map' | 'phone' | 'camera' | 'photo' | 'answer' | 'nextTrack';

/** KeyboardEvent.code values, so the layout follows key positions. Jump doubles as the handbrake. */
const DEFAULTS: Readonly<Record<InputAction, string>> = {
  moveForward: 'KeyW', moveBack: 'KeyS', moveLeft: 'KeyA', moveRight: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', crouch: 'KeyC',
  interact: 'KeyE', enterExit: 'KeyF', horn: 'KeyH', lights: 'KeyL', radioNext: 'KeyR', camera: 'KeyV', map: 'KeyM', phone: 'Tab', photo: 'KeyP', answer: 'KeyQ', nextTrack: 'KeyN', pause: 'Escape',
};
/** Extra keys that work unless the player gives them another job. */
const ALTERNATIVES: Readonly<Record<string, InputAction>> = {
  ArrowUp: 'moveForward', ArrowDown: 'moveBack', ArrowLeft: 'moveLeft', ArrowRight: 'moveRight', ShiftRight: 'sprint',
};
const LABELS: Readonly<Record<string, string>> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
  AltLeft: 'Alt', AltRight: 'Alt', Escape: 'Esc', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'",
  BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`',
};
/** Kept by the browser or the system, or fixed to pause. */
const RESERVED = /^(Escape|Meta.*|Control.*|Alt.*|OS.*|F\d+|CapsLock|NumLock|ScrollLock|ContextMenu|PrintScreen|Power|Audio.*|Media.*|Browser.*|Unidentified|)$/;

const isAction = (name: string): name is InputAction => (ACTIONS as readonly string[]).includes(name);

export const keyLabel = (code: string): string => LABELS[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');

/** Key to action map, stored through the settings service. */
export class KeyBindings {
  private codes: Record<InputAction, string> = { ...DEFAULTS };
  private byCode = new Map<string, InputAction>();
  private readonly unsubscribe: () => void;

  constructor(private readonly settings: SettingsService) {
    this.unsubscribe = hasBindingStore(settings) ? settings.onBindingsReset(() => this.load()) : () => undefined;
    this.load();
  }

  action(code: string): InputAction | undefined { return this.byCode.get(code); }

  label(action: string): string { return isAction(action) ? keyLabel(this.codes[action]) : ''; }

  all(): Record<string, string> { return { ...this.codes }; }

  /** When another action already uses the key, the two swap, so nothing is left without a key. */
  rebind(action: string, code: string): boolean {
    if (!isAction(action) || action === 'pause' || RESERVED.test(code)) return false;
    const holder = ACTIONS.find((a) => this.codes[a] === code);
    if (holder === action) return true;
    if (holder) this.codes[holder] = this.codes[action];
    this.codes[action] = code;
    this.index();
    if (hasBindingStore(this.settings)) this.settings.saveBindings(this.codes);
    return true;
  }

  dispose(): void { this.unsubscribe(); }

  private load(): void {
    const next = { ...DEFAULTS };
    const stored = hasBindingStore(this.settings) ? this.settings.loadBindings() : {};
    for (const action of ACTIONS) {
      const code = stored[action];
      if (code !== undefined && action !== 'pause' && !RESERVED.test(code)) next[action] = code;
    }
    // Two actions on one key can only come from damaged storage.
    const valid = new Set(Object.values(next)).size === ACTIONS.length;
    if (!valid) console.warn('Stored key bindings conflict; defaults are used.');
    this.codes = valid ? next : { ...DEFAULTS };
    this.index();
  }

  private index(): void {
    this.byCode = new Map(Object.entries(ALTERNATIVES));
    for (const action of ACTIONS) this.byCode.set(this.codes[action], action);
  }
}
