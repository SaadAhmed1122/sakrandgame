import { THROW_IDS, type BagAction, type BattleResult, type BattleView, type CommsId, type LootView, type PingView } from '../../core/battle';
import type { InputFrame, MissionListItem, SaveData, SimDeps, SimulationApi, SimView, MarkerView } from '../../core/contracts';
import { TICK } from '../../core/contracts';
import { BATTLE_ITEMS } from '../../data/battleItems';
import { Match, type Parts } from './arena';
import type { MyView } from './fighters';
import type { Fighter } from './types';

/** Loot further away than this is not drawn. */
const SHOW_LOOT = 70, SHOW_MAX = 160, REACH = 2.4, PING_SECONDS = 12, PING_REACH = 300;
/** Late afternoon: long light, warm colours, nothing hidden by the dark. */
const MINUTES = 16 * 60 + 20;

/** A battle royale match behind the same face as the story, so the shell, camera and drawing need no second path. */
export class BattleSimulation implements SimulationApi {
  readonly view: SimView;
  /** Shared state. Tests use it; the presentation reads `view` only. */
  readonly match: Match;
  private readonly battle: BattleView;
  private readonly near: LootView[] = []; private readonly loot: LootView[] = []; private readonly pings: PingView[] = []; private readonly marks: MarkerView[] = [];
  private readonly unsubscribe: (() => void)[];
  private pingId = 0; private pitch = 0; private disposed = false;

  constructor(deps: SimDeps, parts: Parts) {
    const m = this.match = new Match(deps, parts), me = m.me.view as MyView, others = m.fighters.slice(1).map((f) => f.view);
    this.battle = {
      phase: 'plane', seconds: 0, alive: m.alive(), total: m.fighters.length, kills: 0, zone: m.zone.view, near: this.near, loot: this.loot, pings: this.pings,
      me: { health: 100, boost: 0, mode: 'plane', altitude: 0, ads: false, scope: 1, spread: 0, reloading: 0, using: null, bag: m.me.bag, stunned: 0, outside: false, kickYaw: 0, kickPitch: 0 },
      crates: m.loot.crates, planes: m.planes.view, thrown: m.combat.thrown, clouds: m.combat.clouds, names: new Map(m.fighters.map((f) => [f.id, f.name])), watching: null, winner: null, result: null,
    };
    this.view = {
      player: me, vehicles: [], npcs: others, fighters: m.fighters.map((f) => f.view), loose: [], markers: this.marks, battle: this.battle,
      hud: { money: 0, stars: 0, evading: false, district: null, health: 1, stamina: 1, prompt: null, vehicle: null, mission: null, route: [], target: null, activity: null, busted: 0 },
      clock: { day: 1, minutes: MINUTES, night: 0, weather: 'clear', weatherBlend: 1, outage: false },
    };
    this.unsubscribe = [deps.intents.on('bagAction', (a) => this.bagAction(a)), deps.intents.on('sendComms', ({ id }) => this.say(id)), deps.intents.on('watchNext', () => this.watchNext())];
    this.refresh();
  }

  step(input: InputFrame): void {
    if (this.disposed) return;
    const m = this.match;
    m.tick++; m.time += TICK;
    for (const f of m.fighters) { const p = f.view.pose; p.px = p.x; p.py = p.y; p.pz = p.z; p.pyaw = p.yaw; p.ppitch = p.pitch; p.proll = p.roll; }
    this.command(input);
    m.planes.step(TICK); m.zone.step(TICK); m.bots.step(TICK);
    for (const f of m.fighters) {
      m.body.step(f, TICK);
      if (f.mode === 'out') continue;
      m.combat.act(f, TICK);
      this.burn(f);
    }
    m.combat.step(TICK); m.loot.step(TICK);
    this.clearCommand(m.me);
    this.finish();
    this.refresh();
  }

