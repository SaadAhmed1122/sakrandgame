import type { Vec3 } from '../../src/core/contracts';
import { Autopilot } from '../../src/gameplay/autopilot';
import type { Vehicle } from '../../src/gameplay/entities';
import { offsetPoint } from '../../src/gameplay/geometry';
import { sampleRoute } from '../../src/gameplay/routes';
import type { Rig } from './helpers';

const gap = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Plays missions the way a careful person would: only InputFrames and UI intents, never by changing the simulation. */
export class Bot {
  ticks = 0;
  driven = 0;
  private readonly pilot = new Autopilot();
  private pathFor = '';
  private walk: Vec3[] = [];
  private walkIndex = 0;
  private backing = 0; private held = 0; private mark: { x: number; z: number } = { x: 0, z: 0 };
  /** Where it last got caught and how often there: it backs out further every time. */
  private trap: { x: number; z: number } = { x: 0, z: 0 }; private caught = 0;
  private stuck = 0; private side = 1; private dodge = 0;
  private tries = 0;
  private goal: Vec3 | null = null; private nearest = Infinity;
  private still = 0;
  private shift = 0; private behind = 0;
  /** Alternates between going round an obstacle and going back into the own lane. */
  private around = false;
  private blocked = 0; private pass = 0;
  private wait = 0;
  private readonly door: Vec3 = { x: 0, y: 0, z: 0 };

  constructor(private readonly rig: Rig) {
    rig.events.on('minigame', (g) => setTimeoutTicks(this, 30, () => rig.intents.emit('minigameResult', { kind: g.kind, success: true, score: g.target })));
    rig.events.on('bribeOffer', () => rig.intents.emit('bribe', { accept: false }));
  }

  private lastFree = 0;
  readonly later: { at: number; run: () => void }[] = [];

  /** Plays until the running mission ends. Returns what happened. */
  finish(maxSeconds: number): 'done' | 'failed' | 'timeout' {
    const w = this.rig.sim.world, done = (): number => w.missions.completed.size + w.missions.helped.size, before = done();
    for (let t = 0; t < maxSeconds * 60; t++) {
      this.tick();
      if (done() > before) return 'done';
      if (!w.missions.active) return 'failed';
    }
    return 'timeout';
  }

  tick(): void {
    const i = this.rig.input;
    i.moveX = i.moveY = i.throttle = i.brake = i.steer = 0; i.handbrake = i.sprint = i.horn = false;
    i.interact = i.enterExit = i.jump = false;
    this.decide();
    const p = this.rig.sim.world.player.pos, x = p.x, z = p.z;
    this.rig.sim.step(i);
    // Taken to the police station: the old way starts somewhere else. Ask for the way again, as a person looks at the map.
    if (Math.hypot(this.rig.sim.world.player.pos.x - x, this.rig.sim.world.player.pos.z - z) > 30) { this.pathFor = ''; this.backing = this.held = 0; }
    this.ticks++;
    for (let k = this.later.length - 1; k >= 0; k--) if (this.later[k]!.at <= this.ticks) this.later.splice(k, 1)[0]!.run();
  }

  private decide(): void {
    const w = this.rig.sim.world, i = this.rig.input, t = w.tasks, o = t.objective, p = w.player;
    this.wait = Math.max(0, this.wait - 1);
    if (!o || !t.logic || t.minigameOpen) return;
    if (p.vehicle && Math.abs(p.speed) > 1) this.driven += p.speed / 60;
    const key = `${t.def?.id}:${t.index}:${t.logic.target ? `${Math.round(t.logic.target.x)},${Math.round(t.logic.target.z)}` : ''}`;
    if (w.dialogue.active && this.wait === 0 && this.ticks % 20 === 0 && !t.logic.prompt) { i.interact = true; return; }
    if (t.logic.prompt) { if (this.ticks % 20 === 0) i.interact = true; return; }
    switch (o.type) {
      case 'enter_vehicle': return this.board(t.vehicle);
      case 'drive_to': case 'escort': return this.driveTo(key, t.logic.target, true);
      case 'deliver': return o.onFoot ? this.walkTo(key, t.logic.target) : this.driveTo(key, t.logic.target, true);
      case 'checkpoints': return this.driveRoute(`${t.def?.id}:${t.index}`, sampleRoute(w, o.route, o.count, o.trim), t.logic.target, o.maxKmh);
      case 'photo': return this.photograph(key, o.places);
      case 'follow': return this.follow(key, t.logic.target);
      case 'lose_wanted': return this.flee();
      case 'wait': case 'survive': return;
      default: return this.walkTo(key, t.logic.target);
    }
  }

