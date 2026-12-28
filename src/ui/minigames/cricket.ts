import { uiSound } from '../core/sound';
import { backdrop, between, Stage, type GameDeps, type MiniGame } from './game';

const BALLS = 12, WICKETS = 3, GROUND = 296;

/** Two overs in the colony ground. Swing as the ball reaches the bat. */
export class CricketGame implements MiniGame {
  readonly el: HTMLElement;
  readonly action: string;
  private readonly stage: Stage;
  private runs = 0; private balls = BALLS; private wickets = WICKETS;
  private phase: 'run' | 'fly' | 'hit' | 'after' = 'after';
  private time = 0; private flight = 1; private bounce = 0.6; private swing = -1; private pace = 1;
  private message = ''; private good = true; private hitPower = 0;

  constructor(private readonly d: GameDeps) {
    const { t } = d.ctx.i18n;
    this.stage = new Stage(t('mg.cricket.title'));
    this.el = this.stage.el;
    this.action = t('mg.cricket.hit');
    this.time = -0.6;
  }

  get scoreText(): string { const { t } = this.d.ctx.i18n; return `${t('mg.cricket.runs')} ${this.runs} · ${t('mg.cricket.balls')} ${this.balls}`; }
  timeUp(): void { this.finish(); }
  private finish(): void { this.d.end({ score: this.runs, success: this.runs >= this.d.need }); }

  private bowl(): void {
    if (this.balls <= 0 || this.wickets <= 0) { this.finish(); return; }
    this.phase = 'run'; this.time = 0; this.pace = between(0.85, 1.25); this.flight = 1.02 / this.pace; this.bounce = between(0.52, 0.74); this.swing = -1; this.message = '';
  }

  hold(down: boolean): void {
    if (!down || this.phase !== 'fly' || this.swing >= 0) return;
    this.swing = 0;
    const off = Math.abs(this.time - this.flight);
    if (off > 0.17) { uiSound('brush'); return; }
    const runs = off < 0.035 ? 6 : off < 0.07 ? 4 : off < 0.115 ? 2 : 1, { t } = this.d.ctx.i18n;
    this.runs += runs; this.balls--; this.hitPower = runs; this.phase = 'hit'; this.time = 0; this.good = true;
    this.message = runs === 6 ? t('mg.cricket.six') : runs === 4 ? t('mg.cricket.four') : t('mg.cricket.ones', { n: runs });
    uiSound('bat');
    if (runs >= 4) uiSound('crowd');
  }

  update(dt: number): void {
    this.time += dt;
    if (this.swing >= 0) this.swing += dt;
    if (this.phase === 'after' && this.time > 0.9) this.bowl();
    else if (this.phase === 'run' && this.time > 0.95) { this.phase = 'fly'; this.time = 0; }
    else if (this.phase === 'fly' && this.time > this.flight + 0.16) this.missed();
    else if (this.phase === 'hit' && this.time > 1.35) { this.phase = 'after'; this.time = 0.2; }
    this.draw();
  }

  private missed(): void {
    const { t } = this.d.ctx.i18n, straight = this.swing >= 0 || Math.random() < 0.6;
    this.balls--; this.good = false; this.phase = 'after'; this.time = 0;
    if (straight) { this.wickets--; this.message = t('mg.cricket.out'); uiSound('bowled'); } else this.message = t('mg.cricket.dot');
  }

  private draw(): void {
    const { stage } = this;
    if (!stage.begin()) return;
    const { c, w } = stage, bat = Math.max(120, w * 0.2), bowler = Math.min(w - 60, w * 0.86);
    backdrop(stage, 190, '#a8a05a');
    c.fillStyle = '#c4a06a'; c.fillRect(0, 262, w, 60);
    this.crowd(w);
    c.fillStyle = '#d8b885'; c.beginPath(); c.moveTo(bat - 60, GROUND + 14); c.lineTo(bowler + 40, GROUND + 14); c.lineTo(bowler + 20, GROUND - 6); c.lineTo(bat - 40, GROUND - 6); c.fill();
    this.stumps(bat - 26, this.phase === 'after' && !this.good && this.message === this.d.ctx.i18n.t('mg.cricket.out'));
    this.stumps(bowler - 26, false);
    this.timing(bat);
    this.bowler(bowler);
    this.batter(bat);
    this.ball(bat, bowler);
    if (this.message) stage.text(this.message, w / 2, 76, this.hitPower === 6 && this.good ? 52 : 38, this.good ? '#f7c163' : '#ffb3a4');
    for (let i = 0; i < WICKETS; i++) { c.fillStyle = i < this.wickets ? '#f6ecd8' : 'rgb(13 18 40 / .5)'; c.fillRect(w - 24 - i * 14, 16, 5, 24); }
  }

