import type { BusName, Graph } from './graph';
import type { Instruments } from './instruments';
import { FORM, ornament, parsePhrase, pitch, type Note, type Section, type Song } from './songs';

const AHEAD = 0.32; // seconds of music scheduled in advance

/** Plays one station: song after song, each with its own form, for as long as it is switched on. */
export class SongPlayer {
  private readonly out: GainNode;
  private readonly low: BiquadFilterNode;
  private song: Song; private index: number;
  private part = 0; private cycle = 0; private step = 0; private at = 0; private on = false;
  private notes: readonly Note[] = []; private lastFreq = 0; private readonly bass: Note[] = [];
  private beats: string[] = []; private claps: string[] = [];
  private readonly parsed = new Map<string, Note[]>();

  /** `small`: through a car speaker instead of full range. */
  constructor(private readonly g: Graph, private readonly inst: Instruments, private readonly songs: readonly Song[], bus: BusName, small: boolean) {
    this.out = g.ctx.createGain(); this.out.gain.value = 0;
    this.low = g.ctx.createBiquadFilter();
    this.low.type = 'highpass'; this.low.frequency.value = small ? 150 : 40;
    const top = g.ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = small ? 6200 : 11000;
    this.out.connect(this.low).connect(top).connect(g.buses[bus]);
    // A short slap of echo puts the band in a courtyard. One delay line, no convolution.
    const echo = g.ctx.createDelay(0.5), back = g.ctx.createGain(); echo.delayTime.value = 0.17; back.gain.value = 0.2;
    top.connect(echo).connect(back).connect(g.buses[bus]); back.connect(echo);
    this.index = Math.floor(Math.random() * songs.length);
    this.song = songs[this.index]!;
  }

  /** Fade in or out. Coming back in resumes the programme somewhere in the song, as a radio would. */
  play(on: boolean, level = 1): void {
    const t = this.g.ctx.currentTime;
    if (on && !this.on) { this.at = t + 0.08; this.step = 0; this.prepare(); }
    if (on !== this.on || on) this.out.gain.setTargetAtTime(on ? level * 0.5 : 0, t, on ? 0.25 : 0.12);
    this.on = on;
  }

  update(): void {
    if (!this.on) return;
    const now = this.g.ctx.currentTime;
    if (this.at < now - 0.5) this.at = now + 0.05; // after a suspended tab
    while (this.at < now + AHEAD) this.advance();
  }

  private get section(): Section { return FORM[this.part]!.section; }
  private phrases(): readonly string[] { return this.section === 'antara' ? this.song.antara : this.section === 'solo' ? this.song.solo : this.song.sthayi; }
  private cycles(): number { return this.section === 'intro' || this.section === 'tihai' ? 2 : this.section === 'rest' ? 1 : this.phrases().length * (this.section === 'solo' ? 2 : 1); }

  private parse(text: string): Note[] {
    let n = this.parsed.get(text);
    if (!n) this.parsed.set(text, (n = parsePhrase(text)));
    return n;
  }

