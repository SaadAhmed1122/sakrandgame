import { clamp, isWoman } from '../core/contracts';
import type { RoadClass, RoadEdge, Vec3 } from '../core/contracts';
import { PEOPLE } from '../data/balance';
import type { Npc, Vehicle } from './entities';
import { approachAngle, dist2, distance } from './geometry';
import { locomotion, setAnim } from './player';
import type { World } from './world';

const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };
const kerb: Vec3 = { x: 0, y: 0, z: 0 };
const AVOID: ReadonlySet<RoadClass> = new Set<RoadClass>(['trunk', 'trunk_link']);
const THINK = 4; // ticks between looks at traffic
const TURN = 7;
const MEET = 3.4, CLOSE = 1.05, WAVE = 1.3;

/** What one person does this tick. */
export class PeopleAi {
  constructor(private readonly w: World) {}

  step(n: Npc, dt: number): void {
    switch (n.state) {
      case 'walk': this.walk(n, dt); break;
      case 'stand': this.stand(n, dt); break;
      case 'talk': this.talk(n, dt); break;
      case 'sit': setAnim(n, (this.w.people.anchors.list[n.anchor]?.ring ?? 0) > 0 && this.speaks(n, n.anchor % 3, 3) ? 'sit_talk' : 'sit', 1); return;
      case 'dodge': case 'panic': this.flee(n, dt); break;
      case 'down': case 'getup': this.lie(n, dt); return;
      case 'actor': this.act(n, dt); return;
      case 'chat': this.chat(n, dt); break;
      case 'officer': return; // moved by Police
      case 'busy': break; // moved by StreetLife
    }
    if ((this.w.tick + n.id) % THINK === 0 && n.state !== 'dodge') this.watchTraffic(n);
  }

  isClear(x: number, z: number): boolean {
    return !this.w.collision.resolveCircle(x, z, 0, PEOPLE.radius, 1.7, false, push) && !this.w.city.isWater(x, z);
  }

  /** A point at the side of the road; side 1 is left of the edge direction. */
  kerbPoint(edge: RoadEdge, t: number, side: number, out: Vec3): void {
    const a = this.w.roads.nodePosition(edge.a), b = this.w.roads.nodePosition(edge.b);
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    const divided = this.w.city.json.roads[edge.road]!.divided === true;
    // Beside a divider there is only one kerb, on the left of the traffic.
    const off = (edge.width >= 8 || divided ? edge.width / 2 + 0.35 : edge.width / 2 - 0.15) * (divided ? 1 : side);
    out.x = a.x + dx * t + (dz / l) * off;
    out.y = a.y + (b.y - a.y) * t;
    out.z = a.z + dz * t - (dx / l) * off;
  }

  follow(n: Npc, edge: RoadEdge): void {
    n.edge = edge;
    if (this.w.city.json.roads[edge.road]!.divided) n.side = 1;
    this.kerbPoint(edge, 1, n.side, kerb);
    n.tx = kerb.x; n.tz = kerb.z; n.stuck = 0;
  }

  hearHorn(n: Npc, v: Vehicle): void {
    if (n.state !== 'walk' && n.state !== 'talk' && n.state !== 'stand' && n.state !== 'busy') return;
    if (n.anchor >= 0) return;
    const dx = n.pose.x - v.pose.x, dz = n.pose.z - v.pose.z;
    if (dx * dx + dz * dz > 144) return;
    const f = dx * Math.sin(v.pose.yaw) + dz * Math.cos(v.pose.yaw);
    const r = -dx * Math.cos(v.pose.yaw) + dz * Math.sin(v.pose.yaw);
    if (f > 0 && Math.abs(r) < v.spec.width / 2 + 0.9) this.stepAside(n, v, r);
  }

  private walk(n: Npc, dt: number): void {
    if (dist2(n.pose.x, n.pose.z, n.tx, n.tz) < 0.5) this.nextEdge(n);
    this.moveTo(n, n.tx, n.tz, n.cruise, dt);
    if (n.stuck > 1.4) this.turnBack(n);
    if ((this.w.tick + n.id) % 20 === 0 && this.w.time > n.social && this.meet(n)) return;
    // Now and then someone stops to look around or at a shop.
    if (this.w.rng.next() < 0.0009) {
      n.state = 'stand'; n.time = this.w.rng.range(3, 11);
      n.hyaw = n.pose.yaw + (n.side > 0 ? 1 : -1) * 1.5; n.hx = n.pose.x; n.hz = n.pose.z;
    }
  }

  /** Two who know each other see each other, wave and stop for a chat. */
  private meet(n: Npc): boolean {
    const w = this.w;
    for (const o of w.people.list) {
      if (o === n || o.state !== 'walk' || w.time < o.social || isWoman(o.char) !== isWoman(n.char) || dist2(n.pose.x, n.pose.z, o.pose.x, o.pose.z) > MEET * MEET) continue;
      n.social = o.social = w.time + 70;
      if (w.rng.chance(0.4)) return false;
      n.partner = o; o.partner = n;
      n.state = n.home = o.state = o.home = 'talk';
      n.greet = o.greet = WAVE; n.stuck = o.stuck = 0;
      n.time = o.time = w.rng.range(16, 34);
      return true;
    }
    return false;
  }

