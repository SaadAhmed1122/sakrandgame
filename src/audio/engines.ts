import type { SimView, VehicleId, VehicleView } from '../core/contracts';
import { TUNINGS } from '../engine/tunings';
import type { Graph, Listener } from './graph';

/** `idle` and `top` are firing frequencies in Hz; `thump` is how strongly single strokes are heard; `bright` is the filter opening. */
interface Family { idle: number; top: number; thump: number; bright: number; noise: number; vol: number }
const BIKE: Family = { idle: 24, top: 118, thump: 0.75, bright: 1500, noise: 0.1, vol: 0.5 };
const FAMILY: Readonly<Record<VehicleId, Family>> = {
  motorbike: BIKE, rickshaw: { idle: 20, top: 76, thump: 0.9, bright: 1250, noise: 0.16, vol: 0.55 }, van: { idle: 27, top: 128, thump: 0.25, bright: 850, noise: 0.14, vol: 0.42 },
  sedan: { idle: 27, top: 150, thump: 0.15, bright: 900, noise: 0.1, vol: 0.36 }, truck: { idle: 17, top: 74, thump: 0.55, bright: 620, noise: 0.3, vol: 0.72 }, tractor_trolley: { idle: 12, top: 46, thump: 0.95, bright: 720, noise: 0.25, vol: 0.74 },
  bus: { idle: 17, top: 80, thump: 0.45, bright: 600, noise: 0.28, vol: 0.66 }, police_pickup: { idle: 22, top: 118, thump: 0.3, bright: 820, noise: 0.18, vol: 0.5 }, ambulance: { idle: 24, top: 120, thump: 0.28, bright: 820, noise: 0.16, vol: 0.46 },
};
const RANGE = 75;

/** Engine speed as 0 at idle to 1 at the red line. */
export function revs(type: VehicleId, rpm: number): number {
  const { idleRpm, maxRpm } = TUNINGS[type];
  return Math.min(1, Math.max(0, (rpm - idleRpm) / (maxRpm - idleRpm)));
}

/** One running engine: a buzzy tone with a stroke-rate tremble, plus mechanical noise. Reused for whichever vehicle is near. */
class EngineVoice {
  vehicle = -1;
  private readonly tone: OscillatorNode; private readonly sub: OscillatorNode; private readonly stroke: OscillatorNode;
  private readonly tremble: GainNode; private readonly depth: GainNode; private readonly filter: BiquadFilterNode; private readonly hiss: GainNode; private readonly out: GainNode; private readonly pan: StereoPannerNode;
  private rpm = 0.2;

  constructor(private readonly g: Graph) {
    const { ctx } = g;
    this.tone = ctx.createOscillator(); this.tone.type = 'sawtooth';
    this.sub = ctx.createOscillator(); this.sub.type = 'square';
    this.stroke = ctx.createOscillator(); this.stroke.type = 'sine';
    this.tremble = ctx.createGain(); this.depth = ctx.createGain(); this.filter = ctx.createBiquadFilter(); this.hiss = ctx.createGain(); this.out = ctx.createGain(); this.pan = ctx.createStereoPanner();
    this.filter.type = 'lowpass'; this.filter.Q.value = 1.4; this.out.gain.value = 0; this.hiss.gain.value = 0;
    const low = ctx.createGain(); low.gain.value = 0.45;
    this.tone.connect(this.tremble); this.sub.connect(low).connect(this.tremble); g.loopNoise().connect(this.hiss).connect(this.tremble);
    this.stroke.connect(this.depth).connect(this.tremble.gain);
    this.tremble.connect(this.filter).connect(this.out).connect(this.pan).connect(g.buses.sfx);
    for (const o of [this.tone, this.sub, this.stroke]) o.start();
  }

