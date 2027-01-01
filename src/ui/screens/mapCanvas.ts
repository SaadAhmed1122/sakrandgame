import type { PlaceData, Vec3 } from '../../core/contracts';
import type { UiContext } from '../core/types';
import { h } from '../core/dom';
import { drawIcon } from '../core/icons';
import { MapLabels, claim, type Box, type LabelView } from '../core/mapLabels';
import { MAP_PALETTE, mapTheme, mapTiles, type MapPalette } from '../core/mapTiles';
import { GROUPS, MARKER_COLOR, mapPlaces, placeGroup, placeIcon, type PlaceGroup } from '../core/places';
import { MapView } from './mapView';

export type MapPoint = { x: number; z: number };
/** Middle in metres, pixels per metre, size in CSS pixels, and how much marks grow. */
export interface MapFrame { x: number; z: number; scale: number; w: number; h: number; grow: number }

/** The drawn part of the map screen. */
export class MapCanvas {
  readonly el = h('canvas.map-canvas', { tabindex: '0', role: 'application' });
  readonly view: MapView;
  readonly hidden = new Set<PlaceGroup>();
  /** The place or point whose card is open. */
  picked: MapPoint | null = null;
  /** Draws its own marks instead of the player and the markers of the story: the battle. */
  marks: ((c: CanvasRenderingContext2D, v: MapFrame) => void) | null = null;
  private readonly c: CanvasRenderingContext2D;
  private readonly labels: MapLabels;
  private readonly color: MapPalette;
  private readonly theme;
  private ratio = 1; private w = 0; private hgt = 0;
  /** Icons and names grow with the interface text on large screens. */
  private grow = 1; private font = 'sans-serif';

  constructor(private readonly ctx: UiContext) {
    const sim = ctx.sim(), at = sim?.view.player.pose, { json } = ctx.city;
    this.view = new MapView(at?.x ?? 0, at?.z ?? -200, json.bounds, ctx.settings.value.reducedMotion);
    this.theme = mapTheme(sim?.view.clock.night ?? 0, 'day');
    this.color = MAP_PALETTE[this.theme];
    this.labels = new MapLabels(json);
    this.shops = new Set(json.shops);
    const c = this.el.getContext('2d');
    if (!c) throw new Error('2D canvas is not available, so the map cannot be drawn');
    this.c = c;
  }

  toWorld(px: number, py: number): MapPoint {
    return { x: this.view.x + (px - this.w / 2) / this.view.scale, z: this.view.z + (py - this.hgt / 2) / this.view.scale };
  }
  private readonly sx = (x: number): number => (x - this.view.x) * this.view.scale + this.w / 2;
  private readonly sy = (z: number): number => (z - this.view.z) * this.view.scale + this.hgt / 2;

  private readonly shops: ReadonlySet<PlaceData>;
  private isShop(p: PlaceData): boolean { return this.shops.has(p); }
  /** Over a hundred real shops: they would cover the town when it is seen from far away. */
  private get shopsShown(): boolean { return this.view.scale > 0.3; }

  placeAt(px: number, py: number): PlaceData | null {
    let best: PlaceData | null = null, reach = 22 * this.grow;
    for (const p of mapPlaces(this.ctx.city.json)) {
      if (this.hidden.has(placeGroup(p)) || (this.isShop(p) && !this.shopsShown)) continue;
      const d = Math.hypot(this.sx(p.x) - px, this.sy(-p.y) - py);
      if (d < reach) { reach = d; best = p; }
    }
    return best;
  }

  frame(dt: number): void {
    this.view.step(Math.min(dt, 0.05));
    const w = this.el.clientWidth, hgt = this.el.clientHeight, ratio = Math.min(2, window.devicePixelRatio || 1);
    if (w !== this.w || hgt !== this.hgt || ratio !== this.ratio) {
      this.w = w; this.hgt = hgt; this.ratio = ratio;
      const style = getComputedStyle(this.el);
      this.grow = Math.max(1, parseFloat(style.fontSize) / 17); this.font = style.fontFamily;
      this.el.width = Math.round(w * ratio); this.el.height = Math.round(hgt * ratio);
      this.view.resize(w, hgt);
    }
    if (!this.view.dirty || !w) return;
    const { c, view } = this, s = view.scale * ratio;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = this.color.land;
    c.fillRect(0, 0, this.el.width, this.el.height);
    c.setTransform(s, 0, 0, s, (w / 2) * ratio - view.x * s, (hgt / 2) * ratio - view.z * s);
    view.dirty = !mapTiles(this.ctx.city.json).draw(c, view.x, view.z, w / 2 / view.scale, hgt / 2 / view.scale, s, 12, this.theme);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.overlay();
  }

  private overlay(): void {
    const view = this.ctx.sim()?.view, boxes: Box[] = [[this.w - 135 * this.grow, this.w, this.hgt - 56 * this.grow, this.hgt]], // kept free for the scale bar
      point = this.ctx.waypoint;
    if (view) this.route(view.hud.route);
    const shown = this.icons(boxes);
    this.names(shown, boxes);
    const v: LabelView = { scale: this.view.scale, w: this.w, h: this.hgt, grow: this.grow, font: this.font, sx: this.sx, sy: this.sy };
    this.labels.draw(this.c, v, this.ctx.i18n, this.color, boxes);
    for (const m of view?.markers ?? []) if (!this.hidden.has('mission') && (m.kind === 'mission' || m.kind === 'objective' || m.kind === 'checkpoint')) this.pin(m.x, m.z, MARKER_COLOR[m.kind]);
    if (point) this.pin(point.x, point.z, '#e5392f');
    if (this.picked && (this.picked.x !== point?.x || this.picked.z !== point.z)) this.pin(this.picked.x, this.picked.z, '#e5392f');
    if (this.marks) this.marks(this.c, { x: this.view.x, z: this.view.z, scale: this.view.scale, w: this.w, h: this.hgt, grow: this.grow });
    else if (view) this.player(view.player.pose);
    this.ruler();
  }

