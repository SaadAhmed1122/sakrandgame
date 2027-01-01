import type { CityJson, InstanceRow, RoadData } from '../../core/contracts';
import footprints from '../../data/map_footprints.json';
import { housesOf, type HouseList } from '../../world/houses';

/** Street-map colours, one set for the day and one for the night. */
export interface MapPalette {
  land: string; field: string; crop2: string; forest: string; tree: string; lot: string; building: string; edge: string; shop: string; road: string; casing: string;
  main: string; mainEdge: string; trunk: string; trunkEdge: string; rail: string; water: string;
  text: string; halo: string; district: string; route: string; routeEdge: string; me: string;
}
export type MapTheme = 'day' | 'night';
export const MAP_PALETTE: Readonly<Record<MapTheme, MapPalette>> = {
  day: {
    land: '#f2efe9', field: '#dcebc6', crop2: '#cbe3b0', forest: '#a9d39b', tree: '#8cc484', lot: '#e4e9d6', building: '#ddd6cb', edge: '#c4bbad', shop: '#f8dfb8', road: '#ffffff', casing: '#c9c5bd',
    main: '#fdeba7', mainEdge: '#d9b64f', trunk: '#f8b75a', trunkEdge: '#c9812a', rail: '#8b8f98', water: '#8fcbe8',
    text: '#333a45', halo: '#ffffff', district: '#66707f', route: '#1a6ff0', routeEdge: '#0b3f9c', me: '#1a6ff0',
  },
  night: {
    land: '#1c2433', field: '#20312f', crop2: '#234035', forest: '#1f4a38', tree: '#2c6049', lot: '#26303f', building: '#313c50', edge: '#455268', shop: '#4d4650', road: '#5a677d', casing: '#151b27',
    main: '#8b8263', mainEdge: '#15181f', trunk: '#b98439', trunkEdge: '#241a0d', rail: '#8a93a6', water: '#1f5f80',
    text: '#eef1f6', halo: '#131a26', district: '#a3b0c6', route: '#5aa2ff', routeEdge: '#0a2a63', me: '#5aa2ff',
  },
};
/** The map darkens with the evening. The gap between the limits keeps it from flickering. */
export const mapTheme = (night: number, now: MapTheme): MapTheme => (night > 0.6 ? 'night' : night < 0.4 ? 'day' : now);

const TILE = 256;
const LEVELS = [0.06, 0.12, 0.24, 0.48, 0.96, 1.92, 3.84] as const;
const CELL = 400;
const MAX_TILES = 110;
/** Metres from the first corner of a house to its farthest one: the largest halls. */
const HOUSE = 120;
/** Houses, and lines or shops, painted between two looks at the clock, and how far beyond the view tiles are made ready, as a share of the view. */
const HANDFUL = 24, FEW = 8, AHEAD = 1.35;

class CellIndex<T> {
  private readonly cells = new Map<number, T[]>();
  add(item: T, x0: number, z0: number, x1: number, z1: number): void {
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
        const key = (cx + 512) * 1024 + cz + 512;
        const list = this.cells.get(key);
        if (list) list.push(item); else this.cells.set(key, [item]);
      }
    }
  }
  query(x0: number, z0: number, x1: number, z1: number): Set<T> {
    const out = new Set<T>();
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) for (const it of this.cells.get((cx + 512) * 1024 + cz + 512) ?? []) out.add(it);
    }
    return out;
  }
}

interface Shape { path: Path2D; kind: number; width: number }
interface Footprint { lot: number[]; rooms: number[][] }
const FOOTPRINT: Readonly<Record<string, Footprint | undefined>> = footprints;
interface Block { row: InstanceRow; shop: boolean; landmark: boolean; shape: Footprint }
const RANK: Readonly<Record<string, number>> = { track: 0, service: 0, residential: 1, living_street: 1, unclassified: 1, tertiary: 2, secondary: 2, primary_link: 2, primary: 3, trunk_link: 3, trunk: 4 };

function polyline(pts: readonly (readonly number[])[], close = false): { path: Path2D; box: [number, number, number, number] } {
  const path = new Path2D();
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  pts.forEach((p, i) => {
    const x = p[0]!, z = -p[1]!;
    if (i) path.lineTo(x, z); else path.moveTo(x, z);
    box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], z); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], z);
  });
  if (close) path.closePath();
  return { path, box };
}