  private crowd(w: number): void {
    const { c } = this.stage, cheer = this.phase === 'hit' && this.hitPower >= 4 ? Math.abs(Math.sin(this.time * 11)) * 6 : 0, cloth = ['#a32b22', '#f1e6d0', '#22345f', '#2d8a6d', '#eba63a'];
    c.fillStyle = '#7f6a48'; c.fillRect(0, 176, w, 20);
    for (let i = 0; i < w / 17; i++) { const x = i * 17 + 6, y = 172 - (i % 3) * 3 - (i % 2 ? cheer : cheer * 0.6); c.fillStyle = cloth[(i * 7) % 5]!; c.fillRect(x - 5, y, 11, 16); c.fillStyle = '#6b4128'; c.beginPath(); c.arc(x, y - 4, 4.5, 0, 7); c.fill(); }
  }

  private stumps(x: number, broken: boolean): void {
    const { c } = this.stage;
    c.strokeStyle = '#f6ecd8'; c.lineWidth = 3.5; c.lineCap = 'round';
    for (const i of [-1, 0, 1]) { const lean = broken ? i * 12 - 9 : 0; c.beginPath(); c.moveTo(x + i * 5, GROUND); c.lineTo(x + i * 5 + lean, GROUND - 44 + (broken ? 8 : 0)); c.stroke(); }
  }

  /** A ring on the ground at the bat, closing as the ball arrives. */
  private timing(bat: number): void {
    if (this.phase !== 'fly') return;
    const { c } = this.stage, left = Math.max(0, 1 - this.time / this.flight);
    c.strokeStyle = left < 0.12 ? '#a9f0c8' : 'rgb(246 236 216 / .75)'; c.lineWidth = 4;
    c.beginPath(); c.ellipse(bat + 22, GROUND + 6, 13 + left * 60, 5 + left * 20, 0, 0, 7); c.stroke();
  }

  private figure(x: number, body: string, lean: number, stride: number): void {
    const { c } = this.stage;
    c.save(); c.translate(x, GROUND); c.rotate(lean);
    c.strokeStyle = '#efe6d2'; c.lineWidth = 10; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-3, -42); c.lineTo(-8 - stride, -2); c.moveTo(3, -42); c.lineTo(9 + stride, -2); c.stroke();
    c.fillStyle = body; c.beginPath(); c.roundRect(-13, -84, 26, 48, 7); c.fill();
    c.fillStyle = '#6b4128'; c.beginPath(); c.arc(0, -96, 10, 0, 7); c.fill();
    c.fillStyle = '#a32b22'; c.beginPath(); c.arc(0, -99, 10.5, Math.PI, 0); c.fill();
    c.restore();
  }

  private bowler(x: number): void {
    const { c } = this.stage, run = this.phase === 'run' ? Math.max(0, 0.95 - this.time) * 72 : 0, arm = this.phase === 'run' ? this.time * 7 - 3.6 : this.phase === 'fly' ? 3.6 : 0.4;
    this.figure(x + run, '#22345f', -0.08, this.phase === 'run' ? Math.sin(this.time * 24) * 11 : 0);
    c.strokeStyle = '#22345f'; c.lineWidth = 8; c.beginPath(); c.moveTo(x + run - 4, GROUND - 76); c.lineTo(x + run - 4 - Math.sin(arm) * 32, GROUND - 76 + Math.cos(arm) * 32); c.stroke();
  }

  private batter(x: number): void {
    const { c } = this.stage;
    this.figure(x, '#2d8a6d', 0.05, 2);
    const k = this.swing < 0 ? 0 : Math.min(1, this.swing / 0.13), a = 0.5 - k * 2.5;
    c.save(); c.translate(x + 12, GROUND - 60); c.rotate(a);
    c.strokeStyle = '#2d8a6d'; c.lineWidth = 8; c.beginPath(); c.moveTo(-10, -12); c.lineTo(2, 10); c.stroke();
    c.fillStyle = '#3a2417'; c.fillRect(-2.5, 6, 5, 14); c.fillStyle = '#e2bd7e'; c.beginPath(); c.roundRect(-6, 18, 12, 40, 4); c.fill();
    c.restore();
  }

  private ball(bat: number, bowler: number): void {
    const { c } = this.stage;
    let x: number, y: number;
    if (this.phase === 'fly') {
      const k = Math.min(1.12, this.time / this.flight), b = this.bounce;
      x = bowler - 14 + (bat + 24 - bowler + 14) * k;
      y = k < b ? GROUND - 106 * (1 - (k / b) ** 2) : GROUND - Math.sin(((k - b) / (1.35 - b)) * Math.PI * 0.62) * 52;
    } else if (this.phase === 'hit') {
      const k = this.time, high = this.hitPower === 6 ? 330 : this.hitPower === 4 ? 70 : 26;
      x = bat + 30 + k * (190 + this.hitPower * 85); y = Math.min(GROUND + 4, GROUND - 38 - high * k * (1.5 - k) * 1.5);
    } else return;
    c.fillStyle = '#c4281c'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.strokeStyle = '#f6ecd8'; c.lineWidth = 1.5; c.stroke();
  }
}
