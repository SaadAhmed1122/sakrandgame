import { clamp, wrapAngle } from '../core/contracts';
import type { CharacterId, RoadEdge, VehicleId } from '../core/contracts';
import { BIKE_GROUP, CAPS, CLASS_SPEED, TRAFFIC, TRAFFIC_HOURS, TRAFFIC_MIX } from '../data/balance';
import type { Vehicle } from './entities';
import { dist2 } from './geometry';
import { LaneFollower } from './laneFollower';
import type { World } from './world';
import { TrafficDriver } from './trafficDriver';

const SPAWN_EVERY = 8; // ticks
const SPAWN_GAP = 15;
const JUMP = 60;
const REJOIN_SECONDS = 1.6;
const DRIVERS: readonly CharacterId[] = ['man_a', 'man_b', 'man_cap', 'man_ajrak', 'elder', 'man_a', 'man_b', 'man_young'];
const CARTERS: readonly CharacterId[] = ['labourer', 'farmer', 'elder'];
/** Cane trucks queue from the mill gate during the season. */
const MILL_RANGE = 700;

/** Keeps a believable amount of traffic around the player. */
export class Traffic {
  readonly lanes: LaneFollower;
  readonly driver: TrafficDriver;
  /** Share of the usual traffic: missions can empty the streets. */
  share = 1;
  private lastX = Infinity; private lastZ = Infinity;
  private readonly mill: { x: number; z: number };

  constructor(private readonly w: World) {
    this.lanes = new LaneFollower(w);
    this.driver = new TrafficDriver(w);
    const m = w.city.placePosition('sugar_mill');
    this.mill = { x: m.x, z: m.z };
  }

  private get goal(): number {
    const moving = this.w.vehicles.cap - Math.round(this.w.vehicles.cap * CAPS.parkedShare);
    return Math.max(this.share < 1 ? 1 : 3, Math.round(moving * this.share * (TRAFFIC_HOURS[this.w.clock.hour] ?? 1)));
  }