/** Pre-rendered map tiles in world space (x east, z south), so panning and turning only copies pictures. */
export class MapTiles {
  private readonly roads = new CellIndex<Shape>();
  private readonly fields = new CellIndex<Shape>();
  private readonly water = new CellIndex<Shape>();
  private readonly rails = new CellIndex<Shape>();
  private readonly blocks = new CellIndex<Block>();
  private readonly houses = new CellIndex<number>(); private readonly homes: HouseList;
  private readonly trees = new CellIndex<InstanceRow>();
  private readonly tiles = new Map<string, HTMLCanvasElement>();
  /** The tile that is being painted, a little in every picture. `ahead`: nobody sees it yet. */
  private job: { key: string; canvas: HTMLCanvasElement; steps: Generator<undefined>; ahead: boolean } | null = null;

  constructor(city: CityJson) {
    for (const r of city.roads) this.addRoad(r);
    for (const c of city.canals) this.put(this.water, c.pts, 0, c.width);
    for (const r of city.rails) this.put(this.rails, r.pts, 0, 3);
    for (const f of city.fields) this.put(this.fields, f.poly, f.crop === 'forest' ? 2 : f.crop === 'sugarcane' || f.crop === 'banana' ? 1 : 0, 0, true);
    this.homes = housesOf(city);
    for (let i = 0; i < this.homes.length; i++) { const x = this.homes.x(i), z = -this.homes.y(i); this.houses.add(i, x, z, x, z); }
    for (const [name, rows] of Object.entries(city.instances)) {
      if (name.startsWith('TREE_')) { for (const row of rows) this.trees.add(row, row[0], -row[1], row[0], -row[1]); continue; }
      const shape = FOOTPRINT[name];
      if (!shape) continue;
      const shop = name.startsWith('BLDG_Shop'), landmark = name.startsWith('LANDMARK'), r = Math.max(...shape.lot.map(Math.abs)) + (landmark ? 60 : 4);
      for (const row of rows) this.blocks.add({ row, shop, landmark, shape }, row[0] - r, -row[1] - r, row[0] + r, -row[1] + r);
    }
  }

  private put(index: CellIndex<Shape>, pts: readonly (readonly number[])[], kind: number, width: number, close = false): void {
    const { path, box } = polyline(pts, close);
    index.add({ path, kind, width }, box[0] - 12, box[1] - 12, box[2] + 12, box[3] + 12);
  }

  /** Long roads are indexed in short runs, so a trunk road is not repainted into every tile it could touch. */
  private addRoad(r: RoadData): void {
    for (let i = 0; i + 1 < r.pts.length; i += 6) this.put(this.roads, r.pts.slice(i, i + 7), RANK[r.cls] ?? 1, r.width);
  }

  /**
   * Draw the world around (cx, cz). The context must already be moved, turned and scaled so that one unit is one metre.
   * `ms`: time for painting new tiles. Returns false while tiles are still missing.
   */
  draw(ctx: CanvasRenderingContext2D, cx: number, cz: number, halfW: number, halfH: number, pxPerMetre: number, ms: number, theme: MapTheme): boolean {
    let level = LEVELS.findIndex((s) => s >= pxPerMetre * 0.8);
    if (level < 0) level = LEVELS.length - 1;
    const size = TILE / LEVELS[level]!, end = performance.now() + ms;
    let complete = true;
    for (let tx = Math.floor((cx - halfW) / size); tx <= Math.floor((cx + halfW) / size); tx++) {
      for (let tz = Math.floor((cz - halfH) / size); tz <= Math.floor((cz + halfH) / size); tz++) {
        const key = `${theme}:${level}:${tx}:${tz}`, tile = this.tiles.get(key) ?? this.make(key, level, tx, tz, theme, end, false);
        if (!tile) { complete = false; continue; }
        this.tiles.delete(key); this.tiles.set(key, tile); // the oldest tile is the one not seen for the longest time
        ctx.drawImage(tile, tx * size, tz * size, size * 1.004, size * 1.004);
      }
    }
    if (complete) this.prepare(cx, cz, halfW * AHEAD, halfH * AHEAD, level, theme, end);
    if (this.tiles.size > MAX_TILES) this.tiles.delete(this.tiles.keys().next().value!);
    return complete;
  }

