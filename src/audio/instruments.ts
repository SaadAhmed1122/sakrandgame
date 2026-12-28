import type { Graph } from './graph';

type Drum = 'bass' | 'rim' | 'ring' | 'light' | 'dry' | 'clap' | 'shaker';
const HITS: Readonly<Record<string, readonly Drum[]>> = { D: ['bass', 'rim'], G: ['bass'], N: ['rim'], T: ['ring'], t: ['light'], k: ['dry'], x: ['clap'] };
const PLUCK_BASE = 110;

/** Instruments rendered once into buffers (plucked string, drums) or played by a pair of oscillators (reed, bass). */
export class Instruments {
  private readonly plucks: AudioBuffer[];
  private readonly drums: Record<Drum, AudioBuffer>;
  private readonly reedWave: PeriodicWave;

  constructor(private readonly g: Graph) {
    // One string buffer per octave: retuning by less than an octave keeps the tone natural.
    this.plucks = [1, 2, 4, 8].map((k) => this.string(PLUCK_BASE * k));
    this.drums = {
      bass: this.drum(0.5, (t) => Math.sin(2 * Math.PI * (68 * t + 5.5 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 8.5)),
      rim: this.drum(0.22, (t, n) => (Math.sin(2 * Math.PI * 415 * t) * 0.6 + Math.sin(2 * Math.PI * 690 * t) * 0.35) * Math.exp(-t * 26) + n * Math.exp(-t * 170) * 0.5),
      ring: this.drum(0.6, (t, n) => (Math.sin(2 * Math.PI * 370 * t) + Math.sin(2 * Math.PI * 740 * t) * 0.3) * Math.exp(-t * 8) * 0.6 + n * Math.exp(-t * 260) * 0.3),
      light: this.drum(0.09, (t, n) => (Math.sin(2 * Math.PI * 520 * t) * 0.4 + n * 0.45) * Math.exp(-t * 68)),
      dry: this.drum(0.07, (t, n) => (Math.sin(2 * Math.PI * 240 * t) * 0.5 + n * 0.4) * Math.exp(-t * 85)),
      clap: this.drum(0.2, (t, n) => n * (Math.exp(-t * 30) * 0.5 + Math.exp(-Math.abs(t - 0.011) * 260) + Math.exp(-Math.abs(t - 0.024) * 220)) * 0.55),
      shaker: this.drum(0.06, (t, n) => n * Math.exp(-t * 70) * 0.35),
    };
    const amps = [0, 1, 0.62, 0.5, 0.36, 0.3, 0.16, 0.18, 0.1, 0.09, 0.06, 0.05];
    this.reedWave = g.ctx.createPeriodicWave(new Float32Array(amps.length), new Float32Array(amps));
  }

  private drum(seconds: number, fn: (t: number, noise: number) => number): AudioBuffer {
    const rate = this.g.ctx.sampleRate, b = this.g.ctx.createBuffer(1, Math.ceil(seconds * rate), rate), d = b.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < d.length; i++) { smooth += (Math.random() * 2 - 1 - smooth) * 0.55; d[i] = fn(i / rate, smooth) * Math.min(1, (d.length - i) / 200); }
    return b;
  }

  /** Karplus-Strong: a burst of noise going round a delay the length of one wave, losing its highs on every lap. */
  private string(freq: number): AudioBuffer {
    const rate = this.g.ctx.sampleRate, seconds = Math.min(2.6, 420 / freq), b = this.g.ctx.createBuffer(1, Math.ceil(rate * seconds), rate), out = b.getChannelData(0);
    const period = rate / freq, n = Math.floor(period), frac = period - n, ring = new Float32Array(n + 1);
    let last = 0;
    for (let i = 0; i <= n; i++) { last += (Math.random() * 2 - 1 - last) * 0.62; ring[i] = last; }
    // Picking near the bridge removes some harmonics, which gives the tambooro-like bite.
    const pick = Math.max(1, Math.floor(n * 0.17)), copy = ring.slice();
    for (let i = 0; i <= n; i++) ring[i] = copy[i]! - copy[(i + pick) % (n + 1)]! * 0.75;
    const loss = 0.9975 - freq * 0.0000028;
    let p = 0, prev = 0;
    for (let i = 0; i < out.length; i++) {
      const a = ring[p]!, c = ring[(p + 1) % (n + 1)]!, v = a + (c - a) * (1 - frac);
      out[i] = v * Math.min(1, (out.length - i) / 900);
      ring[p] = (v * 0.58 + prev * 0.42) * loss;
      prev = v;
      p = (p + 1) % (n + 1);
    }
    return b;
  }

  private source(buffer: AudioBuffer, out: AudioNode, at: number, vol: number, rate = 1): AudioBufferSourceNode {
    const { ctx } = this.g, s = ctx.createBufferSource(), a = ctx.createGain();
    s.buffer = buffer; s.playbackRate.value = rate; a.gain.value = vol;
    s.connect(a).connect(out); s.start(at);
    return s;
  }

  pluck(out: AudioNode, at: number, freq: number, vol: number, slideFrom?: number): void {
    const i = Math.max(0, Math.min(this.plucks.length - 1, Math.round(Math.log2(freq / PLUCK_BASE)))), rate = freq / (PLUCK_BASE * 2 ** i);
    const s = this.source(this.plucks[i]!, out, at, vol, rate);
    if (slideFrom) { s.playbackRate.setValueAtTime(rate * (slideFrom / freq), at); s.playbackRate.exponentialRampToValueAtTime(rate, at + 0.09); }
  }

  drumHit(out: AudioNode, at: number, symbol: string, vol: number): void {
    for (const d of HITS[symbol] ?? []) this.source(this.drums[d], out, at, vol * (d === 'bass' ? 1 : d === 'light' || d === 'dry' ? 0.42 : 0.68), 0.985 + Math.random() * 0.03);
  }

  shaker(out: AudioNode, at: number, vol: number): void { this.source(this.drums.shaker, out, at, vol); }

  /** Two slightly mistuned free reeds, like the coupled stops of a harmonium. */
  reed(out: AudioNode, at: number, length: number, freq: number, vol: number, slideFrom?: number): void {
    const { ctx } = this.g, a = ctx.createGain(), end = at + length;
    a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(vol, at + 0.035); a.gain.setTargetAtTime(vol * 0.78, at + 0.05, 0.2); a.gain.setTargetAtTime(0, end, 0.035);
    a.connect(out);
    for (const k of [0.9985, 1.0022]) {
      const o = ctx.createOscillator();
      o.setPeriodicWave(this.reedWave);
      o.frequency.setValueAtTime((slideFrom ?? freq) * k, at);
      if (slideFrom) o.frequency.exponentialRampToValueAtTime(freq * k, at + 0.08);
      o.connect(a); o.start(at); o.stop(end + 0.2);
    }
  }

  bass(out: AudioNode, at: number, length: number, freq: number, vol: number): void {
    const { ctx } = this.g, o = ctx.createOscillator(), a = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(vol, at + 0.012); a.gain.exponentialRampToValueAtTime(vol * 0.3, at + length); a.gain.linearRampToValueAtTime(0, at + length + 0.04);
    o.connect(a).connect(out); o.start(at); o.stop(at + length + 0.06);
  }
}
