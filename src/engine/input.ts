import type { BagView, BattleInput, SlotIndex } from '../core/battle';
import { clamp, TICK, type InputFrame, type SettingsService } from '../core/contracts';
import { isActive, KeyBindings, type InputAction, type TapAction } from './inputBindings';
import { GamepadReader, gamepadLabel } from './inputGamepad';
import { PointerLook } from './inputPointer';

export type InputDevice = 'keyboard' | 'gamepad' | 'touch';

/** One-tick presses of the touch interface. Those of the other mode do nothing. */
export type PressAction = 'jump' | 'interact' | 'enterExit' | 'lights' | 'radioNext' | 'crouch' | 'reload' | 'fireMode' | 'heal' | 'slot1' | 'slot2' | 'slot3' | 'slot4' | 'slot5' | 'nextGun';
/** Written by the touch interface. addLook takes CSS pixels of finger travel. */
export interface TouchState {
  moveX: number; moveY: number; steer: number; throttle: number; brake: number;
  handbrake: boolean; horn: boolean; sprint: boolean;
  /** Held, in a battle only. */ fire: boolean; ads: boolean;
  addLook(dx: number, dy: number): void;
  press(action: PressAction): void;
  tap(action: TapAction): void;
}

const MOUSE_RADIANS = 0.0022;
const TOUCH_RADIANS = 0.0055;
const STICK_RADIANS_PER_SECOND = 2.8;
/** Escape can arrive both as a key and as a lost pointer lock. */
const PAUSE_REPEAT_MS = 300;
const TAPS: ReadonlySet<string> = new Set<TapAction>(['pause', 'map', 'phone', 'camera', 'photo', 'answer', 'nextTrack', 'bag', 'comms']);
const SLOTS = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5'] as const;
const isTap = (action: InputAction): action is TapAction => TAPS.has(action);

const isTextField = (t: EventTarget | null): boolean =>
  typeof t === 'object' && t !== null && (('isContentEditable' in t && t.isContentEditable === true) || ('tagName' in t && /^(INPUT|TEXTAREA|SELECT)$/.test(String(t.tagName))));

/**
 * Merges keyboard, mouse, gamepad and touch into one InputFrame per tick.
 * While disabled it reports nothing at all, taps included: menus read their own keys.
 */
export class InputManager {
  readonly touch: TouchState;
  private device: InputDevice;
  private enabled = true;
  private crouching = false;
  private lookX = 0;
  private lookY = 0;
  private zoom = 0;
  private lookScale = 1;
  private battle = false;
  /** What "next gun" starts from. */
  private bag: Pick<BagView, 'slot' | 'guns'> | null = null;
  private lastPause = -Infinity;
  private readonly keysDown = new Map<string, InputAction>();
  private readonly held = new Set<InputAction>();
  /** Presses since the last sample. They also count as held, so a quick tap is never lost. */
  private readonly edges = new Set<InputAction>();
  private readonly listeners = new Map<TapAction, Set<() => void>>();
  private readonly keys: KeyBindings;
  private readonly pad: GamepadReader;
  private readonly pointer: PointerLook;
  private readonly abort = new AbortController();
  private readonly frame: InputFrame = {
    moveX: 0, moveY: 0, throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false, sprint: false,
    crouch: false, jump: false, interact: false, enterExit: false, lights: false, radioNext: false, camYaw: 0,
  };
  private readonly fight: BattleInput = { camPitch: 0, fire: false, ads: false, reload: false, nextMode: false, heal: false, slot: null };

