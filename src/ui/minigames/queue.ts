import { uiSound } from '../core/sound';
import { backdrop, between, Stage, type GameDeps, type MiniGame } from './game';

const M = 17; // stage units per metre
const MAX_SPEED = 5.2, ACCEL = 3.6, BRAKE = 7, CUT_AFTER = 3.1;
const LENGTH = 9.5; // tractor and trolley, metres

/** The sugar mill queue: close each gap in time, without touching the trolley ahead. */
export class QueueGame implements MiniGame {
  readonly el: HTMLElement;
  readonly action: string;
  private readonly stage: Stage;
  private score = 0; private speed = 0; private gap = 1.5; private going = false; private ahead = 0; private wait = 1.2; private open = 0; private travelled = 0; private settled = true;
  private cutIn = 0; private message = ''; private messageLeft = 0; private good = true;

  constructor(private readonly d: GameDeps) {
    const { t } = d.ctx.i18n;
    this.stage = new Stage(t('mg.queue.title'));
    this.el = this.stage.el;
    this.action = t('mg.hold');
  }

  get scoreText(): string { return `${this.d.ctx.i18n.t('mg.closed')} ${this.score}`; }
  hold(down: boolean): void { this.going = down; }
  timeUp(): void { this.d.end({ score: this.score, success: this.score >= this.d.need }); }

  private say(text: string, good: boolean): void { this.message = text; this.messageLeft = 1.4; this.good = good; }

  update(dt: number): void {
    this.speed = this.going ? Math.min(MAX_SPEED, this.speed + ACCEL * dt) : Math.max(0, this.speed - BRAKE * dt);
    this.wait -= dt;
    if (this.ahead <= 0 && this.wait <= 0 && this.settled) { this.ahead = between(6.5, 12); this.settled = false; this.open = 0; }
    const move = Math.min(this.ahead, 4.6 * dt);
    this.ahead -= move;
    this.gap += move - this.speed * dt;
    this.travelled += this.speed * dt;
    this.messageLeft -= dt;
    this.cutIn = Math.max(0, this.cutIn - dt);
    this.judge(dt);
    this.draw();
  }

  private judge(dt: number): void {
    const { t } = this.d.ctx.i18n;
    if (this.gap <= 0.15) {
      if (this.speed > 0.2) { this.say(t('mg.queue.bump'), false); uiSound('bump'); this.score = Math.max(0, this.score - 1); }
      this.gap = 1.6; this.speed = 0; this.settle();
      return;
    }
    if (this.settled || this.ahead > 0) return;
    if (this.gap < 3 && this.speed < 0.3) { this.score++; this.say(t('mg.queue.good'), true); uiSound('select'); this.settle(); return; }
    if (this.gap > 3.4) this.open += dt;
    if (this.open > CUT_AFTER) { this.gap = 1.4; this.cutIn = 1.5; this.speed = 0; this.say(t('mg.queue.cut'), false); uiSound('error'); this.settle(); }
  }

  private settle(): void { this.settled = true; this.ahead = 0; this.wait = between(0.5, 1.5); this.open = 0; }

  private draw(): void {
    const { stage } = this;
    if (!stage.begin()) return;
    const { c, w } = stage, road = 292, front = Math.min(330, w * 0.42);
    backdrop(stage, 212, '#b88a52');
    this.mill(w * 0.78 - this.travelled * 1.2, 212);
    c.fillStyle = '#4b4a50'; c.fillRect(0, road - 26, w, 62);
    c.fillStyle = '#e8dcc0'; for (let x = -((this.travelled * M) % 80); x < w; x += 80) c.fillRect(x, road + 18, 40, 4);
    this.band(front, road);
    this.rig(front, road, '#2f7d5a', false);
    const lead = front + this.gap * M + LENGTH * M;
    this.rig(lead, road, this.cutIn > 0 ? '#e09a2c' : '#a8372b', this.ahead > 0);
    this.rig(lead + LENGTH * M + 26, road, '#3a5b9c', this.ahead > 0);
    if (!this.settled && this.open > 0) this.rival(front + (this.gap * M) / 2, road);
    if (this.messageLeft > 0) stage.text(this.message, w / 2, 70, 30, this.good ? '#a9f0c8' : '#ffb3a4');
  }

