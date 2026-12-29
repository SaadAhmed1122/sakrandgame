import type { BattleEvents, BattleResult, NoiseEvent } from '../../core/battle';
import { type Bus, type CollisionService, type GameEvents, type SimView, isWoman } from '../../core/contracts';
import { voiceId } from '../../data/voices';
import type { BusName, Graph } from '../graph';
import type { Voices } from '../voice';
import { Bank, type Voice } from './bank';
import { Beds } from './beds';
import { Occlusion } from './occlusion';
import { SHOT_PITCH, SHOT_SOUND, STEP_SOUND, type SoundId } from './recipes';
import { hear, nearestPass, newHeard, panOf, type Ear, type Heard, type Pass } from './space';

export interface BattleSoundOptions {
  graph: Graph; events: Bus<GameEvents>; voices: Pick<Voices, 'say' | 'shout'>; collision: CollisionService | null;
  /** Simultaneous sounds: 14 on a phone, 28 on a computer. */ limit: number;
  /** The ringing after a stun grenade is halved then. */ calm: () => boolean;
}
/** A sound of an event with a place: level against the others, and which noise it is. */
interface Sort { id: SoundId; level: number; bus?: BusName }

/** The more is heard at once, the softer each new sound: a fight of twenty must not distort. Steps are left alone. */
const crowd = (busy: number): number => 1 / Math.sqrt(1 + Math.max(0, busy - 4) * 0.5);
const TOO_SOFT = 0.006;
/** From here on a shot is a report from somewhere, no longer a crack beside you. */
const FAR_SHOT = 130;
export const WHIZ_WITHIN = 4;
const CRACK_WITHIN = 35, SOUND = 343;
const GAIT = { crouch: 0.22, walk: 0.55, sprint: 1 } as const;
/** Everything but shots, steps, impacts, planes and speech, which need a closer look. */
const PLAIN: Readonly<Partial<Record<NoiseEvent['kind'], Sort>>> = {
  reload: { id: 'reload', level: 0.55 }, dry: { id: 'dry', level: 0.5 }, swing: { id: 'swing', level: 0.6 }, hit: { id: 'hit', level: 0.8 }, explosion: { id: 'explosion', level: 1 },
  smoke: { id: 'smoke', level: 0.6 }, stun: { id: 'stun', level: 1 }, pin: { id: 'pin', level: 0.55 }, bounce: { id: 'bounce', level: 0.7 }, crate: { id: 'crate', level: 0.95 },
  chute: { id: 'chute', level: 0.75 }, land: { id: 'land', level: 0.7, bus: 'footsteps' }, pickup: { id: 'pickup', level: 0.45 }, heal: { id: 'heal', level: 0.4 },
};
const IMPACT: Readonly<Record<string, SoundId>> = { dirt: 'impact_ground', field: 'impact_ground', asphalt: 'impact_ground', water: 'impact_water', metal: 'impact_metal' };
const NOTICE: Readonly<Record<BattleEvents['zoneNotice']['kind'], SoundId>> = { soon: 'zone_soon', shrinking: 'zone_shrinking', closed: 'zone_closed' };

/** Everything that is heard in a battle. Wakes with the first view that has a battle and leaves nothing behind. */
export class BattleSounds {
  readonly bank: Bank;
  private readonly beds: Beds; private readonly walls: Occlusion;
  private readonly ear: Ear = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly heard: Heard = newHeard(); private readonly pass: Pass = { x: 0, y: 0, z: 0, metres: 0, along: 0 };
  private view: SimView | null = null; private off: (() => void)[] = [];
  private me = 0; private stunned = 0; private foot = 0; private lastWhiz = -1; private lastBurn = -1; private away = 0;

  constructor(private readonly o: BattleSoundOptions) { this.bank = new Bank(o.graph, o.limit); this.beds = new Beds(o.graph); this.walls = new Occlusion(o.collision); }

  get active(): boolean { return this.off.length > 0; }
  /** Of everything, long sounds included. */
  get playing(): number { return this.bank.table.busy(this.now) + this.beds.running; }
  private get now(): number { return this.o.graph.ctx.currentTime; }

