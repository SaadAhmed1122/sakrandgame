import type { StringKey } from '../core/i18n';
import { button, h } from '../core/dom';
import type { IconName } from '../core/icons';
import { uiSound } from '../core/sound';
import { between, Stage, VIEW_H, type GameDeps, type MiniGame } from './game';

type Side = 'north' | 'east' | 'south' | 'west';
const SIDES: readonly { id: Side; dx: number; dy: number; icon: IconName; key: string }[] = [
  { id: 'north', dx: 0, dy: 1, icon: 'down', key: 'ArrowUp' }, { id: 'east', dx: -1, dy: 0, icon: 'left', key: 'ArrowRight' }, { id: 'south', dx: 0, dy: -1, icon: 'up', key: 'ArrowDown' }, { id: 'west', dx: 1, dy: 0, icon: 'right', key: 'ArrowLeft' },
];
interface Car { side: number; s: number; v: number; len: number; color: string; kind: number }
const BOX = 58, STOP = -BOX - 10, LANE = 24, PAINT = ['#a32b22', '#2d8a6d', '#eba63a', '#3a5b9c', '#f1e6d0', '#8a4f7d'] as const;

/** Seen from above: wave one road through at a time and let the crossing clear before switching. */
export class TrafficGame implements MiniGame {
  readonly el: HTMLElement;
  readonly foot: readonly HTMLElement[];
  private readonly stage: Stage;
  private readonly cars: Car[] = [];
  private readonly next = [0, 0, 0, 0];
  private open = -1; private passed = 0; private jam = 0; private flash = 0;

  constructor(private readonly d: GameDeps) {
    const { t } = d.ctx.i18n;
    this.stage = new Stage(t('mg.traffic.title'));
    this.el = this.stage.el;
    this.foot = [h('div.dirs', { role: 'group', 'aria-label': t('mg.traffic.title') }, ...SIDES.map((s, i) => {
      const b = button(t(`mg.traffic.${s.id}` as StringKey), () => this.wave(i), { kind: 'quiet', icon: s.icon, sound: null });
      b.setAttribute('aria-pressed', 'false');
      return b;
    }))];
    this.el.addEventListener('pointerdown', (e) => {
      const p = this.stage.at(e), x = p.x - this.stage.w / 2, y = p.y - VIEW_H / 2;
      this.wave(Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0);
    });
    for (let i = 0; i < 4; i++) { for (let k = 0; k < 3; k++) this.arrive(i); this.next[i] = between(1, 4); }
  }

  get scoreText(): string { return `${this.d.ctx.i18n.t('mg.traffic.passed')} ${this.passed}`; }
  timeUp(): void { this.d.end({ score: this.passed, success: this.passed >= this.d.need }); }

  key(e: KeyboardEvent, down: boolean): boolean {
    const i = SIDES.findIndex((s) => s.key === e.key);
    if (i < 0) return false;
    if (down && !e.repeat) this.wave(i);
    return true;
  }