  /** Paint on the road where the front wheels should stop. */
  private band(front: number, road: number): void {
    const { c } = this.stage, end = front + this.gap * M;
    c.fillStyle = this.gap < 3 ? 'rgb(139 217 177 / .85)' : 'rgb(247 193 99 / .75)';
    c.fillRect(end - 3 * M, road + 2, 3 * M - 3, 9);
  }

  private mill(x: number, y: number): void {
    const { c } = this.stage;
    c.fillStyle = '#d9cba8'; c.fillRect(x, y - 58, 190, 58);
    c.fillStyle = '#b9a67e'; for (let i = 0; i < 9; i++) c.fillRect(x + 8 + i * 21, y - 48, 3, 48);
    for (const [dx, tall] of [[24, 128], [58, 112]] as const) for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#f1e6d0' : '#a32b22'; c.fillRect(x + dx, y - 58 - (tall / 6) * (i + 1), 15, tall / 6 + 1); }
  }

  /** Tractor with a cane trolley. `x` is its nose. */
  private rig(x: number, y: number, color: string, moving: boolean): void {
    const { c } = this.stage, back = x - LENGTH * M, bob = moving || (x < 400 && this.speed > 0.2) ? Math.sin(performance.now() / 45) * 0.9 : 0;
    c.save(); c.translate(0, bob);
    c.fillStyle = '#5b7f2e'; c.beginPath(); c.moveTo(back, y - 32); c.lineTo(back + 4, y - 84); c.quadraticCurveTo(back + 50, y - 104, back + 96, y - 84); c.lineTo(back + 100, y - 32); c.fill();
    c.strokeStyle = '#a9bd58'; c.lineWidth = 2; for (let i = 0; i < 13; i++) { c.beginPath(); c.moveTo(back + 4 + i * 7.6, y - 34); c.lineTo(back + 8 + i * 7.2, y - 88); c.stroke(); }
    c.fillStyle = color; c.fillRect(back - 2, y - 38, 104, 15); c.fillStyle = '#eba63a'; c.fillRect(back - 2, y - 32, 104, 3);
    c.fillStyle = '#23262f'; c.fillRect(back + 100, y - 24, 16, 4);
    c.fillStyle = color; c.fillRect(x - 34, y - 44, 34, 20); c.fillRect(x - 58, y - 38, 30, 16); c.fillStyle = '#23262f'; c.fillRect(x - 20, y - 64, 4, 20); c.fillRect(x - 55, y - 74, 3, 38); c.fillRect(x - 30, y - 74, 3, 32); c.fillStyle = '#f1e6d0'; c.fillRect(x - 60, y - 78, 36, 5);
    c.fillStyle = '#7a4a2f'; c.beginPath(); c.arc(x - 44, y - 56, 6, 0, 7); c.fill(); c.fillStyle = '#e9e2d2'; c.fillRect(x - 51, y - 50, 14, 14);
    this.wheel(back + 20, y - 14, 15); this.wheel(back + 78, y - 14, 15); this.wheel(x - 46, y - 18, 20); this.wheel(x - 8, y - 11, 11);
    c.restore();
  }

  private wheel(x: number, y: number, r: number): void {
    const { c } = this.stage;
    c.fillStyle = '#1d1f27'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.fillStyle = '#eba63a'; c.beginPath(); c.arc(x, y, r * 0.5, 0, 7); c.fill();
  }

  /** A pickup edging in from the verge while the gap stays open. */
  private rival(x: number, road: number): void {
    const { c } = this.stage, k = Math.min(1, this.open / CUT_AFTER), y = road + 66 - k * 30;
    c.globalAlpha = 0.35 + k * 0.65;
    c.fillStyle = '#e09a2c'; c.fillRect(x - 26, y - 30, 52, 20); c.fillRect(x - 2, y - 46, 24, 18); c.fillStyle = '#bfe0e2'; c.fillRect(x + 3, y - 42, 15, 11);
    this.wheel(x - 15, y - 10, 9); this.wheel(x + 15, y - 10, 9);
    c.globalAlpha = 1;
  }
}
