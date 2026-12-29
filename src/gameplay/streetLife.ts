import type { LooseView } from '../core/contracts';
import { Boarding } from './boarding';
import { dist2 } from './geometry';
import { LaneCricket } from './laneCricket';
import { TeaRound } from './teaRound';
import type { World } from './world';

/** Metres in one tick that only a journey or a loaded game can cover. */
const JUMP = 60;

/** What people do in the street besides walking and talking. */
export class StreetLife {
  readonly cricket: LaneCricket; readonly tea: TeaRound; readonly boarding: Boarding;
  readonly loose: readonly LooseView[];
  private lastX = Infinity; private lastZ = Infinity;

  constructor(private readonly w: World) {
    this.cricket = new LaneCricket(w); this.tea = new TeaRound(w); this.boarding = new Boarding(w);
    this.loose = [this.cricket.ball, this.cricket.wicket];
  }

  step(dt: number): void {
    const p = this.w.player.pos;
    // Whoever has just arrived finds the waiter at work instead of seeing the round begin.
    if (dist2(p.x, p.z, this.lastX, this.lastZ) > JUMP * JUMP) this.tea.arrive();
    this.lastX = p.x; this.lastZ = p.z;
    this.cricket.step(dt); this.tea.step(dt); this.boarding.step(dt);
  }
  /** After loading: everybody of the old street is gone. */
  reset(): void { this.cricket.stop(); this.tea.stop(); this.boarding.reset(); }
}