  update(v: VehicleView, gain: number, pan: number, rpm: number | null, dt: number): void {
    const f = FAMILY[v.type], t = this.g.ctx.currentTime, speed = Math.abs(v.speed);
    // Without an engine speed from the simulation, run through four gears by road speed.
    const gear = Math.min(3, Math.floor(speed / 7)), guess = 0.14 + Math.min(0.8, ((speed - gear * 7) / 7) * 0.55 + gear * 0.1) * (speed > 0.4 ? 1 : 0);
    this.rpm += ((rpm ?? guess) - this.rpm) * Math.min(1, dt * 9);
    const hz = f.idle + (f.top - f.idle) * this.rpm, set = (p: AudioParam, x: number): void => { p.setTargetAtTime(x, t, 0.035); };
    set(this.tone.frequency, hz * 2); set(this.sub.frequency, hz); set(this.stroke.frequency, hz / 2);
    set(this.depth.gain, f.thump * (1 - this.rpm * 0.6)); set(this.tremble.gain, 1 - f.thump * 0.35);
    set(this.filter.frequency, f.bright * (0.45 + this.rpm * 1.5)); set(this.hiss.gain, f.noise * (0.5 + this.rpm));
    set(this.out.gain, gain * f.vol * (0.34 + this.rpm * 0.42)); set(this.pan.pan, pan);
  }

  silence(): void { if (this.vehicle === -1) return; this.vehicle = -1; this.out.gain.setTargetAtTime(0, this.g.ctx.currentTime, 0.08); }
}

/** Engines, tyre squeal, held horn and siren: everything that sounds for as long as it lasts. */
export class VehicleSounds {
  private readonly voices: EngineVoice[];
  private readonly nearest: { v: VehicleView; d: number }[] = [];
  private readonly skid: GainNode; private readonly horn: GainNode; private readonly hornTone: OscillatorNode[];
  private readonly siren: GainNode; private readonly sirenPan: StereoPannerNode; private readonly sirenTone: OscillatorNode;
  private lastYaw = 0; private wail = 0; private quiet = true;

  constructor(private readonly g: Graph, private readonly ear: Listener, count: number) {
    const { ctx } = g;
    this.voices = Array.from({ length: count }, () => new EngineVoice(g));
    this.skid = ctx.createGain(); this.skid.gain.value = 0;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 1150; band.Q.value = 5;
    g.loopNoise().connect(band).connect(this.skid).connect(g.buses.sfx);
    this.horn = ctx.createGain(); this.horn.gain.value = 0;
    const soft = ctx.createBiquadFilter(); soft.frequency.value = 2400;
    soft.connect(this.horn).connect(g.buses.sfx);
    this.hornTone = [400, 500].map((f) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(soft); o.start(); return o; });
    this.siren = ctx.createGain(); this.siren.gain.value = 0; this.sirenPan = ctx.createStereoPanner();
    this.sirenTone = ctx.createOscillator(); this.sirenTone.type = 'triangle'; this.sirenTone.start();
    this.sirenTone.connect(this.siren).connect(this.sirenPan).connect(g.buses.sfx);
  }

  update(view: SimView | null, dt: number): void {
    if (!view) { this.mute(); return; }
    this.quiet = false;
    this.pick(view);
    const mine = view.player.vehicleId;
    for (const voice of this.voices) if (!this.nearest.some((n) => n.v.id === voice.vehicle)) voice.silence();
    for (const n of this.nearest) {
      const voice = this.voices.find((x) => x.vehicle === n.v.id) ?? this.voices.find((x) => x.vehicle === -1);
      if (!voice) continue;
      voice.vehicle = n.v.id;
      const own = n.v.id === mine, p = n.v.pose, gain = own ? 0.8 : this.ear.hear(p.x, p.z, 7, RANGE) * 0.8;
      voice.update(n.v, gain, own ? 0 : this.ear.pan, own && view.hud.vehicle ? revs(n.v.type, view.hud.vehicle.rpm) : null, dt);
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
    this.skid.gain.setTargetAtTime(Math.min(0.5, slide * 0.45), t, 0.05);
    const hold = Boolean(v?.horn) && v!.type !== 'truck' && v!.type !== 'bus';
    if (hold) { const base = v!.type === 'motorbike' ? 520 : v!.type === 'rickshaw' ? 430 : 400; this.hornTone[0]!.frequency.value = base; this.hornTone[1]!.frequency.value = base * 1.26; }
    this.horn.gain.setTargetAtTime(hold ? 0.13 : 0, t, 0.012);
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
    for (const v of this.voices) v.silence();
    for (const g of [this.skid, this.horn, this.siren]) g.gain.setTargetAtTime(0, this.g.ctx.currentTime, 0.05);
  }
}
