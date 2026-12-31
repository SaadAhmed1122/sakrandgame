import type { VehicleId } from '../core/contracts';
import type { UiSoundId } from '../ui/core/sound';
import type { BusName, Graph, Listener, Strip } from './graph';
import type { SoundName } from './samples';

interface Tone { f: number; to?: number; at?: number; len: number; type?: OscillatorType; vol: number; attack?: number }

/** How high the horn of a vehicle sounds against the recording. Lorries, buses and donkeys have a voice of their own. */
export const HELD_HORN: Readonly<Partial<Record<VehicleId, number>>> = {
  motorbike: 1.36, chingchi: 1.3, rickshaw: 1.2, van: 1.05, sedan: 1, hatchback: 1.16, loader: 1.12, tractor_trolley: 0.84, police_pickup: 0.94, ambulance: 1.08,
};
/** The air horn tune painted trucks and buses play: an original eight-note call. */
const TRUCK_TUNE = [0, 4, 7, 4, 9, 7, 4, 0] as const;

/** Short sounds: knocks, horns, steps, clicks. */
export class OneShots {
  private lastStep = 0;
  constructor(private readonly g: Graph, private readonly ear: Listener) {}

  private strip(bus: BusName, seconds: number, vol: number, pan: number): Strip | null {
    if (vol < 0.004) return null;
    const s = this.g.strip(bus, seconds);
    if (s) { s.gain.gain.value = vol; s.pan.pan.value = pan; }
    return s;
  }

  private tone(s: Strip, t: Tone): void {
    const { ctx } = this.g, at = ctx.currentTime + (t.at ?? 0), o = ctx.createOscillator(), a = ctx.createGain();
    o.type = t.type ?? 'sine'; o.frequency.setValueAtTime(t.f, at);
    if (t.to) o.frequency.exponentialRampToValueAtTime(t.to, at + t.len);
    a.gain.setValueAtTime(0.0001, at); a.gain.linearRampToValueAtTime(t.vol, at + (t.attack ?? 0.004)); a.gain.exponentialRampToValueAtTime(0.0001, at + t.len);
    o.connect(a).connect(s.input); o.start(at); o.stop(at + t.len + 0.02);
  }

  private hiss(s: Strip, len: number, vol: number, at = 0, rate = 1): void {
    const { ctx } = this.g, t = ctx.currentTime + at, n = ctx.createBufferSource(), a = ctx.createGain();
    n.buffer = this.g.noise; n.playbackRate.value = rate;
    a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(a).connect(s.input); n.start(t, Math.random() * 1.2, len + 0.02);
  }

  collision(x: number, z: number, impulse: number): void {
    const force = Math.min(1, impulse / 11), s = this.strip('sfx', 2.2, this.ear.hear(x, z, 9, 130) * (0.25 + force * 0.75), this.ear.pan);
    if (!s) return;
    s.input.frequency.value = 1200 + force * 5200;
    // A bump is one short knock, a crash is metal, and a hard one also breaks glass.
    if (force < 0.3 || !this.g.samples.once(force > 0.6 ? 'crash_glass' : 'crash', s.input, 0.92 + Math.random() * 0.16, 0.5 + force * 1.7)) {
      this.tone(s, { f: 130 - force * 40, to: 38, len: 0.22, vol: 0.9 }); this.hiss(s, 0.14, 0.75, 0, 0.8);
    }
  }

  thud(x: number, z: number): void {
    const s = this.strip('sfx', 0.4, this.ear.hear(x, z, 6, 60) * 0.7, this.ear.pan);
    if (!s) return;
    s.input.frequency.value = 700;
    this.tone(s, { f: 95, to: 45, len: 0.2, vol: 0.9 }); this.hiss(s, 0.16, 0.5);
  }

  footstep(x: number, z: number, surface: string, run: boolean): void {
    const now = this.g.ctx.currentTime;
    if (now - this.lastStep < 0.12) return;
    this.lastStep = now;
    const s = this.strip('sfx', 0.6, this.ear.hear(x, z, 5, 26) * (run ? 0.42 : 0.24) * (0.8 + Math.random() * 0.4), this.ear.pan);
    if (!s) return;
    if (surface === 'water') { s.input.type = 'bandpass'; s.input.frequency.value = 900; this.hiss(s, 0.2, 1); return; }
    this.g.samples.once(surface === 'dirt' || surface === 'field' ? 'step_dirt' : 'step_hard', s.input, (run ? 1.08 : 0.96) + Math.random() * 0.12);
  }

  /** A taped ball on a wooden bat, some houses away. */
  bat(x: number, z: number): void {
    const s = this.strip('sfx', 0.3, this.ear.hear(x, z, 8, 70) * 0.6, this.ear.pan);
    if (!s) return;
    s.input.frequency.value = 3600;
    this.hiss(s, 0.03, 0.9); this.tone(s, { f: 760, to: 310, len: 0.07, vol: 0.9, type: 'triangle' });
  }

  /** A donkey's hoof: a harder, shorter step. */
  hoof(x: number, z: number): void {
    const s = this.strip('sfx', 0.3, this.ear.hear(x, z, 6, 45) * 0.5, this.ear.pan);
    if (!s) return;
    s.input.type = 'bandpass'; s.input.frequency.value = 1300; s.input.Q.value = 0.8;
    this.g.samples.once('step_hard', s.input, 1.45 + Math.random() * 0.25, 0.2);
    this.tone(s, { f: 520 + Math.random() * 90, to: 260, len: 0.045, vol: 0.35 });
  }

