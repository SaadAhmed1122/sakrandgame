import type { RoadClass, Vec3 } from '../core/contracts';
import { HEAT, POLICE_UNITS, ROADBLOCKS } from '../data/balance';
import type { Npc, Vehicle } from './entities';
import { dist2, distance, distanceToVehicle } from './geometry';
import { PoliceUnit } from './policeUnit';
import type { World } from './world';

const DISPATCH_MIN = 110, DISPATCH_MAX = 220, GIVE_UP = 380;
const DISPATCH_EVERY = 1.6; // seconds
const SIGHT_EVERY = 6; // ticks
const MAIN_ROADS: ReadonlySet<RoadClass> = new Set<RoadClass>(['trunk', 'primary', 'secondary', 'tertiary']);

/** Dispatches pickups, roadblocks and officers on foot for the current star level. No weapons. */
export class Police {
  readonly units: PoliceUnit[] = [];
  seesPlayer = false;
  isClose = false;
  readonly lastSeen: Vec3 = { x: 0, y: 0, z: 0 };
  /** Only one route search per tick, shared by all units. */
  pathBudget = 0;
  private dispatchIn = 0;
  private readonly blocks: Vehicle[] = [];

  constructor(private readonly w: World) {}

  step(dt: number): void {
    const stars = this.w.wanted.stars;
    this.pathBudget = 1;
    if (stars === 0) { if (this.units.length || this.blocks.length) this.standDown(); this.seesPlayer = this.isClose = false; return; }
    if (this.w.tick % SIGHT_EVERY === 0) this.updateSight();
    this.updateClose();
    this.recycle(stars);
    this.dispatchIn -= dt;
    if (this.dispatchIn <= 0) { this.dispatchIn = DISPATCH_EVERY; this.dispatch(stars); }
    for (let i = 0; i < this.units.length; i++) this.units[i]!.step(dt, i, this.units.length);
  }

  isNear(x: number, z: number, range: number): boolean {
    const r2 = range * range;
    for (const v of this.w.vehicles.list) if (v.driver === 'police' && dist2(v.pose.x, v.pose.z, x, z) < r2) return true;
    for (const n of this.w.people.list) if (n.char === 'police' && dist2(n.pose.x, n.pose.z, x, z) < r2) return true;
    return false;
  }

  /** Ends the chase: pickups join normal traffic, officers go home. */
  standDown(): void {
    for (const u of this.units) u.standDown();
    this.units.length = 0;
    for (const v of this.blocks) if (v.role === 'roadblock') this.retire(v);
    this.blocks.length = 0;
    this.seesPlayer = this.isClose = false;
  }

  /** Forgets everything without touching vehicles, before loading a game. */
  reset(): void { this.standDown(); this.dispatchIn = 0; }

  private retire(v: Vehicle): void { v.beacon = false; v.role = 'traffic'; this.w.vehicles.promote(v); v.restTime = 0; }

  private updateSight(): void {
    const p = this.w.player.pos;
    let seen = false;
    for (const u of this.units) {
      u.sees = this.sees(u.vehicle.pose, 1.7) || (u.officer !== null && this.sees(u.officer.pose, 1.6));
      seen ||= u.sees;
    }
    for (const v of this.blocks) seen ||= this.sees(v.pose, 1.7);
    this.seesPlayer = seen;
    if (seen) { this.lastSeen.x = p.x; this.lastSeen.y = p.y; this.lastSeen.z = p.z; }
  }

  private sees(from: { x: number; y: number; z: number }, eye: number): boolean {
    const p = this.w.player.pos;
    if (dist2(from.x, from.z, p.x, p.z) > HEAT.loseSight ** 2) return false;
    return this.w.lineOfSight(from.x, from.y + eye, from.z, p.x, p.y + 1.3, p.z);
  }

  private updateClose(): void {
    const p = this.w.player.pos;
    const near = (v: Vehicle, o: Npc | null): boolean =>
      (Math.abs(v.pose.y - p.y) < 2.5 && distanceToVehicle(v, p.x, p.z) < HEAT.bustRange && v.driver !== null)
      || (o !== null && distance(o.pose.x, o.pose.z, p.x, p.z) < 2.4);
    this.isClose = this.units.some((u) => u.sees && near(u.vehicle, u.officer)) || this.blocks.some((v) => near(v, null));
  }