  private route(route: readonly Vec3[]): void {
    if (route.length < 2) return;
    const { c } = this;
    c.beginPath();
    route.forEach((p, i) => (i ? c.lineTo(this.sx(p.x), this.sy(p.z)) : c.moveTo(this.sx(p.x), this.sy(p.z))));
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = this.color.routeEdge; c.lineWidth = 9 * this.grow; c.stroke();
    c.strokeStyle = this.color.route; c.lineWidth = 6 * this.grow; c.stroke();
  }

  private icons(boxes: Box[]): { p: PlaceData; x: number; y: number; size: number }[] {
    const { c } = this, big = (this.view.scale < 0.12 ? 9 : 13) * this.grow, shown: { p: PlaceData; x: number; y: number; size: number }[] = [];
    const shopSize = (this.view.scale < 0.8 ? 7 : 10) * this.grow;
    for (const p of mapPlaces(this.ctx.city.json)) {
      const small = this.isShop(p), group = placeGroup(p), x = this.sx(p.x), y = this.sy(-p.y);
      if (this.hidden.has(group) || x < -60 || y < -30 || x > this.w + 60 || y > this.hgt + 30 || (small && !this.shopsShown)) continue;
      const size = small ? shopSize : big;
      // Neighbours in one row of shops share a place on a small map; closer in they all appear.
      if (small && shown.some((s) => Math.hypot(s.x - x, s.y - y) < s.size + size * 0.6)) continue;
      c.beginPath(); c.arc(x, y, size, 0, 7);
      c.fillStyle = GROUPS[group].map; c.fill(); c.lineWidth = 2 * this.grow; c.strokeStyle = '#ffffff'; c.stroke();
      drawIcon(c, placeIcon(p), x, y, size * 1.3, '#ffffff');
      shown.push({ p, x, y, size });
      boxes.push([x - size, x + size, y - size, y + size]);
    }
    return shown;
  }

  /** After the icons, so that a name never covers one. */
  private names(shown: readonly { p: PlaceData; x: number; y: number; size: number }[], boxes: Box[]): void {
    if (this.view.scale <= 0.2) return;
    const { c, grow } = this, { lang, dir } = this.ctx.i18n, px = (lang === 'ur' ? 15 : 13) * grow;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.direction = dir; c.lineJoin = 'round';
    c.font = `650 ${px}px ${this.font}`;
    for (const s of shown) {
      const name = this.ctx.city.placeName(s.p.id, lang), y = s.y + s.size + (lang === 'ur' ? 21 : 14) * grow, half = c.measureText(name).width / 2;
      if (!claim(boxes, [s.x - half, s.x + half, y - 11 * grow, y + 3 * grow])) continue;
      c.lineWidth = 4 * grow; c.strokeStyle = this.color.halo; c.strokeText(name, s.x, y);
      c.fillStyle = this.color.text; c.fillText(name, s.x, y);
    }
  }

  private pin(x: number, z: number, color: string): void {
    const { c } = this;
    c.save(); c.translate(this.sx(x), this.sy(z)); c.scale(this.grow, this.grow);
    c.beginPath(); c.ellipse(0, 1, 7, 3, 0, 0, 7); c.fillStyle = 'rgb(0 0 0 / 0.28)'; c.fill();
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-13, -15, -12, -25); c.arc(0, -25, 12, Math.PI, 0); c.quadraticCurveTo(13, -15, 0, 0);
    c.fillStyle = color; c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke(); c.fill();
    c.beginPath(); c.arc(0, -25, 4.5, 0, 7); c.fillStyle = '#ffffff'; c.fill();
    c.restore();
  }

  /** The dot of every map, with a beam in the direction of view. */
  private player(p: { x: number; z: number; yaw: number }): void {
    const { c } = this;
    c.save();
    c.translate(this.sx(p.x), this.sy(p.z)); c.scale(this.grow, this.grow); c.rotate(Math.PI - p.yaw);
    const beam = c.createRadialGradient(0, 0, 6, 0, 0, 44);
    beam.addColorStop(0, `${this.color.me}aa`); beam.addColorStop(1, `${this.color.me}00`);
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 44, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.closePath(); c.fillStyle = beam; c.fill();
    c.beginPath(); c.arc(0, 0, 10.5, 0, 7); c.fillStyle = '#ffffff'; c.fill();
    c.beginPath(); c.arc(0, 0, 7.5, 0, 7); c.fillStyle = this.color.me; c.fill();
    c.restore();
  }

  /** How long a real distance is on the screen now. */
  private ruler(): void {
    const { c, grow } = this, room = (110 * grow) / this.view.scale, unit = 10 ** Math.floor(Math.log10(room));
    const metres = unit * (room / unit >= 5 ? 5 : room / unit >= 2 ? 2 : 1), len = metres * this.view.scale, x = this.w - 12 - len, y = this.hgt - 30 * grow;
    const line = (color: string, width: number): void => { c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x, y); c.lineTo(x + len, y); c.lineTo(x + len, y - 5); c.strokeStyle = color; c.lineWidth = width; c.stroke(); };
    line(this.color.halo, 5); line(this.color.text, 2);
    c.font = `650 ${12 * grow}px ${this.font}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.direction = 'ltr';
    const text = this.ctx.i18n.distance(metres);
    c.lineWidth = 4; c.strokeStyle = this.color.halo; c.strokeText(text, x + len / 2, y - 7); c.fillStyle = this.color.text; c.fillText(text, x + len / 2, y - 7);
  }
}