  step(dt: number): void {
    this.detectJump();
    const list = this.w.vehicles.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const v = list[i];
      if (!v || v.role !== 'traffic') continue;
      v.stalled = Math.abs(v.speed) > 1.5 ? 0 : v.stalled + dt;
      if (this.shouldRecycle(v)) { this.remove(v); continue; }
      if (v.body) { this.afterCrash(v, dt); continue; }
      this.driver.drive(v, dt);
      if (!this.lanes.advance(v, dt)) this.remove(v);
    }
    if (this.w.tick % SPAWN_EVERY === 0) this.spawnSome(1, TRAFFIC.spawnMin, false);
  }

  /** After loading or a teleport there is no "out of sight" yet: fill the streets at once. */
  prewarm(): void {
    const list = this.w.vehicles.list;
    for (let i = list.length - 1; i >= 0; i--) { const v = list[i]; if (v?.role === 'traffic') this.remove(v); }
    this.spawnSome(this.goal * 4, 28, true);
    this.lastX = this.w.player.pos.x; this.lastZ = this.w.player.pos.z;
  }

  /** Frees a slot for something more important, taking the farthest car. */
  makeRoom(): void {
    if (this.w.vehicles.list.length < this.w.vehicles.cap) return;
    const p = this.w.player.pos;
    let far: Vehicle | null = null, best = 0;
    for (const v of this.w.vehicles.list) {
      if (v.role !== 'traffic' && !(v.role === 'parked' && v.driver === null)) continue;
      const d = dist2(v.pose.x, v.pose.z, p.x, p.z);
      if (d > best && !this.w.inSight(v.pose.x, v.pose.y, v.pose.z)) { best = d; far = v; }
    }
    if (far) this.remove(far);
  }

  private remove(v: Vehicle): void {
    this.driver.release(v);
    this.w.vehicles.remove(v);
  }

  private detectJump(): void {
    const p = this.w.player.pos;
    if (Math.abs(p.x - this.lastX) + Math.abs(p.z - this.lastZ) > JUMP) this.prewarm();
    this.lastX = p.x; this.lastZ = p.z;
  }

  private shouldRecycle(v: Vehicle): boolean {
    const p = this.w.player.pos;
    const d2 = dist2(v.pose.x, v.pose.z, p.x, p.z);
    if (d2 > TRAFFIC.despawn ** 2) return true;
    const stuck = v.stalled > TRAFFIC.recycleAfter;
    // Nothing may block the player for good, even in plain sight.
    if (v.stalled > TRAFFIC.giveUpAfter && d2 < TRAFFIC.near ** 2) return true;
    if (!stuck || d2 < TRAFFIC.near ** 2) return false;
    return !this.w.inSight(v.pose.x, v.pose.y, v.pose.z);
  }

  private spawnSome(attempts: number, minRange: number, visible: boolean): void {
    const p = this.w.player.pos;
    const v = this.w.player.vehicle;
    const lead = v ? clamp(v.speed * 3.5, 0, 90) : 0;
    const cx = p.x + Math.sin(p.yaw) * lead, cz = p.z + Math.cos(p.yaw) * lead;
    for (let i = 0; i < attempts; i++) {
      if (this.w.vehicles.list.length >= this.w.vehicles.cap || this.w.vehicles.count('traffic') >= this.goal) return;
      const node = this.w.roads.randomNodeNear(cx, cz, minRange, TRAFFIC.spawnMax, this.w.rng.next);
      const edges = this.w.roads.edgesFrom(node);
      if (edges.length > 0) this.trySpawn(this.w.rng.pick(edges), minRange, visible);
    }
  }

  private trySpawn(edge: RoadEdge, minRange: number, visible: boolean): void {
    const type = this.pickType(edge);
    const t = this.w.rng.range(0, 0.6);
    const a = this.w.roads.nodePosition(edge.a), b = this.w.roads.nodePosition(edge.b);
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
    const p = this.w.player.pos;
    if (dist2(x, z, p.x, p.z) < minRange * minRange) return;
    if (!visible && this.w.inSight(x, y, z)) return;
    for (const o of this.w.vehicles.list) if (dist2(o.pose.x, o.pose.z, x, z) < (SPAWN_GAP + o.spec.length / 2) ** 2) return;
    const v = this.w.vehicles.spawn(type, x, y, z, 0, 'traffic');
    this.w.vehicles.place(v, x, y, z, this.lanes.yawOf(edge));
    this.lanes.start(v, edge, t);
    v.speed = Math.min(v.lane.cruise, CLASS_SPEED[edge.cls]) * 0.7;
    this.dress(v);
    if (type === 'motorbike' && this.w.rng.chance(BIKE_GROUP.chance)) this.follow(v, edge, t);
  }

  /** Friends ride behind the first motorbike at its speed, as far as this stretch of road and the traffic limit allow. */
  private follow(first: Vehicle, edge: RoadEdge, t: number): void {
    const rng = this.w.rng, vehicles = this.w.vehicles;
    let along = t * edge.length;
    for (let n = 1 + rng.int(BIKE_GROUP.followers); n > 0; n--) {
      along -= rng.range(BIKE_GROUP.gap[0], BIKE_GROUP.gap[1]);
      if (along < 0 || vehicles.list.length >= vehicles.cap || vehicles.count('traffic') >= this.goal) return;
      const v = vehicles.spawn('motorbike', first.pose.x, first.pose.y, first.pose.z, first.pose.yaw, 'traffic');
      this.lanes.start(v, edge, along / edge.length);
      v.lane.cruise = first.lane.cruise * rng.range(0.98, 1.04);
      v.speed = first.speed;
      this.dress(v);
    }
  }

  private pickType(edge: RoadEdge): VehicleId {
    const p = this.w.player.pos;
    const nearMill = dist2(p.x, p.z, this.mill.x, this.mill.z) < MILL_RANGE ** 2;
    if (nearMill && this.w.rng.chance(0.4)) return this.w.rng.chance(0.75) ? 'tractor_trolley' : 'truck';
    return this.w.rng.weighted(TRAFFIC_MIX[edge.cls]);
  }

  private dress(v: Vehicle): void {
    const rng = this.w.rng;
    v.driver = v.type === 'police_pickup' ? 'police' : v.type === 'tractor_trolley' ? 'farmer' : v.type === 'donkey_cart' ? rng.pick(CARTERS) : rng.pick(DRIVERS);
    if (v.type === 'tractor_trolley') v.loaded = rng.chance(0.7) ? rng.range(0.7, 1) : 0;
    v.passengers = v.spec.seats > 1 ? rng.int(Math.min(5, v.spec.seats) + 1) : 0;
    v.beacon = v.type === 'ambulance' && rng.chance(0.4);
  }

  /** A driver who was hit stops, then returns to the lane or gives up on a wreck. */
  private afterCrash(v: Vehicle, dt: number): void {
    const c = v.controls;
    c.throttle = 0; c.steer = 0; c.handbrake = Math.abs(v.speed) < 1; c.brake = v.speed > 0.3 ? 0.8 : 0;
    v.lane.waiting = 0;
    v.lane.blocked = v.restTime;
    if (v.restTime < REJOIN_SECONDS) { v.lane.pause = 0; return; }
    if (v.health < 0.3) { this.w.people.ejectDriver(v); v.role = 'abandoned'; return; }
    if (!this.rejoin(v)) v.restTime = 0;
    v.lane.pause = Math.max(0, v.lane.pause - dt);
  }

  private rejoin(v: Vehicle): boolean {
    const p = v.pose, hit = this.w.roads.nearestOnRoad(p.x, p.z, p.y);
    const base = hit.edge;
    if (!base || hit.dist > 14) return false;
    let edge = base;
    if (Math.cos(hit.yaw - p.yaw) < 0) {
      const back = this.w.roads.edgesFrom(base.b).find((e) => e.b === base.a);
      if (back) edge = back;
    }
    const a = this.w.roads.nodePosition(edge.a);
    const t = Math.hypot(hit.x - a.x, hit.z - a.z) / edge.length;
    const { x, y, z, yaw } = p;
    this.w.vehicles.demote(v);
    this.lanes.start(v, edge, t);
    const l = v.lane;
    l.ex = x - v.pose.x; l.ez = z - v.pose.z; l.eyaw = wrapAngle(yaw - v.pose.yaw); l.pause = 0.8;
    const q = v.pose;
    q.x = q.px = x; q.y = q.py = y; q.z = q.pz = z; q.yaw = q.pyaw = yaw;
    return true;
  }
}

