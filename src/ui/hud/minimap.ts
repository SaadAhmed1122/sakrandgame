import type { MarkerView, SimView } from '../../core/contracts';
import type { UiContext } from '../core/types';
import { h } from '../core/dom';
import { drawIcon } from '../core/icons';
import { MAP_PALETTE, mapTheme, mapTiles, type MapTheme } from '../core/mapTiles';
import { MARKER_COLOR, MARKER_ICON } from '../core/places';

export const RING = 0.115; // share of the radius taken by the painted ring
const TAU = Math.PI * 2;
/** Milliseconds in a picture for painting new parts of the map. */
export const TILE_MS = 1.5;

/** Round map that turns with the camera. Health and stamina run along its ring. */
export class Minimap {
  readonly el = h('canvas.minimap', { role: 'button' });
  private readonly c: CanvasRenderingContext2D;
  private ring: HTMLCanvasElement | null = null;
  private size = 0;
  private radius = 120; // metres shown from the middle to the ring
  private skip = false;
  private blink = 0;
  private theme: MapTheme = 'day';

  constructor(private readonly ctx: UiContext) {
    const c = this.el.getContext('2d');
    if (!c) throw new Error('2D canvas is not available, so the minimap cannot be drawn');
    this.c = c;
  }

  resize(): void {
    const px = Math.round(this.el.clientWidth * Math.min(2, window.devicePixelRatio || 1));
    if (px === this.size || !px) return;
    this.size = this.el.width = this.el.height = px;
    this.ring = paintRing(px);
  }

