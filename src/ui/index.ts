import './css/base.css';
import './css/screens.css';
import './css/hud.css';
import './css/touch.css';
import './css/minigames.css';
import type { GameEvents, GameStateId, Localized, SimView } from '../core/contracts';
import { events, intents } from '../core/bus';
import { BattleLayer } from './battle';
import { installAjrak } from './core/ajrak';
import { h } from './core/dom';
import { installGuards } from './core/guards';
import { createI18n } from './core/i18n';
import { ScreenManager } from './core/manager';
import { rotatePrompt } from './core/rotate';
import type { Screen, UiContext, UiDeps } from './core/types';
import { Hud } from './hud/hud';
import { Viewfinder } from './hud/viewfinder';
import { minigameScreen } from './minigames/host';
import { loadingScreen, type LoadingScreen } from './screens/loading';
import { mapScreen } from './screens/map';
import { gameOverScreen, pauseScreen, victoryScreen } from './screens/pause';
import { phoneScreen } from './screens/phone';
import { settingsScreen } from './screens/settings';
import { bribeScreen, shopScreen, type ShopScreen } from './screens/shop';
import { titleScreen } from './screens/title';
import { TouchControls } from './touch/touch';

const LEDGER = 30;
/** Time after a menu change in which game shortcuts are ignored, so one key press does one thing. */
const SETTLE_MS = 180;

class Ui {
  private readonly ctx: UiContext;
  private readonly layer = h('div.screens', null);
  private readonly live = h('div.sr-only', { role: 'status', 'aria-live': 'polite' });
  private hud!: Hud;
  private touch!: TouchControls;
  private finder!: Viewfinder;
  /** Made with the first battle, so the story does not pay for it. */
  private battle: BattleLayer | null = null;
  private rotate!: HTMLElement;
  private state: GameStateId = 'BOOT';
  private loading: LoadingScreen | null = null;
  private shop: ShopScreen | null = null;
  private failed: Localized | null = null;
  private touching = matchMedia('(pointer: coarse)').matches;

  constructor(private readonly deps: UiDeps) {
    const { root, settings } = deps;
    root.classList.add('sk');
    installAjrak(root);
    installGuards(root);
    const ledger: { delta: number; balance: number }[] = [];
    this.ctx = {
      ...deps, ledger, waypoint: null,
      i18n: createI18n(() => settings.value.language),
      screens: new ScreenManager(this.layer, () => this.rootBack(), () => this.screensChanged()),
      resume: () => this.resume(),
      announce: (text) => { this.live.textContent = text; },
    };
    root.append(this.layer, this.live);
    this.applySettings();
    this.buildPlayLayer();
    this.listen(ledger);
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('pointerdown', (e) => this.setTouching(e.pointerType === 'touch'), true);
  }

  private buildPlayLayer(): void {
    this.hud?.dispose(); this.touch?.dispose(); this.finder?.dispose(); this.rotate?.remove();
    this.battle?.dispose(); this.battle = null;
    this.hud = new Hud(this.ctx);
    this.hud.mapElement.addEventListener('click', () => this.play('map', () => mapScreen(this.ctx)));
    this.touch = new TouchControls(this.ctx);
    this.finder = new Viewfinder(this.ctx, this.hud.toasts);
    this.rotate = rotatePrompt(this.ctx);
    // Order is stacking: touch below the HUD, screens above both, messages above everything.
    this.layer.before(this.touch.el, this.hud.el, this.finder.el);
    this.layer.after(this.hud.toasts.el, this.rotate);
    this.screensChanged();
  }

  private applySettings(): void {
    const s = this.deps.settings.value, { root } = this.deps, { i18n } = this.ctx;
    root.lang = i18n.lang;
    root.dir = i18n.dir;
    document.documentElement.lang = i18n.lang;
    root.style.setProperty('--text-scale', String(s.textScale));
    root.dataset['motion'] = s.reducedMotion ? 'reduced' : 'full';
    root.dataset['hand'] = s.leftHanded ? 'left' : 'right';
  }

  private setTouching(on: boolean): void {
    if (on === this.touching) return;
    this.touching = on;
    this.screensChanged();
  }

  private listen(ledger: { delta: number; balance: number }[]): void {
    const { input } = this.deps;
    events.on('stateChanged', (e) => this.enter(e.to));
    events.on('loading', (e) => this.loading?.progress(e.ratio, e.label));
    events.on('worldReset', () => { this.ctx.waypoint = null; ledger.length = 0; this.hud.toasts.clear(); this.hud.banner.clear(); this.hud.dialogue.set(null); });
    events.on('moneyChanged', (e) => { if (e.delta) ledger.unshift(e); if (ledger.length > LEDGER) ledger.pop(); });
    events.on('missionFailed', (e) => { this.failed = e.reason; });
    events.on('settingsChanged', (e) => this.settingChanged(e.key));
    events.on('shop', (e) => this.openShop(e));
    events.on('bribeOffer', (e) => this.play('bribe', () => bribeScreen(this.ctx, e.amount)));
    events.on('minigame', (e) => this.play('minigame', () => minigameScreen(this.ctx, e)));
    input.onAction('pause', () => this.play('pause', () => pauseScreen(this.ctx)));
    input.onAction('map', () => { if (this.fighting) this.battle?.map(); else this.play('map', () => mapScreen(this.ctx)); });
    input.onAction('bag', () => this.battle?.bag());
    input.onAction('comms', () => this.battle?.comms());
    input.onAction('phone', () => this.play('phone', () => phoneScreen(this.ctx, () => this.finder.show())));
    input.onAction('photo', () => { if (this.finder.open) this.finder.shoot(); else if (this.state === 'PLAYING') this.finder.show(); });
    input.onAction('answer', () => { if (this.state === 'PLAYING') intents.emit('answerCall', { accept: true }); });
    input.onAction('nextTrack', () => { if (this.state === 'PLAYING') intents.emit('nextTrack', {}); });
  }

