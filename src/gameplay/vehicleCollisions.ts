import { HEAT, HITCH_BACK, PEOPLE, PLAYER, TROLLEY } from '../data/balance';
import type { Vehicle } from './entities';
import { boxContact, localForward, localRight, type Box, type Contact } from './geometry';
import type { World } from './world';

const RESTITUTION = 0.25;
const boxA: Box = { x: 0, z: 0, yaw: 0, hl: 0, hw: 0 };
const boxB: Box = { x: 0, z: 0, yaw: 0, hl: 0, hw: 0 };
const contact: Contact = { nx: 0, nz: 0, depth: 0, x: 0, z: 0 };

function bodyBox(v: Vehicle, out: Box): Box {
  out.x = v.pose.x; out.z = v.pose.z; out.yaw = v.pose.yaw; out.hl = v.spec.length / 2; out.hw = v.spec.width / 2;
  return out;
}

function trailerBox(v: Vehicle, out: Box): Box | null {
  if (!v.trailer) return null;
  out.x = v.trailer.x; out.z = v.trailer.z; out.yaw = v.trailer.yaw; out.hl = TROLLEY.length / 2; out.hw = TROLLEY.width / 2;
  return out;
}

const reach = (v: Vehicle): number => v.spec.length / 2 + (v.trailer ? HITCH_BACK + TROLLEY.length + 1.5 : 0);

/** Speed before the crash along the contact normal. */
const approach = (v: Vehicle, nx: number, nz: number): number => (Math.sin(v.pose.yaw) * nx + Math.cos(v.pose.yaw) * nz) * v.speed;

/** Vehicle against vehicle, with impulses; vehicle against people. Static walls are handled by VehicleBody. */
export class VehicleCollisions {
  constructor(private readonly w: World) {}

