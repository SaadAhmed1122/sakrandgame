import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBus } from '../../src/core/bus';
import type { GameEvents } from '../../src/core/contracts';
import { InputManager } from '../../src/engine/input';
import { createSettings, type EngineSettings } from '../../src/engine/settings';
import { MemoryStorage } from './helpers';

/** Just enough of a page: events, pointer lock and gamepads. */
function fakePage() {
  const pads: (Gamepad | null)[] = [null];
  const win = Object.assign(new EventTarget(), { navigator: { getGamepads: () => pads }, matchMedia: () => ({ matches: false }) });
  const doc = Object.assign(new EventTarget(), {
    defaultView: win, pointerLockElement: null as unknown,
    exitPointerLock(): void { doc.pointerLockElement = null; doc.dispatchEvent(new Event('pointerlockchange')); },
  });
  const target = Object.assign(new EventTarget(), {
    ownerDocument: doc, allowLock: true,
    requestPointerLock() {
      if (!this.allowLock) return Promise.reject(new Error('refused'));
      doc.pointerLockElement = this;
      doc.dispatchEvent(new Event('pointerlockchange'));
      return Promise.resolve();
    },
  });
  return { win, doc, target, pads };
}
const event = (type: string, props: object): Event => Object.assign(new Event(type, { cancelable: true }), props);

let page: ReturnType<typeof fakePage>;
let storage: MemoryStorage;
let settings: EngineSettings;
let input: InputManager;
const key = (type: 'keydown' | 'keyup', code: string, more: object = {}): Event => {
  const e = event(type, { code, ...more });
  page.win.dispatchEvent(e);
  return e;
};
const pointer = (type: string, props: object): void => void (type === 'pointerdown' ? page.target : page.doc).dispatchEvent(event(type, { pointerType: 'mouse', pointerId: 1, ...props }));
const setPad = (axes: number[], down: Record<number, number> = {}): void => {
  page.pads[0] = { connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: (down[i] ?? 0) > 0.5, touched: false, value: down[i] ?? 0 })) } as unknown as Gamepad;
};

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  page = fakePage();
  storage = new MemoryStorage();
  settings = createSettings(storage, createBus<GameEvents>());
  input = new InputManager(page.target as unknown as HTMLElement, settings);
});
afterEach(() => { input.dispose(); vi.restoreAllMocks(); });

describe('keyboard', () => {
  it('maps movement, driving and held keys', () => {
    key('keydown', 'KeyW'); key('keydown', 'ArrowRight'); key('keydown', 'Space'); key('keydown', 'ShiftRight'); key('keydown', 'KeyH');
    const f = input.sample(1.5);
    expect(f.moveX).toBeCloseTo(Math.SQRT1_2); expect(f.moveY).toBeCloseTo(Math.SQRT1_2);
    expect(f).toMatchObject({ steer: 1, throttle: 1, brake: 0, handbrake: true, jump: true, sprint: true, horn: true, camYaw: 1.5 });
    expect(input.sample(0)).toMatchObject({ jump: false, handbrake: true });
    key('keyup', 'KeyW'); key('keydown', 'KeyA'); key('keydown', 'KeyS');
    expect(input.sample(0)).toMatchObject({ steer: 0, throttle: 0, brake: 1 });
  });

  it('gives an edge exactly once, even for a tap between ticks, and ignores auto-repeat', () => {
    key('keydown', 'KeyE'); key('keydown', 'KeyE', { repeat: true }); key('keyup', 'KeyE');
    expect(input.sample(0).interact).toBe(true);
    expect(input.sample(0).interact).toBe(false);
  });

  it('keeps moving while one of two keys for the action is still down', () => {
    key('keydown', 'KeyW'); key('keydown', 'ArrowUp'); key('keyup', 'KeyW');
    expect(input.sample(0).moveY).toBe(1);
    key('keyup', 'ArrowUp');
    expect(input.sample(0).moveY).toBe(0);
  });

  it('toggles crouch and stands up to sprint', () => {
    key('keydown', 'KeyC'); key('keyup', 'KeyC');
    expect(input.sample(0).crouch).toBe(true);
    expect(input.sample(0).crouch).toBe(true);
    key('keydown', 'ShiftLeft');
    expect(input.sample(0).crouch).toBe(false);
  });

  it.each(['blur', 'visibilitychange'])('releases everything on %s', (type) => {
    key('keydown', 'KeyW'); key('keydown', 'KeyE');
    input.touch.throttle = 1;
    (type === 'blur' ? page.win : page.doc).dispatchEvent(new Event(type));
    expect(input.sample(0)).toMatchObject({ moveY: 0, throttle: 0, interact: false });
  });

  it('leaves text fields, unknown keys and browser shortcuts alone', () => {
    expect(key('keydown', 'KeyZ').defaultPrevented).toBe(false);
    expect(key('keydown', 'KeyR', { metaKey: true }).defaultPrevented).toBe(false);
    expect(key('keydown', 'Tab').defaultPrevented).toBe(true);
    const typed = event('keydown', { code: 'KeyW' });
    Object.defineProperty(typed, 'target', { value: { tagName: 'INPUT' } });
    page.win.dispatchEvent(typed);
    expect(input.sample(0).moveY).toBe(0);
  });

  it('runs actions, and nothing at all while disabled', () => {
    const map = vi.fn(), off = input.onAction('map', map);
    key('keydown', 'KeyM'); key('keyup', 'KeyM');
    expect(map).toHaveBeenCalledTimes(1);
    input.setEnabled(false);
    expect(key('keydown', 'Tab').defaultPrevented).toBe(false);
    key('keydown', 'KeyM'); key('keydown', 'KeyW');
    input.setEnabled(true);
    expect(input.sample(0).moveY).toBe(0);
    off();
    key('keyup', 'KeyM'); key('keydown', 'KeyM');
    expect(map).toHaveBeenCalledTimes(1);
  });
});