  /** `id` decides which of the painted lorries have the musical horn. */
  horn(x: number, z: number, type: VehicleId, id: number): void {
    const big = type === 'truck' || type === 'bus', tune = big && id % 3 === 0;
    const s = this.strip('sfx', 2.5, this.ear.hear(x, z, 10, 170) * 0.6, this.ear.pan);
    if (!s) return;
    s.input.frequency.value = 1800 + 9000 * this.ear.gain;
    const { samples } = this.g;
    if (tune) TRUCK_TUNE.forEach((n, i) => { for (const f of [330, 332.5]) this.tone(s, { f: f * 2 ** (n / 12), len: i === 7 ? 0.42 : 0.16, at: i * 0.155, vol: 0.22, type: 'sawtooth', attack: 0.012 }); });
    else if (big) samples.once(id % 3 === 1 ? 'horn_truck' : 'horn_truck_short', s.input, type === 'bus' ? 1.1 : 0.95);
    else if (type === 'donkey_cart') samples.once('donkey', s.input, 0.92 + (id % 5) * 0.04);
    else if (type === 'rickshaw') samples.once('horn_rickshaw', s.input, 0.95 + (id % 5) * 0.03);
    else samples.once('horn_car', s.input, (HELD_HORN[type] ?? 1) * (0.97 + (id % 5) * 0.015), 0.42);
  }

  /** Near or far animals, bells and other sounds of the town: `nearness` 0 to 1. */
  around(name: SoundName, nearness: number, pan: number, vol: number): void {
    const s = this.strip('ambient', 2.4, vol * (0.25 + nearness * 0.75), pan);
    if (!s) return;
    s.input.frequency.value = 1100 + nearness * 9000;
    this.g.samples.once(name, s.input, 0.93 + Math.random() * 0.14);
  }

  door(): void { const s = this.strip('sfx', 0.8, 0.5, 0); if (s) this.g.samples.once('door', s.input); }

  firework(x: number, z: number): void {
    const s = this.strip('sfx', 2.6, Math.max(0.12, this.ear.hear(x, z, 60, 900)) * 0.8, this.ear.pan);
    if (!s) return;
    s.input.frequency.value = 3800;
    this.tone(s, { f: 700, to: 1900, len: 0.8, vol: 0.05 });
    this.tone(s, { f: 85, to: 32, len: 0.7, at: 0.95, vol: 1 }); this.hiss(s, 0.8, 0.6, 0.95, 0.5);
    for (let i = 0; i < 9; i++) this.hiss(s, 0.035, 0.32, 1.25 + Math.random() * 1.1, 2);
  }

  /** Two short bursts of an ordinary mobile phone. */
  ring(): void {
    const s = this.strip('ui', 1.3, 0.4, 0);
    if (!s) return;
    for (const at of [0, 0.5]) for (let i = 0; i < 6; i++) this.tone(s, { f: i % 2 ? 1175 : 1480, at: at + i * 0.055, len: 0.05, vol: 0.3, type: 'triangle' });
  }

  ui(id: UiSoundId): void {
    const s = this.strip('ui', 1.3, 0.5, 0);
    if (!s) return;
    const notes = (list: readonly number[], gap: number, len: number, vol: number, type: OscillatorType = 'triangle'): void => list.forEach((f, i) => this.tone(s, { f, at: i * gap, len, vol, type }));
    switch (id) {
      case 'move': return notes([720], 0, 0.045, 0.16);
      case 'select': return notes([587, 880], 0.055, 0.13, 0.3);
      case 'back': return notes([660, 440], 0.055, 0.11, 0.24);
      case 'error': return notes([208, 196], 0.1, 0.17, 0.4, 'square');
      case 'good': return notes([587, 740, 880, 1175], 0.09, 0.42, 0.28);
      case 'star': return notes([466, 370, 466], 0.1, 0.16, 0.3, 'square');
      case 'money': return notes([1568, 2093], 0.06, 0.24, 0.16);
      case 'bat': s.input.frequency.value = 3600; this.hiss(s, 0.03, 1); return this.tone(s, { f: 780, to: 320, len: 0.07, vol: 0.9, type: 'triangle' });
      case 'crowd': s.input.type = 'bandpass'; s.input.frequency.value = 1300; s.input.Q.value = 0.8; for (let i = 0; i < 5; i++) this.hiss(s, 0.5, 0.35, i * 0.11, 0.9 + i * 0.12); return;
      case 'bowled': this.hiss(s, 0.05, 0.8); return notes([420, 330, 260], 0.05, 0.12, 0.5);
      case 'splash': s.input.type = 'bandpass'; s.input.frequency.value = 900; this.hiss(s, 0.32, 0.9); return this.tone(s, { f: 420, to: 900, len: 0.12, at: 0.05, vol: 0.3 });
      case 'reel': return this.hiss(s, 0.02, 0.3, 0, 2);
      case 'breaker': this.hiss(s, 0.03, 0.9); return this.tone(s, { f: 190, to: 90, len: 0.09, vol: 0.9, type: 'square' });
      case 'trip': s.input.frequency.value = 2400; this.hiss(s, 0.4, 0.7); return this.tone(s, { f: 100, to: 50, len: 0.5, vol: 0.7, type: 'sawtooth' });
      case 'brush': s.input.type = 'bandpass'; s.input.frequency.value = 2600; return this.hiss(s, 0.09, 0.14);
      case 'whistle': return notes([2350, 2480, 2350], 0.09, 0.14, 0.2, 'sine');
      case 'bump': return this.tone(s, { f: 120, to: 48, len: 0.2, vol: 1 });
      case 'shutter': this.hiss(s, 0.025, 0.8, 0, 1.6); return this.hiss(s, 0.04, 0.6, 0.08, 1.2);
    }
  }
}
