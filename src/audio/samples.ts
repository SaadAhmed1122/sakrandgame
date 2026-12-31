import { assetUrl } from '../core/asset';
import table from '../data/sfx.json';

export type SoundName = keyof typeof table;
interface Entry { from: number; loop?: number; slots?: number }
const SOUNDS: Readonly<Record<SoundName, Entry>> = table;
/** Seconds of itself that a loop has before its start, and of lead-in between single steps. Same as LEAD and SLOT in scripts/audio/build_sfx.py. */
const LEAD = 0.2, SLOT = 0.5;

/** Recorded sounds. Each is loaded when it is first wanted; until then the caller stays silent. */
export class Samples {
  private readonly got = new Map<SoundName, AudioBuffer | null>();

  constructor(private readonly ctx: AudioContext) {}

  /** The sound, or null while it loads or when it could not be loaded. */
  get(name: SoundName): AudioBuffer | null {
    const hit = this.got.get(name);
    if (hit !== undefined) return hit;
    this.got.set(name, null);
    void this.load(name);
    return null;
  }

  /** An endless source, already running, or null while the sound loads. */
  loop(name: SoundName, to: AudioNode): AudioBufferSourceNode | null {
    const buffer = this.get(name), length = SOUNDS[name].loop;
    if (!buffer || !length) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer; src.loop = true; src.loopStart = LEAD; src.loopEnd = LEAD + length;
    src.connect(to);
    src.start(0, LEAD + Math.random() * length);
    return src;
  }

  /** Plays a sound once and returns its length in seconds, 0 when it is not ready. `most` cuts it off with a short fade. */
  once(name: SoundName, to: AudioNode, rate = 1, most = Infinity): number {
    const buffer = this.get(name);
    if (!buffer) return 0;
    const e = SOUNDS[name], src = this.ctx.createBufferSource(), t = this.ctx.currentTime;
    src.buffer = buffer; src.playbackRate.value = rate;
    const from = e.slots ? Math.floor(Math.random() * e.slots) * SLOT : e.loop ? LEAD : 0;
    const whole = e.slots ? SLOT : buffer.duration - from, seconds = Math.min(whole / rate, most);
    if (seconds < whole / rate) {
      const fade = this.ctx.createGain();
      fade.gain.setValueAtTime(1, t + seconds - 0.03); fade.gain.linearRampToValueAtTime(0, t + seconds);
      src.connect(fade).connect(to);
    } else src.connect(to);
    src.start(t, from, seconds * rate);
    return seconds;
  }

  private async load(name: SoundName): Promise<void> {
    try {
      const res = await fetch(assetUrl(`assets/sfx/${name}.mp3`));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.got.set(name, await this.ctx.decodeAudioData(await res.arrayBuffer()));
    } catch (err) {
      console.warn(`Sound "${name}" could not be loaded; the game continues without it`, err);
    }
  }
}
