import type { NoiseEvent, SoundCue } from '../../core/battle';
import { type CollisionService, type VehicleView, wrapAngle, yawTo } from '../../core/contracts';
import { Occlusion } from './occlusion';
import type { Ear } from './space';

export const MOST_CUES = 6;
/** Seconds until a cue is gone. Bangs stay a little longer than steps. */
const FADE: Readonly<Record<SoundCue['kind'], number>> = { step: 1, shot: 1.4, vehicle: 1, explosion: 1.5 };
/** Noises of one kind this close in direction (radians) are one cue. */
const SAME = 0.35;
const VEHICLE_REACH = 70, STOREY = 2.2;
const BLOCKED = [1, 0.75, 0.5] as const;
const TOO_WEAK = 0.05;
/** Noises that tell where somebody is. The others would only fill the ring. */
const KIND: Readonly<Partial<Record<NoiseEvent['kind'], SoundCue['kind']>>> = { step: 'step', land: 'step', shot: 'shot', explosion: 'explosion', stun: 'explosion' };
interface Slot { cue: SoundCue; x: number; y: number; z: number; level: number; left: number }

export interface SoundCues {
  /** Every `noise` event. `me` is the id of the player, whose own noises are left out. */
  hear(e: NoiseEvent, me: number): void;
  /** Once per frame, with or without sound. Gives back the same array and the same objects every time: read them, do not keep them. */
  update(dt: number, ear: Ear, vehicles?: readonly VehicleView[], own?: number | null): readonly SoundCue[];
  clear(): void;
}

class Cues implements SoundCues {
  private readonly slots: Slot[] = Array.from({ length: MOST_CUES }, () => ({ cue: { kind: 'step', yaw: 0, metres: 0, strength: 0, above: 0 }, x: 0, y: 0, z: 0, level: 0, left: 0 }));
  private readonly out: SoundCue[] = [];
  private readonly ear: Ear = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly walls: Occlusion;
  constructor(collision: CollisionService | null) { this.walls = new Occlusion(collision); }

  hear(e: NoiseEvent, me: number): void {
    const kind = KIND[e.kind];
    if (kind && (e.by === 0 || e.by !== me)) this.note(kind, e.x, e.y, e.z, e.reach);
  }

  update(dt: number, ear: Ear, vehicles?: readonly VehicleView[], own: number | null = null): readonly SoundCue[] {
    this.ear.x = ear.x; this.ear.y = ear.y; this.ear.z = ear.z;
    this.walls.begin(dt);
    for (const s of this.slots) s.left = Math.max(0, s.left - dt);
    if (vehicles) for (const v of vehicles) if (v.id !== own && v.driver !== null && !v.parked) this.note('vehicle', v.pose.x, v.pose.y, v.pose.z, VEHICLE_REACH);
    this.out.length = 0;
    for (const s of this.slots) if (s.left > 0) { this.place(s); this.out.push(s.cue); }
    return this.out;
  }

  clear(): void { for (const s of this.slots) { s.left = 0; s.cue.strength = 0; } this.out.length = 0; }

  /** The source stays where it was while the player turns and walks. */
  private place(s: Slot): void {
    const dx = s.x - this.ear.x, dz = s.z - this.ear.z, up = s.y - this.ear.y;
    s.cue.yaw = yawTo(dx, dz); s.cue.metres = Math.hypot(dx, up, dz);
    s.cue.above = up > STOREY ? 1 : up < -STOREY - 1.6 ? -1 : 0;
    s.cue.strength = s.level * (s.left / FADE[s.cue.kind]);
  }

  private note(kind: SoundCue['kind'], x: number, y: number, z: number, reach: number): void {
    const metres = Math.hypot(x - this.ear.x, y - this.ear.y, z - this.ear.z);
    if (metres >= reach) return;
    const level = (1 - metres / reach) * BLOCKED[this.walls.look(this.ear, x, y + 0.8, z) ?? 0];
    if (level < TOO_WEAK) return;
    const s = this.slot(kind, yawTo(x - this.ear.x, z - this.ear.z), level);
    if (!s) return;
    // Of several sources in one direction the strongest one decides, until it has faded below the others.
    const was = s.left > 0 && s.cue.kind === kind ? s.level * (s.left / FADE[kind]) : 0;
    if (level >= was) { s.x = x; s.y = y; s.z = z; s.level = level; s.left = FADE[kind]; s.cue.kind = kind; this.place(s); }
  }

  /** The cue that this noise belongs to, else a free one, else the weakest if this is stronger. */
  private slot(kind: SoundCue['kind'], yaw: number, level: number): Slot | null {
    let weakest: Slot | null = null, low = Infinity;
    for (const s of this.slots) {
      if (s.left > 0 && s.cue.kind === kind && Math.abs(wrapAngle(s.cue.yaw - yaw)) < SAME) return s;
      const w = s.left > 0 ? s.cue.strength : -1;
      if (w < low) { low = w; weakest = s; }
    }
    return low < level ? weakest : null;
  }
}

/** What the ring on the screen shows. No AudioContext: it works with sound off and in tests. */
export function createCues(o: { collision?: CollisionService | null } = {}): SoundCues { return new Cues(o.collision ?? null); }