  /** Once per frame. A null view is a pause: the match may go on, so the voices wait `hold` seconds before they go. */
  update(dt: number, view: SimView | null, x: number, y: number, z: number, yaw: number, hold = 6): void {
    const b = view?.battle;
    if (!view || !b) {
      if (!this.active) return;
      if (view || (this.away += dt) > hold) this.leave(); else { this.beds.rest(dt); this.bank.reserved = this.beds.running; }
      return;
    }
    if (!this.active) this.enter();
    this.away = 0; this.view = view; this.me = view.player.id;
    this.ear.x = x; this.ear.y = y; this.ear.z = z; this.ear.yaw = yaw;
    this.walls.begin(dt); if (this.bank.warm()) this.beds.warm();
    this.beds.update(dt, this.ear, b, view.player.pose, view.clock);
    this.bank.reserved = this.beds.running; this.bank.shed();
    this.follow();
    if (b.me.stunned > 0 && this.stunned <= 0) this.plain('ears', this.o.calm() ? 0.12 : 0.24, 0, 'sfx', 1);
    this.stunned = b.me.stunned;
  }

  private enter(): void {
    const { events } = this.o, on = <K extends keyof BattleEvents>(k: K, fn: (e: GameEvents[K]) => void): void => { this.off.push(events.on(k, (e) => { if (this.o.graph.ctx.state !== 'suspended') fn(e); })); };
    on('noise', (e) => this.noise(e)); on('tracer', (e) => this.tracer(e)); on('comms', (e) => this.comms(e));
    on('zoneNotice', (e) => this.plain(NOTICE[e.kind], 0.6, 0, 'ui', 1.5));
    on('hitMarker', (e) => this.plain(e.out ? 'tick_out' : e.armour ? 'tick_armour' : 'tick', 0.5, 0, 'ui', 1.2, e.head ? 1.3 : 1));
    on('hurt', (e) => this.hurt(e)); on('battleOver', (e) => this.over(e));
  }

  /** Ends all battle sound at once. The next battle view starts it again. */
  leave(): void {
    for (const f of this.off) f();
    this.off = []; this.view = null; this.stunned = 0; this.away = 0; this.lastWhiz = -1; this.lastBurn = -1;
    this.bank.dispose(); this.beds.dispose();
  }

  dispose(): void { this.leave(); }

  // -------------------------------------------------------------- with a place

  private noise(e: NoiseEvent): void {
    const { kind } = e;
    if (kind === 'plane') { this.beds.hearPlane(e); return; }
    if (kind === 'comms') return;
    if (kind === 'shot') { this.shot(e); return; }
    if (kind === 'step') { this.step(e); return; }
    if (kind === 'impact') { this.at(IMPACT[e.surface ?? 'brick'] ?? 'impact_wall', e, 0.7, 0.92 + Math.random() * 0.16); return; }
    // What strikes the player is the business of `hurt`.
    if (kind === 'hit' && this.onMe(e)) return;
    const s = PLAIN[kind];
    if (s) this.at(s.id, e, s.level, 0.95 + Math.random() * 0.1, s.bus);
  }

  private onMe(e: NoiseEvent): boolean { const p = this.view?.player.pose; return p !== undefined && Math.hypot(e.x - p.x, e.z - p.z) < 1 && Math.abs(e.y - p.y) < 2.4; }

  private shot(e: NoiseEvent): void {
    const gun = e.gun ?? 'pistol', wobble = 0.97 + Math.random() * 0.06, own = this.mine(e);
    if (e.muffled) { this.at('shot_soft', e, own ? 0.3 : 0.36, SHOT_PITCH[gun] * wobble); return; }
    const far = !own && Math.hypot(e.x - this.ear.x, e.z - this.ear.z) > FAR_SHOT;
    this.at(far ? 'shot_far' : SHOT_SOUND[gun], e, own ? 0.55 : 0.85, far ? SHOT_PITCH[gun] * wobble : wobble);
  }

  private step(e: NoiseEvent): void {
    this.foot ^= 1;
    const gait = e.gait ?? 'walk', own = this.mine(e);
    this.at(STEP_SOUND[e.surface ?? 'dirt'][this.foot === 0 ? 0 : 1], e, GAIT[gait] * (own ? 0.16 : 0.9) * (0.85 + Math.random() * 0.3), (gait === 'sprint' ? 1.06 : gait === 'crouch' ? 0.88 : 0.97) + Math.random() * 0.08, 'footsteps');
  }

  private mine(e: NoiseEvent): boolean { return e.by !== 0 && e.by === this.me; }

