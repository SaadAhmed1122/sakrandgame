import { uiSound } from '../core/sound';
import { backdrop, between, Stage, VIEW_H, type GameDeps, type MiniGame } from './game';

/** `price` is rupees per kilogram. */
const FISH = [{ id: 'rohu', min: 0.8, max: 3.2, pull: 0.85, price: 120 }, { id: 'catla', min: 1.5, max: 5, pull: 1.05, price: 110 }, { id: 'singhara', min: 0.6, max: 2.4, pull: 1.25, price: 170 }, { id: 'palla', min: 0.7, max: 1.8, pull: 1.5, price: 320 }] as const;
type Phase = 'ready' | 'cast' | 'wait' | 'bite' | 'reel' | 'gone';
const WATER = 206, BITE_SECONDS = 0.95;

/** Cast, strike when the float goes under, then keep the marker on the fish. */
export class FishingGame implements MiniGame {
  readonly el: HTMLElement;
  readonly action: string;
  private readonly stage: Stage;
  private phase: Phase = 'ready'; private time = 0; private until = 0; private down = false; private message = '';
  private fish: (typeof FISH)[number] = FISH[0]; private kg = 1;
  private marker = 0.3; private speed = 0; private at = 0.4; private goal = 0.5; private line = 0.35; private nibble = 0; private tick = 0;

  constructor(private readonly d: GameDeps) {
    const { t } = d.ctx.i18n;
    this.stage = new Stage(t('mg.fishing.title'));
    this.el = this.stage.el;
    this.action = t('mg.fishing.action');
    this.message = t('mg.fishing.cast');
  }

  get scoreText(): string { return `${this.d.ctx.i18n.t('mg.fishing.line')} ${Math.round(this.line * 100)}%`; }
  timeUp(): void { this.d.end({ score: 0, success: false }); }

  private go(phase: Phase, message: string): void { this.phase = phase; this.time = 0; this.message = message; }

  hold(down: boolean): void {
    this.down = down;
    if (!down) return;
    const { t } = this.d.ctx.i18n;
    if (this.phase === 'ready') { this.go('cast', ''); uiSound('brush'); }
    else if (this.phase === 'wait') { this.go('gone', t('mg.fishing.early')); uiSound('splash'); }
    else if (this.phase === 'bite') this.hook();
  }

  private hook(): void {
    this.fish = FISH[Math.floor(Math.random() * FISH.length)]!;
    this.kg = Math.round(between(this.fish.min, this.fish.max) * 10) / 10;
    this.marker = 0.3; this.at = 0.35; this.speed = 0; this.line = 0.35;
    this.go('reel', '');
    uiSound('splash');
  }

  update(dt: number): void {
    const { t } = this.d.ctx.i18n;
    this.time += dt;
    if (this.phase === 'cast' && this.time > 0.7) { this.go('wait', t('mg.fishing.wait')); this.until = between(2, 5.5); uiSound('splash'); }
    else if (this.phase === 'wait') this.waiting(dt);
    else if (this.phase === 'bite' && this.time > BITE_SECONDS) this.go('gone', t('mg.fishing.lost'));
    else if (this.phase === 'reel') this.reel(dt);
    else if (this.phase === 'gone' && this.time > 1.6) this.go('ready', t('mg.fishing.cast'));
    this.draw();
  }

  private waiting(dt: number): void {
    this.nibble = Math.max(0, this.nibble - dt);
    if (this.nibble <= 0 && Math.random() < dt * 0.45) this.nibble = 0.3;
    if (this.time > this.until) { this.go('bite', this.d.ctx.i18n.t('mg.fishing.bite')); uiSound('splash'); }
  }

  private reel(dt: number): void {
    const { t } = this.d.ctx.i18n;
    this.speed += (this.down ? 2.5 : -2.1) * dt;
    this.speed *= Math.exp(-dt * 1.6);
    this.marker += this.speed * dt;
    if (this.marker < 0.1 || this.marker > 0.9) { this.marker = Math.min(0.9, Math.max(0.1, this.marker)); this.speed *= -0.25; }
    if (Math.random() < dt * 1.1 * this.fish.pull) this.goal = between(0.08, 0.92);
    this.at += (this.goal - this.at) * Math.min(1, dt * 1.5 * this.fish.pull);
    const on = Math.abs(this.marker - this.at) < 0.14;
    this.line = Math.min(1, this.line + (on ? 0.2 : -0.15) * dt);
    this.tick -= dt;
    if (on && this.tick <= 0) { this.tick = 0.13; uiSound('reel'); }
    if (this.line <= 0) { this.go('gone', t('mg.fishing.lost')); uiSound('error'); this.line = 0.35; }
    else if (this.line >= 1) this.landed();
  }

  /** The score is what the catch sells for, because the job pays it out. */
  private landed(): void {
    const { t, dynamic, money } = this.d.ctx.i18n, price = Math.round(this.kg * this.fish.price);
    this.d.end({ score: price, success: price >= this.d.need, note: t('mg.fishing.caught', { name: dynamic(`fish.${this.fish.id}`, this.fish.id), kg: this.kg, price: money(price) }) });
  }

