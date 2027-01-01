import type { CityJson, CityService, Language, PlaceData, RoadData, Vec3 } from '../core/contracts';
import { clamp, degToYaw, lerp } from '../core/contracts';
import { SegmentGrid } from './segmentGrid';

/** Metres beside a carriageway of a divided road that are paved too: half of the strip in the middle, which is open where there is no divider. */
const MIDDLE = 0.25;
const LANDMARK_FRONT = 3;
const ROAD_PAD = 30;
/** Canal bank cross-section [distance beyond half width, height]; matches build_ground.py. */
const BANK: readonly (readonly [number, number])[] = [[-0.3, 0], [0.6, 0.75], [1.7, 0.8], [3, 0]];

interface RoadSeg { road: RoadData; z0: number; z1: number }

/** Immutable access to the compiled OpenStreetMap city. Pure data: no DOM, no Three.js. */
export function createCity(json: CityJson): CityService {
  return new City(json);
}

class City implements CityService {
  private readonly places = new Map<string, PlaceData>();
  private readonly lots = new Set<string>();
  private readonly roads = new SegmentGrid(ROAD_PAD);
  private readonly roadSegs: RoadSeg[] = [];
  /** Half the paved width of every road segment. */
  private readonly paved: number[] = [];
  private readonly raised = new SegmentGrid(12);
  private readonly raisedSegs: RoadSeg[] = [];
  private readonly canals = new SegmentGrid(12);
  private readonly canalHalf: number[] = [];
  private readonly fieldCells = new Map<number, { x0: number; x1: number; z0: number; z1: number }[]>();

  constructor(readonly json: CityJson) {
    this.indexPlaces();
    this.indexRoads();
    this.indexCanals();
    this.indexFields();
  }

  place(id: string): PlaceData {
    const found = this.places.get(id) ?? (id.startsWith('district:') ? this.districtPlace(id) : undefined);
    if (!found) throw new Error(`Unknown place "${id}"`);
    return found;
  }

  placePosition(id: string): Vec3 {
    const p = this.place(id);
    let x = p.x, z = -p.y;
    if (this.lots.has(p.id)) { const yaw = degToYaw(p.rot); x += Math.sin(yaw) * LANDMARK_FRONT; z += Math.cos(yaw) * LANDMARK_FRONT; }
    return { x, y: this.groundHeight(x, z), z };
  }

  placeYaw(id: string): number { return degToYaw(this.place(id).rot); }

  placeRoadside(id: string): Vec3 & { yaw: number } {
    const p = this.place(id);
    const h = this.roads.nearest(p.road[0], -p.road[1]);
    if (h.index < 0) { const q = this.placePosition(id); return { ...q, yaw: this.placeYaw(id) }; }
    const seg = this.roadSegs[h.index]!;
    let yaw = this.roads.yaw(h.index);
    const { x, z } = h;
    // Face the way that puts the place on the driver's left: vehicles keep left and stop at its kerb.
    const leftX = Math.cos(yaw), leftZ = -Math.sin(yaw);
    if (!seg.road.oneway && (p.x - x) * leftX + (-p.y - z) * leftZ < 0) yaw += Math.PI;
    const off = Math.max(0, seg.road.width / 2 - 1.5);
    const px = x + Math.cos(yaw) * off, pz = z - Math.sin(yaw) * off;
    return { x: px, y: this.groundHeight(px, pz), z: pz, yaw };
  }

  placeName(id: string, lang: Language): string {
    const p = this.place(id);
    return (lang === 'ur' ? p.name_ur : lang === 'sd' ? p.name_sd : p.name) || p.name;
  }

  districtAt(x: number, z: number): string | null {
    let best: string | null = null, ratio = 1;
    for (const d of this.json.districts) {
      const r = Math.hypot(x - d.x, -z - d.y) / d.r;
      if (r < ratio) { ratio = r; best = d.id; }
    }
    return best;
  }

  groundHeight(x: number, z: number, yHint = 0): number {
    let best = 0;
    if (this.raised.count) {
      const segs = this.raisedSegs;
      const h = this.raised.nearest(x, z, (i, t) => yHint > lerp(segs[i]!.z0, segs[i]!.z1, t) - 3);
      if (h.index >= 0) {
        const s = segs[h.index]!;
        if (h.dist <= s.road.width / 2 + 0.9) best = lerp(s.z0, s.z1, h.t);
      }
    }
    return Math.max(best, this.bankHeight(x, z));
  }