describe('rebinding', () => {
  it('stores a new key, swaps conflicts and refuses reserved keys', () => {
    expect(input.rebind('horn', 'KeyG')).toBe(true);
    expect(input.rebind('interact', 'KeyF')).toBe(true);
    expect(input.bindings()).toMatchObject({ horn: 'KeyG', interact: 'KeyF', enterExit: 'KeyE' });
    expect(input.hint('interact')).toBe('F');
    for (const [action, code] of [['horn', 'Escape'], ['horn', 'F5'], ['pause', 'KeyO'], ['fly', 'KeyO'], ['horn', '']]) expect(input.rebind(action, code)).toBe(false);
    const again = new InputManager(page.target as unknown as HTMLElement, createSettings(storage, createBus<GameEvents>()));
    expect(again.bindings()).toEqual(input.bindings());
    again.dispose();
    settings.reset();
    expect(input.bindings()).toMatchObject({ horn: 'KeyH', interact: 'KeyE' });
  });

  it('ignores damaged stored bindings', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    storage.setItem('sakrand.bindings', JSON.stringify({ horn: 'KeyW', map: 4 }));
    const again = new InputManager(page.target as unknown as HTMLElement, createSettings(storage, createBus<GameEvents>()));
    expect(again.bindings()).toMatchObject({ horn: 'KeyH', moveForward: 'KeyW', map: 'KeyM' });
    again.dispose();
  });
});