  /** Whose turn it is to speak in a group. Follows the conversation the player hears, else the clock. */
  private speaks(n: Npc, place: number, size: number): boolean {
    const g = this.w.gossip;
    if (g.has(n)) return g.speaker === n;
    return Math.floor(this.w.time / 3.5) % size === place;
  }

  private nextEdge(n: Npc): void {
    const edge = n.edge;
    if (!edge) { this.findRoad(n); return; }
    const options = this.w.roads.edgesFrom(edge.b);
    let chosen: RoadEdge | null = null, back: RoadEdge | null = null, seen = 0;
    for (const o of options) {
      if (o.b === edge.a) { back = o; continue; }
      if (AVOID.has(o.cls)) continue;
      if (this.w.rng.next() * ++seen < 1) chosen = o;
    }
    if (chosen) { this.follow(n, chosen); return; }
    if (back) { n.side = -n.side; this.follow(n, back); return; }
    this.findRoad(n);
  }

  private turnBack(n: Npc): void {
    const edge = n.edge;
    n.stuck = 0;
    const back = edge ? this.w.roads.edgesFrom(edge.b).find((o) => o.b === edge.a) : undefined;
    if (!edge || !back) { this.findRoad(n); return; }
    // The same kerb is on the other hand when walking back; sometimes cross over instead.
    n.side = this.w.rng.chance(0.5) ? -n.side : n.side;
    this.follow(n, back);
  }

  private findRoad(n: Npc): void {
    const hit = this.w.roads.nearestOnRoad(n.pose.x, n.pose.z, n.pose.y);
    if (hit.edge) this.follow(n, hit.edge);
    else n.time = 5;
  }

  private stand(n: Npc, dt: number): void {
    n.time -= dt;
    if (n.anchor >= 0 && distance(n.pose.x, n.pose.z, n.hx, n.hz) > 0.4) { this.moveTo(n, n.hx, n.hz, n.cruise, dt); return; }
    n.pose.yaw = approachAngle(n.pose.yaw, n.hyaw, TURN * 0.6 * dt);
    n.speed = 0;
    if (n.anim === 'walk' || n.anim === 'run' || n.anim === 'sprint') setAnim(n, 'idle', 1);
    const at = n.anchor >= 0 ? this.w.people.anchors.list[n.anchor] : undefined;
    if (at?.ring) this.converse(n, this.speaks(n, n.anchor % 3, 3));
    if (n.time > 0) return;
    if (n.anchor >= 0) { const a = this.w.people.anchors.list[n.anchor]; if (a) a.used = false; n.anchor = -1; }
    n.state = n.home = 'walk';
    if (!n.edge) this.findRoad(n);
  }

  private talk(n: Npc, dt: number): void {
    n.time -= dt;
    if (this.w.gossip.has(n)) n.time = Math.max(n.time, 0.5); // nobody walks off in the middle of a sentence
    if (!n.partner || n.time <= 0) {
      if (n.partner) { n.partner.partner = null; n.partner = null; }
      n.state = n.home = 'walk';
      if (n.edge) this.follow(n, n.edge); else this.findRoad(n);
      return;
    }
    const q = n.partner.pose;
    n.pose.yaw = approachAngle(n.pose.yaw, Math.atan2(q.x - n.pose.x, q.z - n.pose.z), TURN * dt);
    if (n.greet > 0) { n.greet -= dt; n.speed = 0; setAnim(n, 'wave', 1); return; }
    if (n.stuck < 0.8 && dist2(n.pose.x, n.pose.z, q.x, q.z) > CLOSE * CLOSE) { this.moveTo(n, q.x, q.z, n.cruise * 0.7, dt); return; }
    n.speed = 0;
    this.converse(n, this.speaks(n, n.id < n.partner.id ? 0 : 1, 2));
  }

  /** Speakers use their hands, each in their own way; listeners look and nod. The pace differs, so that two never move alike. */
  private converse(n: Npc, speaking: boolean): void {
    setAnim(n, speaking ? (n.id % 2 ? 'talk' : 'explain') : 'listen', 0.9 + (n.id % 5) * 0.05);
  }

  /** Stands still for the player, and goes back to what it was doing afterwards. */
  private chat(n: Npc, dt: number): void {
    const p = this.w.player.pos;
    if (this.w.street.partner !== n) {
      n.state = n.home = n.anchor >= 0 ? 'stand' : 'walk';
      setAnim(n, 'idle', 1);
      if (n.state === 'walk') { if (n.edge) this.follow(n, n.edge); else this.findRoad(n); }
      return;
    }
    n.speed = 0;
    n.pose.yaw = approachAngle(n.pose.yaw, Math.atan2(p.x - n.pose.x, p.z - n.pose.z), TURN * dt);
    this.converse(n, this.w.dialogue.line?.actor === n.id);
  }

