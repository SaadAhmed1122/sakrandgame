import type { SimView } from '../../core/contracts';
import type { UiContext } from '../core/types';
import type { StringKey } from '../core/i18n';
import { h, toggleCell } from '../core/dom';
import { icon, type IconName } from '../core/icons';
import { SteerWheel, TiltSteer } from './steering';
import { Stick } from './stick';

type Hold = (on: boolean) => void;

/** On-screen controls. Every finger is tracked by its own pointer id; cancelled touches let go. */
export class TouchControls {
  readonly el = h('div.touch', { hidden: true });
  private readonly stick: Stick;
  private readonly wheel: SteerWheel;
  private readonly tilt = new TiltSteer();
  private readonly holds = new Map<HTMLElement, { id: number | null; set: Hold }>();
  private readonly looks = new Map<number, { x: number; y: number }>();
  private readonly foot: HTMLElement;
  private readonly drive: HTMLElement;
  private readonly steerButtons: HTMLElement;
  private readonly interact: HTMLElement;
  private readonly enter: HTMLElement;
  private readonly showInteract: (on: boolean) => void;
  private readonly showEnter: (on: boolean) => void;
  private steerLeft = false; private steerRight = false;
  private driving = false;
  private readonly onBlur = (): void => this.release();

  constructor(private readonly ctx: UiContext) {
    const s = ctx.input.touch;
    this.stick = new Stick(s);
    this.wheel = new SteerWheel(s);
    this.interact = this.tap('act.interact', 'hand', 'use', () => s.press('interact'));
    this.enter = this.tap('act.enter_exit', 'door', 'enter', () => s.press('enterExit'));
    this.showInteract = toggleCell(this.interact, 'off');
    this.showEnter = toggleCell(this.enter, 'off');
    this.foot = h('div.pad.foot', null, this.hold('act.sprint', 'sprint', 'sprint', (on) => { s.sprint = on; }), this.tap('act.jump', 'jump', 'jump', () => s.press('jump')), this.tap('act.crouch', 'crouch', 'crouch', () => s.press('crouch')));
    this.drive = h('div.pad.drive', { hidden: true },
      this.hold('act.throttle', 'up', 'gas', (on) => { s.throttle = on ? 1 : 0; }), this.hold('act.brake', 'down', 'brake', (on) => { s.brake = on ? 1 : 0; }),
      this.hold('act.handbrake', 'handbrake', 'handbrake', (on) => { s.handbrake = on; }), this.hold('act.horn', 'horn', 'horn', (on) => { s.horn = on; }),
      this.tap('act.headlights', 'lights', 'lamps', () => s.press('lights')), this.tap('act.radio_next', 'radio', 'tuner', () => s.press('radioNext')));
    this.steerButtons = h('div.steer', { hidden: true }, this.hold('act.move_left', 'left', 'steer-left', (on) => { this.steerLeft = on; }), this.hold('act.move_right', 'right', 'steer-right', (on) => { this.steerRight = on; }));
    const menu = h('div.touch-menu', null, this.tap('act.camera_mode', 'view', 'm-view', () => s.tap('camera')), this.tap('act.photo_mode', 'camera', 'm-photo', () => s.tap('photo')), this.tap('act.phone', 'phone', 'm-phone', () => s.tap('phone')), this.tap('act.pause', 'pause', 'm-pause', () => s.tap('pause')));
    this.el.append(this.stick.el, h('div.touch-left', null, this.steerButtons, this.wheel.el), h('div.touch-right', null, h('div.context', null, this.interact, this.enter), this.foot, this.drive), menu);
    this.zones();
    window.addEventListener('blur', this.onBlur);
  }

  private make(label: StringKey, name: IconName, cls: string): HTMLButtonElement {
    const el = h('button', { type: 'button', class: `tbtn t-${cls}`, 'aria-label': this.ctx.i18n.t(label), tabindex: -1 }, icon(name));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return el;
  }