  isWater(x: number, z: number): boolean {
    const h = this.canals.nearest(x, z);
    return h.index >= 0 && h.dist < this.canalHalf[h.index]! && !this.onRoad(x, z, 1);
  }

  surfaceAt(x: number, z: number): 'asphalt' | 'brick' | 'dirt' | 'field' | 'water' {
    // The nearest edge, not the nearest middle line: beside a narrow side street the wide road goes on.
    const h = this.roads.nearest(x, z, undefined, this.paved);
    if (h.index >= 0 && h.dist <= 0) return this.roadSegs[h.index]!.road.surface;
    if (this.isWater(x, z)) return 'water';
    for (const f of this.fieldCells.get(cell(x, z)) ?? []) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) return 'field';
    return 'dirt';
  }

  roadEdge(x: number, z: number): number {
    return this.roads.nearest(x, z, undefined, this.paved).dist;
  }

  private onRoad(x: number, z: number, pad: number): boolean {
    return this.roads.nearest(x, z, undefined, this.paved).dist <= pad;
  }

  private bankHeight(x: number, z: number): number {
    const c = this.canals.nearest(x, z);
    if (c.index < 0) return 0;
    const d = c.dist - this.canalHalf[c.index]!;
    if (d <= BANK[0]![0] || d >= BANK[3]![0]) return 0;
    let h = 0;
    for (let i = 1; i < BANK.length; i++) {
      const a = BANK[i - 1]!, b = BANK[i]!;
      if (d <= b[0]) { h = lerp(a[1], b[1], (d - a[0]) / (b[0] - a[0])); break; }
    }
    const r = this.roads.nearest(x, z);
    if (r.index < 0) return h;
    return h * clamp((r.dist - this.roadSegs[r.index]!.road.width / 2 - 4) / 8, 0, 1);
  }

  private districtPlace(id: string): PlaceData | undefined {
    const d = this.json.districts.find((it) => `district:${it.id}` === id);
    if (!d) return undefined;
    let best = this.json.graph.nodes[0]!, dist = Infinity;
    for (const n of this.json.graph.nodes) { const l = Math.hypot(n[0] - d.x, n[1] - d.y); if (l < dist) { dist = l; best = n; } }
    const p: PlaceData = { id, name: d.name, name_ur: d.name, name_sd: d.name, x: best[0], y: best[1], kind: 'district', rot: 0, road: [best[0], best[1]] };
    this.places.set(id, p);
    return p;
  }

  private indexPlaces(): void {
    const fronts = new Set<string>();
    for (const [asset, rows] of Object.entries(this.json.instances)) if (asset.startsWith('LANDMARK_')) for (const r of rows) fronts.add(`${r[0]},${r[1]}`);
    for (const p of [...this.json.places, ...this.json.shops]) { this.places.set(p.id, p); if (fronts.has(`${p.x},${p.y}`)) this.lots.add(p.id); }
  }

  private indexRoads(): void {
    for (const road of this.json.roads) {
      for (let i = 1; i < road.pts.length; i++) {
        const a = road.pts[i - 1]!, b = road.pts[i]!, seg = { road, z0: a[2], z1: b[2] };
        this.roads.add(a[0], -a[1], b[0], -b[1]); this.roadSegs.push(seg); this.paved.push(seg.road.width / 2 + (seg.road.divided ? MIDDLE : 0));
        if (a[2] > 0.02 || b[2] > 0.02) { this.raised.add(a[0], -a[1], b[0], -b[1]); this.raisedSegs.push(seg); }
      }
    }
  }

  private indexCanals(): void {
    for (const c of this.json.canals) for (let i = 1; i < c.pts.length; i++) {
      const a = c.pts[i - 1]!, b = c.pts[i]!;
      this.canals.add(a[0], -a[1], b[0], -b[1]); this.canalHalf.push(c.width / 2);
    }
  }

  private indexFields(): void {
    for (const f of this.json.fields) {
      const xs = f.poly.map((p) => p[0]), zs = f.poly.map((p) => -p[1]);
      const box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
      for (let i = Math.floor(box.x0 / 64); i <= Math.floor(box.x1 / 64); i++) for (let j = Math.floor(box.z0 / 64); j <= Math.floor(box.z1 / 64); j++) {
        const k = i * 4096 + j, list = this.fieldCells.get(k);
        if (list) list.push(box); else this.fieldCells.set(k, [box]);
      }
    }
  }
}

const cell = (x: number, z: number): number => Math.floor(x / 64) * 4096 + Math.floor(z / 64);