  /** Open a screen over the running game and stop the clock. */
  private play(id: string, make: () => Screen): void {
    if (this.ctx.screens.depth || (this.state !== 'PLAYING' && this.state !== 'PAUSED')) return;
    if (performance.now() - this.ctx.screens.changedAt < SETTLE_MS && (id === 'pause' || id === 'map' || id === 'phone')) return;
    this.finder.close();
    this.ctx.screens.open(id, make());
    if (this.state === 'PLAYING') intents.emit('pause', {});
  }

  private openShop(offer: GameEvents['shop']): void {
    if (this.shop && this.ctx.screens.current === 'shop') return this.shop.refresh(offer);
    this.play('shop', () => (this.shop = shopScreen(this.ctx, offer)));
  }

  private resume(): void {
    this.ctx.screens.reset();
    intents.emit('resume', {});
  }

  private get fighting(): boolean { return Boolean(this.deps.sim()?.view.battle); }

  private rootBack(): void {
    if (this.battle?.owns(this.ctx.screens.current) && this.state === 'PLAYING') return this.ctx.screens.reset();
    if (this.state === 'PAUSED' || this.state === 'PLAYING') this.resume();
  }

  private enter(to: GameStateId): void {
    const { screens } = this.ctx;
    this.state = to;
    if (to !== 'PLAYING') this.finder.close();
    if (to === 'MENU') screens.reset('title', titleScreen(this.ctx));
    else if (to === 'LOADING') { this.failed = null; this.loading = loadingScreen(this.ctx); screens.reset('loading', this.loading); }
    else if (to === 'PLAYING') { this.loading = null; screens.reset(); }
    else if (to === 'GAME_OVER') screens.reset('over', gameOverScreen(this.ctx, this.failed));
    else if (to === 'VICTORY') screens.reset('victory', victoryScreen(this.ctx));
    else if (to === 'PAUSED' && !screens.depth) screens.open('pause', pauseScreen(this.ctx));
    this.screensChanged();
  }

  private settingChanged(key: string): void {
    this.applySettings();
    if (key !== 'language') return;
    this.buildPlayLayer();
    const { screens } = this.ctx, again = this.rebuild(screens.current);
    if (!again) return;
    const under = screens.has('title') ? 'title' : screens.has('pause') ? 'pause' : null, current = screens.current;
    if (under && under !== current) { screens.reset(under, this.rebuild(under)!); screens.open(current!, again); } else screens.swap(again);
  }

  private rebuild(id: string | null): Screen | null {
    if (id === 'title') return titleScreen(this.ctx);
    if (id === 'pause') return pauseScreen(this.ctx);
    return id === 'settings' ? settingsScreen(this.ctx) : null;
  }

  private screensChanged(): void {
    const { root, input } = this.deps, playing = this.state === 'PLAYING' && !this.ctx?.screens.depth;
    root.toggleAttribute('data-touch', this.touching);
    input.setEnabled(playing);
    const running = this.state === 'PLAYING' || this.state === 'PAUSED', battle = this.fighting;
    this.hud.el.hidden = !running || battle;
    this.hud.el.classList.toggle('dim', !playing);
    this.touch.setVisible(playing && this.touching && !battle);
    this.battle?.setVisible(running && battle, playing, this.touching);
    if (!this.hud.el.hidden) this.hud.resize();
  }

  private key(e: KeyboardEvent): void {
    this.setTouching(false);
    if (!this.ctx.screens.depth && this.battle?.key(e)) return;
    // The engine already used this key, for example Escape to pause. Without this the same press would close what it opened.
    if (e.defaultPrevented) return;
    const { screens } = this.ctx;
    if (this.battle?.key(e)) { e.preventDefault(); e.stopPropagation(); return; }
    if (screens.depth) { if (screens.nav.key(e)) { e.preventDefault(); e.stopPropagation(); } }
    else if (this.finder.open && e.key === 'Enter') this.finder.shoot();
  }

  update(dt: number, camYaw: number): void {
    this.ctx.screens.update(dt);
    this.hud.toasts.update(dt);
    const view = this.deps.sim()?.view;
    if (!view || this.state !== 'PLAYING') return;
    if (this.touching && this.deps.input.lastDevice === 'gamepad') this.setTouching(false);
    if (view.battle) return this.fight(view, camYaw, dt);
    this.hud.resize();
    this.hud.el.classList.toggle('dim', this.finder.open || this.ctx.screens.depth > 0);
    this.hud.update(view, camYaw, dt, this.touching);
    this.touch.el.classList.toggle('dim', false);
    this.touch.update(view, dt, this.hud.dialogue.open);
  }

  private fight(view: SimView, camYaw: number, dt: number): void {
    if (!this.battle) { this.battle = new BattleLayer(this.ctx, this.layer); this.screensChanged(); }
    this.battle.update(view, camYaw, dt, this.touching);
  }
}

export function createUi(o: UiDeps): { update(dt: number, camYaw: number): void } {
  const ui = new Ui(o);
  return { update: (dt, camYaw) => ui.update(dt, camYaw) };
}
