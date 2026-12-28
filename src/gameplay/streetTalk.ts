import { voiceId } from '../data/voices';
import { CHATS, GROUP_OF, SHOUTS, STREET_NAMES } from './content/street';
import { SHOUTS_SD, TALKS } from './content/overheard';
import type { Npc, Vehicle } from './entities';
import { distance } from './geometry';
import { playerVoice, sindhiVoice } from './sindhiVoice';
import type { LineDef } from './missionTypes';
import type { World } from './world';

const REACH = 2.2, FORGET = 5, SHOUT_GAP = 4;
const FREE: ReadonlySet<Npc['state']> = new Set(['walk', 'stand', 'talk']);

/** Conversations with anyone in the street, and what people shout at a careless driver. */
export class StreetTalk {
  /** Who would answer if the player spoke now. */
  near: Npc | null = null;
  /** Who is talking with the player. */
  partner: Npc | null = null;
  private serial = -1;
  private quietUntil = 0;
  private told = 0;

  constructor(private readonly w: World) {}

  step(): void {
    const w = this.w, n = this.partner;
    if (n && (w.dialogue.serial !== this.serial || !w.dialogue.active || n.state !== 'chat' || n.id === 0)) this.partner = null;
    else if (n && this.gap(n) > FORGET) { w.dialogue.stop(); this.partner = null; }
    this.near = null;
    if (w.dialogue.active || !w.player.view.onFoot || w.wanted.stars > 0) return;
    let best = REACH;
    for (const p of w.people.list) {
      if (!FREE.has(p.state) || !GROUP_OF[p.char]) continue;
      const d = this.gap(p);
      if (d < best) { best = d; this.near = p; }
    }
  }

  /** Stops the person and starts a conversation. */
  start(): boolean {
    const n = this.near, group = n && GROUP_OF[n.char];
    if (!n || !group) return false;
    if (n.partner) { const other = n.partner; other.partner = null; other.time = 0; n.partner = null; n.home = 'walk'; }
    n.state = 'chat'; n.speed = 0;
    this.near = null;
    this.w.dialogue.play(this.lines(group, n), () => undefined);
    this.partner = n; this.serial = this.w.dialogue.serial;
    return true;
  }

  /** In Sindhi the player speaks the recorded lines. The readers are men, so chats with women use the computer voices of the story. */
  private lines(group: keyof typeof CHATS, n: Npc): ReturnType<StreetTalk['line']>[] {
    const turn = this.told++;
    if (this.w.voiceLang() !== 'sd' || group === 'woman') { const chats = CHATS[group]; return chats[turn % chats.length]!.map((l) => this.line(l, n)); }
    const name = STREET_NAMES[group === 'old' ? 'old1' : group === 'student' ? 'student1' : 'man1']!;
    return TALKS[turn % TALKS.length]!.map((text, i) => (i % 2 ? { who: STREET_NAMES['you']!, text, voice: playerVoice(text.en), actor: null, you: true } : { who: name, text, voice: sindhiVoice(text.en, n.id), actor: n.id, you: false }));
  }

  /** Someone objects aloud. No dice here: a shout must never change what the traffic does next. */
  shout(kind: keyof typeof SHOUTS, n: Npc): Pick<LineDef, 'text'> | null {
    const w = this.w;
    if (w.time < this.quietUntil || w.dialogue.active) return null;
    const group = GROUP_OF[n.char] ?? 'man';
    if (w.voiceLang() === 'sd' && group !== 'woman') {
      const own = SHOUTS_SD[kind], text = own[(w.tick + n.id) % own.length]!;
      this.quietUntil = w.time + SHOUT_GAP;
      w.events.emit('speech', { voice: sindhiVoice(text.en, n.id), x: n.pose.x, z: n.pose.z });
      return { text };
    }
    const fits = SHOUTS[kind].filter((l) => l.who.startsWith(group)), pool = fits.length ? fits : group === 'woman' ? [] : SHOUTS[kind].filter((l) => l.who.startsWith('man'));
    const line = pool[(w.tick + n.id) % Math.max(1, pool.length)];
    if (!line) return null;
    this.quietUntil = w.time + SHOUT_GAP;
    w.events.emit('speech', { voice: voiceId(line.who, line.text.en), x: n.pose.x, z: n.pose.z });
    return line;
  }

  /** A person has to jump out of the way of a vehicle. */
  onDodge(n: Npc, v: Vehicle): void { if (v.id === this.w.player.view.vehicleId && Math.abs(v.speed) > 6) this.shout('near', n); }

  private line(l: LineDef, n: Npc): { who: (typeof STREET_NAMES)[string]; text: LineDef['text']; voice: string; actor: number | null; you: boolean } {
    const you = l.who === 'you', who = STREET_NAMES[l.who];
    if (!who) throw new Error(`Unknown street voice "${l.who}"`);
    return { who, text: l.text, voice: voiceId(l.who, l.text.en), actor: you ? null : n.id, you };
  }

  private gap(n: Npc): number { const p = this.w.player.pos; return distance(p.x, p.z, n.pose.x, n.pose.z); }
}