  missions(): readonly MissionListItem[] { return []; }
  stats(): Readonly<Record<string, number>> { return { battleKills: this.match.me.kills }; }
  save(): SaveData { throw new Error('A battle cannot be saved'); }
  load(): void { throw new Error('A battle cannot be loaded'); }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const off of this.unsubscribe) off();
  }

  private command(input: InputFrame): void {
    const me = this.match.me, c = me.cmd, b = input.battle;
    if (me.mode === 'out') return;
    c.moveX = input.moveX; c.moveY = input.moveY; c.yaw = input.camYaw; c.sprint = input.sprint; c.crouch = input.crouch;
    if (input.jump) c.jump = true;
    const first = this.near[0];
    // Any gun may be chosen. Armour and packs only when they are better; the bag can still force it.
    if (input.interact && first && (BATTLE_ITEMS[first.item].kind !== 'gear' || me.bag.wants(first.item))) c.take = first.id;
    if (!b) return;
    this.pitch = c.pitch = b.camPitch; c.fire = b.fire; c.ads = b.ads; c.reload = b.reload; c.nextMode = b.nextMode;
    if (b.slot !== null) this.chooseSlot(b.slot);
    if (b.heal) this.quickHeal();
  }

  private chooseSlot(slot: 0 | 1 | 2 | 3 | 4): void {
    const me = this.match.me;
    if (slot === 4 && me.bag.slot === 4) {
      const from = me.bag.throwId ? THROW_IDS.indexOf(me.bag.throwId) : -1;
      for (let i = 1; i <= THROW_IDS.length; i++) { const id = THROW_IDS[(from + i) % THROW_IDS.length]!; if (me.bag.count(id)) { me.cmd.throwId = id; return; } }
    }
    me.cmd.slot = slot;
  }

  /** One key: what helps most now without wasting the big things. */
  private quickHeal(): void {
    const me = this.match.me, has = (id: 'bandage' | 'first_aid' | 'med_kit' | 'drink' | 'chai'): boolean => me.bag.count(id) > 0;
    const strong = me.health < 40, weak = me.health < 75;
    const pick = strong && has('first_aid') ? 'first_aid' : strong && has('med_kit') ? 'med_kit' : weak && has('bandage') ? 'bandage' : weak && has('first_aid') ? 'first_aid' : has('chai') ? 'chai' : has('drink') ? 'drink' : null;
    if (pick) me.cmd.use = pick; else this.match.events.emit('battleHint', { id: weak ? 'cannot_here' : 'full_health' });
  }

  private clearCommand(f: Fighter): void {
    const c = f.cmd;
    c.jump = c.reload = c.nextMode = false; c.slot = c.throwId = c.use = c.take = c.drop = null;
  }

  private bagAction(a: BagAction): void {
    const me = this.match.me, c = me.cmd;
    if (me.mode === 'out') return;
    if ('use' in a) c.use = a.use; else if ('take' in a) c.take = a.take; else if ('drop' in a) c.drop = a.drop; else if ('dropGun' in a) c.drop = { gun: a.dropGun }; else c.throwId = a.throwId;
  }

  /** The blue zone bites once a second, not sixty times. */
  private burn(f: Fighter): void {
    const m = this.match;
    if ((m.tick + f.id) % 60 !== 0 || f.mode === 'plane') return;
    const p = f.view.pose, d = m.zone.damagePerSecond(p.x, p.z);
    if (d > 0) m.combat.hurt(f, d, 'zone', null);
  }

  private say(id: CommsId): void {
    const m = this.match, p = m.me.view.pose;
    if (m.me.mode === 'out') return;
    m.comms(id, m.me);
    const cp = Math.cos(this.pitch), dx = Math.sin(m.me.cmd.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(m.me.cmd.yaw) * cp, y = p.y + 1.6;
    let d = m.collision.raycast(p.x, y, p.z, dx, dy, dz, PING_REACH);
    if (dy < -0.01) d = Math.min(d, (y - m.city.groundHeight(p.x, p.z, p.y)) / -dy);
    this.pings.length = this.marks.length = 0;
    this.pings.push({ id: ++this.pingId, x: p.x + dx * d, y: y + dy * d, z: p.z + dz * d, kind: id, left: PING_SECONDS });
    const at = this.pings[0]!;
    this.marks.push({ id: `ping${at.id}`, kind: 'waypoint', x: at.x, y: at.y - 0.1, z: at.z, radius: 0.9, prop: null, label: '' });
  }

  private watchNext(): void {
    if (this.battle.watching === null) return;
    const list = this.match.fighters, from = list.findIndex((f) => f.id === this.battle.watching);
    for (let i = 1; i <= list.length; i++) { const f = list[(from + i) % list.length]!; if (f.mode !== 'out') { this.battle.watching = f.id; return; } }
  }

  private finish(): void {
    const m = this.match, me = m.me, b = this.battle;
    if (b.watching !== null && m.byId.get(b.watching)?.mode === 'out') this.watchNext();
    if (m.over) return;
    if (b.result === null && (me.mode === 'out' || m.alive() <= 1)) {
      const won = me.mode !== 'out', by = me.by;
      if (won) me.rank = 1;
      const r: BattleResult = {
        rank: me.rank, total: m.fighters.length, kills: me.kills, damage: Math.round(me.damage), headshots: me.headshots, seconds: Math.round(m.time),
        by: won || !by ? null : { name: m.byId.get(by.id)?.name ?? '', cause: by.cause },
      };
      b.result = r; b.phase = won ? 'won' : 'lost';
      if (!won) { b.watching = by && by.id && by.id !== me.id ? by.id : me.id; if (m.byId.get(b.watching)?.mode === 'out') this.watchNext(); }
      m.events.emit('battleOver', r);
    }
    if (m.alive() <= 1) { m.over = true; for (const f of m.fighters) if (f.mode !== 'out') { f.rank = 1; b.winner = f.name; } }
  }

  private refresh(): void {
    const m = this.match, me = m.me, s = this.battle.me, b = this.battle, p = me.view.pose;
    b.seconds = m.time; b.alive = m.alive(); b.kills = me.kills;
    if (b.phase === 'plane' && me.mode !== 'plane') b.phase = 'play';
    s.health = me.health; s.boost = me.boost; s.mode = me.mode; s.altitude = Math.max(0, p.y - m.city.groundHeight(p.x, p.z)); s.ads = me.ads > 0.5; s.spread = me.spread;
    const slot = me.bag.slot, gun = slot < 3 ? me.bag.guns[slot as 0 | 1 | 2] : null;
    s.scope = gun?.scope === 'scope4' ? 4 : gun?.scope === 'scope2' ? 2 : 1;
    s.reloading = me.reloading; s.using = me.using; s.stunned = me.stunned; s.outside = m.zone.outside(p.x, p.z); s.kickYaw = me.kickYaw; s.kickPitch = me.kickPitch;
    const v = me.view as MyView; v.health = me.health / 100; v.onFoot = me.mode === 'ground';
    for (let i = this.pings.length - 1; i >= 0; i--) if ((this.pings[i]!.left -= TICK) <= 0) this.pings.splice(i, 1);
    if (this.marks.length !== this.pings.length) this.marks.length = 0;
    if (m.tick % 6 === 0) this.look();
  }

  /** The first one is what the take key picks up. Without this, two helmets on the ground would change places for ever. */
  private usefulFirst(): void {
    const list = this.near, bag = this.match.me.bag, i = list.findIndex((l) => bag.wants(l.item));
    if (i > 0) { const [best] = list.splice(i, 1); list.unshift(best!); }
  }

  /** What lies within reach and what is close enough to be drawn. The loot module reuses its list, so both are copied. */
  private look(): void {
    const m = this.match, eye = this.battle.watching === null ? m.me : m.byId.get(this.battle.watching) ?? m.me, p = eye.view.pose;
    copy(this.near, m.me.mode === 'ground' ? m.loot.near(p.x, p.y, p.z, REACH) : [], 24);
    this.usefulFirst();
    if (m.tick % 18 === 0) copy(this.loot, m.loot.near(p.x, p.y, p.z, SHOW_LOOT), SHOW_MAX);
  }
}

function copy(to: LootView[], from: readonly LootView[], max: number): void {
  to.length = 0;
  for (let i = 0; i < from.length && i < max; i++) to.push(from[i]!);
}
