import type { MinigameKind, Vec3 } from '../../core/contracts';
import { TEXT } from '../content/text';
import { distance } from '../geometry';
import type { ObjectiveOf } from '../missionTypes';
import { ObjectiveLogic } from './base';

const PICK_ON_FOOT = 1.7, MINIGAME_RANGE = 5;
const FACING = 0.75; // cosine of the widest camera angle that still frames a subject

export class CollectLogic extends ObjectiveLogic<ObjectiveOf<'collect'>> {
  override start(): void {
    this.w.places.scatter(this.o.place, this.o.count, this.o.spread).forEach((p, i) => this.mark(`item${i}`, 'pickup', p, PICK_ON_FOOT, this.o.prop, this.o.item));
    this.progress = { value: 0, max: this.o.count };
  }

  step(): boolean {
    let best = Infinity;
    for (let i = this.markers.length - 1; i >= 0; i--) {
      const m = this.markers[i]!, d = this.distanceTo(m);
      if (d < PICK_ON_FOOT && this.w.player.view.onFoot) {
        this.markers.splice(i, 1);
        this.progress!.value++;
        this.w.events.emit('collectible', { kind: this.o.item, count: this.progress!.value, total: this.o.count });
      } else if (d < best) { best = d; this.target = m; }
    }
    return this.markers.length === 0;
  }
}

export class WaitLogic extends ObjectiveLogic<ObjectiveOf<'wait'>> {
  private until = 0;
  private left = this.o.seconds ?? 0;

  override start(): void {
    if (this.o.untilHour === undefined) return;
    const now = this.w.clock.total, goal = Math.floor(now / 1440) * 1440 + this.o.untilHour * 60;
    // Already past the hour this evening: no need to wait a whole day.
    this.until = now <= goal ? goal : now - goal < 240 ? now : goal + 1440;
  }

  step(dt: number): boolean {
    if (this.o.untilHour !== undefined) {
      const waiting = this.w.clock.total < this.until;
      this.w.clock.skipping = waiting;
      return !waiting;
    }
    this.left -= dt;
    return this.left <= 0;
  }

  override dispose(): void { this.w.clock.skipping = false; }
}

export class SurviveLogic extends ObjectiveLogic<ObjectiveOf<'survive'>> {
  override start(): void { this.progress = { value: 0, max: this.o.seconds }; }
  step(dt: number): boolean {
    const p = this.progress!;
    p.value = Math.min(p.max, p.value + dt);
    return p.value >= p.max;
  }
}

export class LoseWantedLogic extends ObjectiveLogic<ObjectiveOf<'lose_wanted'>> {
  override start(): void { if (this.w.wanted.stars < this.o.stars) this.w.wanted.setStars(this.o.stars, 'report'); }
  step(): boolean { return this.w.wanted.stars === 0; }
}

export class PhotoLogic extends ObjectiveLogic<ObjectiveOf<'photo'>> {
  private readonly left = new Set(this.o.places);

  override start(): void {
    for (const id of this.o.places) this.mark(`photo_${id}`, 'objective', this.w.places.stand(id), 2.5, null, this.w.city.placeName(id, 'en'));
    this.progress = { value: 0, max: this.o.places.length };
  }

  step(): boolean {
    let best = Infinity;
    for (const m of this.markers) { const d = this.distanceTo(m); if (d < best) { best = d; this.target = m; } }
    return this.left.size === 0;
  }

  /** Called for every photo. Returns the subject when it was one of ours. */
  capture(): string | null {
    for (const id of this.left) {
      if (!framed(this.w.player.pos, this.w.input.camYaw, this.w.city.placePosition(id), this.o.maxDistance)) continue;
      this.left.delete(id);
      this.markers.splice(this.markers.findIndex((m) => m.id === `task_photo_${id}`), 1);
      this.progress!.value++;
      return id;
    }
    return null;
  }
}

/** True when the camera looks at a subject within range. Standing right at the subject always counts. */
export function framed(from: Vec3, camYaw: number, subject: Vec3, maxDistance: number): boolean {
  const d = distance(from.x, from.z, subject.x, subject.z);
  if (d > maxDistance) return false;
  if (d < 6) return true;
  return ((subject.x - from.x) * Math.sin(camYaw) + (subject.z - from.z) * Math.cos(camYaw)) / d > FACING;
}

export class MinigameLogic extends ObjectiveLogic<ObjectiveOf<'minigame'>> {
  open = false;
  private won = false;
  private readonly road = this.w.city.placeRoadside(this.o.place);

  override start(): void {
    this.target = this.w.places.stand(this.o.place);
    this.mark('game', 'objective', this.target, 2.5);
  }

  step(): boolean {
    const p = this.w.player;
    const near = this.distanceTo(this.target!) < MINIGAME_RANGE || this.distanceTo(this.road) < (p.vehicle ? 14 : 8) || this.besideVehicle();
    this.prompt = near && !this.open && p.speed < 1.5 && !this.w.dialogue.active ? TEXT.begin : null;
    return this.won;
  }

  /** The job vehicle, parked near the place, may stand between the player and the marker. */
  private besideVehicle(): boolean {
    const v = this.t.vehicle;
    return v !== null && distance(v.pose.x, v.pose.z, this.road.x, this.road.z) < 65 && this.distanceTo(v.pose) < v.spec.length / 2 + 2.5;
  }

  override interact(): void {
    if (this.open) return;
    this.open = true;
    this.w.events.emit('minigame', { kind: this.o.kind, target: this.o.target, seconds: this.o.seconds });
  }

  /** Losing a strict game fails the mission; otherwise the player may try again. */
  result(kind: MinigameKind, success: boolean, score: number): boolean {
    if (!this.open || kind !== this.o.kind) return false;
    this.open = false;
    this.t.lastScore = score;
    if (success || this.o.anyScore || score >= this.o.target) this.won = true;
    else if (this.o.strict) this.t.fail('score');
    return true;
  }
}
