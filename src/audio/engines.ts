import type { SimView, VehicleId, VehicleView } from '../core/contracts';
import { TUNINGS } from '../engine/tunings';
import { HELD_HORN } from './oneshots';
import type { Graph, Listener } from './graph';
import type { SoundName } from './samples';

/** Recordings of an engine at idle and under way, and how fast each is played from idle to the red line. */
interface Family { idle: SoundName; idleRate: readonly [number, number]; run?: SoundName; runRate?: readonly [number, number]; vol: number; /** Filter opening in Hz at idle; the red line opens it fully. */ dull: number }
const CAR: Family = { idle: 'car_idle', idleRate: [1, 1.9], run: 'car_run', runRate: [0.8, 1.7], vol: 0.5, dull: 2200 };
const FAMILY: Readonly<Record<VehicleId, Family | null>> = {
  motorbike: { idle: 'bike_idle', idleRate: [0.95, 1.9], run: 'bike_run', runRate: [0.95, 2.3], vol: 0.62, dull: 3200 },
  chingchi: { idle: 'bike_idle', idleRate: [0.85, 1.7], run: 'bike_run', runRate: [0.8, 1.9], vol: 0.7, dull: 3400 },
  rickshaw: { idle: 'rickshaw_idle', idleRate: [1, 1.7], run: 'rickshaw_run', runRate: [0.7, 1.45], vol: 0.66, dull: 3600 },
  van: { ...CAR, idleRate: [0.94, 1.8] }, sedan: { ...CAR, idleRate: [1.06, 2], vol: 0.42 }, loader: { ...CAR, idleRate: [1.12, 2.1], runRate: [0.9, 1.9], vol: 0.54 },
  hatchback: { ...CAR, idleRate: [1.1, 2.1], runRate: [0.9, 1.9], vol: 0.46 },
  truck: { idle: 'truck', idleRate: [1, 2.3], vol: 0.85, dull: 1500 }, bus: { idle: 'bus', idleRate: [1, 2.1], vol: 0.8, dull: 1500 },
  tractor_trolley: { idle: 'tractor', idleRate: [1, 2.2], vol: 0.9, dull: 2400 },
  police_pickup: { idle: 'truck', idleRate: [1.35, 2.7], vol: 0.55, dull: 2000 }, ambulance: { idle: 'truck', idleRate: [1.45, 2.8], vol: 0.5, dull: 1900 },
  donkey_cart: null,
};
/** Share of the engine range in which the running loop takes over. */
const BLEND_FROM = 0.1, BLEND_OVER = 0.32;
/** Metres after which only the deep part of an engine is left, and the speed of sound in m/s. */
const DULL_AFTER = 28, SOUND = 340;
/** Footfalls for each radian a wheel turns: a trot, two legs at a time, as the legs are drawn. */
const HOOVES = 1 / Math.PI;
const RANGE = 75;

/** Engine speed as 0 at idle to 1 at the red line. */
export function revs(type: VehicleId, rpm: number): number {
  const { idleRpm, maxRpm } = TUNINGS[type];
  return Math.min(1, Math.max(0, (rpm - idleRpm) / (maxRpm - idleRpm)));
}

/** One recording of an engine that is running. */
class EngineLoop {
  private src: AudioBufferSourceNode | null = null; private name: SoundName | null = null;
  private readonly gain: GainNode;

  constructor(private readonly g: Graph, to: AudioNode) { this.gain = g.ctx.createGain(); this.gain.gain.value = 0; this.gain.connect(to); }

  set(name: SoundName | null, rate: number, gain: number): void {
    const t = this.g.ctx.currentTime;
    if (name !== this.name) { this.src?.stop(); this.src?.disconnect(); this.src = null; this.name = name; }
    if (!name) return;
    this.src ??= this.g.samples.loop(name, this.gain);
    this.src?.playbackRate.setTargetAtTime(rate, t, 0.04); this.gain.gain.setTargetAtTime(gain, t, 0.05);
  }
}

/** One engine that is heard. Reused for whichever vehicle is near. */
class EngineVoice {
  vehicle = -1;
  private readonly idle: EngineLoop; private readonly run: EngineLoop;
  private readonly filter: BiquadFilterNode; private readonly out: GainNode; private readonly pan: StereoPannerNode;
  private rpm = 0.2; private far = -1; private hoof = 0; private rest = 0;