  private recycle(stars: number): void {
    const p = this.w.player.pos;
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i]!, v = u.vehicle;
      const taken = v.id === 0 || v.role !== 'police';
      const far = !taken && dist2(v.pose.x, v.pose.z, p.x, p.z) > GIVE_UP ** 2;
      const wreck = !taken && (v.health < 0.12 || u.stuckTime > 9) && !this.w.inSight(v.pose.x, v.pose.y, v.pose.z);
      if (!taken && !far && !wreck && i < (POLICE_UNITS[stars] ?? 0) + 1) continue;
      u.dismiss(taken, far || wreck);
      this.units.splice(i, 1);
    }
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const v = this.blocks[i]!;
      if (v.id !== 0 && v.role === 'roadblock' && dist2(v.pose.x, v.pose.z, p.x, p.z) < 260 ** 2) continue;
      if (v.id !== 0 && v.role === 'roadblock') this.w.vehicles.remove(v);
      this.blocks.splice(i, 1);
    }
  }

  private dispatch(stars: number): void {
    if (this.units.length < (POLICE_UNITS[stars] ?? 0)) this.sendUnit();
    if (this.blocks.length < (ROADBLOCKS[stars] ?? 0) * 2) this.setRoadblock();
  }

  private sendUnit(): void {
    const around = this.w.wanted.unseen > 3 ? this.lastSeen : this.w.player.pos;
    for (let tries = 0; tries < 8; tries++) {
      const node = this.w.roads.randomNodeNear(around.x, around.z, DISPATCH_MIN * (tries > 4 ? 0.7 : 1), DISPATCH_MAX, this.w.rng.next);
      const at = this.w.roads.nodePosition(node), edge = this.w.roads.edgesFrom(node)[0];
      if (!edge || this.w.inSight(at.x, at.y, at.z) || this.w.vehicles.nearest(at.x, at.z, at.y, 7)) continue;
      const v = this.spawnPickup(at.x, at.y, at.z, this.w.traffic.lanes.yawOf(edge), 'police');
      this.units.push(new PoliceUnit(this.w, v));
      return;
    }
  }

  private spawnPickup(x: number, y: number, z: number, yaw: number, role: 'police' | 'roadblock'): Vehicle {
    this.w.traffic.makeRoom();
    const v = this.w.vehicles.spawn('police_pickup', x, y, z, yaw, role);
    v.driver = 'police'; v.passengers = 1; v.beacon = true; v.fuel = 1;
    if (role === 'police') this.w.vehicles.promote(v);
    return v;
  }

  /** Two pickups across a main road ahead, with a gap a motorbike can use. */
  private setRoadblock(): void {
    const p = this.w.player.pos, v = this.w.player.vehicle;
    if (!v || v.speed < 6) return;
    const cx = p.x + Math.sin(v.pose.yaw) * 160, cz = p.z + Math.cos(v.pose.yaw) * 160;
    for (let tries = 0; tries < 6; tries++) {
      const node = this.w.roads.randomNodeNear(cx, cz, 0, 90, this.w.rng.next);
      const at = this.w.roads.nodePosition(node);
      const edge = this.w.roads.edgesFrom(node).find((e) => MAIN_ROADS.has(e.cls));
      if (!edge || edge.length < 12 || dist2(at.x, at.z, p.x, p.z) < 90 ** 2 || this.w.inSight(at.x, at.y, at.z)) continue;
      const yaw = this.w.traffic.lanes.yawOf(edge), b = this.w.roads.nodePosition(edge.b);
      const x = (at.x + b.x) / 2, y = (at.y + b.y) / 2, z = (at.z + b.z) / 2;
      if (this.w.vehicles.nearest(x, z, y, 9)) continue;
      for (const side of [-1, 1]) {
        const off = side * (edge.width / 4 + 1), fwd = side * 2.5;
        this.blocks.push(this.spawnPickup(x + Math.cos(yaw) * off + Math.sin(yaw) * fwd, y, z - Math.sin(yaw) * off + Math.cos(yaw) * fwd, yaw + Math.PI / 2 - side * 0.25, 'roadblock'));
      }
      return;
    }
  }
}
