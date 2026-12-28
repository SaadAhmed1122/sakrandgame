import type { CharacterId } from '../core/contracts';
import { voiceId, voiceSeconds } from '../data/voices';
import type { AnchorKind } from './anchors';
import { OVERHEARD, OVERHEARD_UR, REMARKS, REMARKS_UR, type Overheard, type Scene, type Sex } from './content/overheard';
import type { Npc } from './entities';
import { distance } from './geometry';
import { sindhiVoice } from './sindhiVoice';
import type { World } from './world';

const START = 14, STOP = 22, PASSING = 9, TOGETHER = 3.2, PAUSE = 0.45, REST = 3, MEMORY = 9, FACES = 4;
const WOMEN: ReadonlySet<CharacterId> = new Set<CharacterId>(['woman_a', 'woman_b', 'student_f']);
const SCENE_OF: Readonly<Partial<Record<AnchorKind, Scene>>> = { vendor: 'market', customer: 'market', keeper: 'market', farmer: 'field', student: 'play', traveller: 'travel' };
const sex = (n: Npc): Sex => (WOMEN.has(n.char) ? 'f' : 'm');

/**
 * What other people say while the player walks past: conversations of two, or a remark by one. Uses no dice, so that sound never changes
 * the traffic. Urdu when Urdu is the spoken language, otherwise Sindhi, the language of the town. The Sindhi readers are men, so women
 * are only heard in Urdu.
 */
export class Gossip {
  /** Who is speaking at this moment. */
  speaker: Npc | null = null;
  private people: readonly Npc[] = [];
  private ids: readonly number[] = [];
  private talk: Overheard | null = null;
  private line = 0; private left = 0; private rest = 2; private turn = 0;
  private readonly recent: Overheard[] = [];
  /** People who made a remark lately. Someone else comes first. */
  private readonly said: number[] = [];

  constructor(private readonly w: World) {}

  get active(): boolean { return this.people.length > 0; }
  /** True for the people of the conversation that is running. Someone who only made a remark walks on. */
  has(n: Npc): boolean { return this.people.length > 1 && this.people.includes(n); }

  step(dt: number): void {
    const w = this.w;
    if (this.active) {
      if (!this.holds()) { this.stop(); return; }
      this.left -= dt;
      if (this.left < PAUSE && this.speaker) this.speaker = null;
      if (this.left <= 0) { this.line++; this.say(); }
      return;
    }
    this.rest -= dt;
    if (this.rest > 0 || w.tick % 15 !== 0 || !this.quiet()) return;
    const found = this.findPair() ?? this.findOne();
    if (!found) return;
    this.people = found; this.ids = found.map((n) => n.id); this.talk = this.choose(found); this.line = 0;
    this.say();
  }

  stop(): void {
    if (!this.active) return;
    this.people = []; this.speaker = null; this.talk = null; this.rest = REST;
    this.w.events.emit('overheard', null);
  }

  private get urdu(): boolean { return this.w.voiceLang() === 'ur'; }

  private quiet(): boolean {
    const w = this.w, v = w.player.vehicle;
    return !w.dialogue.active && w.wanted.stars === 0 && (!v || Math.abs(v.speed) < 4);
  }

  private holds(): boolean {
    const [a, b] = this.people;
    if (!a || !this.quiet() || this.people.some((n, i) => n.id !== this.ids[i]) || this.gap(a) >= STOP) return false;
    return b ? this.settled(a) && this.settled(b) && distance(a.pose.x, a.pose.z, b.pose.x, b.pose.z) < TOGETHER : this.calm(a);
  }

  private settled(n: Npc): boolean { return n.visible && n.speed < 0.3 && (n.state === 'sit' || n.state === 'stand' || (n.state === 'talk' && n.greet <= 0)); }
  private calm(n: Npc): boolean { return n.visible && (n.state === 'walk' || n.state === 'sit' || n.state === 'stand' || n.state === 'talk'); }
  private speaks(n: Npc): boolean { return this.urdu || !WOMEN.has(n.char); }
  private gap(n: Npc): number { const p = this.w.player.pos; return distance(p.x, p.z, n.pose.x, n.pose.z); }

