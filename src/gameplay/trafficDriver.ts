import { clamp } from '../core/contracts';
import type { Pose } from '../core/contracts';
import { TRAFFIC, TROLLEY } from '../data/balance';
import type { Vehicle } from './entities';
import type { World } from './world';

interface Reservation { id: number; edge: number; straight: boolean; until: number }
/** What a driver sees ahead this tick. */
interface Scan { gap: number; speed: number; right: number; half: number; length: number; still: boolean; person: boolean; player: boolean; siren: boolean; other: Vehicle | null }

const COMFORT_BRAKE = 2.4;
const SIREN_RANGE = 40;

/** Decides the speed and lateral position of a lane-following vehicle. */
export class TrafficDriver {
  private readonly junctions: Uint8Array;
  private readonly held = new Map<number, Reservation>();
  private readonly scan: Scan = { gap: 0, speed: 0, right: 0, half: 0, length: 0, still: false, person: false, player: false, siren: false, other: null };

  constructor(private readonly w: World) {
    const { nodes, edges } = w.city.json.graph;
    const degree = new Uint8Array(nodes.length);
    for (const [a, b] of edges) { degree[a]!++; degree[b]!++; }
    this.junctions = degree.map((d) => (d >= 3 ? 1 : 0));
  }

  isJunction(node: number): boolean { return this.junctions[node] === 1; }
  /** True while a car is held back by someone else's turn at a junction. */
  isQueued(v: Vehicle): boolean { return v.lane.junction === -2; }

  drive(v: Vehicle, dt: number): void {
    const l = v.lane;
    this.look(v);
    const limit = Math.min(this.speedLimit(v), this.junctionLimit(v));
    const accel = this.follow(v, limit);
    v.speed = clamp(v.speed + accel * dt, 0, v.spec.topSpeed);
    if (l.pause > 0) { l.pause -= dt; v.speed = Math.max(0, v.speed - v.spec.brake * dt); }
    v.braking = accel < -0.7 || (v.speed < 0.2 && l.waiting > 0.2);
    l.waiting = v.speed < 0.35 && l.pause <= 0 ? l.waiting + dt : 0;
    l.blocked = this.scan.gap < 4 && l.waiting > 0 ? l.blocked + dt : 0;
    this.react(v, dt);
    this.returnToLane(v, dt);
  }

  release(v: Vehicle): void {
    for (const [node, r] of this.held) if (r.id === v.id) this.held.delete(node);
    v.lane.junction = -1;
  }

  private speedLimit(v: Vehicle): number {
    const l = v.lane;
    let limit = l.cruise;
    if (l.turning) limit = Math.min(limit, l.turnSpeed);
    else limit = Math.min(limit, Math.sqrt(l.turnSpeed ** 2 + 2 * COMFORT_BRAKE * Math.max(0, l.length - l.s)));
    if (l.bypass > 0) limit = Math.min(limit, 3);
    if (this.scan.siren) limit = Math.min(limit, 2);
    if (this.w.clock.view.weather === 'dust') limit = Math.min(limit, 8);
    return limit;
  }

  /** Stops at the line while another vehicle uses the junction. */
  private junctionLimit(v: Vehicle): number {
    const l = v.lane, edge = l.edge;
    if (!edge || !l.next) return Infinity;
    if (l.turning || !this.junctions[edge.b]) {
      if (l.junction >= 0 && !l.turning && l.s > v.spec.length * 0.6) this.release(v);
      if (l.junction === -2) l.junction = -1;
      return Infinity;
    }
    const left = l.length - l.s;
    if (left > 4 + (v.speed * v.speed) / (2 * COMFORT_BRAKE)) return Infinity;
    if (l.junction === edge.b) { this.extend(edge.b, v.id); return Infinity; }
    if (l.waiting > TRAFFIC.ignoreJunctionAfter || this.reserve(v, edge.b)) return Infinity;
    l.junction = -2;
    return Math.sqrt(2 * COMFORT_BRAKE * Math.max(0, left - 0.6));
  }

  private reserve(v: Vehicle, node: number): boolean {
    const l = v.lane, r = this.held.get(node);
    const straight = l.turnSpeed > 7;
    if (r && r.id !== v.id && r.until > this.w.time) {
      const sameWay = r.edge === (l.edge?.id ?? -1);
      const opposite = straight && r.straight && this.opposes(r.id, v);
      return sameWay || opposite;
    }
    this.release(v);
    this.held.set(node, { id: v.id, edge: l.edge?.id ?? -1, straight, until: this.w.time + TRAFFIC.junctionHold });
    l.junction = node;
    return true;
  }

