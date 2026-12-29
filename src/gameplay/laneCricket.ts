import { makePose } from '../core/contracts';
import type { CharacterId, LooseView } from '../core/contracts';
import { CRICKET } from '../data/streetLife';
import { keepPrevious, setPose, type Npc } from './entities';
import { approachAngle, dist2 } from './geometry';
import { setAnim } from './player';
import type { World } from './world';

/** The middle of a pitch and the direction from the batsman to the bowler. */
interface Pitch { x: number; z: number; ux: number; uz: number; half: number }
type Phase = 'set' | 'run' | 'bowl' | 'fly' | 'hit' | 'back';

const TEAM: readonly CharacterId[] = ['man_a', 'man_young', 'man_a', 'man_young'];
const BOWLER = 0, BATSMAN = 1, KEEPER = 2, FIELDER = 3;
/** Seconds into the clips: the ball leaves the hand, the bat meets it. */
const RELEASE = 0.62, IMPACT = 0.45, BOWL_CLIP = 1.4;
const G = 9.8, BALL = 0.05, PICK = 0.7, CREASE = 0.7, SHOP_CELL = 12;
const push = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };

/** Young men play cricket in a quiet lane: a crate for a wicket, a taped ball, and everybody steps aside when something wants to pass. */
export class LaneCricket {
  readonly ball: LooseView = { kind: 'ball', pose: makePose(), visible: false };
  readonly wicket: LooseView = { kind: 'wicket', pose: makePose(), visible: false };
  private readonly pitches: Pitch[] = [];
  private readonly team: Npc[] = []; private readonly ids: number[] = [];
  private pitch: Pitch | null = null;
  private phase: Phase = 'set'; private time = 0; private missed = false;
  private vx = 0; private vy = 0; private vz = 0;
  /** Who runs for the ball. */
  private runner = FIELDER;

  constructor(private readonly w: World) { this.findPitches(); }

  get active(): boolean { return this.pitch !== null; }

  step(dt: number): void {
    if (this.pitch) { if (this.lost()) { this.stop(); return; } this.play(dt); return; }
    if (this.w.tick % 40 === 0 && this.playTime()) this.start();
  }

  /** People of a match that ended walk on like everybody else. */
  stop(): void {
    this.team.forEach((n, i) => { if (n.id === this.ids[i]) { n.carrying = null; n.home = 'walk'; if (n.state === 'busy') n.state = 'walk'; } });
    this.team.length = 0; this.ids.length = 0; this.pitch = null; this.ball.visible = this.wicket.visible = false;
  }

  private playTime(): boolean { const c = this.w.clock.view; return c.weather !== 'rain' && c.weather !== 'dust' && CRICKET.hours.some(([a, b]) => c.minutes >= a && c.minutes < b); }

  private lost(): boolean {
    const p = this.w.player.pos, q = this.pitch!;
    return !this.playTime() || dist2(p.x, p.z, q.x, q.z) > CRICKET.end ** 2 || this.team.some((n, i) => n.id !== this.ids[i] || n.state === 'down' || n.state === 'chat');
  }

  private start(): void {
    const w = this.w, p = w.player.pos;
    let best: Pitch | null = null, near = Infinity;
    for (const q of this.pitches) {
      const d = dist2(q.x, q.z, p.x, p.z);
      if (d > CRICKET.near ** 2 && d < Math.min(near, CRICKET.far ** 2) && !w.inSight(q.x, 0, q.z)) { near = d; best = q; }
    }
    if (!best || w.people.list.length + TEAM.length > w.people.cap + 2) return;
    this.pitch = best;
    TEAM.forEach((char, i) => {
      const s = this.spot(i), n = w.people.spawn(char, s.x, w.city.groundHeight(s.x, s.z), s.z, s.yaw, 'busy');
      this.team.push(n); this.ids.push(n.id);
    });
    this.team[BATSMAN]!.carrying = 'bat';
    const back = -CRICKET.pitch - CREASE, x = best.x + best.ux * back, z = best.z + best.uz * back;
    setPose(this.wicket.pose, x, w.city.groundHeight(x, z), z, Math.atan2(best.ux, best.uz)); this.wicket.visible = true;
    this.to('set');
  }

  /** Where each one stands while the ball is dead. */
  private spot(i: number): { x: number; z: number; yaw: number } {
    const p = this.pitch!, along = i === BOWLER ? CRICKET.pitch + CRICKET.runUp : i === BATSMAN ? -CRICKET.pitch : i === KEEPER ? -CRICKET.pitch - 3.2 : 1.5;
    const across = i === FIELDER ? p.half - 0.35 : i === BATSMAN ? 0.35 : 0, face = Math.atan2(p.ux, p.uz);
    const x = p.x + p.ux * along + p.uz * across, z = p.z + p.uz * along - p.ux * across;
    return { x, z, yaw: i === BOWLER ? face + Math.PI : i === FIELDER ? face + Math.PI * 0.8 : face };
  }

