import type { UiContext } from '../core/types';
import { h } from '../core/dom';

export interface GameEnd { score: number; success: boolean; note?: string }

export interface GameDeps {
  ctx: UiContext;
  /** Score that counts as a pass, already in this game's own units. */
  need: number;
  seconds: number;
  end(result: GameEnd): void;
}

/** One small game. The host shows help, time and score around it and reports the result. */
export interface MiniGame {
  readonly el: HTMLElement;
  /** Shown next to the time. */
  readonly scoreText: string;
  update(dt: number): void;
  /** Main action: button, tap on the picture, Space, or gamepad A. */
  hold?(down: boolean): void;
  /** Label of the big action button. Without it the game has no such button. */
  readonly action?: string;
  /** Returns true when the key was used. */
  key?(e: KeyboardEvent, down: boolean): boolean;
  /** Extra buttons for the bottom row. */
  readonly foot?: readonly HTMLElement[];
  /** What happens when the clock runs out. */
  timeUp(): void;
}

export const VIEW_H = 360;

/** A canvas 360 units high whose width follows the screen, so phones and desktops see the same game. */
export class Stage {
  readonly el = h('canvas.stage', { role: 'img' });
  readonly c: CanvasRenderingContext2D;
  w = 720;
  /** Device pixels per unit. */
  k = 1;
  constructor(label: string) {
    this.el.setAttribute('aria-label', label);
    const c = this.el.getContext('2d');
    if (!c) throw new Error('2D canvas is not available, so this game cannot be drawn');
    this.c = c;
  }

  /** Fit to the element and clear. Returns false while the element has no size. */
  begin(): boolean {
    const ratio = Math.min(2, window.devicePixelRatio || 1), cw = this.el.clientWidth, ch = this.el.clientHeight;
    if (!cw || !ch) return false;
    const pw = Math.round(cw * ratio), ph = Math.round(ch * ratio);
    if (this.el.width !== pw || this.el.height !== ph) { this.el.width = pw; this.el.height = ph; }
    this.k = ph / VIEW_H;
    this.w = pw / this.k;
    this.c.setTransform(this.k, 0, 0, this.k, 0, 0);
    return true;
  }

  /** Pointer position in stage units. */
  at(e: PointerEvent): { x: number; y: number } {
    const r = this.el.getBoundingClientRect(), k = VIEW_H / r.height;
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
  }

  text(value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center'): void {
    const { c } = this;
    c.font = `800 ${size}px ${getComputedStyle(this.el).fontFamily}`;
    c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = size * 0.22; c.strokeStyle = '#0d1228'; c.strokeText(value, x, y);
    c.fillStyle = color; c.fillText(value, x, y);
  }
}

export const between = (a: number, b: number): number => a + Math.random() * (b - a);

/** Flat painted ground and sky shared by the outdoor games. */
export function backdrop(s: Stage, horizon: number, ground: string): void {
  const { c } = s;
  const bands = ['#3b6ea5', '#6d9cc0', '#a9c3c6', '#e3cfa0'];
  bands.forEach((color, i) => { c.fillStyle = color; c.fillRect(0, (horizon / bands.length) * i, s.w, horizon / bands.length + 1); });
  c.fillStyle = ground;
  c.fillRect(0, horizon, s.w, VIEW_H - horizon);
}
