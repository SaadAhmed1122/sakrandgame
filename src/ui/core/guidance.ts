import type { CityJson, GameEvents, Vec3 } from '../../core/contracts';

export type TurnKind = 'left' | 'right' | 'back' | 'straight' | 'arrive';
export interface Step { kind: TurnKind; distance: number; street: string; x: number; z: number }

const REACH = 12, BEND = 0.72, CELL = 40, NEAR_JUNCTION = 16;
const cell = (x: number, z: number): number => (Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Finds the next turn on a route. A bend in the road is not a turn: only a junction is. */
export class RouteReader {
  private readonly junctions = new Map<number, { x: number; z: number }[]>();
  private readonly named: { name: string; pts: CityJson['roads'][number]['pts'] }[];

  constructor(json: CityJson) {
    const degree = new Map<number, Set<number>>();
    const link = (a: number, b: number): void => { const s = degree.get(a); if (s) s.add(b); else degree.set(a, new Set([b])); };
    for (const [a, b] of json.graph.edges) { link(a, b); link(b, a); }
    json.graph.nodes.forEach(([x, y], i) => {
      if ((degree.get(i)?.size ?? 0) < 3) return;
      const key = cell(x, -y), list = this.junctions.get(key);
      if (list) list.push({ x, z: -y }); else this.junctions.set(key, [{ x, z: -y }]);
    });
    this.named = json.roads.filter((r) => r.name).map((r) => ({ name: r.name, pts: r.pts }));
  }

  /** `heading` is the way the vehicle faces. The route starts at the vehicle. */
  next(route: readonly Vec3[], at: { x: number; z: number }, heading: number): Step | null {
    if (route.length < 2) return null;
    // The route is refreshed every few metres: skip the part already driven.
    let start = 0, best = Infinity;
    for (let i = 0; i < Math.min(route.length - 1, 6); i++) { const d = toSegment(at.x, at.z, route[i]!, route[i + 1]!); if (d < best - 0.01) { best = d; start = i; } }
    const pts: { x: number; z: number; s: number }[] = [{ x: at.x, z: at.z, s: 0 }];
    for (let i = start + 1; i < route.length; i++) { const p = route[i]!, q = pts[pts.length - 1]!, d = Math.hypot(p.x - q.x, p.z - q.z); if (d > 0.5) pts.push({ x: p.x, z: p.z, s: q.s + d }); }
    const end = pts[pts.length - 1]!, total = end.s;
    if (total < 18) return { kind: 'arrive', distance: total, street: '', x: end.x, z: end.z };
    const first = along(pts, Math.min(REACH, total));
    if (total > 60 && Math.abs(wrap(Math.atan2(first.x - at.x, first.z - at.z) - heading)) > 2.3) return { kind: 'back', distance: 0, street: '', x: at.x, z: at.z };
    for (let i = 1; i + 1 < pts.length; i++) {
      const p = pts[i]!, a = along(pts, Math.max(0, p.s - REACH)), b = along(pts, Math.min(total, p.s + REACH));
      const turn = wrap(Math.atan2(b.x - p.x, b.z - p.z) - Math.atan2(p.x - a.x, p.z - a.z));
      if (Math.abs(turn) < BEND || p.s < 3 || !this.junctionNear(p.x, p.z)) continue;
      const after = along(pts, Math.min(total, p.s + 25));
      return { kind: turn > 0 ? 'left' : 'right', distance: p.s, street: this.street(after.x, after.z), x: p.x, z: p.z };
    }
    return { kind: 'straight', distance: total, street: this.street(first.x, first.z), x: end.x, z: end.z };
  }

  private junctionNear(x: number, z: number): boolean {
    for (const ox of [-NEAR_JUNCTION, NEAR_JUNCTION]) for (const oz of [-NEAR_JUNCTION, NEAR_JUNCTION]) for (const j of this.junctions.get(cell(x + ox, z + oz)) ?? []) if (Math.hypot(j.x - x, j.z - z) < NEAR_JUNCTION) return true;
    return false;
  }

  /** Name of the road at a point, empty for the many streets that have none. */
  private street(x: number, z: number): string {
    for (const r of this.named) for (let i = 0; i + 1 < r.pts.length; i++) if (toSegment(x, z, { x: r.pts[i]![0], z: -r.pts[i]![1] }, { x: r.pts[i + 1]![0], z: -r.pts[i + 1]![1] }) < 7) return r.name;
    return '';
  }
}

export const routeLength = (route: readonly Vec3[]): number => route.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - route[i - 1]!.x, p.z - route[i - 1]!.z) : 0), 0);

function along(pts: readonly { x: number; z: number; s: number }[], s: number): { x: number; z: number } {
  let i = 1;
  while (i < pts.length - 1 && pts[i]!.s < s) i++;
  const a = pts[i - 1]!, b = pts[i]!, k = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
}

function toSegment(x: number, z: number, a: { x: number; z: number }, b: { x: number; z: number }): number {
  const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / l)) : 0;
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}

type GuideId = GameEvents['guide']['id'];
const EARLY = 130, CLOSE = 32, BACK_AFTER = 2.5, BACK_AGAIN = 25;

/** Decides when the guide speaks: once ahead of a turn, once at it, and once on arrival. */
export class GuideVoice {
  private early = ''; private close = ''; private back = 0; private quiet = 0; private driven = 0; private arrived = '';

  step(s: Step | null, dt: number, kmh: number): GuideId | null {
    this.quiet = Math.max(0, this.quiet - dt);
    this.driven += (kmh / 3.6) * dt;
    if (!s) { this.driven = 0; this.back = 0; return null; }
    if (s.kind !== 'back') this.back = 0;
    // The same junction can move by a few metres when the route is measured again.
    const key = `${Math.round(s.x / 30)},${Math.round(s.z / 30)}`;
    if (s.kind === 'arrive') { if (this.arrived === key || this.driven < 80) return null; this.arrived = key; return 'arrived'; }
    if (s.kind === 'back') {
      this.back += dt;
      if (this.back < BACK_AFTER || this.quiet > 0 || kmh < 8) return null;
      this.quiet = BACK_AGAIN;
      return 'back';
    }
    if (s.kind === 'straight') return null;
    if (s.distance < CLOSE + kmh * 0.25) { if (this.close === key) return null; this.close = this.early = key; return s.kind; }
    if (s.distance < EARLY + kmh * 0.8 && s.distance > 70 && this.early !== key) { this.early = key; return s.kind === 'left' ? 'ahead_left' : 'ahead_right'; }
    return null;
  }
}
