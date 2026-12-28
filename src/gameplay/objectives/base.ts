import type { Localized, MarkerKind, MarkerView, Vec3 } from '../../core/contracts';
import { distance } from '../geometry';
import type { Objective } from '../missionTypes';
import type { TaskRunner } from '../taskRunner';
import type { World } from '../world';

export interface Counter { value: number; max: number }

/** Running state of one objective. A new instance is built each time the objective starts. */
export abstract class ObjectiveLogic<O extends Objective = Objective> {
  target: Vec3 | null = null;
  progress: Counter | null = null;
  readonly markers: MarkerView[] = [];
  /** Shown with the interact key when the player can act now. */
  prompt: Localized | null = null;
  /** The task vehicle must not be left behind during this objective. */
  readonly needsVehicle: boolean = false;

  constructor(protected readonly t: TaskRunner, protected readonly w: World, protected readonly o: O) {}

  start(): void { /* most objectives prepare themselves in the constructor or first step */ }
  /** True when the objective is complete. */
  abstract step(dt: number): boolean;
  /** The interact key was pressed while `prompt` was set. */
  interact(): void { /* only some objectives react */ }
  dispose(): void { /* nothing by default */ }

  protected mark(id: string, kind: MarkerKind, at: Vec3, radius: number, prop: string | null = null, label = ''): MarkerView {
    const m: MarkerView = { id: `task_${id}`, kind, x: at.x, y: at.y, z: at.z, radius, prop, label };
    this.markers.push(m);
    return m;
  }

  protected distanceTo(p: Vec3): number {
    const q = this.w.player.pos;
    return distance(q.x, q.z, p.x, p.z);
  }

  protected get inTaskVehicle(): boolean {
    const v = this.t.vehicle;
    return v !== null && this.w.player.view.vehicleId === v.id;
  }

  /** Stopped, in the task vehicle when there is one, close to a roadside point. */
  protected parkedAt(p: Vec3, radius: number, maxSpeed = 1.5): boolean {
    const v = this.w.player.vehicle;
    if (!v || (this.t.vehicle && !this.inTaskVehicle)) return false;
    return Math.abs(v.speed) < maxSpeed && distance(v.pose.x, v.pose.z, p.x, p.z) < radius;
  }
}