  /** The nearest two who already stand or sit together. */
  private findPair(): [Npc, Npc] | null {
    const list = this.w.people.list, rings = this.w.people.anchors.list;
    const fits = (a: Npc, b: Npc): boolean => a !== b && sex(a) === sex(b) && this.settled(b) && distance(a.pose.x, a.pose.z, b.pose.x, b.pose.z) <= TOGETHER;
    let best = START, pair: [Npc, Npc] | null = null;
    for (const a of list) {
      if (!this.speaks(a) || !this.settled(a)) continue;
      const d = this.gap(a);
      if (d >= best) continue;
      const ring = rings[a.anchor]?.ring ?? 0;
      const b = a.partner ?? (ring ? list.find((n) => rings[n.anchor]?.ring === ring && fits(a, n)) : undefined);
      if (!b || !fits(a, b)) continue;
      best = d; pair = [a, b];
    }
    return pair;
  }

  /** The nearest person who passes the player and has not just spoken. */
  private findOne(): [Npc] | null {
    let best = PASSING, one: Npc | null = null;
    for (const n of this.w.people.list) {
      if (!this.speaks(n) || !this.calm(n) || this.said.includes(n.id)) continue;
      const d = this.gap(n);
      if (d < best) { best = d; one = n; }
    }
    if (!one) return null;
    this.said.push(one.id);
    if (this.said.length > FACES) this.said.shift();
    return [one];
  }

  private choose(people: readonly Npc[]): Overheard {
    const rings = this.w.people.anchors.list, m = this.w.clock.view.minutes, late = m > 1200 || m < 240, who = sex(people[0]!);
    const all = (people.length > 1 ? (this.urdu ? OVERHEARD_UR : OVERHEARD) : this.urdu ? REMARKS_UR : REMARKS).filter((t) => !t.cast || t.cast[0] === who);
    const kinds = people.map((n) => rings[n.anchor]?.kind).map((k) => k && SCENE_OF[k]);
    const own = all.filter((t) => kinds.includes(t.scene) || (late && t.scene === 'night')), any = all.filter((t) => t.scene === 'any');
    // The place comes first, and nothing is repeated until enough other talk was heard.
    const fresh = (l: readonly Overheard[]): Overheard[] => l.filter((t) => !this.recent.includes(t));
    const pool = fresh(own).length ? fresh(own) : fresh(any).length ? fresh(any) : any.filter((t) => t !== this.recent.at(-1));
    const t = pool[(this.turn++ * 5 + people[0]!.id) % pool.length]!;
    this.recent.push(t);
    if (this.recent.length > MEMORY) this.recent.shift();
    return t;
  }

  private say(): void {
    const talk = this.talk, n = this.people[this.line % Math.max(1, this.people.length)], text = talk?.lines[this.line];
    if (!talk || !n || !text) { this.stop(); return; }
    const voice = this.voice(this.line)!, next = talk.lines[this.line + 1] ? this.voice(this.line + 1) : null;
    this.speaker = n;
    this.left = Math.max(1.4, voiceSeconds(voice)) + PAUSE;
    this.w.events.emit('overheard', { actor: n.id, voice, next, text, x: n.pose.x, z: n.pose.z, seconds: this.left - PAUSE });
  }

  /** In Urdu every role has its reader. In Sindhi everyone keeps one voice for life, and the two of a pair never share it. */
  private voice(line: number): string | null {
    const talk = this.talk, text = talk?.lines[line];
    if (!talk || !text) return null;
    return talk.key ? voiceId(`${talk.key}${'ab'[line % 2]}`, text.en) : sindhiVoice(text.en, this.ids[line % 2] ?? 0, this.ids[1 - (line % 2)]);
  }
}
