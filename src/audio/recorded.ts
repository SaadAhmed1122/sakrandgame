import type { BusName, Graph } from './graph';
import type { Track } from './tracks';

const PAUSE_AFTER = 1.2; // seconds of fade before the stream stops

/** Streams a playlist. The browser keeps only a few seconds of it in memory. */
export class RecordedPlayer {
  private readonly el = new Audio();
  private readonly out: GainNode;
  private list: readonly Track[] | null = null;
  private readonly places = new Map<readonly Track[], number>();
  private on = false; private quietSince = 0; private broken = 0;
  /** The song that can be heard now. */
  now: Track | null = null;

  constructor(private readonly g: Graph, bus: BusName) {
    this.out = g.ctx.createGain(); this.out.gain.value = 0;
    this.el.preload = 'none';
    g.ctx.createMediaElementSource(this.el).connect(this.out).connect(g.buses[bus]);
    this.el.addEventListener('ended', () => this.next());
    this.el.addEventListener('playing', () => { this.broken = 0; });
    this.el.addEventListener('error', () => {
      if (!this.el.getAttribute('src')) return;
      console.warn(`Music "${this.now?.title ?? ''}" could not be loaded`);
      // Offline or a missing file: try the rest of the list once, then stay silent.
      if (this.list && ++this.broken < this.list.length) this.next(); else this.now = null;
    });
  }

  /** Call every frame. Null fades out; the same list later carries on where it stopped. */
  play(list: readonly Track[] | null, level: number): void {
    const t = this.g.ctx.currentTime;
    if (list && list !== this.list) { this.list = list; this.broken = 0; this.load(); }
    if (list) {
      this.out.gain.setTargetAtTime(level, t, 0.5);
      if (!this.on) { this.on = true; this.start(); }
    } else if (this.on) { this.on = false; this.quietSince = t; this.out.gain.setTargetAtTime(0, t, 0.25); }
    if (!this.on && !this.el.paused && t - this.quietSince > PAUSE_AFTER) this.el.pause();
  }

  next(): void {
    if (!this.list) return;
    this.places.set(this.list, ((this.places.get(this.list) ?? 0) + 1) % this.list.length);
    this.load();
    if (this.on) this.start();
  }

  suspend(): void { this.el.pause(); }
  resume(): void { if (this.on) this.start(); }

  private load(): void {
    this.now = this.list![this.places.get(this.list!) ?? 0]!;
    this.el.src = `assets/music/${this.now.file}`;
    if (this.on) this.start();
  }

  private start(): void {
    this.el.play().catch((err: unknown) => {
      // A newer song replaced this one, or the browser still waits for a tap: unlock() tries again.
      if (err instanceof DOMException && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return;
      if (!this.el.error) console.warn('Music could not start', err);
    });
  }
}
