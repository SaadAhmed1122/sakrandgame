import type { CityJson } from '../../core/contracts';
import type { I18n } from './i18n';
import type { MapPalette } from './mapTiles';

type Point = readonly [number, number];
interface Spot { x: number; z: number; angle: number; length: number }
interface Street { key: string; name: string; trunk: boolean; spots: Spot[] }
export type Box = readonly [left: number, right: number, top: number, bottom: number];

const slug = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
/** Spots every so many metres. The zoom decides how many are used. */
const EVERY = 60;

/** Straight enough stretches of the named roads, where a name can lie along the street. */
function streets(json: CityJson): Street[] {
  const byName = new Map<string, Street>();
  for (const r of json.roads) {
    if (!r.name) continue;
    const key = slug(r.name);
    let s = byName.get(key);
    if (!s) byName.set(key, (s = { key, name: r.name, trunk: false, spots: [] }));
    s.trunk ||= r.cls === 'trunk';
    const pts: Point[] = r.pts.map((p) => [p[0], -p[1]]);
    let left = EVERY / 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!, len = Math.hypot(bx - ax, bz - az);
      for (; left < len; left += EVERY) s.spots.push({ x: ax + ((bx - ax) * left) / len, z: az + ((bz - az) * left) / len, angle: Math.atan2(bz - az, bx - ax), length: len });
      left -= len;
    }
  }
  return [...byName.values()];
}

/** The part of a map view that labels need. */
export interface LabelView { scale: number; w: number; h: number; grow: number; font: string; sx(x: number): number; sy(z: number): number }

/** Street names along the streets, highway shields and district names. */
export class MapLabels {
  private readonly streets: Street[];
  constructor(private readonly json: CityJson) { this.streets = streets(json); }

  draw(c: CanvasRenderingContext2D, v: LabelView, i18n: I18n, color: MapPalette, boxes: Box[]): void {
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.direction = i18n.dir;
    if (v.scale > 0.075) this.districts(c, v, i18n, color, boxes);
    if (v.scale > 0.1) this.roads(c, v, i18n, color, boxes);
    c.restore();
  }

  private districts(c: CanvasRenderingContext2D, v: LabelView, i18n: I18n, color: MapPalette, boxes: Box[]): void {
    if (v.scale > 1.4) return;
    const latin = i18n.lang === 'en', size = (latin ? 13.5 : 16) * v.grow;
    c.font = `700 ${size}px ${v.font}`;
    for (const d of this.json.districts) {
      const name = i18n.dynamic(`district.${d.id}`, d.name), x = v.sx(d.x), y = v.sy(-d.y);
      c.letterSpacing = latin ? '1.2px' : '0px';
      this.text(c, latin ? name.toUpperCase() : name, x, y, size, v, color.district, color.halo, boxes);
    }
    c.letterSpacing = '0px';
  }

  private roads(c: CanvasRenderingContext2D, v: LabelView, i18n: I18n, color: MapPalette, boxes: Box[]): void {
    const size = (i18n.lang === 'ur' ? 14 : 12.5) * v.grow;
    for (const s of this.streets) {
      const name = i18n.dynamic(`road.${s.key}`, s.name);
      const used: { x: number; y: number }[] = [];
      let count = 0;
      for (const p of s.spots) {
        const x = v.sx(p.x), y = v.sy(p.z);
        if (x < 0 || y < 0 || x > v.w || y > v.h) continue;
        if (used.some((u) => Math.hypot(u.x - x, u.y - y) < 230 * v.grow)) continue;
        // The highway alternates its name with the N-5 shield.
        const done = s.trunk && s.key === 'national_highway' && count % 2 === 1 ? this.shield(c, x, y, v, boxes) : this.along(c, name, p, x, y, size, v, color, boxes);
        if (done) { used.push({ x, y }); count++; }
      }
    }
  }

  private along(c: CanvasRenderingContext2D, name: string, p: Spot, x: number, y: number, size: number, v: LabelView, color: MapPalette, boxes: Box[]): boolean {
    c.font = `650 ${size}px ${v.font}`;
    const w = c.measureText(name).width;
    if (w > p.length * v.scale * 1.5 + 30) return false;
    let a = p.angle;
    if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
    const hw = (Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * size) / 2, hh = (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * size) / 2;
    if (!claim(boxes, [x - hw, x + hw, y - hh, y + hh])) return false;
    c.save(); c.translate(x, y); c.rotate(a);
    c.lineWidth = 3.5 * v.grow; c.strokeStyle = color.halo; c.strokeText(name, 0, 0); c.fillStyle = color.text; c.fillText(name, 0, 0);
    c.restore();
    return true;
  }

  /** Pakistan's national highway sign: white on green. */
  private shield(c: CanvasRenderingContext2D, x: number, y: number, v: LabelView, boxes: Box[]): boolean {
    const w = 17 * v.grow, h = 10 * v.grow;
    if (!claim(boxes, [x - w, x + w, y - h, y + h])) return false;
    c.beginPath(); c.roundRect(x - w, y - h, w * 2, h * 2, 4 * v.grow);
    c.fillStyle = '#0b6b45'; c.fill(); c.lineWidth = 1.5 * v.grow; c.strokeStyle = '#ffffff'; c.stroke();
    c.direction = 'ltr'; c.font = `800 ${12 * v.grow}px ${v.font}`; c.fillStyle = '#ffffff'; c.fillText('N-5', x, y + 0.5);
    return true;
  }

  private text(c: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, v: LabelView, fill: string, halo: string, boxes: Box[]): void {
    const w = c.measureText(name).width / 2;
    if (x < -w || y < 0 || x > v.w + w || y > v.h || !claim(boxes, [x - w, x + w, y - size * 0.7, y + size * 0.7])) return;
    c.lineWidth = 4 * v.grow; c.strokeStyle = halo; c.strokeText(name, x, y); c.fillStyle = fill; c.fillText(name, x, y);
  }
}

/** Takes the space for a label, or says that something is there already. */
export function claim(boxes: Box[], b: Box): boolean {
  if (boxes.some((o) => b[0] < o[1] && b[1] > o[0] && b[2] < o[3] && b[3] > o[2])) return false;
  boxes.push(b);
  return true;
}