  /** `half`: draw every second frame (phones). */
  update(view: SimView, camYaw: number, dt: number, half: boolean): void {
    this.blink = (this.blink + dt * 3) % 2;
    this.skip = half && !this.skip;
    if (this.skip || !this.ring) return;
    const { c, size } = this, mid = size / 2, inner = mid * (1 - RING);
    const p = view.player.pose, kmh = view.hud.vehicle ? Math.abs(view.hud.vehicle.kmh) : 0;
    const wanted = view.hud.vehicle ? 170 + Math.min(160, kmh * 1.6) : 105;
    this.radius += (wanted - this.radius) * Math.min(1, dt * 1.5);
    const scale = inner / this.radius;
    this.theme = mapTheme(view.clock.night, this.theme);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, size, size);
    c.save();
    c.beginPath(); c.arc(mid, mid, inner + 1, 0, TAU); c.clip();
    c.fillStyle = MAP_PALETTE[this.theme].land; c.fillRect(0, 0, size, size);
    c.translate(mid, mid); c.rotate(camYaw - Math.PI); c.scale(scale, scale); c.translate(-p.x, -p.z);
    mapTiles(this.ctx.city.json).draw(c, p.x, p.z, this.radius, this.radius, scale, TILE_MS, this.theme);
    this.route(view, scale);
    c.restore();
    this.blips(view, camYaw, mid, inner, scale);
    this.player(p.yaw, camYaw, mid);
    c.drawImage(this.ring, 0, 0);
    this.arcs(view, mid);
    this.north(camYaw, mid);
  }

  private route(view: SimView, scale: number): void {
    const { route } = view.hud, { c } = this;
    if (route.length < 2) return;
    c.beginPath();
    for (let i = 0; i < route.length; i++) { const r = route[i]!; if (i) c.lineTo(r.x, r.z); else c.moveTo(r.x, r.z); }
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = MAP_PALETTE[this.theme].routeEdge; c.lineWidth = (this.size * 0.05) / scale; c.stroke();
    c.strokeStyle = MAP_PALETTE[this.theme].route; c.lineWidth = (this.size * 0.03) / scale; c.stroke();
  }

  private blips(view: SimView, camYaw: number, mid: number, inner: number, scale: number): void {
    const target = view.hud.target;
    let targetDrawn = false;
    for (const m of view.markers) {
      const always = m.kind === 'objective' || m.kind === 'checkpoint' || m.kind === 'waypoint';
      if (target && Math.abs(m.x - target.x) + Math.abs(m.z - target.z) < 4) targetDrawn = true;
      this.blip(m.x, m.z, m, view, camYaw, mid, inner, scale, always);
    }
    if (target && !targetDrawn) this.blip(target.x, target.z, null, view, camYaw, mid, inner, scale, true);
    if (view.hud.stars > 0) this.police(view, camYaw, mid, inner, scale);
  }

  private police(view: SimView, camYaw: number, mid: number, inner: number, scale: number): void {
    for (const v of view.vehicles) {
      if (v.type !== 'police_pickup' || v.parked) continue;
      const at = this.project(v.pose.x, v.pose.z, view, camYaw, scale);
      const d = Math.hypot(at.x, at.y);
      if (d > inner - 6) continue;
      this.dot(mid + at.x, mid + at.y, this.size * 0.03, this.blink > 1 ? '#ff6b57' : '#7fb2ff');
    }
  }

  private readonly at = { x: 0, y: 0 };
  private project(x: number, z: number, view: SimView, camYaw: number, scale: number): { x: number; y: number } {
    const a = camYaw - Math.PI, dx = (x - view.player.pose.x) * scale, dz = (z - view.player.pose.z) * scale;
    this.at.x = dx * Math.cos(a) - dz * Math.sin(a);
    this.at.y = dx * Math.sin(a) + dz * Math.cos(a);
    return this.at;
  }

  private blip(x: number, z: number, m: MarkerView | null, view: SimView, camYaw: number, mid: number, inner: number, scale: number, always: boolean): void {
    const at = this.project(x, z, view, camYaw, scale);
    const d = Math.hypot(at.x, at.y), edge = inner - this.size * 0.045;
    if (d > edge) {
      if (!always) return;
      at.x *= edge / d; at.y *= edge / d;
    }
    const r = this.size * (always ? 0.05 : 0.042), kind = m?.kind ?? 'objective';
    this.dot(mid + at.x, mid + at.y, r, MARKER_COLOR[kind]);
    const name = MARKER_ICON[kind];
    if (name && this.size > 170) drawIcon(this.c, name, mid + at.x, mid + at.y, r * 1.5, '#0d1228');
  }

  private dot(x: number, y: number, r: number, color: string): void {
    const { c } = this;
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    c.lineWidth = this.size * 0.016; c.strokeStyle = '#0d1228'; c.stroke(); c.fillStyle = color; c.fill();
  }

  private player(yaw: number, camYaw: number, mid: number): void {
    const { c } = this, s = this.size * 0.052;
    c.save(); c.translate(mid, mid); c.rotate(camYaw - yaw);
    c.beginPath(); c.moveTo(0, -s * 1.3); c.lineTo(s, s); c.lineTo(0, s * 0.45); c.lineTo(-s, s); c.closePath();
    c.lineWidth = s * 0.6; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = MAP_PALETTE[this.theme].routeEdge; c.fill();
    c.restore();
  }

  /** Left side: health, right side: stamina, both filling upwards from the bottom. */
  private arcs(view: SimView, mid: number): void {
    const r = mid * (1 - RING * 0.32), low = view.hud.health < 0.3;
    this.arc(mid, r, Math.PI * 0.56, Math.PI * 1.36, view.hud.health, low && this.blink > 1 ? '#ffd9d1' : low ? '#ff7a66' : '#8bd9b1', false);
    this.arc(mid, r, Math.PI * 0.44, -Math.PI * 0.36, view.hud.stamina, '#f7c163', true);
  }

  private arc(mid: number, r: number, from: number, to: number, value: number, color: string, back: boolean): void {
    const { c } = this, v = Math.min(1, Math.max(0, value));
    c.lineCap = 'butt'; c.lineWidth = mid * RING * 0.62;
    c.strokeStyle = '#0d1228'; c.beginPath(); c.arc(mid, mid, r, from, to, back); c.stroke();
    if (v <= 0) return;
    c.lineWidth = mid * RING * 0.4; c.strokeStyle = color;
    c.beginPath(); c.arc(mid, mid, r, from, from + (to - from) * v, back); c.stroke();
  }

  private north(camYaw: number, mid: number): void {
    const { c } = this, a = camYaw - Math.PI, r = mid * (1 - RING * 0.75), s = this.size * 0.05;
    const x = mid + Math.sin(a) * r, y = mid - Math.cos(a) * r;
    c.beginPath(); c.arc(x, y, s, 0, TAU); c.fillStyle = '#f6ecd8'; c.fill();
    c.fillStyle = '#0d1228'; c.font = `800 ${s * 1.45}px 'Noto Sans SC', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('N', x, y + s * 0.08);
  }
}

/** Madder ring with a printed tooth border, painted once per size. */
export function paintRing(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const mid = size / 2, w = mid * RING;
  c.lineWidth = w; c.strokeStyle = '#0d1228';
  c.beginPath(); c.arc(mid, mid, mid - w / 2, 0, TAU); c.stroke();
  c.lineWidth = w * 0.72; c.strokeStyle = '#a32b22';
  c.beginPath(); c.arc(mid, mid, mid - w / 2, 0, TAU); c.stroke();
  c.fillStyle = '#f1e6d0';
  const teeth = 44;
  for (let i = 0; i < teeth; i++) {
    c.save(); c.translate(mid, mid); c.rotate((i / teeth) * TAU);
    c.beginPath(); c.moveTo(0, -mid + w * 0.24); c.lineTo(w * 0.26, -mid + w * 0.5); c.lineTo(0, -mid + w * 0.76); c.lineTo(-w * 0.26, -mid + w * 0.5); c.closePath(); c.fill();
    c.restore();
  }
  return canvas;
}