  step(): void {
    const list = this.w.vehicles.list;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]!;
        // Two cars that follow lanes keep their own distance; only physical ones can collide.
        if (!a.body && !b.body) continue;
        const r = reach(a) + reach(b);
        const dx = a.pose.x - b.pose.x, dz = a.pose.z - b.pose.z;
        if (dx * dx + dz * dz > r * r || Math.abs(a.pose.y - b.pose.y) > 2.5) continue;
        this.pair(a, b);
      }
    }
    this.people();
  }

  private pair(a: Vehicle, b: Vehicle): void {
    if (boxContact(bodyBox(a, boxA), bodyBox(b, boxB), contact)) this.resolve(a, b);
    const ta = trailerBox(a, boxA);
    if (ta && boxContact(ta, bodyBox(b, boxB), contact)) this.resolve(a, b);
    const tb = trailerBox(b, boxB);
    if (tb && boxContact(bodyBox(a, boxA), tb, contact)) this.resolve(a, b);
  }

  private resolve(a: Vehicle, b: Vehicle): void {
    const { nx, nz, depth, x, z } = contact;
    const rel = (Math.sin(a.pose.yaw) * a.speed - Math.sin(b.pose.yaw) * b.speed) * nx
      + (Math.cos(a.pose.yaw) * a.speed - Math.cos(b.pose.yaw) * b.speed) * nz;
    const bodyA = this.w.vehicles.promote(a), bodyB = this.w.vehicles.promote(b);
    const ma = this.w.vehicles.massOf(a), mb = this.w.vehicles.massOf(b);
    const shareA = mb / (ma + mb);
    a.pose.x += nx * depth * shareA; a.pose.z += nz * depth * shareA;
    b.pose.x -= nx * depth * (1 - shareA); b.pose.z -= nz * depth * (1 - shareA);
    if (rel >= 0) return;
    const j = (-(1 + RESTITUTION) * rel * ma * mb) / (ma + mb);
    bodyA.applyImpulse(nx * j, nz * j, x, z);
    bodyB.applyImpulse(-nx * j, -nz * j, x, z);
    this.report(a, b, j / ma, j / mb, x, z, nx, nz);
  }

  private report(a: Vehicle, b: Vehicle, dva: number, dvb: number, x: number, z: number, nx: number, nz: number): void {
    const playerId = this.w.player.view.vehicleId;
    const other = a.id === playerId ? b : b.id === playerId ? a : null;
    const first = a.hitCooldown <= 0 && b.hitCooldown <= 0;
    this.w.vehicles.damage(a, dva, x, z, other === a);
    this.w.vehicles.damage(b, dvb, x, z, other === b);
    if (Math.max(dva, dvb) < 1.2) return;
    a.hitCooldown = b.hitCooldown = 1;
    if (!other || !first) return;
    if (Math.max(dva, dvb) < 2.5) return;
    // The normal points from b to a. Blame goes to whoever drove into the other.
    const mine = other === b ? a : b, side = other === b ? -1 : 1;
    const byPlayer = side * approach(mine, nx, nz), byOther = -side * approach(other, nx, nz);
    if (byPlayer < 2 || byPlayer < byOther) return;
    if (other.role === 'police' || other.role === 'roadblock') this.w.wanted.crime(HEAT.policeHit, 'police_hit');
    else if (other.driver) this.w.wanted.crime(HEAT.crash, 'crash');
  }

  private people(): void {
    const p = this.w.player;
    const onFoot = p.solid;
    for (const v of this.w.vehicles.list) {
      const r = reach(v) + 1;
      const fast = Math.abs(v.speed) > PLAYER.knockSpeed;
      if (onFoot && Math.abs(v.pose.x - p.pos.x) < r && Math.abs(v.pose.z - p.pos.z) < r) this.hitPlayer(v, fast);
      if (!fast && !v.parked && v.speed === 0) continue;
      for (const n of this.w.people.list) {
        if (n.state === 'down' || n.state === 'sit' || Math.abs(v.pose.x - n.pose.x) > r || Math.abs(v.pose.z - n.pose.z) > r) continue;
        if (Math.abs(v.pose.y - n.pose.y) > 2) continue;
        if (!this.pushOut(v, n.pose, PEOPLE.radius)) continue;
        if (fast && Math.abs(v.speed) > PLAYER.knockSpeed + 0.8) this.w.people.knockDown(n, v);
      }
    }
  }

  private hitPlayer(v: Vehicle, fast: boolean): void {
    const pose = this.w.player.pos;
    if (Math.abs(v.pose.y - pose.y) > v.spec.height) return;
    if (!this.pushOut(v, pose, PLAYER.radius) || !fast) return;
    this.w.player.knockDown(Math.abs(v.speed), Math.sin(v.pose.yaw) * v.speed, Math.cos(v.pose.yaw) * v.speed);
  }

  /** Moves a person out of the vehicle or trolley box. True when they touched. */
  private pushOut(v: Vehicle, p: { x: number; z: number }, radius: number): boolean {
    const hit = pushFromBox(v.pose, v.spec.length / 2 + radius, v.spec.width / 2 + radius, p);
    return (v.trailer !== null && pushFromBox(v.trailer, TROLLEY.length / 2 + radius, TROLLEY.width / 2 + radius, p)) || hit;
  }
}

function pushFromBox(box: Vehicle['pose'], hl: number, hw: number, p: { x: number; z: number }): boolean {
  const f = localForward(box, p.x, p.z), r = localRight(box, p.x, p.z);
  if (Math.abs(f) >= hl || Math.abs(r) >= hw) return false;
  const s = Math.sin(box.yaw), c = Math.cos(box.yaw);
  if (hw - Math.abs(r) <= hl - Math.abs(f)) {
    const d = (r < 0 ? -hw : hw) - r;
    p.x -= c * d; p.z += s * d;
  } else {
    const d = (f < 0 ? -hl : hl) - f;
    p.x += s * d; p.z += c * d;
  }
  return true;
}
