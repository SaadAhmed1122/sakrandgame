import type { NoiseEvent } from '../../../core/battle';
import { FIGHT, SENSES, THINK } from '../../../data/battleBots';
import { Rng } from '../../random';
import type { Arena, Bots, Fighter } from '../types';
import { gunIn, lowOnRounds } from './arms';
import { newMind, type Brain, type Mind } from './brain';
import { goIn, mustGo } from './circle';
import { fight } from './duel';
import { fly, planLandings } from './flight';
import { aim, shoot, sight } from './gunner';
import { tidy, treat } from './keeper';
import { move } from './legs';
import { gather, loot } from './looter';
import { listen, roam } from './roam';
import { Senses } from './senses';
import { Talk } from './talk';
import { duck, stepToss } from './tosser';
import { plan } from './travel';

/** `all` lets a bot stand in for the player as well: only for tests. */
export function createBots(a: Arena, o: { all?: boolean } = {}): BotCrew { return new BotCrew(a, o.all ?? false); }

/** The computer players. They think a few times a second, one after another, and steer in every tick. */
export class BotCrew implements Bots {
  readonly mind: Mind;
  private readonly senses: Senses; private readonly talk: Talk;

  constructor(private readonly a: Arena, all: boolean) {
    const rng = new Rng(a.rng.int(0x7fffffff)), driven: Fighter[] = a.fighters.filter((f) => all || f.bot);
    this.mind = newMind(a, rng, driven);
    this.senses = new Senses(this.mind); this.talk = new Talk(this.mind);
    planLandings(this.mind);
  }

  hear(n: NoiseEvent): void { this.senses.hear(n); }

  step(dt: number): void {
    const { mind: m, a } = this, { brains } = m, n = brains.length;
    m.rays = SENSES.rays; m.searches = 1;
    // Everybody is first in turn, so nobody waits long for a way.
    for (let k = 0; k < n; k++) {
      const b = brains[(k + a.tick) % n], { f } = b, c = f.cmd;
      c.jump = c.reload = c.nextMode = false; c.slot = c.throwId = c.use = c.take = c.drop = null;
      if (f.mode === 'out') continue;
      if (f.mode !== 'ground') { fly(m, b); continue; }
      if (a.tick >= b.next) { this.think(b); b.next = a.tick + this.pause(b); }
      plan(m, b);
      move(m, b, dt);
      aim(m, b, dt);
      shoot(m, b, dt);
      stepToss(m, b);
    }
  }

  /** Near the player and in a fight more often than far away. */
  private pause(b: Brain): number {
    if (b.foe.who || b.toss) return THINK.fight;
    const p = b.f.view.pose, q = this.a.me.view.pose;
    return Math.hypot(p.x - q.x, p.z - q.z) < THINK.nearPlayer ? THINK.near : THINK.far;
  }

  private think(b: Brain): void {
    const { mind: m, a } = this;
    if (b.task === 'air') { b.task = 'loot'; b.landedAt = a.time; b.health = b.f.health; }
    this.senses.look(b);
    sight(m, b);
    this.decide(b);
    this.talk.step(b);
  }

  /** The most pressing thing first. */
  private decide(b: Brain): void {
    const { mind: m, a } = this, { f } = b, now = a.time;
    if (duck(m, b)) return;
    if (mustGo(m, b)) { this.leave(b); return; }
    if (fight(m, b)) return;
    if (b.toss) return;
    const calm = now - b.hurtAt > FIGHT.calm && now - b.foe.seenAt > FIGHT.calm;
    if (b.task === 'flee' && b.travel.active) return;
    if ((calm || f.using) && treat(m, b)) { b.task = 'heal'; return; }
    if (lowOnRounds(f, FIGHT.reload)) f.cmd.reload = true;
    if (listen(m, b)) return;
    if (loot(m, b)) return;
    if (calm) tidy(f);
    roam(m, b);
  }

  /** The circle does not wait: it runs, and shoots only at people who are close. */
  private leave(b: Brain): void {
    const { f, foe } = b, p = f.view.pose, outside = this.a.zone.outside(p.x, p.z), near = foe.visible && Math.hypot(foe.x - p.x, foe.z - p.z) < 40 && gunIn(f) !== null;
    b.task = 'circle'; b.crouch = false; b.hiding = b.covered = false; b.sprint = !near || (outside && this.a.zone.view.phase > 3);
    goIn(this.mind, b);
    if (!outside) gather(this.mind, b);
    b.task = 'circle';
    if (!foe.visible && lowOnRounds(f, FIGHT.reload)) f.cmd.reload = true;
  }
}
