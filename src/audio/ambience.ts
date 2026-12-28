import type { CityService, SimView } from '../core/contracts';
import type { Graph, Listener } from './graph';

type LayerId = 'wind' | 'rain' | 'crowd' | 'water' | 'mill' | 'crickets';
interface Layer { gain: GainNode; pan: StereoPannerNode }
const BAZAARS = ['shahi_bazaar', 'sarafa_bazaar', 'bughio_market', 'khanzada_market', 'abrar_market', 'sabzi_mandi', 'fruit_market', 'cinema_chowk'] as const;
/** Minutes of the day at which the town grows quiet, with a soft drone instead of music. */
const PRAYER = [310, 790, 1010, 1122, 1210] as const;
const PRAYER_LENGTH = 9;

/** Slow background layers, updated a few times a second, plus birds. */
export class Ambience {
  private readonly layers: Record<LayerId, Layer>;
  private readonly drone: GainNode;
  private readonly bazaars: { x: number; z: number }[];
  private readonly canals: { ax: number; az: number; bx: number; bz: number }[] = [];
  private readonly mill: { x: number; z: number };
  private wait = 0; private bird = 2;
  /** True while music should step back. */
  prayer = false;

  constructor(private readonly g: Graph, private readonly ear: Listener, city: CityService) {
    const filter = (type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode => { const b = g.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    this.layers = {
      wind: this.noiseLayer([filter('lowpass', 420), filter('highpass', 90)], 0.13, 180), rain: this.noiseLayer([filter('highpass', 1400), filter('lowpass', 8000)], 0, 0),
      crowd: this.crowd(filter), water: this.noiseLayer([filter('bandpass', 760, 0.8)], 0.7, 50), mill: this.hum(filter), crickets: this.crickets(filter),
    };
    this.drone = this.makeDrone();
    this.bazaars = BAZAARS.map((id) => { const p = city.place(id); return { x: p.x, z: -p.y }; });
    const m = city.place('sugar_mill');
    this.mill = { x: m.x, z: -m.y };
    for (const c of city.json.canals) for (let i = 1; i < c.pts.length; i++) this.canals.push({ ax: c.pts[i - 1]![0], az: -c.pts[i - 1]![1], bx: c.pts[i]![0], bz: -c.pts[i]![1] });
  }

  private output(): Layer {
    const gain = this.g.ctx.createGain(), pan = this.g.ctx.createStereoPanner();
    gain.gain.value = 0;
    gain.connect(pan).connect(this.g.buses.ambient);
    return { gain, pan };
  }

  /** Filtered noise whose tone drifts at `rate` Hz by `depth` Hz. */
  private noiseLayer(chain: BiquadFilterNode[], rate: number, depth: number): Layer {
    const out = this.output(), { ctx } = this.g;
    let node: AudioNode = this.g.loopNoise();
    for (const f of chain) node = node.connect(f);
    node.connect(out.gain);
    if (rate) { const lfo = ctx.createOscillator(), amount = ctx.createGain(); lfo.frequency.value = rate; amount.gain.value = depth; lfo.connect(amount).connect(chain[0]!.frequency); lfo.start(); }
    return out;
  }

  /** Bazaar murmur: three voice-like bands that swell at speech rhythm, never words. Their pitch stays put, because a sweep sounds like wind. */
  private crowd(filter: (t: BiquadFilterType, f: number, q?: number) => BiquadFilterNode): Layer {
    const out = this.output(), { ctx } = this.g, src = this.g.loopNoise();
    for (const [f, q, rate, level] of [[330, 5, 2.7, 1], [560, 6, 3.6, 0.8], [1150, 5, 4.3, 0.35]] as const) {
      const band = filter('bandpass', f, q), swell = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
      swell.gain.value = level; lfo.frequency.value = rate; depth.gain.value = level * 0.5;
      lfo.connect(depth).connect(swell.gain); lfo.start();
      src.connect(band).connect(swell).connect(out.gain);
    }
    return out;
  }

  private hum(filter: (t: BiquadFilterType, f: number, q?: number) => BiquadFilterNode): Layer {
    const out = this.output(), low = filter('lowpass', 260);
    for (const f of [49, 50.4, 98.6]) { const o = this.g.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(low); o.start(); }
    low.connect(out.gain);
    return out;
  }

  private crickets(filter: (t: BiquadFilterType, f: number, q?: number) => BiquadFilterNode): Layer {
    const out = this.output(), { ctx } = this.g, band = filter('bandpass', 4300, 3);
    for (const [f, trill, chirp] of [[4150, 31, 1.7], [4620, 27, 1.15]] as const) {
      const o = ctx.createOscillator(), a = ctx.createGain(), b = ctx.createGain(), fast = ctx.createOscillator(), slow = ctx.createOscillator(), fa = ctx.createGain(), sa = ctx.createGain();
      o.frequency.value = f; fast.frequency.value = trill; slow.type = 'square'; slow.frequency.value = chirp;
      a.gain.value = 0.5; fa.gain.value = 0.5; b.gain.value = 0.5; sa.gain.value = 0.5;
      fast.connect(fa).connect(a.gain); slow.connect(sa).connect(b.gain); o.connect(a).connect(b).connect(band);
      for (const x of [o, fast, slow]) x.start();
    }
    band.connect(out.gain);
    return out;
  }

  /** Root and fifth on soft sines. No melody and no voice. */
  private makeDrone(): GainNode {
    const gain = this.g.ctx.createGain();
    gain.gain.value = 0;
    for (const [f, v] of [[146.8, 0.5], [147.3, 0.4], [220.2, 0.32], [293.7, 0.16]] as const) { const o = this.g.ctx.createOscillator(), a = this.g.ctx.createGain(); o.frequency.value = f; a.gain.value = v; o.connect(a).connect(gain); o.start(); }
    gain.connect(this.g.buses.ambient);
    return gain;
  }

  update(view: SimView | null, dt: number): void {
    this.wait -= dt;
    if (view && (this.bird -= dt) <= 0) this.chirp(view);
    if (this.wait > 0) return;
    this.wait = 0.2;
    if (!view) { for (const l of Object.values(this.layers)) this.set(l, 0, 0); this.drone.gain.setTargetAtTime(0, this.g.ctx.currentTime, 0.3); this.prayer = false; return; }
    const { clock } = view, m = clock.minutes, inside = view.hud.vehicle && view.hud.vehicle.type !== 'motorbike' && view.hud.vehicle.type !== 'rickshaw' ? 0.5 : 1, kmh = Math.abs(view.hud.vehicle?.kmh ?? 0);
    const w = clock.weatherBlend, dust = clock.weather === 'dust' ? w : 0, rain = clock.weather === 'rain' ? w : 0;
    // Calm air is silent: a steady hiss on foot sounds like a fault, not like weather.
    this.set(this.layers.wind, (dust * 0.75 + rain * 0.15 + Math.min(0.4, (kmh / 130) ** 2)) * inside, 0);
    this.set(this.layers.rain, rain * 0.3 * inside, 0);
    this.set(this.layers.crickets, Math.max(0, clock.night - 0.3) * 0.055 * (1 - rain) * inside, 0.2);
    const open = m > 480 && m < 1380 ? (m > 1260 ? 0.5 : 1) : 0.06;
    this.nearest(this.bazaars, this.layers.crowd, 30, 170, open * 0.25 * inside * (1 - dust * 0.6));
    this.set(this.layers.mill, this.ear.hear(this.mill.x, this.mill.z, 70, 620) * 0.3 * inside, this.ear.pan);
    this.set(this.layers.water, this.canalGain() * 0.13 * inside, this.ear.pan);
    this.prayer = PRAYER.some((p) => m >= p && m < p + PRAYER_LENGTH);
    this.drone.gain.setTargetAtTime(this.prayer ? 0.05 : 0, this.g.ctx.currentTime, 2.2);
  }

  private set(l: Layer, gain: number, pan: number): void {
    const t = this.g.ctx.currentTime;
    l.gain.gain.setTargetAtTime(gain, t, 0.25);
    l.pan.pan.setTargetAtTime(pan * 0.7, t, 0.25);
  }

  private nearest(points: readonly { x: number; z: number }[], l: Layer, near: number, far: number, level: number): void {
    let best = 0, pan = 0;
    for (const p of points) if (this.ear.hear(p.x, p.z, near, far) > best) { best = this.ear.gain; pan = this.ear.pan; }
    this.set(l, best * level, best > 0.5 ? 0 : pan);
  }

  private canalGain(): number {
    let d2 = 60 * 60, x = 0, z = 0;
    for (const s of this.canals) {
      const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((this.ear.x - s.ax) * dx + (this.ear.z - s.az) * dz) / (dx * dx + dz * dz || 1)));
      const px = s.ax + dx * t, pz = s.az + dz * t, d = (px - this.ear.x) ** 2 + (pz - this.ear.z) ** 2;
      if (d < d2) { d2 = d; x = px; z = pz; }
    }
    return d2 < 3600 ? this.ear.hear(x, z, 9, 60) : 0;
  }

  private chirp(view: SimView): void {
    const m = view.clock.minutes, dawn = m > 330 && m < 540;
    this.bird = (dawn ? 0.7 : 2.4) + Math.random() * (dawn ? 2 : 6);
    if (view.clock.night > 0.4 || view.clock.weather === 'dust' || view.clock.weather === 'rain') return;
    const s = this.g.strip('ambient', 1.2);
    if (!s) return;
    s.gain.gain.value = 0.035 + Math.random() * 0.05; s.pan.pan.value = Math.random() * 1.6 - 0.8;
    const { ctx } = this.g, base = 2300 + Math.random() * 1700, notes = 2 + Math.floor(Math.random() * 4), up = Math.random() < 0.5;
    for (let i = 0; i < notes; i++) {
      const o = ctx.createOscillator(), a = ctx.createGain(), t = ctx.currentTime + i * 0.13;
      o.frequency.setValueAtTime(base * (up ? 1 : 1.3), t); o.frequency.exponentialRampToValueAtTime(base * (up ? 1.35 : 0.95), t + 0.08);
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(1, t + 0.012); a.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      o.connect(a).connect(s.input); o.start(t); o.stop(t + 0.12);
    }
  }
}