  constructor(private readonly g: Graph) {
    const { ctx } = g;
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.Q.value = 0.5;
    this.out = ctx.createGain(); this.out.gain.value = 0; this.pan = ctx.createStereoPanner();
    this.filter.connect(this.out).connect(this.pan).connect(g.buses.sfx);
    this.idle = new EngineLoop(g, this.filter); this.run = new EngineLoop(g, this.filter);
  }

  /** `d` is the distance in metres, 0 for the player's own. `step` is called when a hoof comes down. */
  update(v: VehicleView, gain: number, pan: number, rpm: number | null, d: number, dt: number, step: (v: VehicleView) => void): void {
    const f = FAMILY[v.type], t = this.g.ctx.currentTime, speed = Math.abs(v.speed), fresh = this.vehicle !== v.id;
    if (fresh) { this.vehicle = v.id; this.far = d; this.hoof = Math.floor(v.wheelSpin * HOOVES); this.rest = 0; }
    if (!f) {
      const at = Math.floor(v.wheelSpin * HOOVES);
      if (at !== this.hoof) { this.hoof = at; if (speed > 0.3) step(v); }
      this.out.gain.setTargetAtTime(0, t, 0.05);
      return;
    }
    // Without an engine speed from the simulation, run through four gears by road speed.
    const gear = Math.min(3, Math.floor(speed / 7)), guess = Math.min(0.85, ((speed - gear * 7) / 7) * 0.5 + gear * 0.12) * (speed > 0.4 ? 1 : 0);
    this.rpm += ((rpm ?? guess) - this.rpm) * Math.min(1, dt * 8);
    // An engine that comes nearer sounds higher.
    const shift = dt > 0 && d > 0 ? Math.max(0.9, Math.min(1.1, 1 - (d - this.far) / dt / SOUND)) : 1, r = this.rpm;
    this.far = d;
    const k = f.run ? Math.min(1, Math.max(0, (r - BLEND_FROM) / BLEND_OVER)) : 0, rate = (x: readonly [number, number]): number => (x[0] + (x[1] - x[0]) * r) * shift;
    this.idle.set(f.idle, rate(f.idleRate), Math.cos(k * 1.571)); this.run.set(f.run ?? null, f.runRate ? rate(f.runRate) : 1, Math.sin(k * 1.571));
    this.filter.frequency.setTargetAtTime(Math.max(260, (f.dull + (12000 - f.dull) * r) * Math.exp(-d / DULL_AFTER)), t, 0.06);
    this.out.gain.setTargetAtTime(gain * f.vol * (0.5 + r * 0.6), t, 0.05); this.pan.pan.setTargetAtTime(pan, t, 0.05);
  }

  /** The recordings stop after a moment, so that unused engines cost nothing. */
  silence(dt: number): void {
    if (this.vehicle !== -1) { this.vehicle = -1; this.rest = 0.5; this.out.gain.setTargetAtTime(0, this.g.ctx.currentTime, 0.08); }
    if (this.rest > 0 && (this.rest -= dt) <= 0) { this.idle.set(null, 1, 0); this.run.set(null, 1, 0); }
  }
}

/** Engines, tyre squeal, held horn and siren: everything that sounds for as long as it lasts. */
export class VehicleSounds {
  private readonly voices: EngineVoice[];
  private readonly nearest: { v: VehicleView; d: number }[] = [];
  private readonly skid: GainNode; private readonly horn: GainNode; private skidSrc: AudioBufferSourceNode | null = null; private hornSrc: AudioBufferSourceNode | null = null;
  private readonly siren: GainNode; private readonly sirenPan: StereoPannerNode; private readonly sirenTone: OscillatorNode;
  private lastYaw = 0; private wail = 0; private quiet = true;

  constructor(private readonly g: Graph, private readonly ear: Listener, count: number, private readonly hoof: (v: VehicleView) => void) {
    const { ctx } = g;
    this.voices = Array.from({ length: count }, () => new EngineVoice(g));
    this.skid = ctx.createGain(); this.skid.gain.value = 0;
    this.skid.connect(g.buses.sfx);
    this.horn = ctx.createGain(); this.horn.gain.value = 0;
    this.horn.connect(g.buses.sfx);
    this.siren = ctx.createGain(); this.siren.gain.value = 0; this.sirenPan = ctx.createStereoPanner();
    this.sirenTone = ctx.createOscillator(); this.sirenTone.type = 'triangle'; this.sirenTone.start();
    this.sirenTone.connect(this.siren).connect(this.sirenPan).connect(g.buses.sfx);
  }

