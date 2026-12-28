import { clamp, lerp, wrapAngle } from '../core/contracts';
import type { RoadClass, RoadEdge, Vec3 } from '../core/contracts';
import { CLASS_SPEED, HITCH_BACK, TROLLEY } from '../data/balance';
import type { LaneState, Vehicle } from './entities';
import type { World } from './world';

const SMALL_ROADS: ReadonlySet<RoadClass> = new Set<RoadClass>(['residential', 'living_street', 'service', 'track', 'unclassified']);
const CLASS_WEIGHT: Readonly<Record<RoadClass, number>> = {
  trunk: 8, trunk_link: 4, primary: 7, primary_link: 4, secondary: 6, tertiary: 6, unclassified: 2.5, residential: 1.6, living_street: 0.8, service: 0.3, track: 0.4,
};
const LATERAL_ACCEL = 2.3;
const p: Vec3 = { x: 0, y: 0, z: 0 };
const q: Vec3 = { x: 0, y: 0, z: 0 };

export const isLarge = (v: Vehicle): boolean => v.spec.width > 1.86;

/** Moves a kinematic vehicle along lanes: straight parts joined by curves at every node. */
export class LaneFollower {
  constructor(private readonly w: World) {}

  /** Direction of an edge as a yaw. */
  yawOf(e: RoadEdge): number {
    const a = this.w.roads.nodePosition(e.a), b = this.w.roads.nodePosition(e.b);
    return Math.atan2(b.x - a.x, b.z - a.z);
  }

  start(v: Vehicle, edge: RoadEdge, t: number): void {
    const l = v.lane;
    l.offset = l.offsetGoal = l.bypass = l.ex = l.ez = l.eyaw = l.waiting = l.blocked = l.pause = l.hornCooldown = 0;
    l.junction = -1;
    this.enterEdge(v, edge, clamp(t, 0, 0.9) * edge.length);
    l.cruise = Math.min(v.spec.cruise, CLASS_SPEED[edge.cls]) * this.w.rng.range(0.85, 1.12);
    this.apply(v, 0);
  }

  /** Advances along the lane. False when the road ends and the vehicle has nowhere to go. */
  advance(v: Vehicle, dt: number): boolean {
    const l = v.lane;
    l.s += v.speed * dt;
    for (let guard = 0; l.s >= l.length && guard < 6; guard++) {
      const over = l.s - l.length;
      if (l.turning || !l.next) {
        const next = l.next;
        if (!next) return false;
        const from = l.trim;
        this.enterEdge(v, next, Math.min(from, next.length * 0.45));
      } else this.enterTurn(v);
      l.s = over;
    }
    const rate = Math.min(1.2, 0.55 * Math.abs(v.speed)) * dt;
    l.offset += clamp(l.offsetGoal - l.offset, -rate, rate);
    const fade = Math.exp(-1.6 * dt * Math.min(1, v.speed / 2));
    l.ex *= fade; l.ez *= fade; l.eyaw *= fade;
    this.apply(v, dt);
    return true;
  }

  private enterEdge(v: Vehicle, edge: RoadEdge, from: number): void {
    const l = v.lane;
    l.edge = edge; l.turning = false;
    l.next = this.chooseNext(v, edge);
    l.cruise = Math.min(v.spec.cruise, CLASS_SPEED[edge.cls]) * (0.9 + 0.2 * ((v.id * 0.618) % 1));
    l.trim = l.next ? this.trimFor(v, edge, l.next) : 0;
    const lane = edge.lanes > 1 && !isLarge(v) && v.id % 3 === 0 ? 1 : 0;
    this.w.roads.lanePoint(edge, Math.min(1, from / edge.length), lane, p);
    this.w.roads.lanePoint(edge, 1 - l.trim / edge.length, lane, q);
    l.ax = p.x; l.ay = p.y; l.az = p.z; l.bx = q.x; l.by = q.y; l.bz = q.z;
    l.length = Math.max(0.01, Math.hypot(q.x - p.x, q.z - p.z)); l.s = 0;
    if (l.next) {
      const angle = Math.abs(wrapAngle(this.yawOf(l.next) - this.yawOf(edge)));
      const radius = (l.trim * 2) / Math.max(0.05, angle);
      l.turnSpeed = clamp(Math.sqrt(LATERAL_ACCEL * radius), 2, 40);
    } else l.turnSpeed = 1;
  }

  private enterTurn(v: Vehicle): void {
    const l = v.lane, next = l.next, edge = l.edge;
    if (!next || !edge) return;
    const lane = next.lanes > 1 && !isLarge(v) && v.id % 3 === 0 ? 1 : 0;
    l.ax = l.bx; l.ay = l.by; l.az = l.bz;
    this.w.roads.lanePoint(next, Math.min(l.trim, next.length * 0.45) / next.length, lane, p);
    l.bx = p.x; l.by = p.y; l.bz = p.z;
    this.setControlPoint(l, this.yawOf(edge), this.yawOf(next));
    const chord = Math.hypot(l.bx - l.ax, l.bz - l.az);
    const poly = Math.hypot(l.cx - l.ax, l.cz - l.az) + Math.hypot(l.bx - l.cx, l.bz - l.cz);
    l.length = Math.max(0.01, (2 * chord + poly) / 3);
    l.turning = true;
  }