  private wave(i: number): void {
    this.open = this.open === i ? -1 : i;
    uiSound('whistle');
    [...this.foot[0]!.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === this.open)));
  }

  private arrive(side: number): void {
    const mine = this.cars.filter((c) => c.side === side), last = Math.min(STOP + 18, ...mine.map((c) => c.s - c.len));
    if (last < -this.reach(side) - 40) return;
    const kind = Math.floor(Math.random() * 4);
    this.cars.push({ side, s: last - 18, v: 0, len: [30, 22, 44, 34][kind]!, color: PAINT[Math.floor(Math.random() * PAINT.length)]!, kind });
  }

  private reach(side: number): number { return side % 2 ? this.stage.w / 2 : VIEW_H / 2; }

  update(dt: number): void {
    for (let i = 0; i < 4; i++) if ((this.next[i]! -= dt) <= 0) { this.next[i] = between(1.7, 3.6); this.arrive(i); }
    if (this.jam > 0) { this.jam -= dt; if (this.jam <= 0) this.clearBox(); } else { this.drive(dt); this.check(); }
    this.flash += dt;
    this.draw();
  }

  private drive(dt: number): void {
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i]!;
      let room = Infinity;
      for (const o of this.cars) if (o !== c && o.side === c.side && o.s > c.s) room = Math.min(room, o.s - o.len - c.s - 8);
      if (c.side !== this.open && c.s <= STOP + 1) room = Math.min(room, STOP - c.s);
      const want = Math.max(0, Math.min(128, room * 3.4));
      c.v += Math.max(-420 * dt, Math.min(130 * dt, want - c.v));
      c.s += Math.max(0, c.v) * dt;
      if (c.s - c.len > this.reach(c.side) + 10) { this.cars.splice(i, 1); this.passed++; uiSound('move'); }
    }
  }

  private inBox(c: Car): boolean { return c.s > STOP + 8 && c.s - c.len < BOX; }

  private centre(c: Car): { x: number; y: number } {
    const d = SIDES[c.side]!, s = c.s - c.len / 2;
    // Traffic keeps left: the lane is to the driver's left.
    return { x: d.dx * s + d.dy * LANE, y: d.dy * s - d.dx * LANE };
  }

  private check(): void {
    for (const a of this.cars) for (const b of this.cars) {
      if (a.side >= b.side || (a.side + b.side) % 2 === 0 || !this.inBox(a) || !this.inBox(b)) continue;
      const p = this.centre(a), q = this.centre(b), across = a.side % 2 ? [a, b] : [b, a];
      if (Math.abs(p.x - q.x) < across[0]!.len / 2 + 9 && Math.abs(p.y - q.y) < across[1]!.len / 2 + 9) { this.jam = 2.8; uiSound('trip'); return; }
    }
  }

  private clearBox(): void { for (let i = this.cars.length - 1; i >= 0; i--) if (this.inBox(this.cars[i]!)) this.cars.splice(i, 1); }

  private draw(): void {
    const { stage } = this;
    if (!stage.begin()) return;
    const { c, w } = stage;
    c.fillStyle = '#b8935f'; c.fillRect(0, 0, w, VIEW_H);
    c.translate(w / 2, VIEW_H / 2);
    this.shops(w);
    c.fillStyle = '#55545a'; c.fillRect(-BOX + 10, -VIEW_H, (BOX - 10) * 2, VIEW_H * 2); c.fillRect(-w, -BOX + 10, w * 2, (BOX - 10) * 2);
    c.fillStyle = '#e8dcc0';
    for (let i = 70; i < w / 2 + 40; i += 38) { c.fillRect(i, -2, 20, 4); c.fillRect(-i - 20, -2, 20, 4); if (i < VIEW_H / 2) { c.fillRect(-2, i, 4, 20); c.fillRect(-2, -i - 20, 4, 20); } }
    SIDES.forEach((s, i) => { c.fillStyle = i === this.open ? '#8bd9b1' : '#ff8f7d'; const at = -BOX - 5; c.save(); c.transform(s.dx, s.dy, -s.dy, s.dx, 0, 0); c.fillRect(at, -46, 6, 44); c.restore(); });
    for (const car of this.cars) this.car(car);
    this.officer();
    c.translate(-w / 2, -VIEW_H / 2);
    if (this.jam > 0) stage.text(this.d.ctx.i18n.t('mg.traffic.jam'), w / 2, 40, 26, '#ffb3a4');
  }

  private shops(w: number): void {
    const { c } = this.stage;
    for (let i = 0; i < 12; i++) for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
      const x = sx * (100 + i * 64), y = sy * 116;
      if (Math.abs(x) > w / 2 + 60) continue;
      c.fillStyle = ['#d9d2c3', '#c98f6a', '#cbb88f'][(i + (sx > 0 ? 1 : 0)) % 3]!; c.fillRect(x - 28, y - 44, 56, 88);
      c.fillStyle = ['#a9573f', '#4f8f95', '#6e9a5b'][(i + (sy > 0 ? 1 : 0)) % 3]!; c.fillRect(x - 28, y - sy * 44 - (sy > 0 ? 0 : 9), 56, 9);
    }
  }

  private car(car: Car): void {
    const { c } = this.stage, s = SIDES[car.side]!, p = this.centre(car), l = car.len, wide = car.kind === 1 ? 14 : car.kind === 2 ? 22 : 18;
    c.save(); c.translate(p.x, p.y); c.transform(s.dx, s.dy, -s.dy, s.dx, 0, 0);
    c.fillStyle = 'rgb(13 18 40 / .35)'; c.beginPath(); c.roundRect(-l / 2 + 3, -wide / 2 + 4, l, wide, 5); c.fill();
    c.fillStyle = car.color; c.beginPath(); c.roundRect(-l / 2, -wide / 2, l, wide, car.kind === 1 ? 7 : 4); c.fill();
    c.fillStyle = '#22303f'; c.fillRect(l / 2 - (car.kind === 2 ? 9 : 12), -wide / 2 + 3, 5, wide - 6);
    if (car.kind === 2) { c.strokeStyle = '#eba63a'; c.lineWidth = 2; c.strokeRect(-l / 2 + 3, -wide / 2 + 3, l - 16, wide - 6); }
    if (this.jam > 0 && this.inBox(car) && Math.floor(this.flash * 6) % 2) { c.fillStyle = '#ffdf80'; c.fillRect(l / 2 - 3, -wide / 2, 4, 5); c.fillRect(l / 2 - 3, wide / 2 - 5, 4, 5); }
    c.restore();
  }

  private officer(): void {
    const { c } = this.stage;
    c.fillStyle = '#f6ecd8'; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); c.fillStyle = '#a32b22'; c.beginPath(); c.arc(0, 0, 9.5, 0, 7); c.fill();
    if (this.open < 0) return;
    const s = SIDES[this.open]!;
    c.strokeStyle = '#f6ecd8'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-s.dx * 19, -s.dy * 19); c.stroke();
  }
}