  update(view: SimView | null, dt: number): void {
    if (!view) { this.mute(); return; }
    this.quiet = false;
    this.pick(view);
    const mine = view.player.vehicleId;
    for (const voice of this.voices) if (!this.nearest.some((n) => n.v.id === voice.vehicle)) voice.silence(dt);
    for (const n of this.nearest) {
      const voice = this.voices.find((x) => x.vehicle === n.v.id) ?? this.voices.find((x) => x.vehicle === -1);
      if (!voice) continue;
      const own = n.v.id === mine, p = n.v.pose, gain = own ? 0.8 : this.ear.hear(p.x, p.z, 7, RANGE) * 0.8;
      voice.update(n.v, gain, own ? 0 : this.ear.pan, own && view.hud.vehicle ? revs(n.v.type, view.hud.vehicle.rpm) : null, own ? 0 : n.d, dt, this.hoof);
    }
    this.player(view, dt);
    this.sirens(view, dt);
  }

  private pick(view: SimView): void {
    const { nearest, ear } = this;
    nearest.length = 0;
    for (const v of view.vehicles) {
      const own = v.id === view.player.vehicleId;
      if (!own && (v.parked || v.driver === null)) continue;
      const d = own ? -1 : Math.hypot(v.pose.x - ear.x, v.pose.z - ear.z);
      if (d > RANGE) continue;
      let i = nearest.length;
      while (i > 0 && nearest[i - 1]!.d > d) i--;
      if (i < this.voices.length) { nearest.splice(i, 0, { v, d }); if (nearest.length > this.voices.length) nearest.pop(); }
    }
  }

  private player(view: SimView, dt: number): void {
    const v = view.player.vehicleId === null ? undefined : view.vehicles.find((x) => x.id === view.player.vehicleId), t = this.g.ctx.currentTime;
    let slide = 0;
    if (v && dt > 0) {
      let turn = v.pose.yaw - this.lastYaw;
      if (turn > Math.PI) turn -= Math.PI * 2; else if (turn < -Math.PI) turn += Math.PI * 2;
      this.lastYaw = v.pose.yaw;
      const side = Math.abs(turn / dt) * Math.abs(v.speed);
      slide = Math.min(1, Math.max(0, (side - 7.5) / 9)) + (v.braking && Math.abs(v.speed) > 11 ? 0.45 : 0);
    }
    if (slide > 0) this.skidSrc ??= this.g.samples.loop('skid', this.skid);
    this.skid.gain.setTargetAtTime(Math.min(0.8, slide * 0.7), t, 0.05);
    const rate = v ? HELD_HORN[v.type] : undefined, hold = Boolean(v?.horn) && rate !== undefined;
    if (hold) { this.hornSrc ??= this.g.samples.loop('horn_car', this.horn); if (this.hornSrc && rate) this.hornSrc.playbackRate.value = rate; }
    this.horn.gain.setTargetAtTime(hold ? 0.55 : 0, t, 0.012);
  }

  private sirens(view: SimView, dt: number): void {
    let loud = 0, pan = 0, medical = false;
    for (const v of view.vehicles) {
      if (!v.beacon) continue;
      const gain = this.ear.hear(v.pose.x, v.pose.z, 14, 230);
      if (gain > loud) { loud = gain; pan = this.ear.pan; medical = v.type === 'ambulance'; }
    }
    const t = this.g.ctx.currentTime;
    this.siren.gain.setTargetAtTime(loud * 0.16, t, 0.1);
    if (loud <= 0) return;
    this.wail = (this.wail + dt * (medical ? 0.9 : 0.32)) % 1;
    const f = medical ? (this.wail < 0.5 ? 760 : 960) : 560 + 620 * Math.sin(this.wail * Math.PI) ** 1.4;
    this.sirenTone.frequency.setTargetAtTime(f, t, medical ? 0.012 : 0.03);
    this.sirenPan.pan.setTargetAtTime(pan, t, 0.05);
  }

  private mute(): void {
    if (this.quiet) return;
    this.quiet = true;
    for (const v of this.voices) v.silence(1);
    for (const g of [this.skid, this.horn, this.siren]) g.gain.setTargetAtTime(0, this.g.ctx.currentTime, 0.05);
  }
}
