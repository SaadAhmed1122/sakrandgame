import '../css/battle.css';
import '../css/battle-touch.css';
import '../css/battle-screens.css';
import type { BattleResult } from '../../core/battle';
import type { SimView } from '../../core/contracts';
import { events, intents } from '../../core/bus';
import type { Screen, UiContext } from '../core/types';
import { bagScreen } from './bag';
import { battleMapScreen } from './bigMap';
import { commsScreen } from './comms';
import { BattleHud } from './hud';
import { resultScreen } from './result';
import { BattleTouch } from './touch';

/** Screens over a match that goes on. None of them stops the clock. */
const OVER_PLAY: ReadonlySet<string> = new Set(['bag', 'comms', 'bigmap', 'result']);
/** Seconds between the end and the board, so that the player sees what happened. */
const RESULT_AFTER = 1.6;
const SETTLE_MS = 180;

/** The interface of a battle: made when the first one starts, hidden while the story runs. */
export class BattleLayer {
  readonly hud: BattleHud; readonly touch: BattleTouch;
  private result: BattleResult | null = null; private wait = 0; private digit: ((code: string) => boolean) | null = null; private shown = false;
  private readonly off: (() => void)[];

  constructor(private readonly ctx: UiContext, before: HTMLElement) {
    this.hud = new BattleHud(ctx, () => this.showResult());
    this.touch = new BattleTouch(ctx, this.hud);
    before.before(this.hud.back, this.touch.el, this.hud.el);
    const map = this.hud.radar.el;
    map.addEventListener('click', () => this.map());
    this.off = [
      events.on('battleOver', (r) => { this.result = r; this.wait = RESULT_AFTER; if (OVER_PLAY.has(ctx.screens.current ?? '')) ctx.screens.reset(); }),
      events.on('worldReset', () => { this.result = null; this.wait = 0; }),
    ];
  }

  /** True for a screen of the battle, which only closes and never resumes a paused game. */
  owns(id: string | null): boolean { return id !== null && OVER_PLAY.has(id); }

  private open(id: string, make: () => Screen): void {
    const { screens } = this.ctx;
    if (!this.shown || screens.depth || performance.now() - screens.changedAt < SETTLE_MS) return;
    screens.open(id, make());
  }

  private get out(): boolean { return this.ctx.sim()?.view.battle?.me.mode === 'out'; }
  /** For somebody who is out the same button shows how it went. */
  bag(): void { if (this.out) this.showResult(); else this.open('bag', () => bagScreen(this.ctx)); }
  map(): void { this.open('bigmap', () => battleMapScreen(this.ctx, () => this.hud.cues)); }
  comms(): void { if (!this.out) this.open('comms', () => { const s = commsScreen(this.ctx); this.digit = s.digit; return s; }); }
  private showResult(): void { const r = this.result ?? this.ctx.sim()?.view.battle?.result; if (r) this.open('result', () => resultScreen(this.ctx, r, this.ctx.sim()?.view.battle?.winner ?? null)); }

  /** Keys while a screen of the battle is open, or while watching. The key that opened a screen closes it too. */
  key(e: KeyboardEvent): boolean {
    const { screens, input } = this.ctx, id = screens.current, keys = input.bindings();
    if (!this.shown) return false;
    if (id === null) { if (e.code !== 'Space' || !this.out) return false; intents.emit('watchNext', {}); return true; }
    if (e.repeat || !this.owns(id)) return false;
    if (id === 'comms' && this.digit?.(e.code)) return true;
    const opener = id === 'bag' ? [keys['bag'], 'KeyI'] : id === 'bigmap' ? [keys['map']] : id === 'comms' ? [keys['comms']] : [];
    if (!opener.includes(e.code)) return false;
    screens.back();
    return true;
  }

  setVisible(on: boolean, playing: boolean, touching: boolean): void {
    this.shown = on;
    this.hud.setVisible(on);
    // Under the bag and the messages the fight stays visible; under a menu it does not.
    this.hud.el.classList.toggle('dim', !playing && !this.owns(this.ctx.screens.current));
    this.hud.el.classList.toggle('behind', this.owns(this.ctx.screens.current));
    this.touch.setVisible(on && playing && touching);
    if (on) this.hud.resize();
  }

  private width = 0; private height = 0; private measured = 0;
  /** Asking for a size makes the browser lay out the page, so only after a change, and now and then for changes nobody announces. */
  private measure(dt: number): void {
    this.measured += dt;
    if (innerWidth === this.width && innerHeight === this.height && this.measured < 0.5) return;
    this.width = innerWidth; this.height = innerHeight; this.measured = 0; this.hud.resize();
  }

  update(view: SimView, camYaw: number, dt: number, touching: boolean): void {
    if (!view.battle) return;
    this.measure(dt);
    this.hud.update(view, camYaw, dt, touching);
    this.touch.update(view.battle);
    if (this.wait > 0 && (this.wait -= dt) <= 0) this.showResult();
  }

  dispose(): void { for (const f of this.off) f(); this.touch.dispose(); this.hud.dispose(); }
}
