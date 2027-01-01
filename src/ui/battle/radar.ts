import type { SoundCue } from '../../core/battle';
import type { NpcView, SimView } from '../../core/contracts';
import { h } from '../core/dom';
import { MAP_PALETTE, mapTiles } from '../core/mapTiles';
import type { UiContext } from '../core/types';
import { paintRing, RING, TILE_MS } from '../hud/minimap';
import { MarkPainter, Projection } from './marks';

const TAU = Math.PI * 2;

/** Round map in the top corner that turns with the camera. */
export class Radar {
  readonly el = h('canvas.radar', { role: 'button' });
  private readonly c: CanvasRenderingContext2D; private readonly p = new Projection(); private readonly marks: MarkPainter;
  private ring: HTMLCanvasElement | null = null; private letter: HTMLCanvasElement | null = null; private size = 0; private radius = 150; private skip = false;

  constructor(private readonly ctx: UiContext) {
    const c = this.el.getContext('2d');
    if (!c) throw new Error('2D canvas is not available, so the battle map cannot be drawn');
    this.c = c; this.marks = new MarkPainter(c, this.p, ctx.city.json);
    this.el.setAttribute('aria-label', ctx.i18n.t('act.map'));
  }

  resize(): void {
    const px = Math.round(this.el.clientWidth * Math.min(2, window.devicePixelRatio || 1));
    if (px === this.size || !px) return;
    this.size = this.el.width = this.el.height = px;
    this.ring = paintRing(px); this.letter = null;
  }

  /** `half`: draw every second frame (phones). */
  update(view: SimView, who: NpcView, camYaw: number, cues: readonly SoundCue[], dt: number, half: boolean): void {
    this.skip = half && !this.skip;
    const b = view.battle;
    if (this.skip || !this.ring || !b) return;
    const { c, size, marks } = this, mid = size / 2, inner = mid * (1 - RING), at = who.pose, turn = camYaw - Math.PI, u = size * 0.052;
    // High up the map shows more, so that a landing place can be chosen.
    const wanted = b.me.mode === 'ground' || b.me.mode === 'out' ? 150 : 150 + Math.min(330, b.me.altitude * 1.6);
    this.radius += (wanted - this.radius) * Math.min(1, dt * 1.5);
    const scale = inner / this.radius;
    this.p.set(at.x, at.z, turn, scale, mid, mid);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, size, size);
    c.save();
    c.beginPath(); c.arc(mid, mid, inner + 1, 0, TAU); c.clip();
    c.fillStyle = MAP_PALETTE.day.land; c.fillRect(0, 0, size, size);
    c.translate(mid, mid); c.rotate(turn); c.scale(scale, scale); c.translate(-at.x, -at.z);
    mapTiles(this.ctx.city.json).draw(c, at.x, at.z, this.radius, this.radius, scale, TILE_MS, 'day');
    c.setTransform(1, 0, 0, 1, 0, 0);
    marks.yards(u); marks.zone(b, at.x, at.z, size, size, u); marks.planes(b, u); marks.cues(cues, at.x, at.z, u);
    marks.me(mid, mid, camYaw - at.yaw, u, size * 0.24);
    marks.crates(b, u); marks.pings(b, u);
    c.restore();
    c.drawImage(this.ring, 0, 0);
    this.north(turn, mid);
  }

  /** The N in its disc, painted once: setting type is the slowest thing a canvas does. */
  private paintNorth(): HTMLCanvasElement {
    const s = this.size * 0.055, art = document.createElement('canvas'), c = art.getContext('2d'); art.width = art.height = Math.ceil(s * 2) + 2;
    if (!c) throw new Error('2D canvas is not available, so the battle map cannot be drawn');
    const mid = art.width / 2;
    c.beginPath(); c.arc(mid, mid, s, 0, TAU); c.fillStyle = '#f6ecd8'; c.fill();
    c.fillStyle = '#0d1228'; c.font = `800 ${s * 1.45}px 'Noto Sans SC', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', mid, mid + s * 0.08);
    return art;
  }

  private north(turn: number, mid: number): void {
    const r = mid * (1 - RING * 0.75), art = this.letter ??= this.paintNorth(), half = art.width / 2;
    this.c.drawImage(art, mid + Math.sin(turn) * r - half, mid - Math.cos(turn) * r - half);
  }
}