  // ---- on foot

  private getOut(): boolean {
    const p = this.rig.sim.world.player;
    if (p.view.onFoot) return p.mode !== 'foot';
    this.rig.input.brake = p.speed > 0.4 ? 1 : 0; this.rig.input.handbrake = true;
    if (this.wait === 0) { this.rig.input.enterExit = true; this.wait = 90; }
    return true;
  }

  private walkTo(key: string, to: Vec3 | null, stopAt = 1.2): void {
    if (!to || this.getOut()) return;
    const p = this.rig.sim.world.player.pos, i = this.rig.input;
    if (this.pathFor !== key) { this.pathFor = key; this.walkIndex = 0; this.walk = gap(p, to) < 14 ? [{ ...to }] : this.kerbPath(p, to); }
    if (gap(p, to) < stopAt) return;
    let next = this.walk[Math.min(this.walkIndex, this.walk.length - 1)]!;
    if (this.walkIndex < this.walk.length - 1 && gap(p, next) < 1.6) next = this.walk[++this.walkIndex]!;
    // No closer to the next point for a while: something is in the way. Go round it, further each time.
    const left = gap(p, next);
    if (next !== this.goal) { this.goal = next; this.nearest = Infinity; this.tries = 0; }
    if (left < this.nearest - 0.3) { this.nearest = left; this.stuck = 0; } else if (this.dodge === 0) this.stuck++;
    if (this.stuck > 30) { this.stuck = 0; this.tries++; this.side = this.tries % 2 ? 1 : -1; this.dodge = Math.min(150, 30 + 20 * this.tries); }
    i.camYaw = Math.atan2(next.x - p.x, next.z - p.z);
    i.moveY = 1;
    if (this.dodge > 0) { this.dodge--; i.moveY = 0.25; i.moveX = this.side; }
  }

  /** Beside the road, where people walk. */
  private kerbPath(from: Vec3, to: Vec3): Vec3[] {
    const w = this.rig.sim.world, road = w.roads.findPath(from, to);
    if (road.length < 3) return [{ ...to }];
    return [...road.slice(1, -1).map((q) => ({ ...q })), { ...to }];
  }

  private board(v: Vehicle | null): void {
    const w = this.rig.sim.world;
    if (!v) return;
    if (w.player.view.vehicleId !== null && w.player.view.vehicleId !== v.id) { this.getOut(); return; }
    if (w.player.mode !== 'foot') return;
    if (w.player.driving.candidate() === v) { if (this.wait === 0) { this.rig.input.enterExit = true; this.wait = 200; } return; }
    offsetPoint(v.pose, v.spec.door, v.spec.width / 2 + 0.6, this.door);
    this.walkTo(`board:${v.id}`, this.door, 0.2);
  }

  private follow(key: string, to: Vec3 | null): void {
    if (!to || this.getOut()) return;
    const p = this.rig.sim.world.player.pos;
    if (gap(p, to) > 25) { this.walkTo(key.split(':').slice(0, 2).join(':'), to); return; }
    this.pathFor = '';
    if (gap(p, to) < 3.5) return;
    this.rig.input.camYaw = Math.atan2(to.x - p.x, to.z - p.z);
    this.rig.input.moveY = 1;
  }

  private photograph(key: string, all: readonly string[]): void {
    const w = this.rig.sim.world, p = w.player;
    const t = w.tasks.logic?.target;
    if (!t) return;
    const near = gap(p.pos, t);
    if (near < 45 && p.speed < 1.2) {
      const id = all.reduce((a, b) => (gap(w.city.placePosition(a), t) < gap(w.city.placePosition(b), t) ? a : b)), at = w.city.placePosition(id);
      this.rig.input.camYaw = Math.atan2(at.x - p.pos.x, at.z - p.pos.z);
      if (p.vehicle) this.rig.input.handbrake = true;
      if (this.ticks % 60 === 30) this.rig.intents.emit('takePhoto', {});
      return;
    }
    if (p.vehicle) {
      if (near < 45) { this.rig.input.brake = 1; return; }
      this.driveTo(key, t, true);
    } else this.walkTo(key, t);
  }

  // ---- driving

