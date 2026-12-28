import type { Vec3 } from '../core/contracts';
import { HEAT } from '../data/balance';
import { Autopilot, type PilotLimits } from './autopilot';
import type { Npc, Vehicle } from './entities';
import { approachAngle, dist2, distance, offsetPoint } from './geometry';
import type { World } from './world';

const DIRECT_RANGE = 48, REPATH = 1.1;
const DISMOUNT_RANGE = 15, RECALL_RANGE = 28, OFFICER_SPEED = 4.7;
const HEAD_ON = 45;
const LIMITS: PilotLimits = { maxSpeed: 20, brake: 6.5, lateral: 5.5, wheelbase: 3.1 };
/** Places around the player's car that the pickups try to hold when boxing in: [ahead, right]. */
const BOX: readonly (readonly [number, number])[] = [[-1, 0], [7, -2.4], [7, 2.4], [0, 3], [0, -3]];

/** One pickup and, when the player is on foot or stopped, its officer. */
export class PoliceUnit {
  officer: Npc | null = null;
  sees = false;
  stuckTime = 0;
  private readonly pilot = new Autopilot();
  private readonly target: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly direct: Vec3[] = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
  private repathIn = 0;
  private searching = 0;

  constructor(private readonly w: World, readonly vehicle: Vehicle) { this.pilot.keepLeft = 1; }

  step(dt: number, index: number, total: number): void {
    const v = this.vehicle, p = this.w.player;
    const d = distance(v.pose.x, v.pose.z, p.pos.x, p.pos.z);
    if (this.officer) this.stepOfficer(this.officer, dt);
    const waits = this.officer !== null || (this.sees && p.speed < 2 && d < DISMOUNT_RANGE);
    if (waits) {
      v.controls.throttle = 0; v.controls.steer = 0; v.controls.brake = v.speed > 0.3 ? 1 : 0; v.controls.handbrake = v.speed < 1;
      if (!this.officer && Math.abs(v.speed) < 1.2 && !this.w.wanted.stopped) this.dismount();
      return;
    }
    this.chooseTarget(index, total, d);
    this.steer(d, dt);
    this.stuckTime = Math.abs(v.speed) < 0.6 ? this.stuckTime + dt : 0;
  }

  /** Returns to ordinary traffic after a chase. */
  standDown(): void {
    this.dismissOfficer();
    const v = this.vehicle;
    if (v.id === 0 || v.role !== 'police') return;
    v.beacon = false; v.role = 'traffic'; v.restTime = 0;
  }

  dismiss(vehicleTaken: boolean, remove: boolean): void {
    this.dismissOfficer();
    if (vehicleTaken) return;
    if (remove) this.w.vehicles.remove(this.vehicle); else this.standDown();
  }

  private dismissOfficer(): void {
    const o = this.officer;
    this.officer = null;
    if (!o) return;
    // In view he simply walks away along the street.
    if (this.w.inSight(o.pose.x, o.pose.y, o.pose.z)) { o.state = o.home = 'walk'; o.edge = null; o.tx = o.pose.x; o.tz = o.pose.z; } else this.w.people.remove(o);
  }

  private chooseTarget(index: number, total: number, d: number): void {
    const w = this.w, p = w.player, t = this.target;
    if (!w.police.seesPlayer && w.wanted.unseen > 1.5) { this.search(); return; }
    const v = p.vehicle, lead = Math.min(2.4, d / 26);
    t.x = p.pos.x; t.y = p.pos.y; t.z = p.pos.z;
    if (!v) return;
    t.x += Math.sin(v.pose.yaw) * v.speed * lead; t.z += Math.cos(v.pose.yaw) * v.speed * lead;
    if (total < 3 || d > 40) return;
    const place = BOX[index % BOX.length]!;
    offsetPoint(v.pose, place[0] + v.speed * 0.8, place[1], t);
  }

  /** Lost sight: check the last known place, then streets around it. */
  private search(): void {
    const last = this.w.police.lastSeen, t = this.target;
    this.searching -= this.w.dt;
    if (this.searching > 0 && dist2(t.x, t.z, this.vehicle.pose.x, this.vehicle.pose.z) > 100) return;
    this.searching = 9;
    if (dist2(last.x, last.z, this.vehicle.pose.x, this.vehicle.pose.z) > 60 ** 2) { t.x = last.x; t.y = last.y; t.z = last.z; return; }
    const q = this.w.roads.nodePosition(this.w.roads.randomNodeNear(last.x, last.z, 40, 150, this.w.rng.next));
    t.x = q.x; t.y = q.y; t.z = q.z;
  }

