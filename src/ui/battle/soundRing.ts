import type { SoundCue } from '../../core/battle';
import { h, toggleCell } from '../core/dom';
import { icon } from '../core/icons';
import { CUE_ICON } from './marks';
import { onScreen } from './math';
import { MOST_CUES } from '../../audio/battle/cues';

const KINDS = ['step', 'shot', 'vehicle', 'explosion'] as const;

/** One sign on the ring. All four icons are there from the start; a class shows the right one. */
class Sign {
  readonly el = h('i.cue', { hidden: true }, h('b', null, ...KINDS.map((k) => { const s = icon(CUE_ICON[k]); s.classList.add(`k-${k}`); return s; })), h('u', null));
  private readonly inner = this.el.firstElementChild as HTMLElement;
  private readonly up = toggleCell(this.el, 'above'); private readonly down = toggleCell(this.el, 'below');
  private kind = ''; private angle = NaN; private size = NaN; private alpha = NaN;

  show(q: SoundCue, angle: number): void {
    if (this.el.hidden) this.el.hidden = false;
    if (q.kind !== this.kind) { this.kind = q.kind; this.el.dataset['kind'] = q.kind; }
    const a = Math.round(angle * 57.2958), size = Math.round((1.25 - Math.min(0.6, q.metres / 200)) * 20) / 20, alpha = Math.round(Math.min(1, 0.3 + q.strength * 1.6) * 20) / 20;
    if (a !== this.angle || size !== this.size) {
      this.angle = a; this.size = size;
      this.el.style.transform = `rotate(${a}deg) translateY(calc(var(--ring) * -1))`;
      this.inner.style.transform = `rotate(${-a}deg) scale(${size})`;
    }
    if (alpha !== this.alpha) { this.alpha = alpha; this.el.style.opacity = String(alpha); }
    this.up(q.above > 0); this.down(q.above < 0);
  }

  hide(): void { if (!this.el.hidden) this.el.hidden = true; }
}

/** Where steps, shots, vehicles and explosions come from: for deaf players and muted phones. */
export class SoundRing {
  private readonly signs = Array.from({ length: MOST_CUES }, () => new Sign());
  readonly el = h('div.cues', { 'aria-hidden': 'true' }, ...this.signs.map((s) => s.el));

  update(cues: readonly SoundCue[], camYaw: number, on: boolean): void {
    for (let i = 0; i < this.signs.length; i++) {
      const q = on ? cues[i] : undefined, s = this.signs[i]!;
      if (q) s.show(q, onScreen(q.yaw, camYaw)); else s.hide();
    }
  }
}