  private driveTo(key: string, to: Vec3 | null, stop: boolean, maxKmh?: number): void {
    const w = this.rig.sim.world, v = w.player.vehicle;
    if (!to) return;
    if (!v) { this.board(w.tasks.vehicle); return; }
    if (this.pathFor !== key) { this.pathFor = key; this.pilot.setPath(w.roads.findPath(v.pose, to)); }
    if (!this.backOut(v)) this.steer(v, stop, maxKmh);
  }

  /** Hemmed in between walls with nobody ahead: back out, turning, then ask for the way again, as a person would. */
  private backOut(v: Vehicle): boolean {
    const i = this.rig.input;
    if (this.backing > 0) {
      i.throttle = 0; i.brake = 1; i.steer = this.side; i.handbrake = false; i.horn = false;
      if (--this.backing === 0) { this.pathFor = ''; this.side = -this.side; this.mark = { ...v.pose }; }
      return true;
    }
    // Driving to and fro along a wall is no progress either.
    if (gap(v.pose, this.mark) > 6) { this.mark = { ...v.pose }; this.held = 0; } else if (this.lastFree > 12) this.held++;
    if (this.held > 420) {
      if (gap(v.pose, this.trap) > 15) { this.trap = { ...v.pose }; this.caught = 0; }
      this.held = 0; this.backing = 170 + 90 * Math.min(3, this.caught++);
    }
    return false;
  }

  private driveRoute(key: string, gates: readonly Vec3[], gate: Vec3 | null, maxKmh?: number): void {
    const w = this.rig.sim.world, v = w.player.vehicle;
    if (!v || !gate) { this.board(w.tasks.vehicle); return; }
    if (this.pathFor !== key) {
      this.pathFor = key;
      // From the gate that comes next: on the way back from the police the earlier ones are done.
      const next = Math.max(0, gates.findIndex((g) => gap(g, gate) < 1)), path = w.roads.findPath(v.pose, gates[next]!);
      for (let k = next + 1; k < gates.length; k++) path.push(...w.roads.findPath(gates[k - 1]!, gates[k]!).slice(1));
      this.pilot.setPath(path);
    }
    // Missed a gate: go straight for it.
    if (this.pilot.remaining <= 2 && gap(v.pose, gate) > 20) this.pilot.setPath(w.roads.findPath(v.pose, gate));
    this.steer(v, false, maxKmh);
  }

  private steer(v: Vehicle, stop: boolean, maxKmh = 200): void {
    const w = this.rig.sim.world, road = w.roads.nearestOnRoad(v.pose.x, v.pose.z, v.pose.y), i = this.rig.input;
    const width = road.edge?.width ?? 6, lanes = road.edge?.lanes ?? 1;
    const oneway = road.edge !== null && !w.roads.edgesFrom(road.edge.b).some((e) => e.b === road.edge!.a);
    const flip = Math.cos(road.yaw - v.pose.yaw) < 0 ? -1 : 1;
    const now = ((v.pose.x - road.x) * Math.cos(road.yaw) - (v.pose.z - road.z) * Math.sin(road.yaw)) * flip;
    this.pilot.keepLeft = this.pass > 0 ? -width / 4 : Math.max(0, Math.min(width / 4 * (lanes > 1 ? 0.8 : 1), width / 2 - v.spec.width / 2 - (width > 6 ? 0.6 : 1)));
    if (width < 6 && this.pass === 0 && this.lastFree > 40) this.pilot.keepLeft = 0;
    this.pilot.lookScale = width < 6 ? 0.7 : 1;
    this.shift = now - this.pilot.keepLeft;
    this.pass = Math.max(0, this.pass - 1);
    const heavy = v.type === 'truck' || v.type === 'tractor_trolley';
    const riders = w.tasks.riders > 0 || w.tasks.def?.fragile === true || w.tasks.def?.minLoad !== undefined;
    let max = Math.min(maxKmh / 3.6 - (maxKmh < 200 ? 1.5 : 0), (road.edge?.speed ?? 8) * (width > 6 ? (riders ? 1 : 1.35) : riders ? 0.7 : 0.9), v.spec.topSpeed);
    const free = this.lastFree = this.clearAhead(v);
    max = Math.min(max, free < 60 ? Math.sqrt(2 * 2.5 * Math.max(0, free - 2.5)) : max);
    const wish = Math.min(maxKmh / 3.6, (road.edge?.speed ?? 8), v.spec.topSpeed);
    this.behind = free < 45 && max < wish * 0.9 && this.pass === 0 ? this.behind + 1 : 0;
    // Overtake like anyone would, when the other side is empty.
    if (this.behind > (riders && max > 6 ? 1e9 : 60) && maxKmh > 100 && width > 6 && this.clearAhead(v, -width / 4, oneway ? 30 : 75) > (oneway ? 30 : 75)) { this.pass = 330; this.behind = 0; }
    if (max < 0.6) { if (++this.blocked > 150) { this.pass = (this.around = !this.around) ? 260 : 0; this.blocked = 0; w.vehicles.honk(v, 0.3); } } else this.blocked = Math.max(0, this.blocked - 1);
    if (this.pass > 200 && max < 2) max = 2;
    i.horn = free < 9 && this.ticks % 90 < 20;
    const c = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    this.pilot.drive({ x: v.pose.x, z: v.pose.z, yaw: v.pose.yaw, speed: v.speed }, { maxSpeed: max, brake: heavy ? 2 : 3, lateral: riders || heavy ? 2 : 3.2, wheelbase: v.spec.length * 0.6 }, stop, c, 1 / 60);
    if (max < 0.6) { c.throttle = 0; c.brake = v.speed > 0.3 ? 1 : 0; c.handbrake = true; }
    i.throttle = c.throttle; i.brake = riders && v.speed > 2 ? Math.min(c.brake, 0.65) : c.brake; i.steer = c.steer; i.handbrake = c.handbrake;
  }