  private at(id: SoundId, e: NoiseEvent, full: number, rate: number, bus: BusName = 'sfx'): void {
    const level = bus === 'footsteps' ? full : full * crowd(this.bank.table.busy(this.now));
    if (this.mine(e)) { this.plain(id, level, 0, bus, full + 0.4, rate); return; }
    const h = hear(this.heard, this.ear, e.x, e.y, e.z, e.reach, 0);
    if (h.gain * level < TOO_SOFT) return;
    // Without a ray left the sound is planned as open. Before it arrives, the next frame has looked.
    const block = this.walls.look(this.ear, e.x, e.y + (bus === 'footsteps' ? 0.8 : 0.2), e.z);
    if (block) hear(h, this.ear, e.x, e.y, e.z, e.reach, block);
    if (h.gain * level < TOO_SOFT) return;
    const v = this.bank.play(id, { bus, gain: h.gain * level, pan: h.pan, cutoff: h.cutoff, delay: h.delay, rate });
    if (!v) return;
    v.placed = true; v.x = e.x; v.y = e.y; v.z = e.z; v.reach = e.reach; v.level = level; v.block = block;
  }

  /** Heads turn while a sound rolls away, and walls are looked for that nobody had time for. */
  private follow(): void {
    const { now } = this;
    for (const v of this.bank.voices) {
      if (!v?.placed || v.end - now < 0.06) continue;
      this.trace(v);
      const h = hear(this.heard, this.ear, v.x, v.y, v.z, v.reach, v.block ?? 0);
      this.bank.aim(v, h.gain * v.level, h.pan, h.cutoff);
    }
  }

  private trace(v: Voice): void { v.block ??= this.walls.look(this.ear, v.x, v.y + 0.4, v.z); }

  /** A bullet past the ear, and its small thunder, which comes before the report of the gun. */
  private tracer(e: BattleEvents['tracer']): void {
    if (e.by === this.me) return;
    const p = nearestPass(this.pass, e.from, e.to, this.ear), t = this.now;
    if (p.along < 6 || p.metres > CRACK_WITHIN || (t >= this.lastWhiz && t - this.lastWhiz < 0.045)) return;
    const delay = Math.min(0.5, p.along / Math.max(100, e.speed) + p.metres / SOUND), pan = panOf(this.ear, p.x, p.z, 1.2);
    const near = p.metres < WHIZ_WITHIN, sonic = e.speed > SOUND && p.along > 15;
    if (near) this.plain('whiz', 0.75 - (p.metres / WHIZ_WITHIN) * 0.45, pan, 'sfx', 1.1, 0.9 + Math.random() * 0.25, delay);
    if (sonic) this.plain('crack', 0.6 * (1 - p.metres / CRACK_WITHIN) ** 1.5, pan, 'sfx', 0.6, 0.92 + Math.random() * 0.16, delay);
    if (near || sonic) this.lastWhiz = t;
  }

  // -------------------------------------------------------------- without a place

  private plain(id: SoundId, gain: number, pan: number, bus: BusName, weight: number, rate = 1, delay = 0): void {
    if (gain >= TOO_SOFT) this.bank.play(id, { bus, gain, pan, cutoff: 18000, delay, rate, weight });
  }

  private hurt(e: BattleEvents['hurt']): void {
    if (e.cause === 'zone') {
      if (this.now >= this.lastBurn && this.now - this.lastBurn < 0.9) return;
      this.lastBurn = this.now; this.plain('zone_burn', 0.4, 0, 'sfx', 1); return;
    }
    const pan = e.yaw === null ? 0 : panOf(this.ear, this.ear.x + Math.sin(e.yaw) * 5, this.ear.z + Math.cos(e.yaw) * 5);
    this.plain('hurt', Math.min(0.85, 0.45 + e.damage / 100), pan, 'sfx', 1.4, 0.95 + Math.random() * 0.1);
  }

  private over(r: BattleResult): void { this.plain(r.rank === 1 ? 'won' : 'lost', 0.6, 0, 'ui', 3); }

  /** Own messages are heard directly, those of others from where they stand. Without a recording only the short signal is heard. */
  private comms(e: BattleEvents['comms']): void {
    const { view } = this;
    if (!view) return;
    const own = e.by === this.me, who = own ? view.player : view.fighters?.find((f) => f.id === e.by), id = voiceId(who && isWoman(who.char) ? 'comms_woman' : 'comms_man', e.text.en);
    const signal = who && !own ? hear(this.heard, this.ear, who.pose.x, who.pose.y + 1.5, who.pose.z, 70, 0) : null;
    this.plain('chirp', 0.35 * (signal?.gain ?? 1), signal?.pan ?? 0, 'comms', 0.8);
    if (who && !own) this.o.voices.shout(id, who.pose.x, who.pose.z); else this.o.voices.say(id, false, () => undefined);
  }
}
