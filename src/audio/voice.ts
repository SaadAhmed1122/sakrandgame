import { assetUrl } from '../core/asset';
import type { Settings } from '../core/contracts';
import { hasVoice } from '../data/voices';
import type { Graph, Listener } from './graph';
import { loudness, Mouth } from './loudness';

const KEEP = 24;
/** Highest frequency in Hz that is still heard from `d` metres away. */
const clarity = (d: number): number => 1200 + 13000 * Math.exp(-Math.max(0, d - 3) / 9);

/** Plays recorded speech: one conversation voice at a time, plus shouts from the street. */
export class Voices {
  private readonly clips = new Map<string, Promise<AudioBuffer | null>>();
  private current: { src: AudioBufferSourceNode; gain: GainNode; ends: number } | null = null;
  private murmur: { src: AudioBufferSourceNode; air: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode; x: number; z: number } | null = null;
  private murmurTurn = 0;
  private turn = 0; private held = false;
  private readonly phoneIn: BiquadFilterNode;
  private readonly curves = new WeakMap<AudioBuffer, Float32Array>();
  /** Lips of the person who speaks to the player, and of the one overheard in the street. */
  readonly mouth = new Mouth(); readonly streetMouth = new Mouth();

  constructor(private readonly g: Graph, private readonly ear: Listener, private readonly settings: () => Readonly<Settings>) {
    // A telephone carries only the middle of the voice.
    const low = g.ctx.createBiquadFilter(), high = g.ctx.createBiquadFilter(), lift = g.ctx.createGain();
    high.type = 'highpass'; high.frequency.value = 420; low.type = 'lowpass'; low.frequency.value = 3000; lift.gain.value = 1.5;
    high.connect(low).connect(lift).connect(g.buses.voice);
    this.phoneIn = high;
  }

  get speaking(): boolean { return this.current !== null; }

  /** Starts a line. `onEnd` runs only when it was heard to the end. */
  say(id: string, phone: boolean, onEnd: () => void): void {
    this.stop();
    const mine = ++this.turn;
    void this.clip(id).then((buffer) => {
      if (!buffer || mine !== this.turn) return;
      const src = this.g.ctx.createBufferSource(), gain = this.g.ctx.createGain();
      src.buffer = buffer; src.playbackRate.value = this.held ? 0 : 1;
      src.connect(gain).connect(phone ? this.phoneIn : this.g.buses.voice);
      if (!phone) gain.connect(this.g.echo);
      src.onended = () => { if (mine !== this.turn) return; this.current = null; this.mouth.stop(); onEnd(); };
      src.start(); this.mouth.start(this.curve(buffer));
      this.current = { src, gain, ends: 0 };
    });
  }

  prepare(id: string | null): void { if (id) void this.clip(id); }

  stop(): void {
    this.turn++; this.mouth.stop();
    const c = this.current;
    this.current = null;
    if (!c) return;
    const t = this.g.ctx.currentTime;
    c.gain.gain.setTargetAtTime(0, t, 0.02);
    c.src.stop(t + 0.12);
  }

  /** The game is paused: the sentence waits and goes on afterwards. */
  hold(on: boolean): void {
    if (on === this.held) return;
    this.held = on;
    if (this.current) this.current.src.playbackRate.value = on ? 0 : 1;
    if (this.murmur) this.murmur.src.playbackRate.value = on ? 0 : 1;
  }

  /** Other people's conversation, from where they stand. Null ends it. */
  overhear(e: { voice: string; next: string | null; x: number; z: number } | null): void {
    const mine = ++this.murmurTurn, old = this.murmur, { ctx } = this.g;
    this.murmur = null; this.streetMouth.stop();
    if (old) { old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04); old.src.stop(ctx.currentTime + 0.25); }
    if (!e) return;
    this.prepare(e.next);
    void this.clip(e.voice).then((buffer) => {
      if (!buffer || mine !== this.murmurTurn) return;
      const src = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      src.buffer = buffer; src.playbackRate.value = this.held ? 0 : 1; gain.gain.value = 0;
      const air = this.air(8);
      src.connect(air).connect(gain).connect(pan).connect(this.g.buses.voice); pan.connect(this.g.echo);
      const m = this.murmur = { src, air, gain, pan, x: e.x, z: e.z };
      src.onended = () => { if (this.murmur === m) { this.murmur = null; this.streetMouth.stop(); } };
      this.follow(0); src.start(); this.streetMouth.start(this.curve(buffer));
    });
  }

  /** Call every frame: the talk gets quieter as the player walks away. */
  follow(dt: number): void {
    if (!this.held) { this.mouth.advance(dt); this.streetMouth.advance(dt); }
    const m = this.murmur, t = this.g.ctx.currentTime;
    if (!m) return;
    this.ear.hear(m.x, m.z, 8, 36);
    m.gain.gain.setTargetAtTime(Math.min(1, this.ear.gain * 1.4), t, 0.03); m.pan.pan.setTargetAtTime(this.ear.pan, t, 0.05);
    m.air.frequency.setTargetAtTime(clarity(Math.hypot(m.x - this.ear.x, m.z - this.ear.z)), t, 0.1);
  }

  shout(id: string, x: number, z: number): void {
    void this.clip(id).then((buffer) => {
      if (!buffer || this.ear.hear(x, z, 5, 70) <= 0.02) return;
      const { ctx } = this.g, src = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      src.buffer = buffer; gain.gain.value = Math.min(1, this.ear.gain * 1.3); pan.pan.value = this.ear.pan;
      src.connect(this.air(Math.hypot(x - this.ear.x, z - this.ear.z))).connect(gain).connect(pan).connect(this.g.buses.voice); pan.connect(this.g.echo);
      src.start();
    });
  }

  private curve(b: AudioBuffer): Float32Array {
    let c = this.curves.get(b);
    if (!c) this.curves.set(b, (c = loudness(b.getChannelData(0), b.sampleRate)));
    return c;
  }

  /** Distance takes the sharp consonants away before it takes the voice. */
  private air(d: number): BiquadFilterNode {
    const f = this.g.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = clarity(d);
    return f;
  }

  private clip(id: string): Promise<AudioBuffer | null> {
    const chosen = this.settings().voiceLang;
    // Street talk by Sindhi readers exists only in Sindhi; a line without a Sindhi recording is spoken in Urdu.
    const lang = chosen === 'off' || hasVoice(id, chosen) ? chosen : chosen === 'sd' ? 'ur' : 'sd';
    if (lang === 'off' || !hasVoice(id, lang)) return Promise.resolve(null);
    const url = `assets/voice/${lang}/${id}.mp3`;
    let c = this.clips.get(url);
    if (!c) {
      c = this.fetch(url);
      this.clips.set(url, c);
      if (this.clips.size > KEEP) this.clips.delete(this.clips.keys().next().value!);
    }
    return c;
  }

  private async fetch(url: string): Promise<AudioBuffer | null> {
    try {
      const res = await fetch(assetUrl(url));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await this.g.ctx.decodeAudioData(await res.arrayBuffer());
    } catch (err) {
      console.warn(`Voice "${url}" could not be loaded; the subtitle remains`, err);
      this.clips.delete(url);
      return null;
    }
  }
}
