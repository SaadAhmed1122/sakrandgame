import type { CityService, SimView } from '../core/contracts';
import { VEHICLES } from '../data/balance';
import type { Graph, Listener } from './graph';
import type { OneShots } from './oneshots';
import type { SoundName } from './samples';

type LayerId = 'wind' | 'rain' | 'bazaar' | 'street' | 'canal' | 'mill' | 'crickets' | 'sparrows';
interface Layer { name: LayerId; gain: GainNode; pan: StereoPannerNode; src: AudioBufferSourceNode | null; idle: number }
/** Seconds of silence after which a layer stops running. */
const REST = 4;
const BAZAARS = ['shahi_bazaar', 'sarafa_bazaar', 'bughio_market', 'khanzada_market', 'abrar_market', 'sabzi_mandi', 'fruit_market', 'cinema_chowk'] as const;
/** Minutes of the day at which the town grows quiet, with a soft drone instead of music. */
const PRAYER = [310, 790, 1010, 1122, 1210] as const;
const PRAYER_LENGTH = 9;

/** Single sounds that come from somewhere in the town: how often, in seconds, and how loud. */
const DOGS: readonly SoundName[] = ['dog1', 'dog2', 'dog3'], CROWS: readonly SoundName[] = ['crow1', 'crow2'], YARD: readonly SoundName[] = ['goat', 'goat', 'donkey'];

/** Slow background layers, updated a few times a second, plus animals and bells. */
export class Ambience {
  private readonly layers: Record<LayerId, Layer>;
  private readonly drone: GainNode;
  private readonly bazaars: { x: number; z: number }[];
  private readonly canals: { ax: number; az: number; bx: number; bz: number }[] = [];
  private readonly mill: { x: number; z: number };
  private wait = 0; private next = 4;
  /** 1 between the walls of a bazaar, 0 in the open. */
  enclosed = 0;
  /** True while music should step back. */
  prayer = false;

  constructor(private readonly g: Graph, private readonly ear: Listener, private readonly shots: OneShots, city: CityService) {
    const layer = (name: LayerId): Layer => {
      const gain = g.ctx.createGain(), pan = g.ctx.createStereoPanner();
      gain.gain.value = 0; gain.connect(pan).connect(g.buses.ambient);
      return { name, gain, pan, src: null, idle: 0 };
    };
    this.layers = { wind: layer('wind'), rain: layer('rain'), bazaar: layer('bazaar'), street: layer('street'), canal: layer('canal'), mill: layer('mill'), crickets: layer('crickets'), sparrows: layer('sparrows') };
    this.drone = this.makeDrone();
    this.bazaars = BAZAARS.map((id) => { const p = city.place(id); return { x: p.x, z: -p.y }; });
    const m = city.place('sugar_mill');
    this.mill = { x: m.x, z: -m.y };
    for (const c of city.json.canals) for (let i = 1; i < c.pts.length; i++) this.canals.push({ ax: c.pts[i - 1]![0], az: -c.pts[i - 1]![1], bx: c.pts[i]![0], bz: -c.pts[i]![1] });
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
    if (view && (this.next -= dt) <= 0) this.around(view);
    if (this.wait > 0) return;
    this.wait = 0.2;
    if (!view) { for (const l of Object.values(this.layers)) this.set(l, 0, 0); this.drone.gain.setTargetAtTime(0, this.g.ctx.currentTime, 0.3); this.prayer = false; return; }
    const { clock } = view, v = view.hud.vehicle, m = clock.minutes, inside = v && !VEHICLES[v.type].open ? 0.5 : 1, kmh = Math.abs(v?.kmh ?? 0);
    const w = clock.weatherBlend, dust = clock.weather === 'dust' ? w : 0, rain = clock.weather === 'rain' ? w : 0, day = 1 - clock.night, l = this.layers;
    // Calm air is silent: a steady hiss on foot sounds like a fault, not like weather.
    this.set(l.wind, (dust * 0.8 + rain * 0.15 + Math.min(0.45, (kmh / 120) ** 2)) * inside, 0);
    this.set(l.rain, rain * 0.42 * inside, 0);
    this.set(l.crickets, Math.max(0, clock.night - 0.3) * 0.12 * (1 - rain) * inside, 0.2);
    const open = m > 480 && m < 1380 ? (m > 1260 ? 0.5 : 1) : 0.06;
    const near = this.nearest(this.bazaars, 24, 170);
    this.enclosed = near;
    this.set(l.bazaar, near * open * 0.42 * inside * (1 - dust * 0.6), near > 0.5 ? 0 : this.pan);
    // Traffic somewhere in the town: loudest around the bazaars, gone in the fields.
    this.set(l.street, this.nearest(this.bazaars, 160, 1100) * (0.25 + open * 0.75) * 0.13 * inside, 0);
    this.set(l.sparrows, day * (m < 560 ? 0.12 : m > 1020 ? 0.1 : 0.04) * (1 - rain) * (1 - dust) * inside, -0.25);
    this.set(l.mill, this.ear.hear(this.mill.x, this.mill.z, 70, 620) * 0.45 * inside, this.ear.pan);
    this.set(l.canal, this.canalGain() * 0.3 * inside, this.ear.pan);
    this.prayer = PRAYER.some((p) => m >= p && m < p + PRAYER_LENGTH);
    this.drone.gain.setTargetAtTime(this.prayer ? 0.05 : 0, this.g.ctx.currentTime, 2.2);
  }

  private set(l: Layer, gain: number, pan: number): void {
    const t = this.g.ctx.currentTime;
    if (gain > 0.002) { l.idle = 0; l.src ??= this.g.samples.loop(l.name, l.gain); } else if (l.src && (l.idle += 0.2) > REST) { l.src.stop(); l.src.disconnect(); l.src = null; }
    l.gain.gain.setTargetAtTime(gain, t, 0.35);
    l.pan.pan.setTargetAtTime(pan * 0.7, t, 0.25);
  }

  private pan = 0;
  private nearest(points: readonly { x: number; z: number }[], near: number, far: number): number {
    let best = 0;
    for (const p of points) if (this.ear.hear(p.x, p.z, near, far) > best) { best = this.ear.gain; this.pan = this.ear.pan; }
    return best;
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

  /** One animal or bell from a random side. Dogs own the night, crows and goats the day, bicycle bells the bazaar. */
  private around(view: SimView): void {
    const { clock } = view, night = clock.night > 0.4, dice = Math.random(), pick = (list: readonly SoundName[]): SoundName => list[Math.floor(Math.random() * list.length)]!;
    this.next = (night ? 7 : 5) + Math.random() * 11;
    if (clock.weather === 'dust' || clock.weather === 'rain') return;
    const near = Math.random() ** 2, pan = Math.random() * 1.6 - 0.8;
    if (this.enclosed > 0.35 && !night) { if (dice < 0.6) this.shots.around('bell', near, pan, 0.16); return; }
    if (night) { if (dice < 0.75) this.shots.around(pick(DOGS), near * 0.7, pan, 0.3); return; }
    if (dice < 0.5) this.shots.around(pick(CROWS), near, pan, 0.2);
    else if (dice < 0.72) this.shots.around(pick(YARD), near * 0.8, pan, 0.2);
    else if (dice < 0.86) this.shots.around(pick(DOGS), near * 0.5, pan, 0.2);
  }
}
