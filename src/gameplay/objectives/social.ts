import type { CharacterId, Vec3 } from '../../core/contracts';
import { TEXT } from '../content/text';
import type { Npc } from '../entities';
import { distance } from '../geometry';
import type { ObjectiveOf, Stop } from '../missionTypes';
import { setAnim } from '../player';
import { footPath } from '../routes';
import { stopFor } from '../vehicleSpot';
import { ObjectiveLogic } from './base';

const TALK_RANGE = 2.6, BOARD_RADIUS = 9, BOARD_TIMEOUT = 6, LOST_SECONDS = 60;
const RIDERS: readonly CharacterId[] = ['man_a', 'woman_a', 'elder', 'student_m', 'woman_b', 'man_cap'];

export class TalkLogic extends ObjectiveLogic<ObjectiveOf<'talk'>> {
  private talking = false;
  private finished = false;

  override start(): void {
    this.target = this.t.actorPoint(this.o.actor, this.o.place);
    this.mark('talk', 'objective', this.target, 1.2, null, this.t.actorDef(this.o.actor).name.en);
  }

  step(): boolean {
    const actor = this.t.actor(this.o.actor, this.o.place);
    const near = this.target !== null && this.w.player.view.onFoot && this.distanceTo(this.target) < TALK_RANGE;
    this.prompt = near && !this.talking && !this.w.dialogue.active ? TEXT.talk : null;
    if (actor && near) {
      const p = this.w.player.pos;
      actor.hyaw = Math.atan2(p.x - actor.pose.x, p.z - actor.pose.z);
      if (this.talking) setAnim(actor, this.w.dialogue.line?.you ? 'listen' : 'talk', 1); else if (actor.anim === 'talk' || actor.anim === 'listen') setAnim(actor, 'idle', 1);
    }
    return this.finished;
  }

  override interact(): void {
    if (this.talking) return;
    this.talking = true;
    this.t.say(this.o.dialogue, () => { this.finished = true; });
  }

  override dispose(): void { const a = this.t.existingActor(this.o.actor); if (a && (a.anim === 'talk' || a.anim === 'listen')) setAnim(a, 'idle', 1); }
}

/** The actor leads the way on foot and waits when the player falls behind. */
export class FollowLogic extends ObjectiveLogic<ObjectiveOf<'follow'>> {
  private path: Vec3[] = [];
  private index = 1;
  private away = 0;
  private actor: Npc | null = null;

  override start(): void {
    this.path = footPath(this.w, this.o.path, this.o.length);
    const from = this.t.existingActor(this.o.actor);
    if (from) this.path[0] = { x: from.pose.x, y: from.pose.y, z: from.pose.z };
    this.actor = this.t.actorAt(this.o.actor, this.path[0]!);
    this.mark('guide', 'objective', this.path[0]!, 1.1);
  }

  step(dt: number): boolean {
    const a = this.actor, m = this.markers[0];
    if (!a || !m || a.id === 0) return false;
    this.target = a.pose; m.x = a.pose.x; m.y = a.pose.y; m.z = a.pose.z;
    const d = this.distanceTo(a.pose), next = this.path[this.index];
    if (!next) return d < 6;
    if (d > this.o.maxDistance * 0.6) {
      a.tx = a.pose.x; a.tz = a.pose.z;
      a.hyaw = Math.atan2(this.w.player.pos.x - a.pose.x, this.w.player.pos.z - a.pose.z);
      this.t.hint(TEXT.stayClose);
    } else { a.tx = next.x; a.tz = next.z; a.cruise = 1.75; }
    if (distance(a.pose.x, a.pose.z, next.x, next.z) < 0.7) this.index++;
    else if (a.stuck > 2.5) { a.stuck = 0; this.index++; }
    this.away = d > this.o.maxDistance ? this.away + dt : 0;
    if (this.away > LOST_SECONDS) this.t.fail('lost');
    return false;
  }
}