  private play(dt: number): void {
    keepPrevious(this.ball.pose);
    this.time += dt;
    if (this.traffic()) { this.makeWay(dt); return; }
    for (let i = 0; i < this.team.length; i++) this.hold(i, dt);
    if (this.phase === 'set') { if (this.time > 1.6 && this.ready()) this.to('run'); }
    else if (this.phase === 'run') this.runUp(dt);
    else if (this.phase === 'bowl') { if (this.time >= RELEASE) this.release(); }
    else if (this.phase === 'fly') this.delivery(dt);
    else if (this.phase === 'hit') this.field(dt);
    else this.throwBack(dt);
  }

  private to(phase: Phase): void { this.phase = phase; this.time = 0; }

  /** A person who is not needed right now goes to the own place and watches. */
  private hold(i: number, dt: number): void {
    const n = this.team[i]!;
    if (n.state !== 'busy' || (i === BOWLER && (this.phase === 'run' || this.phase === 'bowl' || (this.phase === 'fly' && this.time < BOWL_CLIP - RELEASE))) || (this.phase === 'hit' && i === this.runner)) return;
    const s = this.spot(i);
    if (dist2(n.pose.x, n.pose.z, s.x, s.z) > 0.09) { this.w.people.moveNpc(n, s.x, s.z, 1.9, dt); return; }
    n.speed = 0; n.stuck = 0; n.pose.yaw = approachAngle(n.pose.yaw, s.yaw, 6 * dt);
    if (i !== BATSMAN) setAnim(n, i === KEEPER && this.phase !== 'set' ? 'crouch_idle' : 'idle', 1);
    else if (this.phase !== 'fly' && !(this.phase === 'hit' && this.time < 0.9)) setAnim(n, 'bat_wait', 1);
  }

  private ready(): boolean { return this.team.every((n, i) => { const s = this.spot(i); return n.state === 'busy' && dist2(n.pose.x, n.pose.z, s.x, s.z) < 0.2; }); }

  private runUp(dt: number): void {
    const n = this.team[BOWLER]!, p = this.pitch!, x = p.x + p.ux * (CRICKET.pitch + 0.3), z = p.z + p.uz * (CRICKET.pitch + 0.3);
    if (n.state !== 'busy') { this.to('set'); return; }
    this.w.people.moveNpc(n, x, z, 3.2, dt);
    if (dist2(n.pose.x, n.pose.z, x, z) > 0.12 && this.time < 4) return;
    n.speed = 0; setAnim(n, 'bowl', 1); this.to('bowl');
  }

  private release(): void {
    const n = this.team[BOWLER]!, p = this.pitch!, q = this.ball.pose, flight = (CRICKET.pitch * 2 - 1) / CRICKET.ball;
    setPose(q, n.pose.x - p.ux * 0.5, n.pose.y + 2, n.pose.z - p.uz * 0.5, 0);
    const bat = this.team[BATSMAN]!.pose, tx = bat.x + p.ux * 0.5, tz = bat.z + p.uz * 0.5;
    this.vx = (tx - q.x) / flight; this.vz = (tz - q.z) / flight;
    // One bounce two thirds of the way.
    this.vy = (BALL - 2 + 0.5 * G * (flight * 0.66) ** 2) / (flight * 0.66);
    this.ball.visible = true; this.missed = this.w.rng.chance(CRICKET.miss);
    this.to('fly');
  }

  private delivery(dt: number): void {
    const flight = (CRICKET.pitch * 2 - 1) / CRICKET.ball, bat = this.team[BATSMAN]!;
    if (this.time >= flight - IMPACT && bat.state === 'busy' && bat.anim !== 'bat_hit') setAnim(bat, 'bat_hit', 1);
    this.move(dt, 0.75);
    if (this.time < flight) return;
    const p = this.pitch!;
    if (this.missed || bat.state !== 'busy') { this.runner = KEEPER; this.vx *= 0.35; this.vz *= 0.35; }
    else {
      const speed = this.w.rng.range(CRICKET.hitMin, CRICKET.hitMax), side = this.w.rng.range(-0.3, 0.3);
      this.vx = (p.ux + p.uz * side) * speed; this.vz = (p.uz - p.ux * side) * speed; this.vy = this.w.rng.range(0.5, 4);
      this.runner = speed > 7.5 ? BOWLER : FIELDER;
      this.w.events.emit('streetSound', { id: 'bat', x: bat.pose.x, z: bat.pose.z });
    }
    this.to('hit');
  }

  private field(dt: number): void {
    this.move(dt, 0.55);
    const n = this.team[this.runner]!, b = this.ball.pose;
    if (n.state === 'busy' && this.time > 0.35) this.w.people.moveNpc(n, b.x, b.z, CRICKET.chase, dt);
    const got = dist2(n.pose.x, n.pose.z, b.x, b.z) < PICK * PICK && b.y < n.pose.y + 1.2;
    if (!got && this.time < 12) return;
    if (this.runner === BOWLER) { this.ball.visible = false; this.to('set'); return; }
    const to = this.spot(BOWLER), d = Math.sqrt(dist2(n.pose.x, n.pose.z, to.x, to.z)), t = Math.max(0.5, d / 11);
    setPose(b, n.pose.x, n.pose.y + 1.4, n.pose.z, 0);
    this.vx = (to.x - b.x) / t; this.vz = (to.z - b.z) / t; this.vy = 0.5 * G * t;
    n.speed = 0; setAnim(n, 'idle', 1);
    this.to('back');
  }

