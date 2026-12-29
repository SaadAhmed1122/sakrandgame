import { hasBindingStore } from './settings';
import type { SettingsService } from '../core/contracts';

/** Keys with the same meaning in the story and in a battle. */
const SHARED = ['moveForward', 'moveBack', 'moveLeft', 'moveRight', 'jump', 'sprint', 'crouch', 'interact', 'camera', 'map', 'pause'] as const;
const STORY = ['enterExit', 'horn', 'lights', 'radioNext', 'phone', 'photo', 'answer', 'nextTrack'] as const;
const BATTLE = ['reload', 'fireMode', 'heal', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'bag', 'comms'] as const;
export const ACTIONS = [...SHARED, ...STORY, ...BATTLE] as const;
/** Actions with a key that the player can change. */
export type KeyAction = (typeof ACTIONS)[number];
/** Everything that can be pressed. The last three have no key: mouse buttons, triggers and touch buttons. */
export type InputAction = KeyAction | 'fire' | 'ads' | 'nextGun';
export type TapAction = 'pause' | 'map' | 'phone' | 'camera' | 'photo' | 'answer' | 'nextTrack' | 'bag' | 'comms';

/** KeyboardEvent.code values, so the layout follows key positions. Jump doubles as the handbrake. */
const DEFAULTS: Readonly<Record<KeyAction, string>> = {
  moveForward: 'KeyW', moveBack: 'KeyS', moveLeft: 'KeyA', moveRight: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', crouch: 'KeyC',
  interact: 'KeyE', enterExit: 'KeyF', horn: 'KeyH', lights: 'KeyL', radioNext: 'KeyR', camera: 'KeyV', map: 'KeyM', phone: 'Tab', photo: 'KeyP', answer: 'KeyQ', nextTrack: 'KeyN', pause: 'Escape',
  reload: 'KeyR', fireMode: 'KeyB', heal: 'KeyH', slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4', slot5: 'Digit5', bag: 'Tab', comms: 'KeyT',
};
const IN_STORY: ReadonlySet<InputAction> = new Set<InputAction>([...SHARED, ...STORY]);
const IN_BATTLE: ReadonlySet<InputAction> = new Set<InputAction>([...SHARED, ...BATTLE, 'fire', 'ads', 'nextGun']);
/** Does this action exist in the story, or in a battle? */
export const isActive = (action: InputAction, battle: boolean): boolean => (battle ? IN_BATTLE : IN_STORY).has(action);
/** Extra keys that work unless the player gives them another job. */
const ALTERNATIVES: Readonly<Record<string, KeyAction>> = {
  ArrowUp: 'moveForward', ArrowDown: 'moveBack', ArrowLeft: 'moveLeft', ArrowRight: 'moveRight', ShiftRight: 'sprint', KeyI: 'bag',
};
const LABELS: Readonly<Record<string, string>> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
  AltLeft: 'Alt', AltRight: 'Alt', Escape: 'Esc', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'",
  BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`',
};
/** Kept by the browser or the system, or fixed to pause. */
const RESERVED = /^(Escape|Meta.*|Control.*|Alt.*|OS.*|F\d+|CapsLock|NumLock|ScrollLock|ContextMenu|PrintScreen|Power|Audio.*|Media.*|Browser.*|Unidentified|)$/;

const isAction = (name: string): name is KeyAction => (ACTIONS as readonly string[]).includes(name);

export const keyLabel = (code: string): string => LABELS[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');

/** Key to action map, stored through the settings service. The story and a battle may use the same key for different things. */
export class KeyBindings {
  private codes: Record<KeyAction, string> = { ...DEFAULTS };
  private readonly byCode = { story: new Map<string, KeyAction>(), battle: new Map<string, KeyAction>() };
  private readonly unsubscribe: () => void;
  battle = false;

  constructor(private readonly settings: SettingsService) {
    this.unsubscribe = hasBindingStore(settings) ? settings.onBindingsReset(() => this.load()) : () => undefined;
    this.load();
  }

  action(code: string): KeyAction | undefined { return this.byCode[this.battle ? 'battle' : 'story'].get(code); }

  label(action: string): string { return isAction(action) ? keyLabel(this.codes[action]) : ''; }

  all(): Record<string, string> { return { ...this.codes }; }

  /** When another action already uses the key, the two swap, so nothing is left without a key. */
  rebind(action: string, code: string): boolean {
    if (!isAction(action) || action === 'pause' || RESERVED.test(code)) return false;
    const old = this.codes[action];
    if (old === code) return true;
    for (const battle of [false, true]) {
      if (!isActive(action, battle)) continue;
      const holder = this.holder(code, battle, action);
      if (!holder) continue;
      // A shared key that moves may meet a key of the other mode, which then takes the free one.
      const other = isActive(action, !battle) || !isActive(holder, !battle) ? undefined : this.holder(old, !battle, holder);
      this.codes[holder] = old;
      if (other) this.codes[other] = code;
    }
    this.codes[action] = code;
    this.index();
    if (hasBindingStore(this.settings)) this.settings.saveBindings(this.codes);
    return true;
  }

  dispose(): void { this.unsubscribe(); }

  private holder(code: string, battle: boolean, except: KeyAction): KeyAction | undefined {
    return ACTIONS.find((a) => a !== except && isActive(a, battle) && this.codes[a] === code);
  }

  private load(): void {
    const next = { ...DEFAULTS };
    const stored = hasBindingStore(this.settings) ? this.settings.loadBindings() : {};
    for (const action of ACTIONS) {
      const code = stored[action];
      if (code !== undefined && action !== 'pause' && !RESERVED.test(code)) next[action] = code;
    }
    makeRoom(next);
    // Two actions on one key can only come from damaged storage.
    const valid = unique(next, false) && unique(next, true);
    if (!valid) console.warn('Stored key bindings conflict; defaults are used.');
    this.codes = valid ? next : { ...DEFAULTS };
    this.index();
  }

  private index(): void {
    for (const mode of ['story', 'battle'] as const) {
      const map = this.byCode[mode];
      map.clear();
      for (const [code, action] of Object.entries(ALTERNATIVES)) if (isActive(action, mode === 'battle')) map.set(code, action);
      for (const action of ACTIONS) if (isActive(action, mode === 'battle')) map.set(this.codes[action], action);
    }
  }
}

function unique(codes: Readonly<Record<KeyAction, string>>, battle: boolean): boolean {
  const used = ACTIONS.filter((a) => isActive(a, battle)).map((a) => codes[a]);
  return new Set(used).size === used.length;
}

/** Keys chosen before there were battles may sit on a new default. The new action then takes a key that is free. */
function makeRoom(codes: Record<KeyAction, string>): void {
  for (const action of BATTLE) {
    const taken = new Set([...SHARED, ...BATTLE].filter((a) => a !== action).map((a) => codes[a]));
    if (!taken.has(codes[action])) continue;
    const free = [...SHARED, ...BATTLE].map((a) => DEFAULTS[a]).find((c) => !taken.has(c));
    if (free) codes[action] = free;
  }
}