  /** Tiles just outside the view, so that they are there when the player arrives. */
  private prepare(cx: number, cz: number, halfW: number, halfH: number, level: number, theme: MapTheme, end: number): void {
    const size = TILE / LEVELS[level]!;
    for (let tx = Math.floor((cx - halfW) / size); tx <= Math.floor((cx + halfW) / size); tx++) {
      for (let tz = Math.floor((cz - halfH) / size); tz <= Math.floor((cz + halfH) / size); tz++) {
        const key = `${theme}:${level}:${tx}:${tz}`;
        if (!this.tiles.has(key) && !this.make(key, level, tx, tz, theme, end, true)) return;
      }
    }
  }

  /** Paints until `end`. Null while the tile is not finished, or when another one comes first. */
  private make(key: string, level: number, tx: number, tz: number, theme: MapTheme, end: number, ahead: boolean): HTMLCanvasElement | null {
    if (this.job && this.job.key !== key && (ahead || !this.job.ahead)) { this.work(end); if (this.job) return null; }
    if (performance.now() >= end) return null;
    if (this.job?.key !== key) {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = TILE;
      this.job = { key, canvas, steps: this.paint(canvas, level, tx, tz, TILE / LEVELS[level]!, MAP_PALETTE[theme]), ahead };
    }
    this.job.ahead &&= ahead;
    this.work(end);
    return this.tiles.get(key) ?? null;
  }

  private work(end: number): void {
    while (this.job && performance.now() < end) if (this.job.steps.next().done) { this.tiles.set(this.job.key, this.job.canvas); this.job = null; }
  }

  private *paint(canvas: HTMLCanvasElement, level: number, tx: number, tz: number, size: number, color: MapPalette): Generator<undefined> {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('2D canvas is not available, so the map cannot be drawn');
    const s = LEVELS[level]!, x0 = tx * size, z0 = tz * size, x1 = x0 + size, z1 = z0 + size;
    c.fillStyle = color.land;
    c.fillRect(0, 0, TILE, TILE);
    c.setTransform(s, 0, 0, s, -x0 * s, -z0 * s);
    c.lineCap = c.lineJoin = 'round'; let n = 0;
    for (const f of this.fields.query(x0, z0, x1, z1)) { c.fillStyle = f.kind === 2 ? color.forest : f.kind ? color.crop2 : color.field; c.fill(f.path); if (++n % FEW === 0) yield; }
    yield;
    if (s >= 0.24) { yield* this.paintHouses(c, s, color, x0, z0, x1, z1); yield* this.paintBlocks(c, s, color, this.blocks.query(x0, z0, x1, z1)); yield; }
    this.strokeAll(c, this.water.query(x0, z0, x1, z1), color.water, 2 / s);
    yield* this.paintRoads(c, s, color, this.roads.query(x0, z0, x1, z1)); yield;
    this.paintRails(c, s, color, this.rails.query(x0, z0, x1, z1));
    if (s >= 0.96) {
      c.fillStyle = color.tree;
      for (const t of this.trees.query(x0 - 4, z0 - 4, x1 + 4, z1 + 4)) { c.beginPath(); c.arc(t[0], -t[1], 2.4 * t[3], 0, 7); c.fill(); }
    }
  }

  /** Real outlines, a handful with one path. */
  private *paintHouses(c: CanvasRenderingContext2D, s: number, color: MapPalette, x0: number, z0: number, x1: number, z1: number): Generator<undefined> {
    c.fillStyle = color.building; c.strokeStyle = color.edge; c.lineWidth = 1 / s;
    let n = 0; const ink = (): void => { c.fill(); if (s >= 0.96) c.stroke(); };
    c.beginPath();
    for (const i of this.houses.query(x0 - HOUSE, z0 - HOUSE, x1 + HOUSE, z1 + HOUSE)) {
      const hx = this.homes.x(i), hz = -this.homes.y(i);
      if (hx < x0 - HOUSE || hx > x1 + HOUSE || hz < z0 - HOUSE || hz > z1 + HOUSE) continue;
      const { pts } = this.homes.at(i); let l = Infinity, r = -Infinity, u = Infinity, d = -Infinity;
      for (const [x, y] of pts) { l = Math.min(l, x); r = Math.max(r, x); u = Math.min(u, -y); d = Math.max(d, -y); }
      if (r < x0 || l > x1 || d < z0 || u > z1) continue;
      pts.forEach(([x, y], k) => { if (k) c.lineTo(x, -y); else c.moveTo(x, -y); }); c.closePath();
      if (++n % HANDFUL === 0) { ink(); yield; c.beginPath(); }
    }
    ink(); yield;
  }

