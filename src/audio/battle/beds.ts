import type { BattleView, NoiseEvent, PlaneView } from '../../core/battle';
import type { ClockSnapshot } from '../../core/contracts';
import type { Graph } from '../graph';
import type { SoundName } from '../samples';
import { RATE, drawHum } from './synth';
import { hear, newHeard, type Ear, type Heard } from './space';

/** Seconds of silence after which a long sound stops running. */
const REST = 1.5;
const PLANE_REACH = 950, SOUND = 343;
/** Metres from the blue edge at which its hum begins. */
export const HUM_FROM = 70;

/** 0 far inside, louder towards the edge, loudest outside. */
export function humLevel(x: number, z: number, blue: { x: number; z: number; r: number }, outside: boolean): number {
  const inside = blue.r - Math.hypot(x - blue.x, z - blue.z);
  if (outside || inside <= 0) return 1;
  return inside >= HUM_FROM ? 0 : 0.75 * (1 - inside / HUM_FROM) ** 2;
}

/** A source that comes nearer sounds higher. Gentle: at most a semitone and a half. */
export const doppler = (metresPerSecond: number): number => Math.max(0.92, Math.min(1.09, 1 - metresPerSecond / SOUND));

/** One sound without an end. It costs nodes only while it can be heard. */
class Bed {
  private src: AudioBufferSourceNode | null = null; private tone: BiquadFilterNode | null = null; private gain: GainNode | null = null; private pan: StereoPannerNode | null = null;
  private idle = 0;
  constructor(private readonly g: Graph, private readonly bus: 'sfx' | 'ambient', private readonly begin: () => AudioBufferSourceNode | null) {}

  get running(): boolean { return this.src !== null; }

  set(level: number, pan: number, cutoff: number, rate: number, dt: number): void {
    if (level > 0.003) { this.idle = 0; if (!this.src) this.open(cutoff, pan); } else if (this.src && (this.idle += dt) > REST) { this.dispose(); return; }
    if (!this.src) return;
    const t = this.g.ctx.currentTime;
    this.gain!.gain.setTargetAtTime(level, t, 0.15); this.pan!.pan.setTargetAtTime(pan, t, 0.08);
    this.tone!.frequency.setTargetAtTime(cutoff, t, 0.12); this.src.playbackRate.setTargetAtTime(rate, t, 0.15);
  }

  private open(cutoff: number, side: number): void {
    const src = this.begin();
    if (!src) return;
    const { ctx } = this.g, tone = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
    tone.type = 'lowpass'; tone.frequency.value = cutoff; gain.gain.value = 0; pan.pan.value = side;
    src.connect(tone).connect(gain).connect(pan).connect(this.g.buses[this.bus]);
    this.src = src; this.tone = tone; this.gain = gain; this.pan = pan;
  }

  dispose(): void {
    if (!this.src) return;
    this.src.stop(); this.src.disconnect(); this.tone!.disconnect(); this.gain!.disconnect(); this.pan!.disconnect();
    this.src = null; this.tone = null; this.gain = null; this.pan = null; this.idle = 0;
  }
}

/** The long sounds: aeroplanes, the blue circle, the air on the way down, and the town without its people. */
export class Beds {
  private readonly planes: Bed[]; private readonly hum: Bed; private readonly air: Bed;
  private nature: { name: SoundName; bed: Bed } | null = null; private old: Bed | null = null;
  private readonly far = [-1, -1]; private readonly pitch = [1, 1];
  private readonly heard: Heard = newHeard();
  /** A plane that is only known from its noise. */
  private readonly told = { x: 0, y: 0, z: 0, left: 0 };
  private drone: AudioBuffer | null = null; private low: AudioBuffer | null = null;

  constructor(private readonly g: Graph) {
    const plane = (): Bed => new Bed(g, 'sfx', () => this.loop(this.propeller()));
    this.planes = [plane(), plane()];
    this.hum = new Bed(g, 'sfx', () => this.loop(this.edge()));
    this.air = new Bed(g, 'sfx', () => g.loopNoise());
  }

  private propeller(): AudioBuffer { return (this.drone ??= this.hold(drawHum([[74, 1], [148, 0.7], [222, 0.45], [296, 0.32], [370, 0.2], [518, 0.14], [77, 0.5], [151, 0.3]], 9, 0.3, 0.8))); }
  private edge(): AudioBuffer { return (this.low ??= this.hold(drawHum([[55, 1], [58, 0.8], [110, 0.5], [165, 0.35], [331, 0.12], [334, 0.12]], 1, 0.45, 0.8))); }
  /** Draws what is still missing, so that the first step towards the edge does not stutter. */
  warm(): void { if (!this.drone) this.propeller(); else if (!this.low) this.edge(); }

