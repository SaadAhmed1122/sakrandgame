import { button } from '../core/dom';
import { uiSound } from '../core/sound';
import { Stage, VIEW_H, type GameDeps, type MiniGame } from './game';

const W = 420, H = 100; // paint grid
const INSIDE = 1, PAINTED = 2;
const BRUSH = 4.1;

/** Repaint SAKRAND JN. The score is how much is filled, less what is spilled. */
export class SignPaintGame implements MiniGame {
  readonly el: HTMLElement;
  readonly foot: readonly HTMLElement[];
  private readonly stage: Stage;
  private readonly cells = new Uint8Array(W * H);
  private readonly paint = document.createElement('canvas');
  private readonly guide = document.createElement('canvas');
  private readonly p: CanvasRenderingContext2D;
  private total = 1; private filled = 0; private spilled = 0; private ready = false;
  private x = W / 2; private y = H / 2; private lastX = -1; private lastY = -1; private down = false; private brushing = 0;
  private readonly keys = new Set<string>();

  constructor(private readonly d: GameDeps) {
    const { t } = d.ctx.i18n;
    this.stage = new Stage(t('mg.sign_paint.title'));
    this.el = this.stage.el;
    this.paint.width = this.guide.width = W * 4; this.paint.height = this.guide.height = H * 4;
    const p = this.paint.getContext('2d');
    if (!p) throw new Error('2D canvas is not available, so the sign cannot be painted');
    this.p = p;
    this.foot = [button(t('mg.sign_paint.done'), () => this.timeUp(), { icon: 'check' })];
    void document.fonts.load("80px 'Anton SC'", 'SAKRAND JN').then(() => this.letters(), (err: unknown) => { console.warn('Sign font did not load; using the fallback', err); this.letters(); });
    this.pointer();
  }

