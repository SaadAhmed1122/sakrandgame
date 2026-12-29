import type { Circle, ZoneView } from '../../../core/battle';
import { ZONE, ZONE_PHASES } from '../../../data/zonePhases';
import { Rng } from '../../random';
import type { Arena, Zone } from '../types';

const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };

/** The shrinking circle. All circles are drawn at the start, so what the fighters do never changes them. */
export function createZone(a: Arena): Zone {
  return new ShrinkingZone(a, drawCircles(a, new Rng(a.rng.int(0x7fffffff))));
}

class ShrinkingZone implements Zone {
  readonly view: ZoneView;
  private readonly from: Circle;
  private left: number;
  private warned = false;

  constructor(private readonly a: Arena, private readonly circles: readonly Circle[]) {
    const first = ZONE_PHASES[0]!, { x, z, r } = a.area;
    this.from = { x, z, r };
    this.left = first.wait;
    this.view = { blue: { x, z, r }, white: { ...circles[0]! }, phase: 1, phases: ZONE_PHASES.length, shrinking: false, seconds: first.wait, damage: first.damage };
  }

  step(dt: number): void {
    const v = this.view, white = v.white;
    if (!white) return;
    this.left -= dt;
    if (v.shrinking) this.move(white);
    else if (!this.warned && this.left <= ZONE.notice) { this.warned = true; this.notice('soon', this.left); }
    // Rounding of many small steps must not cost an extra tick.
    if (this.left <= 1e-6) { if (v.shrinking) this.close(white); else this.shrink(); }
    v.seconds = Math.max(0, this.left);
  }

  outside(x: number, z: number): boolean { return this.beyond(x, z) > 0; }

  beyond(x: number, z: number): number { const b = this.view.blue; return Math.hypot(x - b.x, z - b.z) - b.r; }

  damagePerSecond(x: number, z: number): number {
    const d = this.beyond(x, z);
    return d <= 0 ? 0 : this.view.damage * (1 + Math.min(1, d / ZONE.farAt));
  }

  private move(white: Circle): void {
    const t = Math.min(1, 1 - this.left / ZONE_PHASES[this.view.phase - 1]!.shrink), b = this.view.blue, f = this.from;
    b.x = f.x + (white.x - f.x) * t; b.z = f.z + (white.z - f.z) * t; b.r = f.r + (white.r - f.r) * t;
  }

  private shrink(): void {
    const v = this.view;
    v.shrinking = true;
    this.left += ZONE_PHASES[v.phase - 1]!.shrink;
    this.notice('shrinking', this.left);
  }

  private close(white: Circle): void {
    const v = this.view, closed = v.phase;
    Object.assign(v.blue, white); Object.assign(this.from, white);
    v.shrinking = false; this.warned = false;
    const next = ZONE_PHASES[closed], circle = this.circles[closed];
    if (next && circle) { v.phase = closed + 1; v.damage = next.damage; this.left += next.wait; Object.assign(white, circle); } else { v.white = null; this.left = 0; }
    this.notice('closed', this.left, closed);
  }

  private notice(kind: 'soon' | 'shrinking' | 'closed', seconds: number, phase = this.view.phase): void {
    this.a.events.emit('zoneNotice', { kind, phase, seconds: Math.max(0, Math.round(seconds)) });
  }
}

function drawCircles(a: Arena, rng: Rng): Circle[] {
  const out: Circle[] = [];
  let last: Circle = a.area;
  for (const p of ZONE_PHASES) {
    const r = a.area.r * p.size;
    last = nextCircle(a, rng, last, r, p.keepOff);
    out.push(last);
  }
  return out;
}

function nextCircle(a: Arena, rng: Rng, last: Circle, r: number, keepOff: number): Circle {
  // A hair less than the full room, so rounding never lets a circle stick out.
  const room = Math.max(0, last.r - r) * 0.999;
  for (let i = 0; i < ZONE.tries; i++) {
    const at = rng.next() * Math.PI * 2, d = Math.sqrt(rng.next()) * room;
    const x = last.x + Math.sin(at) * d, z = last.z + Math.cos(at) * d;
    if (goodCentre(a, x, z, r, keepOff)) return { x, z, r };
  }
  // The rules never get stricter except for standing room, so the old centre stays allowed.
  if (goodCentre(a, last.x, last.z, Math.max(r, ZONE.standableBelow + 1), keepOff)) return { x: last.x, z: last.z, r };
  throw new Error(`No place for a circle of ${Math.round(r)} m around ${Math.round(last.x)}, ${Math.round(last.z)}`);
}

function goodCentre(a: Arena, x: number, z: number, r: number, keepOff: number): boolean {
  const [minX, minY, maxX, maxY] = a.city.json.bounds;
  if (x - r < minX || x + r > maxX || -z - r < minY || -z + r > maxY || a.closed(x, z, keepOff)) return false;
  const g = ZONE.waterGap, c = a.city;
  if (c.isWater(x, z) || c.isWater(x + g, z) || c.isWater(x - g, z) || c.isWater(x, z + g) || c.isWater(x, z - g)) return false;
  return r > ZONE.standableBelow || !a.collision.resolveCircle(x, z, c.groundHeight(x, z), 0.6, 1.8, false, push);
}