  /** Metres to the first vehicle or person in the way. */
  private clearAhead(v: Vehicle, lane: number | null = null, range = 60): number {
    const w = this.rig.sim.world, s = Math.sin(v.pose.yaw), c = Math.cos(v.pose.yaw), side = lane === null ? this.shift : this.shift + this.pilot.keepLeft - lane;
    let best = Infinity;
    const look = (x: number, z: number, half: number, long: number): void => {
      const dx = x - v.pose.x, dz = z - v.pose.z, f = dx * s + dz * c, r = -dx * c + dz * s;
      if (f < (lane === null ? 0 : -9) || f > range || Math.abs(r - side * Math.min(1, Math.max(0, f) / 10)) > half + v.spec.width / 2 + 0.35) return;
      best = Math.min(best, f - v.spec.length / 2 - long);
    };
    for (const o of w.vehicles.list) if (o !== v && Math.abs(o.pose.y - v.pose.y) < 3) {
      const across = Math.abs(Math.sin(o.pose.yaw - v.pose.yaw));
      // Oncoming traffic in its own lane is no obstacle.
      look(o.pose.x + Math.sin(o.pose.yaw) * o.speed * 0.4, o.pose.z + Math.cos(o.pose.yaw) * o.speed * 0.4, o.spec.width / 2 + across * o.spec.length / 2, o.spec.length / 2 * (1 - across) + 0.5);
      if (o.spec.trailer > 0) {
        const back = o.spec.length / 2 + o.spec.trailer / 2;
        look(o.pose.x - Math.sin(o.pose.yaw) * back, o.pose.z - Math.cos(o.pose.yaw) * back, o.spec.width / 2 + 0.3 + across * o.spec.trailer / 2, o.spec.trailer / 2 * (1 - across) + 0.8);
      }
    }
    for (const n of w.people.list) if (n.visible) look(n.pose.x, n.pose.z, 0.4, 0.5);
    return best;
  }

  /** Away from the officers along the road network. */
  private flee(): void {
    const w = this.rig.sim.world, v = w.player.vehicle;
    this.still = v && Math.abs(v.speed) < 1 ? this.still + 1 : 0;
    if (!v || this.still > 150) { this.walkTo('flee', w.places.stand('station')); this.rig.input.sprint = true; return; }
    const key = `flee:${Math.floor(this.ticks / 60 / 45)}`;
    if (this.pathFor !== key) {
      this.pathFor = key;
      const spots = ['village', 'fuel_south', 'university', 'cotton_field', 'cng_five_star'].map((id) => w.city.placeRoadside(id)).sort((a, b) => gap(b, v.pose) - gap(a, v.pose));
      this.pilot.setPath(w.roads.findPath(v.pose, spots[Math.floor(this.ticks / 60 / 45) % 2]!));
    }
    this.steer(v, false);
    this.rig.input.throttle = Math.max(this.rig.input.throttle, 0);
  }
}

function setTimeoutTicks(bot: Bot, ticks: number, run: () => void): void { bot.later.push({ at: bot.ticks + ticks, run }); }
