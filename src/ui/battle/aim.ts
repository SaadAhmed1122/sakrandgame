import type { BattleEvents, FighterStatus } from '../../core/battle';
import { h, ratio, textCell, toggleCell, varCell } from '../core/dom';
import { icon } from '../core/icons';
import type { UiContext } from '../core/types';
import { itemName } from './items';
import { onScreen, spreadPixels } from './math';

const NS = 'http://www.w3.org/2000/svg';
const HURTS = 4, HURT_SECONDS = 1.7;

function drawing(cls: string, box: string, paths: readonly (readonly [cls: string, d: string])[]): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', box); svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true');
  for (const [name, d] of paths) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', name); svg.append(p); }
  return svg;
}

interface Hurt { el: SVGSVGElement; yaw: number; left: number; angle: number }

/** Everything in the middle of the screen: crosshair, hits, the direction of damage, scope, progress and the veil after a stun grenade. */
export class Aim {
  private readonly cross = h('div.cross', null, h('i', null), h('i', null), h('i', null), h('i', null), h('b', null));
  /** Hit: a cross. Head: a ring around it. Armour: a bracket on both sides. Out: a lozenge. Shape first, colour second. */
  private readonly hit = drawing('hit', '-30 -30 60 60', [
    ['x', 'M-17-17l9 9M17-17l-9 9M-17 17l9-9M17 17l-9-9'], ['ring', 'M0-24a24 24 0 1 1 0 48 24 24 0 1 1 0-48z'],
    ['guard', 'M-19-12l-5 4v16l5 4M19-12l5 4v16l-5 4'], ['lozenge', 'M0-27L27 0 0 27-27 0z'],
  ]);
  private readonly hurts: Hurt[] = Array.from({ length: HURTS }, () => ({ el: drawing('hurt', '-100 -100 200 200', [['edge', 'M-34-83Q0-102 34-83L30-77Q0-94-30-77z'], ['tip', 'M-8-84L0-99 8-84z']]), yaw: 0, left: 0, angle: NaN }));
  private readonly scope = h('div.scope', { hidden: true }, drawing('reticle', '-100 -100 200 200', [['thin', 'M-100 0H-6M6 0H100M0-100V-6M0 6V100M-4 18H4M-3 34H3M-2 50H2'], ['thick', 'M-100 0H-52M52 0H100M0 100V60']]));
  private readonly doneText = h('span', null);
  private readonly wheel = drawing('wheel-run', '0 0 48 48', [['track', 'M24 4a20 20 0 1 1 0 40 20 20 0 1 1 0-40z'], ['run', 'M24 4a20 20 0 1 1 0 40 20 20 0 1 1 0-40z']]);
  private readonly doing = h('div.doing', { hidden: true }, this.wheel, icon('reload'), icon('bandage'), this.doneText);
  private readonly veil = h('div.stun', { hidden: true });
  private readonly pain = h('div.pain', null);
  /** Outside the circle the edge of the picture turns blue. */
  private readonly burn = h('div.burn', { hidden: true });
  /** Behind the rest of the interface. */
  readonly back = h('div.bt-back', { 'aria-hidden': 'true' }, this.burn, this.scope, this.veil, this.pain);
  readonly el = h('div.bt-mid', { 'aria-hidden': 'true' }, ...this.hurts.map((x) => x.el), this.cross, this.hit, this.doing);

  private readonly setGap = varCell(this.cross, '--gap', 0.5); private readonly showCross = toggleCell(this.cross, 'off'); private readonly aiming = toggleCell(this.cross, 'aiming');
  private readonly setDone = varCell(this.doing, '--v'); private readonly healing = toggleCell(this.doing, 'healing'); private readonly setText = textCell(this.doneText); private readonly setVeil = varCell(this.veil, '--v', 0.05);
  private zoom = '';

  constructor(private readonly ctx: UiContext) {}

  hitMarker(e: BattleEvents['hitMarker']): void {
    this.hit.setAttribute('class', `hit${e.head ? ' head' : ''}${e.armour ? ' armour' : ''}${e.out ? ' out' : ''}`);
    const still = this.ctx.settings.value.reducedMotion, big = e.out ? 1.25 : 1;
    this.hit.animate([{ opacity: 1, transform: `scale(${still ? big : big * 1.35})` }, { opacity: 1, transform: `scale(${big})`, offset: 0.25 }, { opacity: 0, transform: `scale(${big})` }], { duration: e.out ? 620 : 340, easing: 'ease-out' });
  }

  hurt(e: BattleEvents['hurt']): void {
    this.pain.animate([{ opacity: Math.min(0.85, 0.3 + e.damage / 60) }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
    if (e.yaw === null) return;
    // The same attacker again refreshes his arc; otherwise the oldest one gives way.
    let slot = this.hurts[0]!;
    for (const s of this.hurts) { if (s.left > 0 && Math.abs(onScreen(s.yaw, e.yaw)) < 0.3) { slot = s; break; } if (s.left < slot.left) slot = s; }
    slot.yaw = e.yaw; slot.left = HURT_SECONDS;
  }

  clear(): void { for (const s of this.hurts) { s.left = 0; s.el.style.opacity = '0'; } }

  update(me: FighterStatus, camYaw: number, dt: number, height: number): void {
    const ground = me.mode === 'ground', gun = me.bag.slot < 3 || me.bag.slot === 4, scoped = ground && me.ads && me.scope > 1;
    this.showCross(!ground || scoped || !gun);
    this.aiming(me.ads);
    if (ground && !scoped) this.setGap(3 + spreadPixels(me.spread, height, this.ctx.settings.value.fov, me.ads ? me.scope : 1));
    const zoom = scoped ? String(me.scope) : '';
    if (zoom !== this.zoom) { this.zoom = zoom; this.scope.hidden = !scoped; if (zoom) this.scope.dataset['x'] = zoom; }
    if (this.burn.hidden === me.outside) this.burn.hidden = !me.outside;
    this.progress(me);
    const stunned = me.stunned > 0;
    if (this.veil.hidden === stunned) this.veil.hidden = !stunned;
    if (stunned) this.setVeil(ratio(me.stunned / 2.5));
    for (const s of this.hurts) this.turn(s, camYaw, dt);
  }

  private progress(me: FighterStatus): void {
    const heal = me.using, busy = heal !== null || (me.reloading > 0 && me.reloading < 1);
    if (this.doing.hidden === busy) this.doing.hidden = !busy;
    if (!busy) return;
    this.healing(heal !== null);
    this.setDone(ratio(heal ? heal.done : me.reloading));
    this.setText(heal ? itemName(this.ctx, heal.id) : this.ctx.i18n.t('act.reload'));
  }

  private turn(s: Hurt, camYaw: number, dt: number): void {
    if (s.left <= 0) return;
    s.left -= dt;
    const a = Math.round(onScreen(s.yaw, camYaw) * 57.2958);
    if (a !== s.angle) { s.angle = a; s.el.style.transform = `rotate(${a}deg)`; }
    s.el.style.opacity = s.left <= 0 ? '0' : Math.min(1, s.left / 0.7).toFixed(2);
  }
}