  private opposes(id: number, v: Vehicle): boolean {
    const o = this.w.vehicles.get(id);
    return o !== null && Math.cos(o.pose.yaw - v.pose.yaw) < -0.8;
  }

  private extend(node: number, id: number): void {
    const r = this.held.get(node);
    if (r?.id === id && this.w.vehicles.get(id)!.speed > 0.5) r.until = this.w.time + TRAFFIC.junctionHold;
  }

  /** Intelligent driver model: free road acceleration minus the interaction with the vehicle ahead. */
  private follow(v: Vehicle, limit: number): number {
    const a = v.spec.accel, s = this.scan;
    const free = v.speed <= limit ? a * (1 - (v.speed / Math.max(0.5, limit)) ** 4) : -Math.min(v.spec.brake, 1 + (v.speed - limit) * 2.5);
    if (s.gap === Infinity) return free;
    const minGap = v.lane.bypass > 0 ? 0.6 : s.person ? 1.6 : TRAFFIC.minGap * (v.spec.width > 1.9 ? 1.4 : 1);
    if (s.gap < minGap * 0.6) return -v.spec.brake * 1.5;
    const closing = v.speed - s.speed;
    const wanted = minGap + Math.max(0, v.speed * TRAFFIC.headway + (v.speed * closing) / (2 * Math.sqrt(a * COMFORT_BRAKE)));
    return clamp(Math.min(free, a * (1 - (wanted / s.gap) ** 2)), -v.spec.brake * 1.3, a);
  }

  private look(v: Vehicle): void {
    const s = this.scan;
    s.gap = Infinity; s.speed = 0; s.other = null; s.person = s.player = s.still = s.siren = false;
    const range = Math.min(TRAFFIC.reactionRange, 9 + v.speed * 2.6);
    for (const o of this.w.vehicles.list) {
      if (o === v || Math.abs(o.pose.y - v.pose.y) > 2.5) continue;
      this.seeVehicle(v, o, o.pose, o.spec.length / 2, o.spec.width / 2, range);
      if (o.trailer) this.seeVehicle(v, o, o.trailer, TROLLEY.length / 2, TROLLEY.width / 2, range);
      // A siren in ordinary traffic keeps its lane, so giving way to it would only hold it up.
      if (o.beacon && o.role !== 'traffic') this.hearSiren(v, o);
    }
    for (const n of this.w.people.list) if (n.state !== 'sit') this.seePerson(v, n.pose, range, false);
    if (this.w.player.view.onFoot) this.seePerson(v, this.w.player.pos, range, true);
  }

  private hearSiren(v: Vehicle, o: Vehicle): void {
    const dx = o.pose.x - v.pose.x, dz = o.pose.z - v.pose.z;
    if (dx * dx + dz * dz > SIREN_RANGE ** 2 || Math.abs(o.speed) < 2) return;
    const ahead = dx * Math.sin(v.pose.yaw) + dz * Math.cos(v.pose.yaw);
    if (ahead < 4 && Math.cos(o.pose.yaw - v.pose.yaw) > 0) this.scan.siren = true;
  }

  private seeVehicle(v: Vehicle, o: Vehicle, pose: Pose, hl: number, hw: number, range: number): void {
    const dx = pose.x - v.pose.x, dz = pose.z - v.pose.z;
    if (Math.abs(dx) > range + 12 || Math.abs(dz) > range + 12) return;
    const sin = Math.sin(v.pose.yaw), cos = Math.cos(v.pose.yaw);
    const f = dx * sin + dz * cos;
    if (f <= 0) return;
    const c = Math.abs(Math.cos(pose.yaw - v.pose.yaw)), sn = Math.abs(Math.sin(pose.yaw - v.pose.yaw));
    const along = hl * c + hw * sn, half = hl * sn + hw * c;
    const gap = f - v.spec.length / 2 - along;
    if (gap > range || gap > this.scan.gap) return;
    const facing = Math.cos(pose.yaw - v.pose.yaw), oSpeed = pose === o.pose ? o.speed : Math.abs(o.speed);
    const right = -dx * cos + dz * sin - this.lateralPlan(v, f);
    const margin = facing < -0.5 && Math.abs(oSpeed) > 0.5 ? 0 : 0.22;
    if (Math.abs(right) > v.spec.width / 2 + half + margin) return;
    if (this.hasRightOfWay(v, o, facing)) return;
    this.note(gap, Math.max(0, oSpeed * facing), right, half, along * 2, Math.abs(o.speed) < 0.25, o);
  }