  constructor(target: HTMLElement, private readonly settings: SettingsService) {
    const doc = target.ownerDocument;
    const win = doc.defaultView;
    if (!win) throw new Error('InputManager needs an element in a live document');
    this.keys = new KeyBindings(settings);
    this.pad = new GamepadReader(win.navigator);
    this.touch = this.createTouch();
    this.device = win.matchMedia?.('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'keyboard';
    this.pointer = new PointerLook(target, {
      look: (dx, dy) => this.addLook(dx * MOUSE_RADIANS, dy * MOUSE_RADIANS),
      zoom: (steps) => { this.zoom += steps; },
      used: (kind) => { this.device = kind === 'mouse' ? 'keyboard' : 'touch'; },
      lockLost: () => this.fire('pause'),
      button: (which, down) => { if (down) { this.device = 'keyboard'; this.held.add(which); this.press(which); } else this.held.delete(which); },
    });
    const { signal } = this.abort;
    win.addEventListener('keydown', this.onKeyDown, { signal });
    win.addEventListener('keyup', this.onKeyUp, { signal });
    win.addEventListener('blur', this.clear, { signal });
    doc.addEventListener('visibilitychange', this.clear, { signal });
  }

  get lastDevice(): InputDevice { return this.device; }

  /** Call once per simulation tick. The returned frame is reused by the next call. */
  sample(camYaw: number, camPitch = 0): InputFrame {
    const f = this.frame, t = this.touch, pad = this.pad;
    if (this.enabled) this.pad.poll(this.press);
    if (pad.active) this.device = 'gamepad';
    else if (t.moveX || t.moveY || t.steer || t.throttle || t.brake || t.handbrake || t.horn || t.fire || t.ads) this.device = 'touch';
    this.addLook(pad.look.x * STICK_RADIANS_PER_SECOND * TICK, pad.look.y * STICK_RADIANS_PER_SECOND * TICK);

    const keyX = this.axis('moveRight', 'moveLeft'), keyY = this.axis('moveForward', 'moveBack');
    const x = keyX + pad.move.x + t.moveX, y = keyY - pad.move.y + t.moveY;
    const size = Math.max(1, Math.hypot(x, y));
    f.moveX = x / size;
    f.moveY = y / size;
    // A little exponent on the stick gives fine control near the centre.
    f.steer = clamp(keyX + pad.move.x * Math.abs(pad.move.x) ** 0.4 + t.steer, -1, 1);
    f.throttle = clamp(Math.max(keyY, pad.throttle, t.throttle), 0, 1);
    f.brake = clamp(Math.max(-keyY, pad.brake, t.brake), 0, 1);
    f.handbrake = this.isHeld('jump') || t.handbrake;
    f.horn = this.isHeld('horn') || t.horn;
    f.sprint = this.isHeld('sprint') || t.sprint;
    this.readEdges(f);
    f.camYaw = camYaw;
    f.battle = this.battle ? this.readBattle(camPitch) : undefined;
    this.edges.clear();
    return f;
  }

  /** Turns since the last call, in radians, to add to the camera's yaw (dx, positive left) and pitch (dy, positive up). */
  consumeLook(): { dx: number; dy: number } {
    const look = { dx: this.lookX, dy: this.lookY };
    this.lookX = this.lookY = 0;
    return look;
  }

  /** Wheel notches since the last call, positive to move the camera away. */
  consumeZoom(): number {
    const zoom = this.zoom;
    this.zoom = 0;
    return zoom;
  }

  /** Disabling clears everything held and frees the mouse. */
  setEnabled(on: boolean): void {
    if (on === this.enabled) return;
    this.enabled = on;
    this.pointer.setEnabled(on);
    this.clear();
  }

  /** Switches keys, mouse buttons and gamepad between the story and a battle. */
  setBattle(on: boolean): void {
    if (on === this.battle) return;
    this.battle = this.keys.battle = this.pad.battle = this.pointer.battle = on;
    this.crouching = false; this.lookScale = 1; this.bag = null;
    this.clear();
  }

  /** Below 1 the view turns more slowly: looking through a scope. */
  setLookScale(k: number): void { this.lookScale = k; }

  /** The bag of the player, so that "next gun" skips empty places. Kept, not copied: once per match is enough. */
  useBag(bag: Pick<BagView, 'slot' | 'guns'> | null): void { this.bag = bag; }

  onAction(name: TapAction, fn: () => void): () => void {
    let set = this.listeners.get(name);
    if (!set) this.listeners.set(name, (set = new Set()));
    set.add(fn);
    return () => void set.delete(fn);
  }

  /** What to press for an action on the device in use; empty on touch, where buttons are visible. */
  hint(action: string): string {
    if (this.device === 'touch') return '';
    return this.device === 'gamepad' ? gamepadLabel(action, this.battle) : this.keys.label(action);
  }

  rebind(action: string, code: string): boolean {
    this.clear();
    return this.keys.rebind(action, code);
  }

  bindings(): Record<string, string> { return this.keys.all(); }

  /** Removes every listener. */
  dispose(): void {
    this.clear();
    this.pointer.dispose();
    this.keys.dispose();
    this.listeners.clear();
    this.abort.abort();
  }

  private createTouch(): TouchState {
    return {
      moveX: 0, moveY: 0, steer: 0, throttle: 0, brake: 0, handbrake: false, horn: false, sprint: false, fire: false, ads: false,
      addLook: (dx, dy) => {
        if (!this.enabled) return;
        this.device = 'touch';
        this.addLook(dx * TOUCH_RADIANS, dy * TOUCH_RADIANS);
      },
      press: (action) => { this.device = 'touch'; this.press(action); },
      tap: (action) => { this.device = 'touch'; this.press(action); },
    };
  }

  private readEdges(f: InputFrame): void {
    f.jump = this.edges.has('jump');
    f.interact = this.edges.has('interact');
    f.enterExit = this.edges.has('enterExit');
    f.lights = this.edges.has('lights');
    f.radioNext = this.edges.has('radioNext');
    // Standing up is implied by running, jumping and getting into a vehicle.
    if (this.edges.has('crouch')) this.crouching = !this.crouching;
    else if (f.jump || f.enterExit || f.sprint) this.crouching = false;
    f.crouch = this.crouching;
  }

  private readBattle(camPitch: number): BattleInput {
    const b = this.fight, t = this.touch;
    b.camPitch = camPitch;
    b.fire = this.isHeld('fire') || t.fire;
    b.ads = this.isHeld('ads') || t.ads;
    b.reload = this.edges.has('reload');
    b.nextMode = this.edges.has('fireMode');
    b.heal = this.edges.has('heal');
    b.slot = this.edges.has('nextGun') ? this.nextGun() : null;
    for (let i = 0; i < SLOTS.length; i++) if (this.edges.has(SLOTS[i])) b.slot = i as SlotIndex;
    return b;
  }

  /** The next gun that is there; the bat when there is none. */
  private nextGun(): SlotIndex {
    const from = this.bag?.slot ?? 2;
    for (let i = 1; i <= 3; i++) {
      const slot = ((from > 2 ? 2 : from) + i) % 3 as 0 | 1 | 2;
      if (slot !== from && (!this.bag || this.bag.guns[slot])) return slot;
    }
    return 3;
  }

  /** right and down are the direction of the hand; yaw grows to the left and pitch upwards. */
  private addLook(right: number, down: number): void {
    const { invertY } = this.settings.value, sensitivity = this.settings.value.sensitivity * this.lookScale;
    this.lookX -= right * sensitivity;
    this.lookY -= down * (invertY ? -sensitivity : sensitivity);
  }

  private isHeld(action: InputAction): boolean {
    return this.held.has(action) || this.edges.has(action) || this.pad.held.has(action);
  }

  private axis(positive: InputAction, negative: InputAction): number {
    return (this.isHeld(positive) ? 1 : 0) - (this.isHeld(negative) ? 1 : 0);
  }

  private readonly press = (action: InputAction): void => {
    if (!this.enabled || !isActive(action, this.battle)) return;
    if (isTap(action)) this.fire(action);
    else this.edges.add(action);
  };

  private fire(action: TapAction): void {
    if (action === 'pause') {
      const now = performance.now();
      if (now - this.lastPause < PAUSE_REPEAT_MS) return;
      this.lastPause = now;
    }
    for (const fn of [...(this.listeners.get(action) ?? [])]) fn();
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    // Browser shortcuts stay with the browser. macOS also drops keyup events while Command is held.
    if (e.metaKey || e.ctrlKey || e.altKey) { this.clear(); return; }
    if (!this.enabled || isTextField(e.target)) return;
    const action = this.keys.action(e.code);
    if (!action) return;
    e.preventDefault();
    if (e.repeat || this.keysDown.has(e.code)) return;
    this.device = 'keyboard';
    this.keysDown.set(e.code, action);
    this.held.add(action);
    this.press(action);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    const action = this.keysDown.get(e.code);
    if (!action) return;
    this.keysDown.delete(e.code);
    // W and the up arrow may both be down.
    for (const other of this.keysDown.values()) if (other === action) return;
    this.held.delete(action);
  };

  private readonly clear = (): void => {
    this.keysDown.clear();
    this.held.clear();
    this.edges.clear();
    this.pad.clear();
    this.lookX = this.lookY = this.zoom = 0;
    const t = this.touch;
    t.moveX = t.moveY = t.steer = t.throttle = t.brake = 0;
    t.handbrake = t.horn = t.sprint = t.fire = t.ads = false;
  };
}
