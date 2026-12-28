import type { TouchState } from '../core/types';
import { h } from '../core/dom';

const REACH = 56; // px from the middle to full speed

/** Floating joystick: it appears where the thumb lands. Pushing well past the edge sprints. */
export class Stick {
  readonly el = h('div.stick', { hidden: true }, h('i', null));
  private readonly knob = this.el.firstElementChild as HTMLElement;
  private pointer: number | null = null;
  private x0 = 0; private y0 = 0;

  constructor(private readonly state: TouchState) {}

  get active(): boolean { return this.pointer !== null; }

  down(id: number, x: number, y: number): void {
    if (this.pointer !== null) return;
    this.pointer = id;
    this.x0 = x; this.y0 = y;
    this.el.hidden = false;
    this.el.style.transform = `translate(${x}px, ${y}px)`;
    this.move(id, x, y);
  }

  move(id: number, x: number, y: number): boolean {
    if (id !== this.pointer) return false;
    let dx = x - this.x0, dy = y - this.y0;
    const d = Math.hypot(dx, dy), over = d / REACH;
    if (d > REACH) { dx *= REACH / d; dy *= REACH / d; }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const mag = Math.min(1, over), live = mag < 0.14 ? 0 : (mag - 0.14) / 0.86, k = d > 0 ? live / Math.max(1e-6, Math.min(d, REACH)) : 0;
    this.state.moveX = dx * k;
    this.state.moveY = -dy * k;
    this.el.classList.toggle('sprinting', over > 1.55);
    this.state.sprint = over > 1.55;
    return true;
  }

  up(id: number): boolean {
    if (id !== this.pointer) return false;
    this.release();
    return true;
  }

  release(): void {
    this.pointer = null;
    this.el.hidden = true;
    this.state.moveX = this.state.moveY = 0;
    this.state.sprint = false;
  }
}
