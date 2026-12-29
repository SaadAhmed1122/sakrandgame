import type { InputAction } from './inputBindings';

const DEAD_ZONE = 0.16;
const TRIGGER_DEAD_ZONE = 0.05;
/** How far a trigger must be pulled in a battle. */
const PULL = 0.35;
type Buttons = readonly (readonly [number, readonly InputAction[], string])[];
/** Standard mapping. L3 is sprint on foot and horn in a vehicle. */
const BUTTONS: Buttons = [
  [0, ['jump'], 'A'], [2, ['interact'], 'X'], [3, ['enterExit'], 'Y'], [4, ['camera'], 'LB'], [8, ['map'], 'View'], [9, ['pause'], 'Menu'],
  [10, ['sprint', 'horn'], 'L3'], [11, ['crouch'], 'R3'], [12, ['phone'], 'D-pad up'], [13, ['photo'], 'D-pad down'], [14, ['lights'], 'D-pad left'], [15, ['radioNext'], 'D-pad right'],
];

/** X takes what lies in reach and reloads; the match ignores whatever is not possible. */
const BATTLE_BUTTONS: Buttons = [
  [0, ['jump'], 'A'], [2, ['interact', 'reload'], 'X'], [3, ['nextGun'], 'Y'], [4, ['camera'], 'LB'], [5, ['slot5'], 'RB'], [6, ['ads'], 'LT'], [7, ['fire'], 'RT'], [8, ['map'], 'View'], [9, ['pause'], 'Menu'],
  [10, ['sprint'], 'L3'], [11, ['crouch'], 'R3'], [12, ['heal'], 'D-pad up'], [13, ['comms'], 'D-pad down'], [14, ['bag'], 'D-pad left'], [15, ['fireMode'], 'D-pad right'],
];

export const gamepadLabel = (action: string, battle = false): string => (battle ? BATTLE_BUTTONS : BUTTONS).find(([, actions]) => (actions as readonly string[]).includes(action))?.[2] ?? '';

/** Radial dead zone, rescaled so motion starts at zero. Writes to `out`. */
function readStick(x: number, y: number, out: { x: number; y: number }): void {
  const size = Math.hypot(x, y);
  const scale = size < DEAD_ZONE ? 0 : Math.min(1, (size - DEAD_ZONE) / (1 - DEAD_ZONE)) / size;
  out.x = x * scale;
  out.y = y * scale;
}

/** Polls the first standard gamepad. */
export class GamepadReader {
  readonly move = { x: 0, y: 0 };
  readonly look = { x: 0, y: 0 };
  throttle = 0;
  brake = 0;
  /** True while the pad is being used in this poll. */
  active = false;
  readonly held = new Set<InputAction>();
  battle = false;
  private readonly wasDown = new Uint8Array(16);
  /** The next poll only records which buttons are down. */
  private resync = true;

  constructor(private readonly nav: Pick<Navigator, 'getGamepads'> | null) {}

  poll(onPress: (action: InputAction) => void): void {
    const pad = this.find();
    if (!pad) {
      if (this.active || this.held.size > 0) this.clear();
      return;
    }
    readStick(pad.axes[0] ?? 0, pad.axes[1] ?? 0, this.move);
    readStick(pad.axes[2] ?? 0, pad.axes[3] ?? 0, this.look);
    this.brake = this.trigger(pad, 6);
    this.throttle = this.trigger(pad, 7);
    this.active = this.move.x !== 0 || this.move.y !== 0 || this.look.x !== 0 || this.look.y !== 0 || this.brake > 0 || this.throttle > 0;
    this.held.clear();
    for (const [index, actions] of this.battle ? BATTLE_BUTTONS : BUTTONS) {
      const down = index === 6 || index === 7 ? this.trigger(pad, index) > PULL : pad.buttons[index]?.pressed ?? false;
      if (down) this.active = true;
      for (const action of actions) {
        if (down) this.held.add(action);
        if (down && !this.wasDown[index] && !this.resync) onPress(action);
      }
      this.wasDown[index] = down ? 1 : 0;
    }
    this.resync = false;
  }

  /** A button still down when input returns (for example the one that closed a menu) does not fire. */
  clear(): void {
    this.resync = true;
    this.move.x = this.move.y = this.look.x = this.look.y = this.throttle = this.brake = 0;
    this.active = false;
    this.held.clear();
  }

  private find(): Gamepad | null {
    for (const pad of this.nav?.getGamepads?.() ?? []) if (pad?.connected && pad.mapping === 'standard') return pad;
    return null;
  }

  private trigger(pad: Gamepad, index: number): number {
    const value = pad.buttons[index]?.value ?? 0;
    return value < TRIGGER_DEAD_ZONE ? 0 : value;
  }
}
