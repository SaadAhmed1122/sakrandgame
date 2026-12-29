import type { BattleView } from '../../core/battle';
import { h } from '../core/dom';
import type { I18n } from '../core/i18n';
import { drawIcon } from '../core/icons';
import { COMMS_ICON } from './items';
import { bearing, onScreen } from './math';
import { GOLD, INK, MADDER, WHITE } from './marks';

/** Degrees that the bar shows at once. */
const SPAN = 130;
const DEG = Math.PI / 180;

/** The bar along the top. The scale is painted once; each frame only moves the picture. */
export class Compass {
  readonly el = h('canvas.compass', { 'aria-hidden': 'true' });
  private readonly c: CanvasRenderingContext2D;
  private strip: HTMLCanvasElement | null = null;
  private w = 0; private hgt = 0; private ratio = 1; private last = '';

  private readonly names: Readonly<Record<number, string | undefined>>;
  private readonly latin: boolean;

  constructor(i18n: I18n) {
    const { t } = i18n, c = this.el.getContext('2d');
    if (!c) throw new Error('2D canvas is not available, so the compass cannot be drawn');
    this.c = c; this.latin = i18n.lang === 'en';
    this.names = { 0: t('battle.north'), 90: t('battle.east'), 180: t('battle.south'), 270: t('battle.west'), ...(this.latin ? { 45: 'NE', 135: 'SE', 225: 'SW', 315: 'NW' } : {}) };
  }

  resize(): void {
    const ratio = Math.min(2, window.devicePixelRatio || 1), w = Math.round(this.el.clientWidth * ratio), hgt = Math.round(this.el.clientHeight * ratio);
    if (!w || (w === this.w && hgt === this.hgt)) return;
    this.w = this.el.width = w; this.hgt = this.el.height = hgt; this.ratio = ratio;
    this.strip = this.paint((w / SPAN) * 360); this.last = '';
  }

  /** 360 degrees and one screen more, so that north has no seam. */
  private paint(round: number): HTMLCanvasElement {
    const strip = document.createElement('canvas'), k = round / 360, { hgt, ratio } = this;
    strip.width = Math.ceil(round + this.w); strip.height = hgt;
    const c = strip.getContext('2d')!, font = getComputedStyle(this.el).fontFamily;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgb(6 8 22 / 0.95)'; c.shadowBlur = 3 * ratio;
    for (let d = -SPAN; d < 360 + SPAN * 1.5; d += 5) {
      const x = (d + SPAN / 2) * k, at = ((d % 360) + 360) % 360, name = this.names[at], main = at % 90 === 0;
      const tall = name ? 0.26 : at % 15 === 0 ? 0.2 : 0.11;
      c.fillStyle = main ? GOLD : WHITE; c.fillRect(x - ratio * (name ? 1 : 0.6), 0, ratio * (name ? 2 : 1.2), hgt * tall);
      if (name) { c.font = `${this.latin && main ? 800 : 700} ${(main ? (this.latin ? 16 : 14) : 12.5) * ratio}px ${font}`; c.fillText(name, x, hgt * 0.74); }
      else if (at % 15 === 0 && this.w / ratio > 330) { c.font = `600 ${12 * ratio}px 'Noto Sans SC', sans-serif`; c.fillText(String(at), x, hgt * 0.68); }
    }
    return strip;
  }

  update(b: BattleView, x: number, z: number, camYaw: number): void {
    if (!this.strip) return;
    const { c, w, hgt, ratio } = this, k = w / SPAN, deg = bearing(camYaw), white = b.zone.white, ping = b.pings[0];
    const toZone = white && Math.hypot(white.x - x, white.z - z) > white.r ? onScreen(Math.atan2(white.x - x, white.z - z), camYaw) : null;
    const toPing = ping ? onScreen(Math.atan2(ping.x - x, ping.z - z), camYaw) : null;
    const key = `${(deg * 8) | 0}|${toZone === null ? '' : (toZone * 300) | 0}|${toPing === null ? '' : (toPing * 300) | 0}`;
    if (key === this.last) return;
    this.last = key;
    c.clearRect(0, 0, w, hgt);
    c.drawImage(this.strip, deg * k, 0, w, hgt, 0, 0, w, hgt);
    if (toZone !== null) this.mark(toZone, WHITE, 'zone', INK, k);
    if (toPing !== null && ping) this.mark(toPing, MADDER, COMMS_ICON[ping.kind], WHITE, k);
    // The pointer in the middle: a painted lozenge, as on an ajrak border.
    const m = w / 2, s = 5 * ratio;
    c.beginPath(); c.moveTo(m, hgt - s * 2); c.lineTo(m + s, hgt - s); c.lineTo(m, hgt); c.lineTo(m - s, hgt - s); c.closePath(); c.fillStyle = GOLD; c.fill(); c.lineWidth = ratio; c.strokeStyle = INK; c.stroke();
  }

  /** Outside of the bar a mark waits at the end that is nearer. */
  private mark(angle: number, fill: string, name: Parameters<typeof drawIcon>[1], ink: string, k: number): void {
    const { c, w, hgt } = this, r = hgt * 0.24, half = w / 2 - r - 2, x = w / 2 + Math.max(-half, Math.min(half, (angle / DEG) * k));
    c.beginPath(); c.arc(x, r + 1, r, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = this.ratio; c.strokeStyle = INK; c.stroke();
    drawIcon(c, name, x, r + 1, r * 1.45, ink);
  }
}
