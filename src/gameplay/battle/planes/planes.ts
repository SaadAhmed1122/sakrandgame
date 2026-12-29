import type { PlaneView } from '../../../core/battle';
import { makePose, yawTo, type Vec3 } from '../../../core/contracts';
import { PLANES, SUPPLY } from '../../../data/zonePhases';
import { Rng } from '../../random';
import type { Arena, Planes } from '../types';

const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };

/** The aeroplane that brings the fighters, and the ones that drop supply crates later. */
export function createPlanes(a: Arena): Planes { return new Airfield(a, new Rng(a.rng.int(0x7fffffff))); }

/** One flight along a straight line. */
class Flight {
  readonly view: PlaneView;
  private readonly length: number;
  private hum = 0;

  constructor(from: Vec3, to: Vec3, carrying: PlaneView['carrying']) {
    this.length = Math.hypot(to.x - from.x, to.z - from.z);
    this.view = { pose: makePose(from.x, from.y, from.z, yawTo(to.x - from.x, to.z - from.z)), from, to, carrying };
  }

  /** False when the end is reached. */
  moveTo(metres: number): boolean {
    const { pose: p, from, to } = this.view, t = Math.min(1, Math.max(0, metres / this.length));
    p.px = p.x; p.py = p.y; p.pz = p.z; p.pyaw = p.yaw;
    p.x = from.x + (to.x - from.x) * t; p.z = from.z + (to.z - from.z) * t;
    return t < 1;
  }

  sound(a: Arena, dt: number): void {
    if ((this.hum -= dt) > 0) return;
    this.hum += PLANES.humEvery;
    const p = this.view.pose;
    a.noise({ kind: 'plane', x: p.x, y: p.y, z: p.z, reach: PLANES.humReach });
  }
}

class Airfield implements Planes {
  readonly view: PlaneView[] = [];
  readonly route: Planes['route'];
  private people: Flight | null;
  private supply: Flight | null = null;
  private flown = 0;
  private readonly reach: number;
  private readonly target = { x: 0, z: 0 };
  private dropped = true;
  /** Null until the first phase with supplies. */ private wait: number | null = null;

  constructor(private readonly a: Arena, private readonly rng: Rng) {
    const { x, z, r } = a.area, at = rng.next() * Math.PI * 2, side = rng.range(-1, 1) * r * PLANES.offset;
    this.reach = r + PLANES.lead;
    this.people = this.flight(x + Math.cos(at) * side, z - Math.sin(at) * side, at, PLANES.altitude, 'people');
    const { from, to } = this.people.view;
    this.route = { from, to, speed: PLANES.speed, start: PLANES.start };
    this.view.push(this.people.view);
  }

  step(dt: number): void {
    if (this.people) {
      if (this.people.moveTo((this.a.time - this.route.start) * this.route.speed)) this.people.sound(this.a, dt);
      else { this.remove(this.people); this.people = null; }
    }
    if (this.supply) this.flySupply(this.supply, dt);
    this.schedule(dt);
  }

  private flight(x: number, z: number, at: number, y: number, carrying: PlaneView['carrying']): Flight {
    const dx = Math.sin(at) * this.reach, dz = Math.cos(at) * this.reach;
    return new Flight({ x: x - dx, y, z: z - dz }, { x: x + dx, y, z: z + dz }, carrying);
  }

  private flySupply(f: Flight, dt: number): void {
    this.flown += PLANES.speed * dt;
    const flying = f.moveTo(this.flown);
    if (!this.dropped && this.flown >= this.reach) { this.dropped = true; this.a.loot.supply(this.target.x, this.target.z); }
    if (flying) { f.sound(this.a, dt); return; }
    this.remove(f);
    this.supply = null;
  }

  private schedule(dt: number): void {
    if (this.a.zone.view.phase < PLANES.supplyFromPhase) return;
    this.wait ??= this.rng.range(PLANES.supplyFirst[0], PLANES.supplyFirst[1]);
    if ((this.wait -= dt) > 0 || this.supply) return;
    this.wait = this.launch() ? this.rng.range(PLANES.supplyEvery[0], PLANES.supplyEvery[1]) : PLANES.retry;
  }

  /** Waits when the white circle would change before the drop: the crate must fall into the one people see. */
  private launch(): boolean {
    const v = this.a.zone.view, w = v.white;
    if (!w || w.r < PLANES.supplyMinRadius || (v.shrinking && v.seconds < this.reach / PLANES.speed + 1) || !this.findTarget(w.x, w.z, w.r * PLANES.supplySpread)) return false;
    this.supply = this.flight(this.target.x, this.target.z, this.rng.next() * Math.PI * 2, PLANES.supplyAltitude, 'supply');
    this.flown = 0; this.dropped = false;
    this.view.push(this.supply.view);
    return true;
  }

  private findTarget(cx: number, cz: number, r: number): boolean {
    const { city, collision } = this.a;
    for (let i = 0; i < PLANES.tries; i++) {
      const at = this.rng.next() * Math.PI * 2, d = Math.sqrt(this.rng.next()) * r, x = cx + Math.sin(at) * d, z = cz + Math.cos(at) * d;
      // Open sky above: nothing solid over the spot, and not under the flyover.
      if (this.a.closed(x, z, SUPPLY.closedMargin) || city.isWater(x, z) || city.groundHeight(x, z, PLANES.supplyAltitude) > 1) continue;
      if (collision.resolveCircle(x, z, 0, SUPPLY.clearRadius, PLANES.supplyAltitude, false, push)) continue;
      this.target.x = x; this.target.z = z;
      return true;
    }
    return false;
  }

  private remove(f: Flight): void { this.view.splice(this.view.indexOf(f.view), 1); }
}