  /** While passing an obstacle, judge the space by where the car is heading, not where it is. */
  private lateralPlan(v: Vehicle, ahead: number): number {
    if (v.lane.bypass <= 0) return 0;
    return (v.lane.offsetGoal - v.lane.offset) * clamp(ahead / 3, 0, 1);
  }

  /** Breaks ties when two cars each wait for the other. */
  private hasRightOfWay(v: Vehicle, o: Vehicle, facing: number): boolean {
    if (o.role !== 'traffic' || o.body || facing > 0.75) return false;
    if (v.stalled > TRAFFIC.ghostAfter) return true;
    return v.lane.waiting > 2 && o.lane.waiting > 1 && v.id < o.id;
  }

  private seePerson(v: Vehicle, pose: Pose, range: number, player: boolean): void {
    const dx = pose.x - v.pose.x, dz = pose.z - v.pose.z;
    if (Math.abs(dx) > range || Math.abs(dz) > range || Math.abs(pose.y - v.pose.y) > 2.5) return;
    const sin = Math.sin(v.pose.yaw), cos = Math.cos(v.pose.yaw);
    const f = dx * sin + dz * cos, gap = f - v.spec.length / 2 - 0.3;
    if (f < 0 || gap > range || gap > this.scan.gap) return;
    const right = -dx * cos + dz * sin;
    const drift = -(pose.x - pose.px) * cos + (pose.z - pose.pz) * sin; // per tick
    const later = right + clamp(drift * 60, -2, 2) * 0.7;
    const half = v.spec.width / 2 + (player ? 0.55 : 0.32);
    if (Math.min(Math.abs(right), right * later < 0 ? 0 : Math.abs(later)) > half) return;
    this.note(gap, 0, right, 0.3, 0.6, false, null);
    this.scan.person = true; this.scan.player = player;
  }

  private note(gap: number, speed: number, right: number, half: number, length: number, still: boolean, other: Vehicle | null): void {
    const s = this.scan;
    s.gap = Math.max(0.05, gap); s.speed = speed; s.right = right; s.half = half; s.length = length; s.still = still; s.other = other;
    s.person = false; s.player = other !== null && other.id === this.w.player.view.vehicleId;
  }

  private react(v: Vehicle, dt: number): void {
    const l = v.lane, s = this.scan;
    l.hornCooldown -= dt;
    if (l.blocked > TRAFFIC.honkAfter && l.hornCooldown <= 0 && (s.player || s.still || s.person)) {
      this.w.vehicles.honk(v, this.w.rng.range(0.25, 0.9));
      l.hornCooldown = this.w.rng.range(3, 8);
    }
    const queued = s.other !== null && s.other.role === 'traffic' && !s.other.body && s.other.lane.blocked < 6 && !s.other.parked;
    if (l.blocked > TRAFFIC.bypassAfter && l.bypass <= 0 && s.still && !queued && !l.turning) this.planBypass(v);
    if (s.siren && l.bypass <= 0) l.offsetGoal = -0.45;
  }

  private planBypass(v: Vehicle): void {
    const l = v.lane, s = this.scan, edge = l.edge;
    if (!edge) return;
    const need = v.spec.width / 2 + s.half + 0.4;
    const now = l.offset + s.right;
    const pastRight = now + need, pastLeft = now - need;
    const roomRight = edge.width * 0.75 - v.spec.width / 2 + 0.3, roomLeft = -(edge.width * 0.25 - v.spec.width / 2 + 0.3);
    if (pastLeft > roomLeft && Math.abs(pastLeft) < Math.abs(pastRight)) l.offsetGoal = pastLeft;
    else if (pastRight < roomRight) l.offsetGoal = pastRight;
    else return;
    l.bypass = s.gap + s.length + v.spec.length + v.spec.trailer + 3;
  }

  private returnToLane(v: Vehicle, dt: number): void {
    const l = v.lane;
    if (l.bypass > 0) { l.bypass -= v.speed * dt; return; }
    if (!this.scan.siren) l.offsetGoal = 0;
  }
}