describe('mouse', () => {
  it('turns the camera right (yaw falls) and down while locked, scales with sensitivity and inverts', () => {
    pointer('pointerdown', { clientX: 0, clientY: 0 });
    pointer('pointermove', { movementX: 100, movementY: 50 });
    const first = input.consumeLook();
    expect(first.dx).toBeCloseTo(-0.22); expect(first.dy).toBeCloseTo(-0.11);
    expect(input.consumeLook()).toEqual({ dx: 0, dy: 0 });
    settings.set('sensitivity', 2); settings.set('invertY', true);
    pointer('pointermove', { movementX: 100, movementY: 50 });
    const second = input.consumeLook();
    expect(second.dx).toBeCloseTo(-0.44); expect(second.dy).toBeCloseTo(0.22);
  });

  it('falls back to dragging when the lock is refused', async () => {
    page.target.allowLock = false;
    pointer('pointermove', { clientX: 5, clientY: 5 });
    pointer('pointerdown', { clientX: 10, clientY: 10 });
    await Promise.resolve();
    pointer('pointermove', { clientX: 60, clientY: 10 });
    expect(input.consumeLook().dx).toBeCloseTo(-0.11);
    pointer('pointerup', {});
    pointer('pointermove', { clientX: 200, clientY: 10 });
    expect(input.consumeLook().dx).toBe(0);
  });

  it('pauses once when the browser takes the lock, but not when the game releases it', () => {
    const pause = vi.fn();
    input.onAction('pause', pause);
    pointer('pointerdown', { clientX: 0, clientY: 0 });
    page.doc.exitPointerLock();
    key('keydown', 'Escape');
    expect(pause).toHaveBeenCalledTimes(1);
    pointer('pointerdown', { clientX: 0, clientY: 0 });
    input.setEnabled(false);
    expect(page.doc.pointerLockElement).toBeNull();
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('reports wheel zoom once', () => {
    page.target.dispatchEvent(event('wheel', { deltaY: 100, deltaMode: 0 }));
    expect(input.consumeZoom()).toBe(1);
    expect(input.consumeZoom()).toBe(0);
  });
});

describe('gamepad and touch', () => {
  it('reads sticks with a dead zone, triggers and buttons', () => {
    setPad([0.1, 0.05, 0, 0]);
    expect(input.sample(0)).toMatchObject({ steer: 0, moveX: 0, moveY: 0 });
    setPad([1, 0, 1, 0], { 7: 0.8, 2: 1 });
    const f = input.sample(0);
    expect(f.steer).toBeCloseTo(1); expect(f.throttle).toBeCloseTo(0.8); expect(f.interact).toBe(true);
    expect(input.consumeLook().dx).toBeLessThan(0);
    expect(input.sample(0).interact).toBe(false);
    expect(input.lastDevice).toBe('gamepad');
    expect(input.hint('interact')).toBe('X');
    setPad([0, -1, 0, 0]);
    expect(input.sample(0).moveY).toBeCloseTo(1);
  });

  it('does not fire a button that was held while input was disabled', () => {
    input.setEnabled(false);
    setPad([0, 0, 0, 0], { 0: 1 });
    input.setEnabled(true);
    expect(input.sample(0).jump).toBe(false);
    setPad([0, 0, 0, 0]);
    input.sample(0);
    setPad([0, 0, 0, 0], { 0: 1 });
    expect(input.sample(0).jump).toBe(true);
  });

  it('merges the touch state and hides hints', () => {
    Object.assign(input.touch, { steer: -1, throttle: 1, moveY: 0.5 });
    input.touch.press('enterExit');
    input.touch.addLook(100, 0);
    expect(input.sample(0)).toMatchObject({ steer: -1, throttle: 1, moveY: 0.5, enterExit: true });
    expect(input.consumeLook().dx).toBeCloseTo(-0.55);
    expect(input.lastDevice).toBe('touch');
    expect(input.hint('interact')).toBe('');
    const camera = vi.fn();
    input.onAction('camera', camera);
    input.touch.tap('camera');
    expect(camera).toHaveBeenCalledTimes(1);
  });

  it('dispose removes every listener', () => {
    const map = vi.fn();
    input.onAction('map', map);
    input.dispose();
    key('keydown', 'KeyM'); key('keydown', 'KeyW');
    expect(map).not.toHaveBeenCalled();
    expect(input.sample(0).moveY).toBe(0);
  });
});

describe('battle', () => {
  const mouse = (type: 'mousedown' | 'mouseup', button: number): void => void (type === 'mousedown' ? page.target : page.doc).dispatchEvent(event(type, { button }));
  const press = (code: string): void => { key('keydown', code); key('keyup', code); };
  const lock = (): void => { pointer('pointerdown', { clientX: 0, clientY: 0 }); mouse('mousedown', 0); mouse('mouseup', 0); input.sample(0); };

  it('gives keys another meaning only while it lasts', () => {
    const calls: string[] = [];
    for (const a of ['phone', 'bag', 'comms', 'photo', 'answer', 'nextTrack', 'map'] as const) input.onAction(a, () => calls.push(a));
    press('Tab'); press('KeyT'); press('KeyR');
    expect(input.sample(0)).toMatchObject({ radioNext: true, battle: undefined });
    expect(key('keydown', 'Digit1').defaultPrevented).toBe(false);
    input.setBattle(true);
    for (const code of ['Tab', 'KeyI', 'KeyT', 'KeyP', 'KeyQ', 'KeyN', 'KeyM', 'KeyR', 'KeyH', 'KeyB', 'KeyL', 'KeyF', 'Digit4']) press(code);
    expect(calls).toEqual(['phone', 'bag', 'bag', 'comms', 'map']);
    const f = input.sample(1, -0.3);
    expect(f).toMatchObject({ radioNext: false, horn: false, lights: false, enterExit: false, camYaw: 1 });
    expect(f.battle).toEqual({ camPitch: -0.3, fire: false, ads: false, reload: true, nextMode: true, heal: true, slot: 3 });
    expect(input.sample(0).battle).toMatchObject({ reload: false, nextMode: false, heal: false, slot: null });
    input.setBattle(false); press('KeyH');
    expect(input.sample(0)).toMatchObject({ horn: true, battle: undefined });
  });

  it('fires with the left and aims with the right mouse button, both at once, but not with the click that catches the pointer', () => {
    input.setBattle(true);
    pointer('pointerdown', { clientX: 0, clientY: 0 }); mouse('mousedown', 0);
    expect(input.sample(0).battle!.fire).toBe(false);
    mouse('mouseup', 0); mouse('mousedown', 2); mouse('mousedown', 0);
    expect(input.sample(0).battle).toMatchObject({ fire: true, ads: true }); expect(input.sample(0).battle!.fire).toBe(true);
    mouse('mouseup', 0); expect(input.sample(0).battle).toMatchObject({ fire: false, ads: true });
    mouse('mousedown', 0); mouse('mouseup', 0); expect(input.sample(0).battle!.fire).toBe(true); expect(input.sample(0).battle!.fire).toBe(false);
    const menu = event('contextmenu', {}); page.target.dispatchEvent(menu); expect(menu.defaultPrevented).toBe(true);
    page.doc.exitPointerLock(); expect(input.sample(0).battle!.ads).toBe(false);
  });

  it('leaves the mouse buttons and the context menu alone in the story', () => {
    lock(); mouse('mousedown', 0); mouse('mousedown', 2);
    expect(input.sample(0).battle).toBeUndefined();
    const menu = event('contextmenu', {}); page.target.dispatchEvent(menu); expect(menu.defaultPrevented).toBe(false);
  });

  it('reads triggers and buttons of a gamepad, and skips empty places for the next gun', () => {
    input.setBattle(true); setPad([0, 0, 0, 0]); input.sample(0);
    setPad([0, 0, 0, 0], { 7: 0.8, 6: 0.6, 2: 1, 12: 1 });
    const f = input.sample(0);
    expect(f.interact).toBe(true); expect(f.battle).toMatchObject({ fire: true, ads: true, reload: true, heal: true });
    expect(input.hint('reload')).toBe('X'); expect(input.hint('bag')).toBe('D-pad left');
    const gun = { id: 'pistol', mag: 1, mode: 'single', scope: null, muzzle: false, magazine: false } as const;
    input.useBag({ slot: 0, guns: [gun, null, gun] }); setPad([0, 0, 0, 0]); input.sample(0); setPad([0, 0, 0, 0], { 3: 1 });
    expect(input.sample(0).battle!.slot).toBe(2);
  });

  it('merges touch, ignores presses of the story, and slows the view behind a scope', () => {
    input.setBattle(true);
    Object.assign(input.touch, { fire: true, ads: true }); input.touch.press('reload'); input.touch.press('slot2'); input.touch.press('lights');
    const bag = vi.fn(); input.onAction('bag', bag); input.touch.tap('bag'); expect(bag).toHaveBeenCalledTimes(1);
    expect(input.sample(0)).toMatchObject({ lights: false, battle: { fire: true, ads: true, reload: true, slot: 1 } });
    input.setLookScale(0.25); input.touch.addLook(100, 0); expect(input.consumeLook().dx).toBeCloseTo(-0.1375);
    input.setBattle(false); expect(input.touch.fire).toBe(false); input.touch.addLook(100, 0); expect(input.consumeLook().dx).toBeCloseTo(-0.55);
  });

  it('keeps every key unique in both modes after rebinding, also over a restart', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const clash = (): boolean => {
      const b = input.bindings(), story = ['enterExit', 'horn', 'lights', 'radioNext', 'phone', 'photo', 'answer', 'nextTrack'], fight = ['reload', 'fireMode', 'heal', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'bag', 'comms'];
      return [story, fight].some((not) => { const codes = Object.keys(b).filter((a) => !not.includes(a)).map((a) => b[a]); return new Set(codes).size !== codes.length; });
    };
    expect(input.rebind('reload', 'KeyE')).toBe(true);
    expect(input.bindings()).toMatchObject({ reload: 'KeyE', interact: 'KeyR', radioNext: 'KeyE' }); expect(clash()).toBe(false);
    const names = Object.keys(input.bindings()).filter((a) => a !== 'pause'), codes = ['KeyR', 'KeyH', 'Tab', 'KeyE', 'Digit1', 'KeyZ', 'KeyB', 'KeyF'];
    for (let i = 0; i < 300; i++) { input.rebind(names[(i * 7) % names.length]!, codes[(i * 5 + (i >> 3)) % codes.length]!); expect(clash(), `step ${i}`).toBe(false); }
    const again = new InputManager(page.target as unknown as HTMLElement, createSettings(storage, createBus<GameEvents>()));
    expect(again.bindings()).toEqual(input.bindings()); expect(warn).not.toHaveBeenCalled(); again.dispose();
  });

  it('keeps keys that were chosen before there were battles', () => {
    storage.setItem('sakrand.bindings', JSON.stringify({ interact: 'KeyR', radioNext: 'KeyE' }));
    const again = new InputManager(page.target as unknown as HTMLElement, createSettings(storage, createBus<GameEvents>()));
    expect(again.bindings()).toMatchObject({ interact: 'KeyR', radioNext: 'KeyE', reload: 'KeyE' });
    again.dispose();
  });
});
