import type { BusName, Graph } from '../graph';
import { RECIPES, SOUND_IDS, type SoundId } from './recipes';
import { RATE, draw } from './synth';

/** Seconds in which a sound that has to make room fades, so that it does not click. */
const YIELD = 0.008;

/** Who may sound at the same time. The nearest and loudest win; a sound that is almost over counts for less. */
export class VoiceTable {
  private readonly from: Float64Array; private readonly until: Float64Array; private readonly loud: Float64Array;
  constructor(readonly size: number) { this.from = new Float64Array(size); this.until = new Float64Array(size); this.loud = new Float64Array(size); }

  busy(now: number): number { let n = 0; for (let i = 0; i < this.size; i++) if (this.until[i]! > now) n++; return n; }

  weight(i: number, now: number): number {
    const left = this.until[i]! - now, whole = this.until[i]! - this.from[i]!;
    return left <= 0 ? 0 : this.loud[i]! * Math.min(1, left / whole);
  }

  /** The busy slot that matters least, -1 when all are free. */
  weakest(now: number): number {
    let best = -1, low = Infinity;
    for (let i = 0; i < this.size; i++) { if (this.until[i]! <= now) continue; const w = this.weight(i, now); if (w < low) { low = w; best = i; } }
    return best;
  }

  /** A slot for a new sound, or -1 when everything that plays matters more. `room` is how many may be busy. */
  claim(loud: number, now: number, start: number, end: number, room = this.size): number {
    let slot = -1;
    if (this.busy(now) < room) { for (let i = 0; i < this.size && slot < 0; i++) if (this.until[i]! <= now) slot = i; } else {
      slot = this.weakest(now);
      if (slot >= 0 && this.weight(slot, now) >= loud) slot = -1;
    }
    if (slot >= 0) { this.from[slot] = start; this.until[slot] = end; this.loud[slot] = loud; }
    return slot;
  }

  free(i: number): void { this.until[i] = 0; }
}

/** One lane of the mixer. The nodes stay for the whole battle; only the source is new for every sound. */
export interface Voice {
  readonly tone: BiquadFilterNode; readonly gain: GainNode; readonly pan: StereoPannerNode; bus: BusName;
  src: AudioBufferSourceNode | null; start: number; end: number;
  /** A sound with a place is followed while it lasts. */ placed: boolean; x: number; y: number; z: number; reach: number; level: number;
  /** Null: nobody has looked yet whether a wall is in between. */ block: 0 | 1 | 2 | null;
}
export interface Play { bus: BusName; gain: number; pan: number; cutoff: number; delay: number; rate: number; /** Counts for the choice of voices, when it should not be the gain. */ weight?: number }

/** Plays the drawn sounds through a fixed number of voices. */
export class Bank {
  readonly table: VoiceTable;
  readonly voices: (Voice | null)[];
  /** Voices taken by the long sounds (planes, circle, air). */ reserved = 0;
  /** Sources that are connected at this moment. */ sources = 0;
  private readonly buffers = new Map<SoundId, AudioBuffer>();
  private warmed = 0;

  constructor(private readonly g: Graph, limit: number) { this.table = new VoiceTable(limit); this.voices = Array.from({ length: limit }, () => null); }

  /** Draws one more sound ahead of time, while the plane still flies. True when all are there. */
  warm(): boolean { if (this.warmed >= SOUND_IDS.length) return true; this.buffer(SOUND_IDS[this.warmed++]!); return false; }

  private buffer(id: SoundId): AudioBuffer {
    let b = this.buffers.get(id);
    if (!b) {
      const d = draw(RECIPES[id], this.buffers.size * 7919 + 17);
      b = this.g.ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0);
      this.buffers.set(id, b);
    }
    return b;
  }

  play(id: SoundId, o: Play): Voice | null {
    const { ctx } = this.g, now = ctx.currentTime, buffer = this.buffer(id), length = buffer.duration / o.rate;
    let start = now + o.delay;
    const i = this.table.claim(o.weight ?? o.gain, now, start, start + length, this.table.size - this.reserved);
    if (i < 0) return null;
    const v = (this.voices[i] ??= this.lane(o.bus));
    if (v.src) { this.hush(v, now); start = Math.max(start, now + YIELD); }
    if (v.bus !== o.bus) { v.pan.disconnect(); v.pan.connect(this.g.buses[o.bus]); v.bus = o.bus; }
    v.start = start; v.end = start + length; v.placed = false; v.block = 0;
    this.set(v, o.gain, o.pan, o.cutoff);
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.playbackRate.value = o.rate; src.connect(v.tone); this.sources++;
    src.onended = () => { this.release(v, src); };
    src.start(start); v.src = src;
    return v;
  }

  /** Before the sound arrives the values are simply set, afterwards they glide. */
  aim(v: Voice, gain: number, pan: number, cutoff: number): void {
    const now = this.g.ctx.currentTime;
    if (now >= v.start) { v.gain.gain.setTargetAtTime(gain, now, 0.03); v.pan.pan.setTargetAtTime(pan, now, 0.03); v.tone.frequency.setTargetAtTime(cutoff, now, 0.03); return; }
    this.set(v, gain, pan, cutoff);
  }

  /** At the very start, without a trace of what this voice played before. */
  private set(v: Voice, gain: number, pan: number, cutoff: number): void { this.fix(v.gain.gain, gain, v.start); this.fix(v.pan.pan, pan, v.start); this.fix(v.tone.frequency, cutoff, v.start); }

  private fix(p: AudioParam, value: number, at: number): void { p.cancelScheduledValues(at); p.setValueAtTime(value, at); }

  /** Ends the least important voices when a long sound needs the room. */
  shed(): void {
    const now = this.g.ctx.currentTime;
    for (let n = this.table.busy(now) - (this.table.size - this.reserved); n > 0; n--) {
      const i = this.table.weakest(now), v = i < 0 ? null : this.voices[i];
      if (i < 0) return;
      this.table.free(i);
      if (v?.src) this.hush(v, now);
    }
  }

  private hush(v: Voice, now: number): void {
    v.gain.gain.cancelScheduledValues(now); v.gain.gain.setTargetAtTime(0, now, YIELD / 4);
    v.src?.stop(now + YIELD); v.src = null;
  }

  private release(v: Voice, src: AudioBufferSourceNode): void {
    src.onended = null; src.disconnect(); this.sources--;
    if (v.src === src) { v.src = null; v.placed = false; }
  }

  private lane(bus: BusName): Voice {
    const { ctx } = this.g, tone = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
    tone.type = 'lowpass'; tone.Q.value = 0.6;
    tone.connect(gain).connect(pan).connect(this.g.buses[bus]);
    return { tone, gain, pan, bus, src: null, start: 0, end: 0, placed: false, x: 0, y: 0, z: 0, reach: 0, level: 0, block: 0 };
  }

  /** Everything off and out of the mixer. The drawn sounds stay for the next match. */
  dispose(): void {
    this.voices.forEach((v, i) => {
      this.table.free(i);
      if (!v) return;
      v.src?.stop(); v.tone.disconnect(); v.gain.disconnect(); v.pan.disconnect();
      if (v.src) this.release(v, v.src);
      this.voices[i] = null;
    });
    this.reserved = 0;
  }
}