  private flee(n: Npc, dt: number): void {
    n.time -= dt;
    this.moveTo(n, n.pose.x + n.vx * 3, n.pose.z + n.vz * 3, PEOPLE.runSpeed, dt);
    if (n.time > 0 && n.stuck < 0.8) return;
    n.state = n.home; n.stuck = 0;
    if (n.state === 'walk' && n.edge) this.follow(n, n.edge);
    if (n.state === 'talk' && (!n.partner || distance(n.pose.x, n.pose.z, n.partner.pose.x, n.partner.pose.z) > MEET)) n.time = 0;
  }

  private lie(n: Npc, dt: number): void {
    n.time -= dt;
    const slow = Math.exp(-3.2 * dt);
    n.vx *= slow; n.vz *= slow;
    if (n.state === 'down') this.shift(n, n.vx * dt, n.vz * dt);
    setAnim(n, n.state === 'down' ? 'knockdown' : 'get_up', 1);
    if (n.time > 0) return;
    if (n.state === 'down') { n.state = 'getup'; n.time = 1.2; return; }
    n.state = n.home; n.time = n.home === 'talk' ? 0 : n.time;
    n.speed = 0; setAnim(n, 'idle', 1);
    if (n.state === 'walk') this.findRoad(n);
    if (n.state === 'stand') n.time = n.anchor >= 0 ? 60 : 4;
  }

  /** Mission characters walk to (tx, tz) and wait there, facing hyaw. */
  private act(n: Npc, dt: number): void {
    if (dist2(n.pose.x, n.pose.z, n.tx, n.tz) > 0.12) { this.moveTo(n, n.tx, n.tz, n.cruise, dt); return; }
    n.speed = 0; n.stuck = 0;
    n.pose.yaw = approachAngle(n.pose.yaw, n.hyaw, TURN * dt);
    if (n.anim !== 'talk' && n.anim !== 'listen' && n.anim !== 'wave') setAnim(n, 'idle', 1);
  }

  moveTo(n: Npc, x: number, z: number, speed: number, dt: number): void {
    const dx = x - n.pose.x, dz = z - n.pose.z, d = Math.hypot(dx, dz);
    if (d < 0.01) return;
    n.speed = Math.min(speed, n.speed + 5 * dt, d / dt);
    const x0 = n.pose.x, z0 = n.pose.z;
    this.shift(n, (dx / d) * n.speed * dt, (dz / d) * n.speed * dt);
    const moved = Math.hypot(n.pose.x - x0, n.pose.z - z0);
    n.stuck = moved < n.speed * dt * 0.35 ? n.stuck + dt : Math.max(0, n.stuck - dt * 0.5);
    n.pose.yaw = approachAngle(n.pose.yaw, Math.atan2(dx, dz), TURN * dt);
    locomotion(n, moved / dt);
    if (n.carrying === 'tray' && n.anim === 'walk') n.anim = 'carry_walk';
    else if (n.carrying === 'tray' && n.anim === 'idle') n.anim = 'carry';
  }

  private shift(n: Npc, dx: number, dz: number): void {
    const p = n.pose;
    p.x += dx; p.z += dz;
    if (this.w.collision.resolveCircle(p.x, p.z, p.y, PEOPLE.radius, 1.7, false, push)) { p.x = push.x; p.z = push.z; }
    const y = Math.max(this.w.city.groundHeight(p.x, p.z, p.y), this.w.collision.supportHeight(p.x, p.z, p.y, 0.35));
    p.y += clamp(y - p.y, -0.08, 0.08);
  }

  private watchTraffic(n: Npc): void {
    n.dodgeCooldown -= THINK / 60;
    if (n.dodgeCooldown > 0) return;
    for (const v of this.w.vehicles.list) {
      const speed = Math.abs(v.speed);
      if (speed < 2.5) continue;
      const dx = n.pose.x - v.pose.x, dz = n.pose.z - v.pose.z;
      const reach = speed * PEOPLE.dodgeSeconds + v.spec.length;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach || Math.abs(v.pose.y - n.pose.y) > 2) continue;
      const s = v.speed < 0 ? -1 : 1;
      const f = (dx * Math.sin(v.pose.yaw) + dz * Math.cos(v.pose.yaw)) * s - v.spec.length / 2;
      const r = -dx * Math.cos(v.pose.yaw) + dz * Math.sin(v.pose.yaw);
      if (f < 0 || f > speed * PEOPLE.dodgeSeconds || Math.abs(r) > v.spec.width / 2 + 0.45) continue;
      this.stepAside(n, v, r);
      return;
    }
  }

  private stepAside(n: Npc, v: Vehicle, r: number): void {
    const dir = r >= 0 ? 1 : -1;
    n.home = n.state === 'panic' ? n.home : n.state;
    n.state = 'dodge'; n.time = 0.65; n.dodgeCooldown = 2;
    n.vx = -Math.cos(v.pose.yaw) * dir; n.vz = Math.sin(v.pose.yaw) * dir;
    this.w.street.onDodge(n, v);
  }
}
