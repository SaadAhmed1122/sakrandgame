import type { CityService, CollisionService, SaveService, SettingsService, SimulationApi } from '../../core/contracts';
import type { I18n } from './i18n';
import type { ScreenManager } from './manager';

export type UiAction = 'pause' | 'map' | 'phone' | 'camera' | 'photo' | 'answer' | 'nextTrack' | 'bag' | 'comms';
export type TouchPress = 'jump' | 'interact' | 'enterExit' | 'lights' | 'radioNext' | 'crouch' | 'reload' | 'fireMode' | 'heal' | 'slot1' | 'slot2' | 'slot3' | 'slot4' | 'slot5' | 'nextGun';

/** Written by the touch UI, read by the engine's InputManager. */
export interface TouchState {
  moveX: number; moveY: number; steer: number; throttle: number; brake: number;
  handbrake: boolean; horn: boolean; sprint: boolean; fire: boolean; ads: boolean;
  addLook(dx: number, dy: number): void;
  press(action: TouchPress): void;
  tap(action: UiAction): void;
}

/** The part of engine/InputManager the UI uses. Structural, so the UI does not import the engine. */
export interface UiInput {
  readonly touch: TouchState;
  readonly lastDevice: 'keyboard' | 'gamepad' | 'touch';
  setEnabled(on: boolean): void;
  onAction(name: UiAction, fn: () => void): () => void;
  hint(action: string): string;
  rebind(action: string, code: string): boolean;
  bindings(): Record<string, string>;
}

export interface UiDeps {
  root: HTMLElement; city: CityService; settings: SettingsService; saves: SaveService; input: UiInput;
  sim(): SimulationApi | null;
  /** Walls for the ring of sounds in a battle. Without it everything is heard as in the open. */
  collision?: CollisionService;
  /** Where on the screen the space above a person's head is, in CSS pixels. Null when it is out of view. */
  overHead?(actor: number): { x: number; y: number } | null;
}

export interface UiContext extends UiDeps {
  readonly i18n: I18n;
  readonly screens: ScreenManager;
  /** Close every in-game screen and go back to play. */
  resume(): void;
  /** Money moved since the page loaded, newest first. */
  readonly ledger: readonly { delta: number; balance: number }[];
  announce(text: string): void;
  waypoint: { x: number; z: number } | null;
}

export interface Screen {
  readonly el: HTMLElement;
  /** Called every rendered frame while the screen is on top. */
  update?(dt: number): void;
  /** Return true when the screen handled Back itself. */
  onBack?(): boolean;
  dispose?(): void;
}
