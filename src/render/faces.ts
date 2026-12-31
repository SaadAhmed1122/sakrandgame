import type { Bus, GameEvents } from '../core/contracts';

/** How open the mouths are that belong to the two voices of audio/voice.ts; null when no recording plays. */
export interface MouthLevels { readonly line: number | null; readonly street: number | null }

interface Speaker { id: number; left: number }

const BLINK = 0.17, EVERY = 3.4, REACH = 16;

/** Eyes that blink and mouths that follow the voice. Everything fits into one number per person, see VERT_BEGIN in shaders.ts. */
export class Faces {
  private time = 0;
  private readonly line: Speaker = { id: NaN, left: 0 };
  private readonly street: Speaker = { id: NaN, left: 0 };

  /** `player`: the id of the player's own body. */
  constructor(events: Pick<Bus<GameEvents>, 'on'>, private readonly player: number) {
    events.on('dialogue', (e) => set(this.line, e ? (e.you ? this.player : e.phone ? null : e.actor) : null, e?.seconds ?? 0));
    events.on('overheard', (e) => set(this.street, e?.actor ?? null, e?.seconds ?? 0));
    events.on('worldReset', () => { set(this.line, null, 0); set(this.street, null, 0); });
  }

  update(dt: number, levels: MouthLevels): void {
    this.time += dt;
    this.follow(this.line, dt, levels.line); this.follow(this.street, dt, levels.street);
  }

  /** Whole part: how far the lids are closed, 0 to 15. Rest: how far the mouth is open. */
  code(id: number, metres: number): number {
    if (metres > REACH) return 0;
    const mouth = id === this.line.id ? this.lineOpen : id === this.street.id ? this.streetOpen : 0;
    return Math.round(blink(this.time, id) * 15) + Math.min(0.98, mouth);
  }

  private lineOpen = 0; private streetOpen = 0;

  private follow(s: Speaker, dt: number, level: number | null): void {
    s.left -= dt;
    const want = Number.isNaN(s.id) ? 0 : level ?? (s.left > 0 ? babble(this.time) : 0), k = Math.min(1, dt * 22), street = s === this.street;
    if (street) this.streetOpen += (want - this.streetOpen) * k; else this.lineOpen += (want - this.lineOpen) * k;
  }
}

function set(s: Speaker, id: number | null, seconds: number): void { s.id = id ?? NaN; s.left = seconds; }

/** Without a recording, for instance with voices turned off, the mouth still speaks: about four syllables a second with short rests. */
function babble(t: number): number {
  const word = Math.sin(t * 2.1) + Math.sin(t * 3.7 + 1) > -0.6 ? 1 : 0;
  return word * Math.max(0, 0.35 + 0.35 * Math.sin(t * 25) + 0.15 * Math.sin(t * 11 + 2)); // below zero would change the lids' part of code()
}

/** 0 open, 1 closed. Everybody has their own moments, now and then two in a row. */
export function blink(t: number, id: number): number {
  const own = hash(id), at = t / (EVERY * (0.75 + own * 0.6)) + own * 7, turn = Math.floor(at), r = hash(id * 31 + turn), since = (at - turn - r * 0.8) * EVERY * (0.75 + own * 0.6);
  const twice = r > 0.8 ? 0.28 : 0;
  return Math.max(lid(since), twice ? lid(since - twice) : 0);
}

/** Lids close about twice as fast as they open. */
function lid(s: number): number { return s <= 0 || s >= BLINK ? 0 : s < BLINK / 3 ? s / (BLINK / 3) : 1 - (s - BLINK / 3) / (BLINK * 2 / 3); }

function hash(n: number): number { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); }