  /** Where the two lane lines meet, or halfway when they are nearly parallel. */
  private setControlPoint(l: LaneState, yawA: number, yawB: number): void {
    const ax = Math.sin(yawA), az = Math.cos(yawA), bx = Math.sin(yawB), bz = Math.cos(yawB);
    const det = ax * bz - az * bx, dx = l.bx - l.ax, dz = l.bz - l.az;
    const chord = Math.hypot(dx, dz);
    const t = Math.abs(det) < 0.05 ? chord / 2 : (dx * bz - dz * bx) / det;
    const reach = t > 0 && t < chord * 2 ? t : chord * 0.6;
    l.cx = l.ax + ax * reach; l.cz = l.az + az * reach;
  }

  private trimFor(v: Vehicle, a: RoadEdge, b: RoadEdge): number {
    const angle = Math.abs(wrapAngle(this.yawOf(b) - this.yawOf(a)));
    const want = angle < 0.12 ? 1.5 : 2.5 + v.spec.length * 0.55 + Math.max(a.width, b.width) * 0.35;
    return Math.min(want, a.length * 0.45, b.length * 0.45);
  }

  private chooseNext(v: Vehicle, edge: RoadEdge): RoadEdge | null {
    const options = this.w.roads.edgesFrom(edge.b);
    const large = isLarge(v), from = this.yawOf(edge);
    let total = 0, chosen: RoadEdge | null = null, back: RoadEdge | null = null;
    for (const o of options) {
      if (o.b === edge.a) { back = o; continue; }
      let weight = CLASS_WEIGHT[o.cls];
      if (large && SMALL_ROADS.has(o.cls) && !SMALL_ROADS.has(edge.cls)) weight *= 0.01;
      const turn = Math.abs(wrapAngle(this.yawOf(o) - from));
      weight *= turn > 2.3 ? 0.02 : turn < 0.5 ? 2.5 : 1;
      total += weight;
      if (this.w.rng.next() * total < weight) chosen = o;
    }
    return chosen ?? back;
  }

  /** Writes the pose for the current lane position. */
  private apply(v: Vehicle, dt: number): void {
    const l = v.lane, t = clamp(l.s / l.length, 0, 1), pose = v.pose;
    let x: number, z: number, dx: number, dz: number;
    if (l.turning) {
      const u = 1 - t;
      x = u * u * l.ax + 2 * u * t * l.cx + t * t * l.bx;
      z = u * u * l.az + 2 * u * t * l.cz + t * t * l.bz;
      dx = u * (l.cx - l.ax) + t * (l.bx - l.cx);
      dz = u * (l.cz - l.az) + t * (l.bz - l.cz);
    } else {
      x = lerp(l.ax, l.bx, t); z = lerp(l.az, l.bz, t);
      dx = l.bx - l.ax; dz = l.bz - l.az;
    }
    const y = lerp(l.ay, l.by, t);
    let yaw = Math.atan2(dx, dz);
    const before = pose.yaw;
    x += -Math.cos(yaw) * l.offset + l.ex; z += Math.sin(yaw) * l.offset + l.ez;
    if (dt > 0) yaw -= clamp((l.offsetGoal - l.offset) * 0.25, -0.3, 0.3) * Math.min(1, v.speed / 2);
    yaw += l.eyaw;
    pose.x = x; pose.y = y; pose.z = z;
    pose.yaw = dt > 0 ? before + clamp(wrapAngle(yaw - before), -2.4 * dt, 2.4 * dt) : yaw;
    pose.pitch = -Math.atan2(l.by - l.ay, l.length); pose.roll = 0;
    if (dt <= 0) { pose.px = x; pose.py = y; pose.pz = z; pose.pyaw = pose.yaw; }
    else if (v.speed > 0.2) v.steer = clamp((wrapAngle(pose.yaw - before) / dt / v.speed) * v.spec.length * 0.6, -0.6, 0.6);
    if (v.trailer) this.tow(v, dt);
  }

  private tow(v: Vehicle, dt: number): void {
    const t = v.trailer, a = v.pose;
    if (!t) return;
    const hx = a.x - Math.sin(a.yaw) * HITCH_BACK, hz = a.z - Math.cos(a.yaw) * HITCH_BACK;
    const yaw = dt > 0 ? Math.atan2(hx - t.x, hz - t.z) : a.yaw;
    t.x = hx - Math.sin(yaw) * TROLLEY.drawbar; t.z = hz - Math.cos(yaw) * TROLLEY.drawbar;
    t.y = a.y; t.yaw = yaw; t.pitch = 0; t.roll = 0;
    if (dt <= 0) { t.px = t.x; t.py = t.y; t.pz = t.z; t.pyaw = yaw; }
  }
}