  private draw(): void {
    const { stage } = this;
    if (!stage.begin()) return;
    const { c, w } = stage, now = performance.now() / 1000;
    backdrop(stage, 150, '#7f8f45');
    c.fillStyle = '#5f7436'; for (let x = 0; x < w; x += 22) { c.beginPath(); c.moveTo(x, 172); c.lineTo(x + 6, 138 - ((x * 7) % 19)); c.lineTo(x + 13, 172); c.fill(); }
    c.fillStyle = '#b98f5c'; c.fillRect(0, 170, w, 18);
    c.fillStyle = '#2b6f78'; c.fillRect(0, 186, w, VIEW_H - 186);
    c.strokeStyle = 'rgb(214 240 236 / .4)'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const x = (i * 97 + now * 16) % (w + 60) - 30, y = 200 + ((i * 41) % 150); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 24 + (i % 4) * 9, y); c.stroke(); }
    this.rod(w, now);
    if (this.phase === 'reel') this.bar(w);
    if (this.message) stage.text(this.message, w / 2, 64, this.phase === 'bite' ? 56 : 28, this.phase === 'bite' ? '#f7c163' : '#f6ecd8');
  }

  private rod(w: number, now: number): void {
    const { c } = this.stage, bend = this.phase === 'reel' ? 26 + Math.sin(now * 9) * 5 : this.phase === 'bite' ? 18 : 0, tipX = w * 0.3, tipY = 92 + bend;
    c.fillStyle = '#8a5a34'; c.beginPath(); c.moveTo(0, 330); c.lineTo(110, 300); c.lineTo(128, 318); c.lineTo(0, VIEW_H); c.fill();
    c.strokeStyle = '#3a2417'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(70, 330); c.quadraticCurveTo(w * 0.15, 180 - bend, tipX, tipY); c.stroke();
    if (this.phase === 'ready' || this.phase === 'gone') return;
    const k = this.phase === 'cast' ? Math.min(1, this.time / 0.7) : 1, fx = tipX + (w * 0.56 - tipX) * k, rest = WATER + 48;
    const dip = this.phase === 'bite' ? 15 : this.nibble > 0 && this.phase === 'wait' ? 5 : Math.sin(now * 2.3) * 2, fy = this.phase === 'cast' ? tipY + (rest - tipY) * k - Math.sin(k * Math.PI) * 74 : rest + dip;
    c.strokeStyle = 'rgb(255 255 255 / .8)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(tipX, tipY); c.quadraticCurveTo((tipX + fx) / 2, (tipY + fy) / 2 + (this.phase === 'reel' ? 0 : 38), fx, fy - 10); c.stroke();
    if (this.phase !== 'cast') { c.strokeStyle = 'rgb(214 240 236 / .8)'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(fx, rest + 6, 18 + (this.phase === 'bite' ? Math.sin(now * 20) * 8 + 10 : 0), 5, 0, 0, 7); c.stroke(); }
    c.save(); c.beginPath(); c.rect(0, 0, w, rest + 8); c.clip();
    c.fillStyle = '#f6ecd8'; c.beginPath(); c.ellipse(fx, fy, 8, 13, 0, 0, 7); c.fill(); c.fillStyle = '#c4281c'; c.beginPath(); c.ellipse(fx, fy, 8, 13, 0, Math.PI, 0); c.fill();
    c.restore();
  }

  private bar(w: number): void {
    const { c } = this.stage, x = w * 0.78, top = 26, tall = 300, y = (v: number): number => top + tall * (1 - v);
    c.fillStyle = 'rgb(13 18 40 / .88)'; c.beginPath(); c.roundRect(x - 34, top - 10, 104, tall + 20, 8); c.fill();
    const on = Math.abs(this.marker - this.at) < 0.14;
    c.fillStyle = on ? '#2d8a6d' : '#8c5a20'; c.fillRect(x - 24, y(this.marker + 0.14), 48, tall * 0.28);
    c.strokeStyle = '#f6ecd8'; c.lineWidth = 2; c.strokeRect(x - 24, y(this.marker + 0.14), 48, tall * 0.28);
    const fy = y(this.at);
    c.fillStyle = '#d9e4e6'; c.beginPath(); c.ellipse(x - 2, fy, 15, 8, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + 9, fy); c.lineTo(x + 21, fy - 8); c.lineTo(x + 21, fy + 8); c.fill();
    c.fillStyle = '#0d1228'; c.beginPath(); c.arc(x - 10, fy - 2, 1.8, 0, 7); c.fill();
    c.fillStyle = '#070a1a'; c.fillRect(x + 38, top, 18, tall); c.fillStyle = this.line < 0.25 ? '#ff8f7d' : '#eba63a'; c.fillRect(x + 38, y(this.line), 18, tall * this.line);
  }
}