  get running(): number { let n = this.hum.running ? 1 : 0; if (this.air.running) n++; for (const p of this.planes) if (p.running) n++; if (this.nature?.bed.running) n++; if (this.old?.running) n++; return n; }

  hearPlane(e: NoiseEvent): void { this.told.x = e.x; this.told.y = e.y; this.told.z = e.z; this.told.left = 1.2; }

  update(dt: number, ear: Ear, view: BattleView, me: { x: number; z: number }, clock: ClockSnapshot): void {
    this.told.left -= dt;
    for (let i = 0; i < this.planes.length; i++) this.plane(i, view.planes[i], dt, ear, view.me.mode === 'plane');
    const edge = view.me.mode === 'ground' || view.me.mode === 'chute' ? humLevel(me.x, me.z, view.zone.blue, view.me.outside) : 0;
    this.hum.set(edge * 0.34, 0, 300 + edge * 900, view.me.outside ? 1.06 : 1, dt);
    const { mode } = view.me;
    this.air.set(mode === 'fall' ? 0.4 : mode === 'chute' ? 0.13 : 0, 0, mode === 'fall' ? 1500 : 700, 1, dt);
    this.town(clock, dt);
  }

  private plane(i: number, p: PlaneView | undefined, dt: number, ear: Ear, aboard: boolean): void {
    const at = p?.pose ?? (i === 0 && this.told.left > 0 ? this.told : null), bed = this.planes[i]!;
    if (!at) { this.far[i] = -1; bed.set(0, 0, 800, 1, dt); return; }
    const h = hear(this.heard, ear, at.x, at.y, at.z, PLANE_REACH, 0), before = this.far[i]!;
    if (before >= 0 && dt > 0) this.pitch[i]! += (doppler((h.metres - before) / dt) - this.pitch[i]!) * Math.min(1, dt * 3);
    this.far[i] = h.metres;
    if (aboard && i === 0) bed.set(0.3, 0, 900, 1, dt); else bed.set(Math.min(0.42, h.gain * 1.5), h.pan, Math.max(420, h.cutoff), this.pitch[i]!, dt);
  }

  /** Nobody lives in the town during a match: only weather, sparrows by day and crickets by night. */
  private town(c: ClockSnapshot, dt: number): void {
    const wild = c.weather === 'dust' || c.weather === 'rain' ? c.weatherBlend : 0;
    const name: SoundName = wild > 0.2 ? (c.weather === 'rain' ? 'rain' : 'wind') : c.night > 0.4 ? 'crickets' : 'sparrows';
    if (this.nature?.name !== name) {
      this.old?.dispose(); this.old = this.nature?.bed ?? null;
      this.nature = { name, bed: new Bed(this.g, 'ambient', () => this.natural(name)) };
    }
    this.nature.bed.set(name === 'rain' ? wild * 0.36 : name === 'wind' ? wild * 0.6 : name === 'crickets' ? 0.07 : 0.045, 0, 12000, 1, dt);
    this.old?.set(0, 0, 12000, 1, dt);
  }

  /** The recordings of the story. The library connects a loop itself, so it is taken off that wire again. */
  private natural(name: SoundName): AudioBufferSourceNode | null {
    const src = this.g.samples.loop(name, this.g.buses.ambient);
    src?.disconnect();
    return src;
  }

  private hold(d: Float32Array<ArrayBuffer>): AudioBuffer { const b = this.g.ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); return b; }
  private loop(b: AudioBuffer): AudioBufferSourceNode { const s = this.g.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; }

  /** The game waits: fade out, let go after a moment. */
  rest(dt: number): void {
    for (const p of this.planes) p.set(0, 0, 800, 1, dt);
    this.hum.set(0, 0, 300, 1, dt); this.air.set(0, 0, 700, 1, dt); this.nature?.bed.set(0, 0, 12000, 1, dt); this.old?.set(0, 0, 12000, 1, dt);
  }

  dispose(): void {
    for (const p of this.planes) p.dispose();
    this.hum.dispose(); this.air.dispose(); this.nature?.bed.dispose(); this.old?.dispose();
    this.nature = null; this.old = null; this.far.fill(-1); this.pitch.fill(1); this.told.left = 0;
  }
}
