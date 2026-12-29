import type { BattleView } from '../../core/battle';
import { h, toggleCell } from '../core/dom';
import type { UiContext } from '../core/types';
import { lookZones, Presses } from '../touch/press';
import { Stick } from '../touch/stick';
import type { BattleHud } from './hud';

/** Thumb controls of the battle. Buttons inside the HUD (weapon, loot, jump, map) are wired here too. */
export class BattleTouch {
  readonly el = h('div.touch.bt-touch', { hidden: true });
  private readonly stick: Stick; private readonly press: Presses; private readonly looks: { clear(): void };
  private readonly fight: HTMLElement; private readonly second: HTMLElement; private readonly aim: HTMLElement; private readonly throwing: HTMLElement;
  private readonly showAim: (on: boolean) => void; private readonly hasThrow: (on: boolean) => void;
  private fingers = 0; private aiming = false;
  private readonly onBlur = (): void => this.release();

  constructor(private readonly ctx: UiContext, hud: BattleHud) {
    const s = ctx.input.touch, b = this.press = new Presses(ctx);
    this.stick = new Stick(s);
    // Either thumb may fire, and one may take over from the other.
    const fire = (on: boolean): void => { this.fingers = Math.max(0, this.fingers + (on ? 1 : -1)); s.fire = this.fingers > 0; };
    this.aim = b.tap('act.ads', 'aim', 'aim', () => { s.ads = this.aiming = !this.aiming; });
    this.throwing = b.tap('act.slot5', 'frag', 'throw', () => s.press('slot5'));
    this.showAim = toggleCell(this.aim, 'on'); this.hasThrow = toggleCell(this.throwing, 'poor');
    this.fight = h('div.bt-fight', null, this.aim, b.hold('act.fire', 'fire', 'fire', fire, true), b.tap('act.jump', 'jump', 'jump', () => s.press('jump')), b.tap('act.crouch', 'crouch', 'crouch', () => s.press('crouch')),
      b.tap('act.reload', 'reload', 'reload', () => s.press('reload')), this.throwing, b.tap('act.heal', 'bandage', 'heal', () => s.press('heal')));
    this.second = b.hold('act.fire', 'fire', 'fire2', fire, true);
    const menu = h('div.bt-menu', null, b.tap('act.pause', 'pause', 'm-pause', () => s.tap('pause')), b.tap('act.comms', 'message', 'm-comms', () => s.tap('comms')), b.tap('act.bag', 'bag', 'm-bag', () => s.tap('bag')));
    this.el.append(this.stick.el, this.second, this.fight, menu);
    b.onTap(hud.weapon.hand, () => s.press('nextGun')); b.onTap(hud.weapon.mode, () => s.press('fireMode'));
    b.onTap(hud.loot.el, () => s.press('interact')); b.onTap(hud.air.go, () => s.press('jump'));
    this.looks = lookZones(ctx, this.el, this.stick, () => true);
    window.addEventListener('blur', this.onBlur);
  }

  setVisible(on: boolean): void {
    if (this.el.hidden === !on) return;
    this.el.hidden = !on;
    if (!on) this.release();
  }

  update(b: BattleView): void {
    if (this.el.hidden) return;
    const ground = b.me.mode === 'ground', { bag } = b.me;
    if (this.fight.hidden === ground) this.fight.hidden = this.second.hidden = !ground;
    if (!ground && this.aiming) { this.aiming = false; this.ctx.input.touch.ads = false; }
    // The sight goes down by itself for healing and reloading, but the choice stays until the button is pressed again.
    this.showAim(this.aiming);
    this.hasThrow(!bag.throwId);
  }

  /** Let go of everything, for example when the bag opens under the fingers. */
  release(): void {
    this.press.release(); this.stick.release(); this.looks.clear();
    this.fingers = 0; this.aiming = false;
    const s = this.ctx.input.touch;
    s.fire = s.ads = s.sprint = false;
  }

  dispose(): void { this.release(); window.removeEventListener('blur', this.onBlur); this.el.remove(); }
}