/** Passengers walk to the vehicle, ride, and get out at their stop. */
export class EscortLogic extends ObjectiveLogic<ObjectiveOf<'escort'>> {
  override readonly needsVehicle = true;
  private index = 0;
  private waiting: Npc[] = [];
  private boarding = 0;
  private door: Vec3 = { x: 0, y: 0, z: 0 };

  override start(): void {
    this.progress = { value: 0, max: this.o.stops.length };
    this.mark('stop', 'objective', this.door, BOARD_RADIUS - 3);
    this.next();
  }

  step(dt: number): boolean {
    const stop = this.o.stops[this.index];
    if (!stop) return true;
    if (stop.kind === 'pickup' && this.waiting.length === 0) this.showRiders(stop);
    if (!this.parkedAt(this.door, BOARD_RADIUS)) { this.boarding = 0; this.holdRiders(); return false; }
    if (stop.kind === 'drop') { this.dropOff(stop); return this.advance(); }
    return this.board(stop, dt) && this.advance();
  }

  override dispose(): void { for (const n of this.waiting) this.t.dismiss(n); this.waiting = []; }

  private next(): void {
    const stop = this.o.stops[this.index], m = this.markers[0];
    if (!stop || !m) return;
    this.door = stopFor(this.w, stop.place, this.t.vehicle?.type ?? null);
    this.target = this.door;
    m.x = this.door.x; m.y = this.door.y; m.z = this.door.z;
  }

  private advance(): boolean {
    this.index++; this.boarding = 0;
    this.progress!.value = this.index;
    this.next();
    return this.index >= this.o.stops.length;
  }

  private showRiders(stop: Stop): void {
    if (this.distanceTo(this.door) > 130) return;
    const kerb = this.w.places.kerbNear(this.door);
    for (let i = 0; i < stop.count; i++) {
      const at = this.w.places.free(kerb.x + i * 0.9, kerb.z);
      const n = this.t.extra(stop.char ?? RIDERS[(this.index + i) % RIDERS.length]!, at);
      setAnim(n, 'wave', 1);
      this.waiting.push(n);
    }
  }

  private holdRiders(): void {
    for (const n of this.waiting) { n.tx = n.pose.x; n.tz = n.pose.z; n.hyaw = Math.atan2(this.w.player.pos.x - n.pose.x, this.w.player.pos.z - n.pose.z); }
  }

  private board(stop: Stop, dt: number): boolean {
    const v = this.t.vehicle ?? this.w.player.vehicle;
    if (!v) return false;
    this.boarding += dt;
    let left = 0;
    for (const n of this.waiting) {
      if (!n.visible) continue;
      n.tx = v.pose.x; n.tz = v.pose.z; n.cruise = 2;
      const d = distance(n.pose.x, n.pose.z, v.pose.x, v.pose.z);
      if (d < v.spec.width / 2 + 1.1 || this.boarding > BOARD_TIMEOUT) n.visible = false; else left++;
    }
    if (left > 0 || this.boarding < 1) return false;
    for (const n of this.waiting) this.t.removeExtra(n);
    this.waiting = [];
    v.passengers += stop.count;
    this.t.riders += stop.count;
    if (this.o.comfort !== false) this.t.useMeter('comfort');
    return true;
  }

  private dropOff(stop: Stop): void {
    const v = this.t.vehicle ?? this.w.player.vehicle;
    const kerb = this.w.places.kerbNear(this.door);
    if (v) v.passengers = Math.max(0, v.passengers - stop.count);
    this.t.riders = Math.max(0, this.t.riders - stop.count);
    for (let i = 0; i < Math.min(3, stop.count); i++) {
      const n = this.t.extra(stop.char ?? RIDERS[(this.index + i) % RIDERS.length]!, this.w.places.free(kerb.x + i * 0.9, kerb.z));
      this.t.dismiss(n);
    }
  }
}
