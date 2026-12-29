import type { CommsId } from '../../../core/battle';
import { TALK } from '../../../data/battleBots';
import type { Brain, Mind } from './brain';

/** Quick messages, now and then, and only where the player can hear them. */
export class Talk {
  private last = -1e9;
  constructor(private readonly m: Mind) {}

  step(b: Brain): void {
    const { a } = this.m, now = a.time, won = b.f.kills > b.kills;
    b.kills = b.f.kills;
    if (now - b.spokeAt < TALK.own || now - this.last < TALK.all || a.me.mode === 'out' || b.f.mode !== 'ground') return;
    const p = b.f.view.pose, q = a.me.view.pose;
    if (Math.hypot(p.x - q.x, p.z - q.z) > TALK.reach) return;
    if (won) this.say(b, 'well_played', TALK.chance.well_played);
    else if (b.foe.visible && now - b.foe.since < 0.6) this.say(b, 'enemy', TALK.chance.enemy);
    else if (b.f.health < 40 && b.task !== 'fight' && now - b.hurtAt < 6) this.say(b, 'need_heal', TALK.chance.need_heal * 0.1);
    else if (b.task === 'circle' && a.zone.view.shrinking) this.say(b, 'zone', TALK.chance.zone * 0.1);
    else if (b.task === 'loot' && b.f.cmd.take !== null) this.say(b, 'thanks', TALK.chance.thanks);
  }

  private say(b: Brain, id: CommsId, chance: number): void {
    if (!this.m.rng.chance(chance)) return;
    b.spokeAt = this.last = this.m.a.time;
    this.m.a.comms(id, b.f);
  }
}
