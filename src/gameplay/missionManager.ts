import type { MarkerView, MissionListItem } from '../core/contracts';
import { ECONOMY } from '../data/balance';
import { ACTORS, CHAPTERS, MISSIONS, SHOP_MISSIONS } from '../data/missions';
import { FAIL, TEXT, type FailReason } from './content/text';
import { isRecord, list } from './guards';
import type { MissionDef } from './missionTypes';
import { parseCheckpoint } from './checkpoint';
import type { Checkpoint, TaskDef } from './taskRunner';
import type { World } from './world';

const FIRST_START_DELAY = 1.5;
const LAST = MISSIONS.length - 1;
const ALL: readonly MissionDef[] = [...MISSIONS, ...SHOP_MISSIONS];

/** The story: which mission is open, its checkpoints, rewards and what it unlocks. The shop missions run beside it, in any order. */
export class MissionManager {
  active: MissionDef | null = null;
  readonly completed = new Set<string>();
  /** Shop missions already done. */
  readonly helped = new Set<string>();
  private checkpoint: Checkpoint | null = null;
  /** Kept after a failure so that a save made at that moment can retry from the last checkpoint. */
  private failed: { def: MissionDef; checkpoint: Checkpoint } | null = null;
  private failedAt = -1;
  private crashesBefore = 0;
  private autoStart = FIRST_START_DELAY;

  constructor(private readonly w: World) {}

  /** First mission not done yet, or null in free roam. */
  get next(): MissionDef | null { return MISSIONS.find((m) => !this.completed.has(m.id)) ?? null; }
  get finished(): boolean { return this.completed.has(MISSIONS[LAST]!.id); }
  get chapter(): number { return this.next?.chapter ?? CHAPTERS.length; }

  list(): readonly MissionListItem[] {
    const open = this.next;
    return ALL.map((m) => ({
      id: m.id, chapter: m.chapter, title: m.title, place: m.place, reward: m.reward,
      status: this.active === m ? 'active' : this.isDone(m) ? 'done' : m === open || isShop(m) ? 'available' : 'locked',
    }));
  }

  private isDone(m: MissionDef): boolean { return (isShop(m) ? this.helped : this.completed).has(m.id); }
  /** Can start now, apart from other work in progress. */
  private isOpen(m: MissionDef): boolean { return isShop(m) ? !this.helped.has(m.id) : m === this.next; }

  step(dt: number): void {
    // The story opens by itself: the bus has just left and cousin Bilawal is waiting.
    if (this.autoStart <= 0 || this.active || this.completed.size > 0) return;
    this.autoStart -= dt;
    if (this.autoStart <= 0) this.start(MISSIONS[0]!.id);
  }

  start(id: string): boolean {
    const def = ALL.find((m) => m.id === id);
    if (!def) throw new Error(`Unknown mission "${id}"`);
    if (this.active) { this.w.toast(TEXT.busy, 'info'); return false; }
    if (!this.isOpen(def)) return false;
    this.w.activities.cancel();
    this.failed = null; this.autoStart = 0;
    this.w.tasks.lastScore = 0;
    this.crashesBefore = this.w.progress.get('crashes');
    this.announceChapter(def);
    this.run(def, null);
    if (def.intro.length > 0) this.w.tasks.say(def.intro, () => undefined);
    this.w.events.emit('missionStarted', { id: def.id, title: def.title, chapter: def.chapter });
    return true;
  }

  abort(): void {
    if (!this.active) return;
    this.w.dialogue.stop();
    this.w.tasks.stop();
    this.onFail('aborted');
    this.failed = null;
  }

  marker(): MarkerView | null {
    const def = this.active ? null : this.next;
    if (!def || (this.autoStart > 0 && this.completed.size === 0)) return null;
    const at = this.w.places.stand(def.place);
    return { id: `mission_${def.id}`, kind: 'mission', x: at.x, y: at.y, z: at.z, radius: 1.6, prop: null, label: def.title.en };
  }

  save(): unknown {
    // A save taken in the moment of failing still leads back to the checkpoint.
    const pending = this.failed && this.failedAt === this.w.tick ? this.failed : null;
    return {
      chapter: this.chapter, completed: [...this.completed], helped: [...this.helped],
      active: this.active?.id ?? pending?.def.id ?? null, checkpoint: this.active ? this.checkpoint : pending?.checkpoint ?? null,
    };
  }

