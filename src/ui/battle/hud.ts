import type { SoundCue } from '../../core/battle';
import type { SimView } from '../../core/contracts';
import { events, intents } from '../../core/bus';
import { createCues } from '../../audio/battle/cues';
import { button, h, textCell } from '../core/dom';
import type { UiContext } from '../core/types';
import { Aim } from './aim';
import { Compass } from './compass';
import { Counters, KillFeed, Line, Subtitle, ZonePlate } from './feed';
import { followed } from './marks';
import { soundRing } from './prefs';
import { AirPanel, LootPrompt } from './prompts';
import { Radar } from './radar';
import { SoundRing } from './soundRing';
import { Vitals, WeaponCard } from './status';

const EAR_HEIGHT = 1.6;

/** Everything drawn over a running battle. Rebuilt when the language changes. */
export class BattleHud {
  readonly radar: Radar; readonly weapon: WeaponCard; readonly loot: LootPrompt; readonly air: AirPanel;
  /** Noises as signs; the large map shows them as well. */
  cues: readonly SoundCue[] = [];
  private readonly compass: Compass; private readonly zone: ZonePlate; private readonly counts: Counters; private readonly feed: KillFeed; private readonly aim: Aim;
  private readonly ring = new SoundRing(); private readonly vitals: Vitals; private readonly said: Subtitle; private readonly hint = new Line(h('p.hint', { role: 'status' }));
  private readonly ears; private readonly ear = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly watchName = h('strong', null); private readonly watch: HTMLElement; private readonly nextKey = h('kbd.keycap', null, 'Space');
  private readonly next: HTMLButtonElement;
  private readonly setWatch = textCell(this.watchName);
  private me = 0; private readonly off: (() => void)[];
  readonly el: HTMLElement;
  /** Scope, veil and pain: over the world, but under the thumbs. */
  readonly back: HTMLElement;

  constructor(private readonly ctx: UiContext, results: () => void) {
    const { t, dir } = ctx.i18n;
    this.radar = new Radar(ctx); this.weapon = new WeaponCard(ctx); this.loot = new LootPrompt(ctx); this.air = new AirPanel(ctx);
    this.compass = new Compass(ctx.i18n); this.zone = new ZonePlate(ctx); this.counts = new Counters(ctx); this.feed = new KillFeed(ctx); this.aim = new Aim(ctx);
    this.vitals = new Vitals(ctx); this.said = new Subtitle(ctx); this.said.el.dir = this.hint.el.dir = dir;
    this.ears = createCues({ collision: ctx.collision ?? null });
    this.next = button(t('battle.next'), () => intents.emit('watchNext', {}), { kind: 'quiet', icon: 'next' });
    this.watch = h('div.watch', { hidden: true, dir }, this.watchName, this.next, this.nextKey, button(t('battle.results'), results, { kind: 'main' }));
    this.aim.el.prepend(this.ring.el);
    this.back = h('div.bt', { hidden: true }, this.aim.back);
    this.el = h('div.bt', { hidden: true }, this.aim.el,
      h('div.bt-top', null, this.compass.el, this.zone.el), h('div.bt-corner', null, this.radar.el, this.counts.el), this.feed.el,
      h('div.bt-words', null, this.said.el, this.hint.el), h('div.bt-low', null, this.watch, this.vitals.el), this.weapon.el, this.loot.el, this.air.el);
    this.off = this.listen();
  }

  private listen(): (() => void)[] {
    const { t } = this.ctx.i18n;
    return [
      events.on('noise', (e) => { if (!this.el.hidden) this.ears.hear(e, this.me); }),
      events.on('hitMarker', (e) => this.aim.hitMarker(e)), events.on('hurt', (e) => this.aim.hurt(e)),
      events.on('killFeed', (e) => this.feed.add(e)), events.on('zoneNotice', (e) => this.zone.tell(e)),
      events.on('supply', () => this.zone.notice.show(5, t('battle.supply'))),
      events.on('comms', (e) => this.said.say(e, e.by === this.me)), events.on('battleHint', (e) => this.hint.show(2.2, t(`battle.${e.id}`))),
      events.on('worldReset', () => this.clear()),
    ];
  }

  setVisible(on: boolean): void { if (this.el.hidden === on) this.el.hidden = this.back.hidden = !on; }

  clear(): void { this.ears.clear(); this.cues = []; this.feed.clear(); this.said.clear(); this.hint.clear(); this.zone.notice.clear(); this.aim.clear(); }

  /** After the element is shown or the window changed. */
  resize(): void { this.radar.resize(); this.compass.resize(); }

  update(view: SimView, camYaw: number, dt: number, touch: boolean): void {
    const b = view.battle;
    if (!b) return;
    const who = followed(view), p = who.pose, playing = b.me.mode !== 'out';
    this.me = view.player.id;
    this.ear.x = p.x; this.ear.y = p.y + EAR_HEIGHT; this.ear.z = p.z; this.ear.yaw = camYaw;
    this.cues = this.ears.update(dt, this.ear, view.vehicles, view.player.vehicleId);
    this.ring.update(this.cues, camYaw, soundRing(touch));
    this.radar.update(view, who, camYaw, this.cues, dt, touch);
    this.compass.update(b, p.x, p.z, camYaw);
    this.zone.update(b, p.x, p.z, dt); this.counts.update(b); this.feed.update(dt);
    this.aim.update(b.me, camYaw, dt, window.innerHeight);
    this.said.update(dt); this.hint.update(dt);
    const armed = playing && b.me.mode === 'ground';
    if (this.weapon.el.hidden === armed) this.weapon.el.hidden = !armed;
    if (this.vitals.el.hidden === playing) this.vitals.el.hidden = !playing;
    if (playing) { this.vitals.update(b.me); if (armed) this.weapon.update(b.me.bag); }
    this.loot.update(armed ? b.near : NOTHING, touch);
    this.air.update(b, touch);
    this.watching(b.watching === null ? null : b.names.get(b.watching) ?? '', b.winner, touch);
  }

  private watching(name: string | null, winner: string | null, touch: boolean): void {
    const on = name !== null && !this.ctx.screens.depth;
    if (this.watch.hidden === on) { this.watch.hidden = !on; if (on) this.aim.clear(); } // the pain was the player's own
    if (!on) return;
    this.setWatch(this.ctx.i18n.t(winner ? 'battle.winner' : 'battle.watching', { name: `\u2068${winner ?? name}\u2069` }));
    this.next.hidden = winner !== null; this.nextKey.hidden = touch || winner !== null;
  }

  dispose(): void { for (const f of this.off) f(); this.clear(); this.el.remove(); this.back.remove(); }
}
const NOTHING: readonly [] = [];
