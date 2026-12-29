import { Samples } from './samples';
import type { Settings } from '../core/contracts';

export type BusName = 'sfx' | 'ambient' | 'music' | 'radio' | 'ui' | 'voice' | 'footsteps' | 'comms';

/** One reusable output strip: filter, volume and left-right position. Only the sound sources themselves are created per note. */
export interface Strip { readonly input: BiquadFilterNode; readonly gain: GainNode; readonly pan: StereoPannerNode; freeAt: number; bus: BusName }

/** The mixer. Created on the first tap or key, because browsers do not allow sound before that. */
export class Graph {
  readonly ctx: AudioContext;
  readonly master: GainNode;
  readonly buses: Readonly<Record<BusName, GainNode>>;
  /** Extra gain in front of music and radio, lowered for speech and at prayer times. */
  readonly duck: GainNode;
  readonly noise: AudioBuffer;
  readonly samples: Samples;
  /** Echo of walls and roofs, for voices. What is sent in here comes back softly after the sound itself. */
  readonly echo: GainNode;
  private readonly strips: Strip[] = [];

  constructor(private readonly maxStrips: number) {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    const { ctx } = this;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14; limiter.ratio.value = 5; limiter.attack.value = 0.004; limiter.release.value = 0.2; limiter.knee.value = 10;
    this.master = ctx.createGain();
    this.master.connect(limiter).connect(ctx.destination);
    this.duck = ctx.createGain();
    this.duck.connect(this.master);
    const bus = (to: AudioNode): GainNode => { const g = ctx.createGain(); g.connect(to); return g; };
    this.buses = { sfx: bus(this.master), ambient: bus(this.master), ui: bus(this.master), voice: bus(this.master), footsteps: bus(this.master), comms: bus(this.master), music: bus(this.duck), radio: bus(this.duck) };
    this.noise = this.makeNoise();
    this.samples = new Samples(ctx);
    this.echo = ctx.createGain(); this.echo.gain.value = 0.05;
    const walls = ctx.createConvolver(); walls.buffer = this.makeWalls();
    this.echo.connect(walls).connect(this.buses.voice);
  }

  private makeNoise(): AudioBuffer {
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate), d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Blend the end into the start, so the loop has no click.
    const n = 2048;
    for (let i = 0; i < n; i++) { const t = i / n; d[d.length - n + i] = d[d.length - n + i]! * (1 - t) + d[i]! * t; }
    return buffer;
  }

  /** What a clap sounds like in a brick lane: a few early reflections, then a short tail that loses its high tones. */
  private makeWalls(): AudioBuffer {
    const { sampleRate } = this.ctx, n = Math.floor(sampleRate * 0.42), buffer = this.ctx.createBuffer(2, n, sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buffer.getChannelData(c);
      let soft = 0;
      for (let i = 0; i < n; i++) { const t = i / n; soft += (Math.random() * 2 - 1 - soft) * (0.55 - 0.45 * t); d[i] = soft * Math.exp(-6.5 * t) * 0.5; }
      for (const [ms, v] of [[11, 0.8], [19, 0.6], [31, 0.45], [47, 0.3]] as const) d[Math.floor(((ms + c * 2.3) / 1000) * sampleRate)]! += v;
    }
    return buffer;
  }

  volumes(s: Settings): void {
    const t = this.ctx.currentTime, set = (g: GainNode, v: number, lift = 1): void => { g.gain.setTargetAtTime(v * v * lift, t, 0.03); };
    set(this.master, s.master, 1.4); set(this.buses.sfx, s.sfx); set(this.buses.ui, s.sfx); set(this.buses.ambient, s.ambient, 2.2); set(this.buses.music, s.music); set(this.buses.radio, s.radio); set(this.buses.voice, s.voice, 1.25);
    set(this.buses.footsteps, s.sfx); set(this.buses.comms, s.voice, 1.25);
  }

  /** A free strip, or null when the budget is used up: a missing footstep is better than a stutter. */
  strip(bus: BusName, seconds: number): Strip | null {
    const now = this.ctx.currentTime;
    let s = this.strips.find((x) => x.freeAt <= now);
    if (!s) {
      if (this.strips.length >= this.maxStrips) return null;
      const input = this.ctx.createBiquadFilter(), gain = this.ctx.createGain(), pan = this.ctx.createStereoPanner();
      input.connect(gain).connect(pan).connect(this.buses[bus]);
      this.strips.push((s = { input, gain, pan, freeAt: 0, bus }));
    }
    if (s.bus !== bus) { s.pan.disconnect(); s.pan.connect(this.buses[bus]); s.bus = bus; }
    s.freeAt = now + seconds + 0.05;
    for (const p of [s.input.frequency, s.input.Q, s.input.gain, s.gain.gain, s.pan.pan]) p.cancelScheduledValues(now);
    s.input.type = 'lowpass'; s.input.frequency.value = 20000; s.input.Q.value = 0.7; s.input.gain.value = 0; s.gain.gain.value = 1; s.pan.pan.value = 0;
    return s;
  }

  loopNoise(): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true; src.loopStart = 0.1;
    src.start(0, Math.random() * 1.8);
    return src;
  }
}

/** Where the listener is, and how loud and how far left or right a point is. */
export class Listener {
  x = 0; z = 0; yaw = 0; gain = 0; pan = 0;

  /** Inverse-distance falloff from `near` metres, silent at `far`. */
  hear(x: number, z: number, near: number, far: number): number {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz);
    if (d >= far) { this.gain = 0; return 0; }
    // The right-hand side of the view is (-cos yaw, sin yaw).
    this.pan = d < 0.5 ? 0 : ((dx * -Math.cos(this.yaw) + dz * Math.sin(this.yaw)) / d) * Math.min(1, d / 6) * 0.8;
    this.gain = (near / Math.max(near, d)) * (1 - d / far);
    return this.gain;
  }
}
