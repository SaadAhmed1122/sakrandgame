import { isWoman } from '../core/contracts';
import type { CarryId, CharacterId, NpcView } from '../core/contracts';
import { CAPS, HEAT, PALETTE, PED_HOURS, PEOPLE } from '../data/balance';
import { ANCHOR_CHARS, Anchors, WOMEN } from './anchors';
import { Npc, keepPrevious, setPose, type NpcState, type Vehicle } from './entities';
import { dist2, offsetPoint } from './geometry';
import { PeopleAi } from './peopleAi';
import { setAnim } from './player';
import type { World } from './world';

const SPAWN_EVERY = 6; // ticks
const JUMP = 60;
const WALKERS: readonly (readonly [CharacterId, number])[] = [
  ['man_a', 15], ['man_b', 14], ['man_young', 12], ['man_cap', 10], ['man_ajrak', 10], ['labourer', 7], ['elder', 6], ['woman_a', 9], ['woman_b', 8], ['woman_abaya', 8], ['woman_elder', 4], ['student_m', 5], ['student_f', 5], ['farmer', 6],
];
const CARRIED: Readonly<Partial<Record<CharacterId, CarryId>>> = { farmer: 'sack', labourer: 'sack', woman_elder: 'bag', woman_a: 'bag', man_b: 'bag' };
const WALKER_IDS: readonly CharacterId[] = WALKERS.map((w) => w[0]);
const spot = { x: 0, y: 0, z: 0 };

/** Owns every person except the player. */
export class People {
  readonly list: Npc[] = [];
  /** More people fit where the bazaar is roofed. */
  cap: number;
  private readonly base: number;
  private busy = 0;
  /** In the bazaar people also stand closer to the player: the lanes are narrow and nobody sees far. */
  private get close(): number { return 1 - 0.25 * this.busy; }
  /** A phone shows fewer people, so they stay closer to the player. */
  private readonly reach: number;
  readonly anchors: Anchors;
  private readonly ai: PeopleAi;
  private readonly pool: Npc[] = [];
  /** Small crowds have fewer kinds of people. */
  private readonly maxKinds: number;
  private readonly kinds = new Set<CharacterId>();
  private lastX = Infinity; private lastZ = Infinity;

  constructor(private readonly w: World) {
    this.cap = this.base = Math.round(CAPS.people * w.density ** CAPS.peopleCurve);
    this.reach = w.density ** PEOPLE.reachCurve;
    this.maxKinds = Math.round(this.base / PEOPLE.perKind);
    this.anchors = new Anchors(w);
    this.ai = new PeopleAi(w);
  }

  get view(): readonly NpcView[] { return this.list; }
  beginTick(): void { for (const n of this.list) keepPrevious(n.pose); }

