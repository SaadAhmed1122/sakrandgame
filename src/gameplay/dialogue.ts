import type { Localized } from '../core/contracts';
import { voiceSeconds } from '../data/voices';
import type { World } from './world';

/** `voice` names the recording. `actor` is the id of the person speaking, null for the player or someone on the phone. */
export interface Line { who: Localized; text: Localized; voice: string; actor: number | null; you: boolean; phone?: boolean }

const secondsFor = (l: Line): number => Math.max(Math.min(9, Math.max(2.6, 1.4 + l.text.en.length * 0.055)), voiceSeconds(l.voice) + 0.8);

/** Plays one conversation at a time. `interact` or the skip intent moves to the next line; so does the end of the recording. */
export class Dialogue {
  private lines: readonly Line[] = [];
  private index = 0;
  private left = 0;
  private done: (() => void) | null = null;

  constructor(private readonly w: World) {}

  get active(): boolean { return this.lines.length > 0; }
  get line(): Line | null { return this.lines[this.index] ?? null; }
  /** Changes with every conversation, so that a speaker can tell whether their own is still running. */
  serial = 0;

  play(lines: readonly Line[], done: () => void): void {
    this.stop();
    if (lines.length === 0) { done(); return; }
    this.serial++;
    this.lines = lines; this.done = done; this.index = -1;
    this.next();
  }

  /** Ends the conversation without calling back. */
  stop(): void {
    const was = this.active;
    this.lines = []; this.done = null; this.index = 0; this.left = 0;
    if (was) this.w.events.emit('dialogue', null);
  }

  next(): void {
    if (!this.active) return;
    this.index++;
    const line = this.lines[this.index];
    if (!line) {
      const done = this.done;
      this.stop();
      done?.();
      return;
    }
    this.left = secondsFor(line);
    this.w.events.emit('dialogue', { speaker: line.who, text: line.text, seconds: this.left, voice: line.voice, actor: line.actor, you: line.you, phone: line.phone ?? false, next: this.lines[this.index + 1]?.voice ?? null });
  }

  /** True when this tick's `interact` press was used to move on. */
  step(dt: number): boolean {
    if (!this.active) return false;
    this.left -= dt;
    const pressed = this.w.input.interact;
    if (this.left <= 0 || pressed) this.next();
    return pressed;
  }
}
