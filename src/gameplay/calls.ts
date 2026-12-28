import { voiceId } from '../data/voices';
import { CALLS, STREET_NAMES, type CallDef } from './content/street';
import type { World } from './world';

const FIRST = 50, EVERY = { min: 100, max: 170 }, RINGS_FOR = 14;

/** Friends phone with work while the player is free. Letting it ring costs nothing. */
export class Calls {
  ringing: CallDef | null = null;
  private wait = FIRST;
  private left = 0;
  private turn = 0;

  constructor(private readonly w: World) {}

  step(dt: number): void {
    const w = this.w, free = !w.tasks.active && w.wanted.stars === 0 && w.missions.completed.size > 0;
    if (this.ringing) {
      this.left -= dt;
      if (this.left <= 0 || !free) this.end();
      return;
    }
    if (!free || w.dialogue.active) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    const def = CALLS[(this.turn++ + w.clock.view.day) % CALLS.length]!;
    this.ringing = def; this.left = RINGS_FOR;
    w.events.emit('call', { id: def.activity, name: def.name, text: def.ring, seconds: RINGS_FOR });
  }

  answer(accept: boolean): void {
    const w = this.w, def = this.ringing;
    if (!def) return;
    this.end();
    if (!accept) return;
    const lines = def.lines.map((l) => {
      const you = l.who === 'you';
      return { who: you ? STREET_NAMES['you']! : def.name, text: l.text, voice: voiceId(l.who, l.text.en), actor: null, you, phone: !you };
    });
    w.dialogue.play(lines, () => { if (!w.tasks.active) w.activities.start(def.activity, true); });
  }

  private end(): void {
    this.ringing = null;
    // Fixed spacing by turn instead of dice, so that a ringing phone never changes the traffic.
    this.wait = EVERY.min + ((this.turn * 37) % (EVERY.max - EVERY.min));
    this.w.events.emit('call', null);
  }
}
