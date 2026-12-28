import type { GameEvents, MinigameKind } from '../../core/contracts';
import { intents } from '../../core/bus';
import type { Screen, UiContext } from '../core/types';
import type { StringKey } from '../core/i18n';
import { button, h, textCell, timerText } from '../core/dom';
import { board } from '../core/board';
import { uiSound } from '../core/sound';
import { BreakersGame } from './breakers';
import { CricketGame } from './cricket';
import { FishingGame } from './fishing';
import type { GameDeps, GameEnd, MiniGame } from './game';
import { QueueGame } from './queue';
import { SignPaintGame } from './signPaint';
import { TrafficGame } from './traffic';
import { TruckArtGame } from './truckArt';

const GAMES: Readonly<Record<MinigameKind, new (d: GameDeps) => MiniGame>> = { queue: QueueGame, sign_paint: SignPaintGame, breakers: BreakersGame, traffic: TrafficGame, truck_art: TruckArtGame, cricket: CricketGame, fishing: FishingGame };
/** Used when the simulation gives no time or an endless one. */
const DEFAULT_SECONDS = 75;

/** Runs one minigame: help, play, result. The simulation hears about it once, when the player leaves. */
class Host {
  readonly screen: Screen;
  private readonly body: HTMLElement;
  private readonly foot = h('footer.board-foot', null);
  private readonly time = h('span.num', null);
  private readonly score = h('span', null);
  private readonly setTime = textCell(this.time);
  private readonly setScore = textCell(this.score);
  private readonly need: number;
  private readonly seconds: number;
  private game: MiniGame | null = null;
  private left = 0;
  private best: GameEnd = { score: 0, success: false };
  private padHeld = false;

  constructor(private readonly ctx: UiContext, private readonly e: GameEvents['minigame']) {
    const { t } = ctx.i18n;
    // Percent games accept both 0..1 and 0..100.
    this.need = e.kind === 'sign_paint' && e.target <= 1 ? e.target * 100 : e.kind === 'truck_art' ? Math.min(3, e.target) : e.target;
    this.seconds = e.seconds > 0 && Number.isFinite(e.seconds) ? e.seconds : DEFAULT_SECONDS;
    const made = board(ctx, { title: t(`mg.${e.kind}.title` as StringKey), size: 'wide', cls: 'minigame', noBack: true, head: [h('p.mg-info', null, this.score, this.time)], body: [] });
    this.body = made.body;
    this.body.after(this.foot);
    made.el.addEventListener('keydown', (ev) => this.key(ev, true));
    made.el.addEventListener('keyup', (ev) => this.key(ev, false));
    this.screen = { el: made.el, update: (dt) => this.update(dt), onBack: () => { this.leave(); return true; } };
    this.intro();
  }

  private actions(...items: (HTMLElement | null)[]): void {
    this.foot.replaceChildren(...items.filter((x) => x !== null));
  }

  private intro(): void {
    const { t } = this.ctx.i18n, start = button(t('mg.start'), () => this.play(), { icon: 'play' });
    start.dataset['autofocus'] = '';
    const needed = this.need > 0 && this.e.kind !== 'breakers' && this.e.kind !== 'fishing' ? h('p.note', null, t('mg.need', { n: this.need })) : null;
    this.body.replaceChildren(h('div.mg-intro', null, h('p', null, t(`mg.${this.e.kind}.help` as StringKey)), needed));
    this.actions(button(t('mg.leave'), () => this.leave(), { kind: 'quiet', sound: 'back' }), start);
  }

  private play(): void {
    const game = new GAMES[this.e.kind]({ ctx: this.ctx, need: this.need, seconds: this.seconds, end: (r) => this.finish(r) });
    this.game = game;
    this.left = this.seconds;
    this.body.replaceChildren(game.el);
    const action = game.action ? this.actionButton(game, game.action) : null;
    this.actions(button(this.ctx.i18n.t('mg.leave'), () => this.leave(), { kind: 'quiet', sound: 'back' }), ...(game.foot ?? []), action);
    if (action) { action.focus(); this.press(game.el, game); } else if (game.el instanceof HTMLCanvasElement) { game.el.tabIndex = 0; game.el.focus(); } else game.el.querySelector<HTMLElement>('button')?.focus();
  }

  private actionButton(game: MiniGame, label: string): HTMLButtonElement {
    const b = h('button.btn.btn-main.mg-action', { type: 'button' }, label);
    this.press(b, game);
    return b;
  }

  private press(el: HTMLElement, game: MiniGame): void {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); game.hold?.(true); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(type, () => game.hold?.(false));
  }

  private key(e: KeyboardEvent, down: boolean): void {
    const { game } = this;
    if (!game || e.key === 'Escape' || e.key === 'Tab') return;
    const onAction = e.target instanceof HTMLElement && (e.target.classList.contains('mg-action') || e.target instanceof HTMLCanvasElement || e.target === this.screen.el);
    const used = game.key?.(e, down) ?? false;
    const act = !used && onAction && game.hold !== undefined && (e.key === ' ' || e.key === 'Enter');
    if (act && !e.repeat) game.hold!(down);
    if (used || act) { e.preventDefault(); e.stopPropagation(); }
  }

  /** Holding A on a gamepad works like holding the action button. */
  private pad(game: MiniGame): void {
    if (!game.hold) return;
    let held = false;
    for (const p of navigator.getGamepads?.() ?? []) held ||= p?.buttons[0]?.pressed ?? false;
    if (held !== this.padHeld) { this.padHeld = held; game.hold(held); }
  }

  private update(dt: number): void {
    const { game } = this;
    if (!game) return;
    const step = Math.min(dt, 0.05);
    this.pad(game);
    game.update(step);
    if (this.game !== game) return; // it ended during this update
    this.left -= step;
    this.setScore(game.scoreText);
    this.setTime(timerText(this.left));
    this.time.classList.toggle('urgent', this.left < 10);
    if (this.left <= 0) game.timeUp();
  }

  private finish(r: GameEnd): void {
    const { t } = this.ctx.i18n, last = this.game?.scoreText ?? '';
    this.game = null;
    if (r.success || r.score >= this.best.score) this.best = r;
    uiSound(r.success ? 'good' : 'error');
    this.body.replaceChildren(h('div', { class: `mg-result ${r.success ? 'won' : 'lost'}`, role: 'status' }, h('h2', null, t(r.success ? 'mg.pass' : 'mg.fail')), h('p', null, r.note ?? last)));
    const done = button(t('mg.done'), () => this.leave()), again = button(t('mg.again'), () => this.play(), { kind: r.success ? 'quiet' : 'main', icon: 'rotate' });
    if (r.success) this.actions(again, done); else { done.className = 'btn btn-quiet'; this.actions(done, again); }
    (r.success ? done : again).focus();
  }

  private leave(): void {
    this.game = null;
    const { best } = this;
    this.ctx.resume();
    intents.emit('minigameResult', { kind: this.e.kind, success: best.success, score: best.score });
  }
}

export function minigameScreen(ctx: UiContext, e: GameEvents['minigame']): Screen { return new Host(ctx, e).screen; }