  private steer(d: number, dt: number): void {
    const v = this.vehicle, w = this.w;
    this.repathIn -= dt;
    if (this.sees && d < DIRECT_RANGE) {
      const [a, b] = this.direct;
      a!.x = v.pose.x; a!.z = v.pose.z; b!.x = this.target.x; b!.z = this.target.z;
      this.pilot.setPath(this.direct);
      this.repathIn = 0;
    } else if (this.repathIn <= 0 && w.police.pathBudget > 0) {
      w.police.pathBudget--;
      this.repathIn = REPATH;
      this.pilot.setPath(w.roads.findPath(v.pose, this.target));
    }
    LIMITS.maxSpeed = this.topSpeed(d);
    this.pilot.drive({ x: v.pose.x, z: v.pose.z, yaw: v.pose.yaw, speed: v.speed }, LIMITS, false, v.controls, dt);
    if (this.personAhead(v)) { v.controls.throttle = 0; v.controls.brake = 1; }
  }

  private topSpeed(d: number): number {
    const base = 15 + this.w.wanted.stars * 2.6;
    const p = this.w.player;
    // Coming the other way, pull up and block the lane: nobody is rammed head-on.
    if (d < HEAD_ON && p.vehicle && Math.cos(p.vehicle.pose.yaw - this.vehicle.pose.yaw) < -0.3) return Math.min(base, Math.sqrt(8 * Math.max(0, d - 12)));
    // Close behind, match speed instead of ramming.
    if (this.sees && d < 14) return Math.min(base + 6, p.speed + 1.5);
    return d > 90 ? base + 5 : base;
  }

  private personAhead(v: Vehicle): boolean {
    if (v.speed < 2) return false;
    const range = 4 + v.speed * 0.75 + v.spec.length / 2, s = Math.sin(v.pose.yaw), c = Math.cos(v.pose.yaw);
    const blocked = (x: number, z: number): boolean => {
      const dx = x - v.pose.x, dz = z - v.pose.z, f = dx * s + dz * c;
      return f > 0 && f < range && Math.abs(-dx * c + dz * s) < v.spec.width / 2 + 0.4;
    };
    if (this.w.player.view.onFoot && blocked(this.w.player.pos.x, this.w.player.pos.z)) return true;
    for (const n of this.w.people.list) if (n.state !== 'sit' && blocked(n.pose.x, n.pose.z)) return true;
    return false;
  }

  private dismount(): void {
    const v = this.vehicle, at = offsetPoint(v.pose, v.spec.door, v.spec.width / 2 + 0.6, { x: 0, y: 0, z: 0 });
    this.w.people.makeRoom();
    this.officer = this.w.people.spawn('police', at.x, v.pose.y, at.z, v.pose.yaw, 'officer');
    v.passengers = 0;
  }

  private stepOfficer(o: Npc, dt: number): void {
    if (o.state === 'down' || o.state === 'getup') return; // he was knocked over and gets up by himself
    const p = this.w.player, d = distance(o.pose.x, o.pose.z, p.pos.x, p.pos.z), v = this.vehicle;
    const recall = d > RECALL_RANGE || p.speed > 5 || (this.w.wanted.inSanctuary && d < HEAT.bustRange * 3);
    if (o.state !== 'officer') { this.officer = null; return; }
    if (recall) {
      const door = offsetPoint(v.pose, v.spec.door, v.spec.width / 2 + 0.6, this.direct[1]!);
      this.w.people.moveNpc(o, door.x, door.z, OFFICER_SPEED, dt);
      const back = distance(o.pose.x, o.pose.z, door.x, door.z);
      if (back < 1 || (back > 20 && !this.w.inSight(o.pose.x, o.pose.y, o.pose.z))) { this.w.people.remove(o); this.officer = null; v.passengers = 1; }
      return;
    }
    if (d > 1.5) { this.w.people.moveNpc(o, p.pos.x, p.pos.z, d > 4 ? OFFICER_SPEED : 2, dt); return; }
    o.speed = 0; o.anim = 'talk'; o.animRate = 1;
    o.pose.yaw = approachAngle(o.pose.yaw, Math.atan2(p.pos.x - o.pose.x, p.pos.z - o.pose.z), 8 * dt);
  }
}