  /** Acts on press, not release: a phone game cannot wait for the finger to lift. */
  private tap(label: StringKey, name: IconName, cls: string, go: () => void): HTMLButtonElement {
    const el = this.make(label, name, cls);
    this.track(el, (on) => { if (on) go(); });
    // Screen readers and switch access send a click without a pointer.
    el.addEventListener('click', (e) => { if (e.detail === 0) go(); });
    return el;
  }

  private hold(label: StringKey, name: IconName, cls: string, set: Hold): HTMLButtonElement {
    const el = this.make(label, name, cls);
    this.track(el, set);
    return el;
  }

  private track(el: HTMLElement, set: Hold): void {
    const entry: { id: number | null; set: Hold } = { id: null, set };
    this.holds.set(el, entry);
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (entry.id !== null) return;
      entry.id = e.pointerId;
      el.setPointerCapture(e.pointerId);
      el.classList.add('down');
      navigator.vibrate?.(8);
      set(true);
    });
    const end = (e: PointerEvent): void => { if (e.pointerId === entry.id) this.letGo(el); };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(type, end);
  }

  private letGo(el: HTMLElement): void {
    const entry = this.holds.get(el);
    if (!entry || entry.id === null) return;
    entry.id = null;
    el.classList.remove('down');
    entry.set(false);
  }

  private zones(): void {
    const { el } = this;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      const x = e.clientX / window.innerWidth, left = this.ctx.settings.value.leftHanded ? x > 0.58 : x < 0.42;
      if (left && !this.driving && !this.stick.active) this.stick.down(e.pointerId, e.clientX, e.clientY);
      else this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    el.addEventListener('pointermove', (e) => {
      if (this.stick.move(e.pointerId, e.clientX, e.clientY)) return;
      const last = this.looks.get(e.pointerId);
      if (!last) return;
      this.ctx.input.touch.addLook(e.clientX - last.x, e.clientY - last.y);
      last.x = e.clientX; last.y = e.clientY;
    });
    const end = (e: PointerEvent): void => { if (!this.stick.up(e.pointerId)) this.looks.delete(e.pointerId); };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(type, end);
  }

  setVisible(on: boolean): void {
    if (this.el.hidden === !on) return;
    this.el.hidden = !on;
    if (!on) this.release();
  }

  update(view: SimView, dt: number, talking: boolean): void {
    if (this.el.hidden) return;
    const driving = view.hud.vehicle !== null, mode = this.ctx.settings.value.steerMode, s = this.ctx.input.touch;
    if (driving !== this.driving) { this.driving = driving; this.release(); }
    this.foot.hidden = driving;
    this.drive.hidden = !driving;
    this.steerButtons.hidden = !driving || (mode !== 'buttons' && !(mode === 'tilt' && this.tilt.denied));
    this.wheel.el.hidden = !driving || mode !== 'wheel';
    if (mode === 'tilt' && driving) void this.tilt.start(); else this.tilt.stop();
    const prompt = view.hud.prompt?.action;
    this.showInteract(prompt !== 'interact' && !talking);
    this.showEnter(prompt !== 'enterExit' && !driving);
    if (!driving) return;
    if (!this.steerButtons.hidden) {
      const want = (this.steerRight ? 1 : 0) - (this.steerLeft ? 1 : 0);
      s.steer += (want - s.steer) * Math.min(1, dt * 12);
      if (Math.abs(s.steer) < 0.01) s.steer = 0;
    }
    this.wheel.update(dt);
    this.tilt.apply(s, mode, driving);
  }

  /** Let go of everything, for example when a menu opens under the fingers. */
  release(): void {
    for (const el of this.holds.keys()) this.letGo(el);
    this.stick.release();
    this.wheel.release();
    this.looks.clear();
    const s = this.ctx.input.touch;
    s.steer = s.throttle = s.brake = 0;
    s.handbrake = s.horn = s.sprint = false;
  }

  dispose(): void { this.release(); this.tilt.stop(); window.removeEventListener('blur', this.onBlur); this.el.remove(); }
}