  private letters(): void {
    const g = this.guide.getContext('2d', { willReadFrequently: true })!;
    g.scale(4, 4);
    g.font = "78px 'Anton SC', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '5px';
    g.fillStyle = '#000'; g.fillText('SAKRAND JN', W / 2 + 2, H / 2 + 5, W - 16);
    const { data } = g.getImageData(0, 0, W * 4, H * 4);
    this.total = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * 4 + 2) * W * 16 + (x * 4 + 2) * 4 + 3]! > 100) { this.cells[y * W + x] = INSIDE; this.total++; }
    this.ready = true;
  }

  private pointer(): void {
    const { el } = this, move = (e: PointerEvent): void => { const s = this.stage.at(e), f = this.frame(); this.x = (s.x - f.x) / f.k; this.y = (s.y - f.y) / f.k; };
    el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); move(e); this.lastX = this.x; this.lastY = this.y; this.down = true; this.stroke(); });
    el.addEventListener('pointermove', (e) => { move(e); if (this.down && e.buttons) this.stroke(); });
    for (const type of ['pointerup', 'pointercancel'] as const) el.addEventListener(type, () => { this.down = false; this.lastX = -1; });
  }

  /** Where the board sits on the stage. */
  private frame(): { x: number; y: number; k: number } {
    const k = Math.min((this.stage.w - 60) / W, 250 / H);
    return { x: (this.stage.w - W * k) / 2, y: 196 - (H * k) / 2, k };
  }

  get scoreText(): string { const { t } = this.d.ctx.i18n; return `${t('mg.sign_paint.fill')} ${this.percent(this.filled)}% · ${t('mg.sign_paint.spill')} ${this.percent(this.spilled)}%`; }
  private percent(n: number): number { return Math.round((n / this.total) * 100); }
  timeUp(): void { const score = Math.max(0, Math.min(100, this.percent(this.filled) - Math.round(this.percent(this.spilled) * 0.6))); this.d.end({ score, success: score >= this.d.need }); }

  key(e: KeyboardEvent, down: boolean): boolean {
    if (!e.key.startsWith('Arrow') && e.key !== ' ') return false;
    if (down) this.keys.add(e.key); else this.keys.delete(e.key);
    if (e.key === ' ' && !down) this.lastX = -1;
    return true;
  }

  private stroke(): void {
    if (!this.ready) return;
    const fromX = this.lastX < 0 ? this.x : this.lastX, fromY = this.lastX < 0 ? this.y : this.lastY, n = Math.max(1, Math.ceil(Math.hypot(this.x - fromX, this.y - fromY) / 1.5));
    for (let i = 1; i <= n; i++) this.stamp(fromX + ((this.x - fromX) * i) / n, fromY + ((this.y - fromY) * i) / n);
    const { p } = this;
    p.strokeStyle = '#16171c'; p.lineCap = 'round'; p.lineWidth = BRUSH * 8; p.beginPath(); p.moveTo(fromX * 4, fromY * 4); p.lineTo(this.x * 4 + 0.01, this.y * 4); p.stroke();
    if (n > 1 && performance.now() - this.brushing > 110) { this.brushing = performance.now(); uiSound('brush'); }
    this.lastX = this.x; this.lastY = this.y;
  }

  private stamp(cx: number, cy: number): void {
    for (let y = Math.max(0, Math.floor(cy - BRUSH)); y <= Math.min(H - 1, cy + BRUSH); y++) for (let x = Math.max(0, Math.floor(cx - BRUSH)); x <= Math.min(W - 1, cx + BRUSH); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > BRUSH * BRUSH) continue;
      const i = y * W + x, v = this.cells[i]!;
      if (v & PAINTED) continue;
      this.cells[i] = v | PAINTED;
      if (v & INSIDE) this.filled++; else this.spilled++;
    }
  }

  update(dt: number): void {
    const k = this.keys, v = 62 * dt;
    if (k.size) {
      this.x = Math.min(W, Math.max(0, this.x + ((k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0)) * v));
      this.y = Math.min(H, Math.max(0, this.y + ((k.has('ArrowDown') ? 1 : 0) - (k.has('ArrowUp') ? 1 : 0)) * v));
      if (k.has(' ')) this.stroke();
    }
    this.draw();
  }

  private draw(): void {
    const { stage } = this;
    if (!stage.begin()) return;
    const { c, w } = stage, f = this.frame(), bw = W * f.k, bh = H * f.k;
    c.fillStyle = '#b57f33'; c.fillRect(0, 0, w, VIEW_H);
    c.strokeStyle = 'rgb(94 58 18 / .45)'; c.lineWidth = 1.5;
    for (let y = 0; y < VIEW_H; y += 18) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let x = (y / 18) % 2 ? 0 : 22; x < w; x += 44) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 18); c.stroke(); } }
    c.fillStyle = 'rgb(40 22 8 / .4)'; c.fillRect(f.x - 12, f.y - 4, bw + 34, bh + 28);
    c.fillStyle = '#1b1b1f'; c.fillRect(f.x - 14, f.y - 14, bw + 28, bh + 28); c.fillStyle = '#f7f1e1'; c.fillRect(f.x - 7, f.y - 7, bw + 14, bh + 14);
    c.globalAlpha = 0.2; c.drawImage(this.guide, f.x, f.y, bw, bh); c.globalAlpha = 1;
    c.drawImage(this.paint, f.x, f.y, bw, bh);
    const bx = f.x + this.x * f.k, by = f.y + this.y * f.k;
    c.strokeStyle = '#a32b22'; c.lineWidth = 2.5; c.beginPath(); c.arc(bx, by, BRUSH * f.k, 0, 7); c.stroke();
    c.save(); c.translate(bx, by); c.rotate(0.65); c.fillStyle = '#16171c'; c.fillRect(-4, -20, 8, 18); c.fillStyle = '#c9ccd1'; c.fillRect(-5, -31, 10, 12); c.fillStyle = '#a32b22'; c.fillRect(-3.5, -78, 7, 48); c.restore();
  }
}