  load(data: unknown): void {
    this.active = null; this.checkpoint = null; this.failed = null; this.completed.clear(); this.helped.clear();
    if (!isRecord(data)) throw new Error('The save has no missions section');
    const done = new Set(list(data['completed']));
    // The chain is linear, so anything after a gap would be a damaged save.
    for (const m of MISSIONS) { if (!done.has(m.id)) break; this.completed.add(m.id); }
    const helped = new Set(list(data['helped']));
    for (const m of SHOP_MISSIONS) if (helped.has(m.id)) this.helped.add(m.id);
    this.autoStart = this.completed.size === 0 && typeof data['active'] !== 'string' ? FIRST_START_DELAY : 0;
    const def = ALL.find((m) => m.id === data['active']);
    const from = parseCheckpoint(data['checkpoint'], def?.objectives.length ?? 0);
    if (!def || !from || !this.isOpen(def)) return;
    this.crashesBefore = this.w.progress.get('crashes');
    this.reapplyWorld(def, from.index);
    this.run(def, from);
  }

  private run(def: MissionDef, from: Checkpoint | null): void {
    const task: TaskDef = { id: def.id, title: def.title, objectives: def.objectives, actors: ACTORS };
    if (def.minLoad !== undefined) task.minLoad = def.minLoad;
    if (def.fragile) task.fragile = true;
    this.active = def;
    this.w.tasks.start(task, { onCheckpoint: (c) => { this.checkpoint = c; }, onDone: () => this.onDone(def), onFail: (r) => this.onFail(r) }, from);
  }

  private onDone(def: MissionDef): void {
    const w = this.w;
    (isShop(def) ? this.helped : this.completed).add(def.id);
    this.active = null; this.checkpoint = null;
    this.releaseWorld();
    if (def.keepVehicle) this.handOver();
    const clean = w.progress.get('crashes') === this.crashesBefore;
    const reward = Math.round(def.reward * (clean ? 1 + ECONOMY.careBonus : 1));
    w.economy.earn(reward);
    w.progress.add('missions');
    if (clean) w.progress.add('clean_missions');
    if (def.achievement) w.progress.unlock(def.achievement);
    if (def.outro.length > 0) w.tasks.say(def.outro, () => undefined);
    w.events.emit('missionCompleted', { id: def.id, title: def.title, reward });
  }

  private onFail(reason: FailReason): void {
    const def = this.active;
    if (!def) return;
    this.failed = this.checkpoint ? { def, checkpoint: this.checkpoint } : null;
    this.failedAt = this.w.tick;
    this.active = null; this.checkpoint = null;
    this.releaseWorld();
    this.w.wanted.clear();
    this.w.events.emit('missionFailed', { id: def.id, reason: FAIL[reason] });
  }

  private releaseWorld(): void { this.w.clock.forceWeather(null); this.w.clock.forceOutage(false); this.w.clock.skipping = false; }

  /** Weather and power that earlier objectives of this mission had switched on. */
  private reapplyWorld(def: MissionDef, upTo: number): void {
    for (const o of def.objectives.slice(0, upTo)) for (const e of [o.onStart, o.onDone]) {
      if (e?.weather !== undefined) this.w.clock.forceWeather(e.weather);
      if (e?.outage !== undefined) this.w.clock.forceOutage(e.outage);
    }
  }

  private announceChapter(def: MissionDef): void {
    const first = MISSIONS.find((m) => m.chapter === def.chapter), chapter = CHAPTERS.find((c) => c.chapter === def.chapter);
    if (first === def && chapter) this.w.events.emit('chapterStarted', { chapter: chapter.chapter, title: chapter.title });
  }

  private handOver(): void {
    const v = this.w.tasks.vehicle;
    if (!v) return;
    const e = this.w.economy.owned.add(v.type, v.paint, { x: v.pose.x, y: v.pose.y, z: v.pose.z, yaw: v.pose.yaw });
    v.owned = e.key; v.role = 'owned';
  }
}

const isShop = (m: MissionDef): boolean => SHOP_MISSIONS.includes(m);