  /** True outlines: the lot of a landmark first, then the masses that stand on it. */
  private *paintBlocks(c: CanvasRenderingContext2D, s: number, color: MapPalette, blocks: Iterable<Block>): Generator<undefined> {
    const base = c.getTransform(); let n = 0;
    c.strokeStyle = color.edge; c.lineWidth = 1 / s;
    const box = ([x, y, w, d]: number[]): void => { c.fillRect(x!, -y! - d!, w!, d!); if (s >= 0.96) c.strokeRect(x!, -y! - d!, w!, d!); };
    for (const { row, shop, landmark, shape } of blocks) {
      c.setTransform(base);
      c.translate(row[0], -row[1]);
      c.rotate((-row[2] * Math.PI) / 180);
      c.scale(row[3], row[3]);
      c.fillStyle = landmark && shape.rooms.length ? color.lot : shop ? color.shop : color.building;
      box(shape.lot);
      if (++n % FEW === 0) yield;
      if (!landmark) continue;
      c.fillStyle = color.shop;
      for (const r of shape.rooms) box(r);
    }
    c.setTransform(base);
  }

  private strokeAll(c: CanvasRenderingContext2D, shapes: Iterable<Shape>, color: string, min: number): void {
    c.strokeStyle = color;
    for (const s of shapes) { c.lineWidth = Math.max(s.width, min); c.stroke(s.path); }
  }

  /** The usual sign for a railway: a dark line with light sleepers. */
  private paintRails(c: CanvasRenderingContext2D, s: number, color: MapPalette, shapes: ReadonlySet<Shape>): void {
    const w = Math.max(2.4, 2.4 / s);
    this.strokeAll(c, shapes, color.rail, w);
    c.lineCap = 'butt'; c.setLineDash([w * 2.4, w * 2.4]); c.strokeStyle = color.halo; c.lineWidth = w * 0.5;
    for (const r of shapes) c.stroke(r.path);
    c.setLineDash([]); c.lineCap = 'round';
  }

  private *paintRoads(c: CanvasRenderingContext2D, scale: number, color: MapPalette, shapes: ReadonlySet<Shape>): Generator<undefined> {
    let n = 0;
    const sorted = [...shapes].filter((r) => r.kind > 0 || scale > 0.2).sort((a, b) => a.kind - b.kind);
    const width = (r: Shape): number => Math.max(r.width * (r.kind > 1 ? 1.15 : 0.9), [0.5, 0.8, 2, 3, 3.6][r.kind]! / scale);
    // All edges first, so that streets join without a line across the junction.
    if (scale > 0.1) {
      for (const r of sorted) {
        if (r.kind < 2 && scale < 0.2) continue;
        c.strokeStyle = r.kind === 4 ? color.trunkEdge : r.kind > 1 ? color.mainEdge : color.casing;
        c.lineWidth = width(r) + (r.kind > 1 ? 2.2 : 1.6) / scale;
        c.stroke(r.path); if (++n % FEW === 0) yield;
      }
    }
    for (const r of sorted) {
      // Far out, white streets on pale ground would vanish: draw them in the edge colour.
      c.strokeStyle = r.kind === 4 ? color.trunk : r.kind > 1 ? color.main : scale < 0.2 ? color.casing : color.road;
      c.lineWidth = width(r);
      c.stroke(r.path); if (++n % FEW === 0) yield;
    }
  }
}

let shared: { json: CityJson; tiles: MapTiles } | null = null;
export function mapTiles(json: CityJson): MapTiles {
  if (shared?.json !== json) shared = { json, tiles: new MapTiles(json) };
  return shared.tiles;
}