  private throwBack(dt: number): void {
    this.move(dt, 0.5);
    if (this.ball.pose.y > 1.3 + this.team[BOWLER]!.pose.y || this.vy > 0) return;
    this.ball.visible = false; this.to('set');
  }

  /** Falls, bounces and rolls; walls throw it back into the lane. */
  private move(dt: number, bounce: number): void {
    const b = this.ball.pose, w = this.w;
    this.vy -= G * dt;
    b.x += this.vx * dt; b.y += this.vy * dt; b.z += this.vz * dt; b.yaw += dt * 6;
    if (w.collision.resolveCircle(b.x, b.z, b.y, BALL, 0.1, false, push)) {
      const into = this.vx * push.nx + this.vz * push.nz;
      b.x = push.x; b.z = push.z;
      if (into < 0) { this.vx -= 1.5 * into * push.nx; this.vz -= 1.5 * into * push.nz; }
    }
    const floor = w.city.groundHeight(b.x, b.z, b.y) + BALL;
    if (b.y > floor) return;
    b.y = floor; this.vy = this.vy < -0.8 ? -this.vy * bounce : 0;
    const drag = Math.exp(-(this.vy === 0 ? 1.1 : 0.4) * dt);
    this.vx *= drag; this.vz *= drag;
  }

  private traffic(): boolean {
    const p = this.pitch!;
    for (const v of this.w.vehicles.list) {
      if (v.parked || v.role === 'parked') continue;
      const dx = v.pose.x - p.x, dz = v.pose.z - p.z, along = dx * p.ux + dz * p.uz, across = Math.abs(dx * p.uz - dz * p.ux);
      if (Math.abs(along) < CRICKET.clear && across < p.half + 1) return true;
    }
    return false;
  }

  /** Everybody waits at the side of the lane, whoever is driving. */
  private makeWay(dt: number): void {
    const p = this.pitch!;
    this.ball.visible = false; this.phase = 'set'; this.time = 0;
    this.team.forEach((n, i) => {
      if (n.state !== 'busy') return;
      const along = (n.pose.x - p.x) * p.ux + (n.pose.z - p.z) * p.uz, side = (i % 2 ? 1 : -1) * (p.half - 0.05), x = p.x + p.ux * along + p.uz * side, z = p.z + p.uz * along - p.ux * side;
      if (n.stuck < 0.6 && dist2(n.pose.x, n.pose.z, x, z) > 0.05) { this.w.people.moveNpc(n, x, z, 2.6, dt); return; }
      n.speed = 0; n.stuck = Math.max(0, n.stuck - dt * 0.1); setAnim(n, n.carrying ? 'bat_wait' : 'idle', 1);
    });
  }

  private findPitches(): void {
    const w = this.w, json = w.city.json, busy = json.places.filter((p) => ['bazaar', 'chowk', 'mosque', 'market'].includes(p.kind) || p.id === 'dargah' || p.id === 'tower').map((p) => w.city.placePosition(p.id));
    // A lane full of shops is no place to play.
    const shops = new Set<string>();
    for (const [name, rows] of Object.entries(json.instances)) if (name.startsWith('BLDG_Shop')) for (const r of rows) for (const dx of [-8, 8]) for (const dz of [-8, 8]) shops.add(`${Math.floor((r[0] + dx) / SHOP_CELL)}:${Math.floor((-r[1] + dz) / SHOP_CELL)}`);
    for (const [a, b, length, cls] of json.graph.edges) {
      if ((a * 31 + b) % CRICKET.oneIn) continue; // not in every lane
      if ((cls !== 'residential' && cls !== 'living_street') || length < CRICKET.minLane) continue;
      const edge = w.roads.edgesFrom(a).find((e) => e.b === b);
      if (!edge || edge.width < CRICKET.minWidth) continue;
      const s = w.roads.nodePosition(a), e = w.roads.nodePosition(b), ux = (e.x - s.x) / length, uz = (e.z - s.z) / length;
      const p: Pitch = { x: (s.x + e.x) / 2, z: (s.z + e.z) / 2, ux, uz, half: edge.width / 2 };
      if (shops.has(`${Math.floor(p.x / SHOP_CELL)}:${Math.floor(p.z / SHOP_CELL)}`) || busy.some((q) => dist2(q.x, q.z, p.x, p.z) < CRICKET.calm ** 2) || !this.clear(p)) continue;
      this.pitches.push(p);
    }
  }

  private clear(p: Pitch): boolean {
    this.pitch = p;
    const ok = TEAM.every((_, i) => { const s = this.spot(i); return this.w.places.isClear(s.x, s.z); });
    this.pitch = null;
    return ok;
  }
}
