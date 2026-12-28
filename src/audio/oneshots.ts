import type { VehicleId } from '../core/contracts';
import type { UiSoundId } from '../ui/core/sound';
import type { BusName, Graph, Listener, Strip } from './graph';

interface Tone { f: number; to?: number; at?: number; len: number; type?: OscillatorType; vol: number; attack?: number }

const HORN: Readonly<Record<VehicleId, readonly number[]>> = {
  motorbike: [520, 655], rickshaw: [430, 545], van: [392, 494], sedan: [415, 523], truck: [220, 277, 330], tractor_trolley: [262, 330], bus: [196, 247, 294], police_pickup: [370, 466], ambulance: [440, 554],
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
    const force = Math.min(1, impulse / 11), s = this.strip('sfx', 0.9, this.ear.hear(x, z, 9, 130) * (0.25 + force * 0.75), this.ear.pan);
    if (!s) return;
    s.input.frequency.value = 1200 + force * 5200;
    this.tone(s, { f: 130 - force * 40, to: 38, len: 0.22 + force * 0.2, vol: 0.9 });
    this.hiss(s, 0.12 + force * 0.34, 0.75, 0, 0.8);
    if (force > 0.35) for (const [i, f] of [617, 1103, 1789].entries()) this.tone(s, { f: f * (0.92 + Math.random() * 0.16), len: 0.35 + i * 0.1, vol: 0.1, type: 'triangle', at: 0.01 });
    if (force > 0.6) this.hiss(s, 0.6, 0.22, 0.07, 1.7);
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
    const s = this.strip('sfx', 0.25, this.ear.hear(x, z, 5, 26) * (run ? 0.3 : 0.17), this.ear.pan);
    if (!s) return;
    const soft = surface === 'dirt' || surface === 'field', wet = surface === 'water';
    s.input.type = 'bandpass'; s.input.frequency.value = (wet ? 900 : soft ? 480 : surface === 'brick' ? 1500 : 1150) * (0.88 + Math.random() * 0.24); s.input.Q.value = soft ? 0.6 : 1.1;
    this.hiss(s, wet ? 0.2 : soft ? 0.11 : 0.055, 1);
    this.tone(s, { f: soft ? 105 : 165, to: 60, len: 0.05, vol: 0.55 });
  }

  horn(x: number, z: number, type: VehicleId, musical: boolean): void {
    const tune = musical && (type === 'truck' || type === 'bus'), len = tune ? 1.6 : 0.42;
    const s = this.strip('sfx', len, this.ear.hear(x, z, 10, 170) * 0.34, this.ear.pan);
    if (!s) return;
    s.input.frequency.value = 2600;
    const notes = HORN[type];
    if (!tune) { for (const f of notes) this.tone(s, { f, len, vol: 0.4, type: 'sawtooth', attack: 0.015 }); return; }
    TRUCK_TUNE.forEach((n, i) => { for (const f of [330, 332.5]) this.tone(s, { f: f * 2 ** (n / 12), len: i === 7 ? 0.42 : 0.16, at: i * 0.155, vol: 0.4, type: 'sawtooth', attack: 0.012 }); });
  }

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