  step(dt: number): void {
    const p = this.w.player.pos;
    if (Math.abs(p.x - this.lastX) + Math.abs(p.z - this.lastZ) > JUMP) this.prewarm();
    this.lastX = p.x; this.lastZ = p.z;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const n = this.list[i]!;
      if (n.home !== 'actor' && n.home !== 'officer' && dist2(n.pose.x, n.pose.z, p.x, p.z) > (PEOPLE.despawn * this.reach * (1 - 0.1 * this.busy)) ** 2) { this.remove(n); continue; }
      this.ai.step(n, dt);
    }
    if (this.w.tick % SPAWN_EVERY === 0) {
      this.feel();
      if (this.busy > 0.3) this.follow();
      this.spawnSome(this.busy > 0.3 ? 4 : 1, PEOPLE.spawnMin * this.reach, false);
    }
  }

  /** A full bazaar lane keeps its crowd while the player walks: whoever is out of sight and farthest goes, and comes back ahead. */
  private follow(): void {
    const p = this.w.player.pos;
    for (let k = 0; k < 3 && this.list.length > this.goal - 4; k++) {
      let far: Npc | null = null, best = 26 ** 2;
      for (const n of this.list) {
        if (n.home === 'actor' || n.home === 'officer' || n.home === 'busy' || n.state === 'actor' || n.state === 'officer') continue;
        const d = dist2(n.pose.x, n.pose.z, p.x, p.z);
        if (d > best && !this.w.inSight(n.pose.x, 0, n.pose.z)) { best = d; far = n; }
      }
      if (!far) return;
      this.remove(far);
    }
  }

  private get goal(): number { return Math.round(this.cap * (PED_HOURS[this.w.clock.hour] ?? 1)); }

  private feel(): void {
    this.busy = this.anchors.bazaar(this.w.player.pos.x, this.w.player.pos.z);
    this.cap = Math.round(this.base * (1 + (CAPS.bazaarCrowd - 1) * this.busy));
  }

  prewarm(): void {
    for (let i = this.list.length - 1; i >= 0; i--) { const n = this.list[i]!; if (n.state !== 'actor' && n.state !== 'officer') this.remove(n); }
    this.feel();
    this.spawnSome(this.cap * 4, 5, true);
  }

  spawn(char: CharacterId, x: number, y: number, z: number, yaw: number, state: NpcState): Npc {
    const n = this.pool.pop() ?? new Npc();
    const rng = this.w.rng;
    n.id = this.w.nextId(); n.char = char; n.state = n.home = state; n.cloth = rng.int(PALETTE.cloths);
    n.visible = true; n.carrying = null; n.time = 0; n.stuck = 0; n.dodgeCooldown = 0; n.vx = n.vz = 0;
    n.cruise = rng.range(PEOPLE.walkMin, PEOPLE.walkMax) * (char === 'elder' || char === 'woman_elder' ? 0.8 : 1); n.speed = 0;
    n.edge = null; n.side = 1; n.anchor = -1; n.partner = null; n.seatHeight = 0; n.greet = 0; n.social = this.w.time + rng.range(4, 30);
    n.tx = n.hx = x; n.tz = n.hz = z; n.hyaw = yaw;
    setPose(n.pose, x, y, z, yaw);
    setAnim(n, 'idle', 1);
    this.list.push(n);
    return n;
  }

  /** Someone from `options`; once the crowd has all the kinds it may have, somebody of a kind that is already there. */
  private familiar(wish: CharacterId, options: readonly CharacterId[]): CharacterId {
    this.kinds.clear();
    for (const n of this.list) this.kinds.add(n.char);
    if (this.kinds.size < this.maxKinds || this.kinds.has(wish)) return wish;
    const first = this.w.rng.int(options.length);
    for (let i = 0; i < options.length; i++) { const c = options[(first + i) % options.length]!; if (this.kinds.has(c)) return c; }
    return wish;
  }

  private pickFrom(options: readonly CharacterId[]): CharacterId { return this.familiar(this.w.rng.pick(options), options); }

  remove(n: Npc): void {
    const i = this.list.indexOf(n);
    if (i < 0) return;
    const last = this.list.pop();
    if (last && last !== n) this.list[i] = last;
    const anchor = this.anchors.list[n.anchor];
    if (anchor) anchor.used = false;
    if (n.partner) { n.partner.partner = null; n.partner.home = 'walk'; n.partner = null; }
    n.id = 0;
    this.pool.push(n);
  }

  /** Actors and officers take the place of a bystander when the street is full. */
  makeRoom(): void {
    if (this.list.length < this.cap) return;
    const p = this.w.player.pos;
    let far: Npc | null = null, best = 0;
    for (const n of this.list) {
      if (n.state === 'actor' || n.state === 'officer' || n.home === 'busy') continue;
      const d = dist2(n.pose.x, n.pose.z, p.x, p.z);
      if (d > best) { best = d; far = n; }
    }
    if (far) this.remove(far);
  }

  knockDown(n: Npc, by: Vehicle): void {
    if (n.state === 'down' || n.state === 'getup') return;
    n.vx = Math.sin(by.pose.yaw) * by.speed * 0.55; n.vz = Math.cos(by.pose.yaw) * by.speed * 0.55;
    if (n.state !== 'dodge' && n.state !== 'panic') n.home = n.state;
    n.state = 'down'; n.time = 2.2;
    this.w.events.emit('knockdown', { x: n.pose.x, y: n.pose.y, z: n.pose.z });
    this.panic(n.pose.x, n.pose.z);
    if (by.id !== this.w.player.view.vehicleId) return;
    this.w.street.shout('hurt', n);
    this.w.progress.add('knockdowns');
    this.w.wanted.crime(HEAT.knockdown, 'knockdown');
    this.w.tasks.onKnockdown();
  }

  panic(x: number, z: number): void {
    for (const n of this.list) {
      if (n.state === 'down' || n.state === 'getup' || n.state === 'actor' || n.state === 'officer' || n.state === 'sit') continue;
      const d = dist2(n.pose.x, n.pose.z, x, z);
      if (d > PEOPLE.panicRadius ** 2 || d < 0.01) continue;
      if (n.state !== 'dodge' && n.state !== 'panic') n.home = n.state;
      const l = Math.sqrt(d);
      n.state = 'panic'; n.time = this.w.rng.range(2, 4.5);
      n.vx = (n.pose.x - x) / l; n.vz = (n.pose.z - z) / l;
    }
  }

  /** Walks someone controlled by another module, with collision and matching feet. */
  moveNpc(n: Npc, x: number, z: number, speed: number, dt: number): void { this.ai.moveTo(n, x, z, speed, dt); }

  onHorn(v: Vehicle): void { for (const n of this.list) this.ai.hearHorn(n, v); }

  /** The driver gets out, objects, and walks off. */
  ejectDriver(v: Vehicle): void {
    const char = v.driver;
    v.driver = null; v.passengers = 0;
    if (!char || char === 'player') return;
    offsetPoint(v.pose, v.spec.door - 1.2, v.spec.width / 2 + 1.1, spot);
    this.makeRoom();
    const n = this.spawn(char, spot.x, v.pose.y, spot.z, v.pose.yaw + Math.PI / 2, 'stand');
    n.cloth = v.id; // the renderer dresses seated drivers by vehicle id
    n.home = 'walk'; n.time = 4.5; n.hyaw = Math.atan2(v.pose.x - spot.x, v.pose.z - spot.z);
    setAnim(n, 'wave', 1);
    const line = this.w.street.shout('car', n);
    if (line) this.w.toast(line.text, 'bad');
  }

  private spawnSome(attempts: number, minRange: number, visible: boolean): void {
    for (let i = 0; i < attempts && this.list.length < this.goal; i++) {
      const roll = this.w.rng.next();
      if (roll < 0.42 + 0.3 * this.busy) this.spawnAtAnchor(minRange, visible);
      else this.spawnOnRoad(minRange, visible, roll > 0.85);
    }
  }

  private hidden(x: number, z: number, visible: boolean): boolean {
    return visible || !this.w.inSight(x, 0, z) || dist2(x, z, this.w.player.pos.x, this.w.player.pos.z) > (PEOPLE.openMin * this.reach * this.close) ** 2;
  }

  private spawnAtAnchor(minRange: number, visible: boolean): void {
    const p = this.w.player.pos;
    const i = this.anchors.pickNear(p.x, p.z, minRange, PEOPLE.spawnMax * this.reach * (1 - 0.1 * this.busy), this.w.clock.bazaarOpen || this.w.clock.opening);
    const a = this.anchors.list[i];
    if (!a || !this.hidden(a.x, a.z, visible)) return;
    this.fill(i);
    // A group arrives complete, or friends would stand talking to nobody.
    for (const k of this.anchors.mates(i)) if (this.list.length < this.cap && !this.anchors.list[k]!.used) this.fill(k);
  }

  private fill(i: number): void {
    const a = this.anchors.list[i]!;
    a.used = true;
    const n = this.spawn(this.pickFrom(a.women ? WOMEN : ANCHOR_CHARS[a.kind]), a.x, a.y, a.z, a.yaw, a.kind === 'sit' ? 'sit' : 'stand');
    n.anchor = i; n.seatHeight = a.seat; n.time = Infinity;
    if (a.kind === 'browse') n.time = this.w.rng.range(8, 30);
    if (!a.ring && (a.kind === 'student' || a.kind === 'farmer')) setAnim(n, this.w.rng.chance(0.5) ? 'talk' : 'idle', 1);
  }

  private spawnOnRoad(minRange: number, visible: boolean, pair: boolean): void {
    const p = this.w.player.pos, rng = this.w.rng;
    const node = this.w.roads.randomNodeNear(p.x, p.z, minRange, PEOPLE.spawnMax * this.reach * (1 - 0.1 * this.busy), rng.next);
    const edges = this.w.roads.edgesFrom(node);
    if (edges.length === 0) return;
    const edge = rng.pick(edges);
    if (edge.cls === 'trunk' || edge.cls === 'trunk_link') return;
    const side = rng.chance(0.5) ? 1 : -1, t = rng.next();
    this.ai.kerbPoint(edge, t, side, spot);
    if (spot.y > 0.3 || dist2(spot.x, spot.z, p.x, p.z) < minRange ** 2 || !this.hidden(spot.x, spot.z, visible) || !this.ai.isClear(spot.x, spot.z)) return;
    const char = this.familiar(rng.weighted(WALKERS), WALKER_IDS);
    const n = this.spawn(char, spot.x, spot.y, spot.z, 0, 'walk');
    n.side = side;
    if (rng.chance(0.25)) n.carrying = CARRIED[char] ?? null;
    this.ai.follow(n, edge);
    if (pair && this.list.length < this.cap) this.pairUp(n);
  }

  /** Two people stop for a chat, facing each other. */
  private pairUp(a: Npc): void {
    const yaw = this.w.rng.range(-Math.PI, Math.PI);
    const x = a.pose.x + Math.sin(yaw) * 0.95, z = a.pose.z + Math.cos(yaw) * 0.95;
    if (!this.ai.isClear(x, z)) return;
    const b = this.spawn(this.pickFrom(isWoman(a.char) ? WOMEN : ANCHOR_CHARS.friend), x, a.pose.y, z, yaw + Math.PI, 'talk');
    a.pose.yaw = a.pose.pyaw = yaw;
    a.state = a.home = 'talk'; a.partner = b; b.partner = a;
    a.time = b.time = this.w.rng.range(12, 40);
    b.edge = a.edge; b.side = a.side;
  }
}
