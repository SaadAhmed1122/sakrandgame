import type { SimView } from '../../core/contracts';
import type { UiContext } from '../core/types';
import { h, toggleCell } from '../core/dom';
import { lookZones, Presses } from './press';
import { SteerWheel, TiltSteer } from './steering';
import { Stick } from './stick';

/** On-screen controls of the story. */
export class TouchControls {
  readonly el = h('div.touch', { hidden: true });
  private readonly stick: Stick;
  private readonly wheel: SteerWheel;
  private readonly tilt = new TiltSteer();
  private readonly press: Presses;
  private readonly looks: { clear(): void };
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
    const s = ctx.input.touch, b = this.press = new Presses(ctx);
    this.stick = new Stick(s);
    this.wheel = new SteerWheel(s);
    this.interact = b.tap('act.interact', 'hand', 'use', () => s.press('interact'));
    this.enter = b.tap('act.enter_exit', 'door', 'enter', () => s.press('enterExit'));
    this.showInteract = toggleCell(this.interact, 'off');
    this.showEnter = toggleCell(this.enter, 'off');
    this.foot = h('div.pad.foot', null, b.hold('act.sprint', 'sprint', 'sprint', (on) => { s.sprint = on; }), b.tap('act.jump', 'jump', 'jump', () => s.press('jump')), b.tap('act.crouch', 'crouch', 'crouch', () => s.press('crouch')));
    this.drive = h('div.pad.drive', { hidden: true },
      b.hold('act.throttle', 'up', 'gas', (on) => { s.throttle = on ? 1 : 0; }), b.hold('act.brake', 'down', 'brake', (on) => { s.brake = on ? 1 : 0; }),
      b.hold('act.handbrake', 'handbrake', 'handbrake', (on) => { s.handbrake = on; }), b.hold('act.horn', 'horn', 'horn', (on) => { s.horn = on; }),
      b.tap('act.headlights', 'lights', 'lamps', () => s.press('lights')), b.tap('act.radio_next', 'radio', 'tuner', () => s.press('radioNext')));
    this.steerButtons = h('div.steer', { hidden: true }, b.hold('act.move_left', 'left', 'steer-left', (on) => { this.steerLeft = on; }), b.hold('act.move_right', 'right', 'steer-right', (on) => { this.steerRight = on; }));
    const menu = h('div.touch-menu', null, b.tap('act.camera_mode', 'view', 'm-view', () => s.tap('camera')), b.tap('act.photo_mode', 'camera', 'm-photo', () => s.tap('photo')), b.tap('act.phone', 'phone', 'm-phone', () => s.tap('phone')), b.tap('act.pause', 'pause', 'm-pause', () => s.tap('pause')));
    this.el.append(this.stick.el, h('div.touch-left', null, this.steerButtons, this.wheel.el), h('div.touch-right', null, h('div.context', null, this.interact, this.enter), this.foot, this.drive), menu);
    this.looks = lookZones(ctx, this.el, this.stick, () => !this.driving);
    window.addEventListener('blur', this.onBlur);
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
    this.press.release();
    this.stick.release();
    this.wheel.release();
    this.looks.clear();
    const s = this.ctx.input.touch;
    s.steer = s.throttle = s.brake = 0;
    s.handbrake = s.horn = s.sprint = false;
  }

  dispose(): void { this.release(); this.tilt.stop(); window.removeEventListener('blur', this.onBlur); this.el.remove(); }
}