  /** Work out what this rhythm cycle plays. */
  private prepare(): void {
    const { song } = this, phrases = this.phrases(), lastCycle = this.cycle === this.cycles() - 1;
    if (this.section === 'intro' || this.section === 'rest') this.notes = [];
    else if (this.section === 'tihai') this.notes = this.tihai();
    else this.notes = ornament(this.parse(phrases[this.cycle % phrases.length]!), FORM[this.part]!.busy, Math.random);
    const grooves = song.groove;
    const groove = this.section === 'rest' ? '' : lastCycle && this.section !== 'intro' ? song.fill : grooves[this.cycle % grooves.length]!;
    this.beats = groove ? groove.split(' ') : [];
    this.claps = song.clap?.split(' ') ?? [];
    this.bass.length = 0;
    this.bass.push(...this.parse(song.bass));
  }
  /** One line of the refrain, then its last three notes three times, so that the final one lands on a strong beat. */
  private tihai(): Note[] {
    if (this.cycle === 0) return this.parse(this.song.sthayi[0]!);
    const gap = this.song.steps === 16 ? 5 : 3, out: Note[] = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) out.push({ step: r * gap + i, length: r === 2 && i === 2 ? this.song.steps - 2 * gap - 2 : 1, degree: 3 - i, octave: 0, slide: false, grace: false });
    return out;
  }

  private advance(): void {
    const { song } = this, len = 60 / song.bpm / 2, swing = this.step % 2 ? song.swing * len : 0, t = this.at + swing;
    this.rhythm(t);
    this.harmony(t, len);
    for (const n of this.notes) if (Math.floor(n.step) === this.step) this.melody(n, t + (n.step % 1) * len, len);
    this.at += len;
    if (++this.step < song.steps) return;
    this.step = 0;
    if (++this.cycle >= this.cycles()) { this.cycle = 0; if (++this.part >= FORM.length) this.nextSong(); }
    this.prepare();
  }

  get title(): string { return this.song.name; }
  skip(): void { this.nextSong(); this.cycle = this.step = 0; this.prepare(); }

  private nextSong(): void { this.part = 0; this.index = (this.index + 1) % this.songs.length; this.song = this.songs[this.index]!; }

  private rhythm(t: number): void {
    const { song, step } = this, hit = this.beats[step], quiet = 1 - song.soft, accent = step === 0 ? 1.15 : 1;
    if (hit && hit !== '.') this.inst.drumHit(this.out, t + Math.random() * 0.006, hit, 0.62 * quiet * accent * (0.88 + Math.random() * 0.2));
    if (this.section === 'intro' || this.section === 'rest') return;
    if (this.claps[step] === 'x') this.inst.drumHit(this.out, t, 'x', 0.4);
    if (song.clap && step % 2) this.inst.shaker(this.out, t, 0.28);
  }

  private harmony(t: number, len: number): void {
    const { song, step } = this;
    if (this.section !== 'rest' && step % (song.steps / 2) === 0) song.drone.forEach((d, i) => this.inst.pluck(this.out, t + i * len * 1.5, pitch(song, d, d === 1 ? 0 : -1), 0.17));
    if (this.section === 'intro' && this.cycle === 0) return;
    if (this.section !== 'rest') for (const n of this.bass) if (n.step === step) this.inst.bass(this.out, t, len * Math.max(1.6, n.length), pitch(song, n.degree, n.octave - 1), 0.3 * (1 - song.soft * 0.4));
  }

  private melody(n: Note, t: number, len: number): void {
    const { song } = this, freq = pitch(song, n.degree, n.octave + 1), from = n.slide && this.lastFreq ? this.lastFreq : undefined;
    const swap = this.section === 'antara' || this.section === 'solo', voice = swap ? song.second : song.lead, vol = 0.9 + Math.random() * 0.15;
    if (n.grace) this.voice(voice, t, 0.06, pitch(song, n.degree === 7 ? 1 : n.degree + 1, n.octave + (n.degree === 7 ? 2 : 1)), vol * 0.6);
    this.voice(voice, t + (n.grace ? 0.06 : 0), n.length * len * 0.94, freq, vol, from);
    // The other instrument doubles the refrain an octave lower, on the longer notes only.
    if (this.section === 'sthayi' && n.length >= 2) this.voice(song.lead === 'pluck' ? 'reed' : 'pluck', t, n.length * len * 0.9, freq / 2, vol * 0.4);
    this.lastFreq = freq;
  }

  private voice(kind: 'pluck' | 'reed', t: number, len: number, freq: number, vol: number, from?: number): void {
    if (kind === 'pluck') this.inst.pluck(this.out, t, freq, vol * 0.42, from); else this.inst.reed(this.out, t, len, freq, vol * 0.085, from);
  }
}
