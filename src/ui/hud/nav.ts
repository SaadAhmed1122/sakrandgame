import type { SimView } from '../../core/contracts';
import { events } from '../../core/bus';
import type { UiContext } from '../core/types';
import { h, textCell } from '../core/dom';
import { icon, type IconName } from '../core/icons';
import { GuideVoice, RouteReader, type TurnKind } from '../core/guidance';

const ICON: Readonly<Record<TurnKind, IconName>> = { left: 'turnLeft', right: 'turnRight', back: 'turnBack', straight: 'up', arrive: 'pin' };
const EVERY = 0.2; // seconds between looks at the route

/** Turn-by-turn directions while driving to a target. */
export class NavPanel {
  private readonly arrow = h('div.nav-arrow', null);
  private readonly far = h('strong.num', null);
  private readonly text = h('span', null);
  readonly el = h('section.nav', { hidden: true }, this.arrow, h('div', null, this.far, this.text));
  private readonly setFar = textCell(this.far);
  private readonly setText = textCell(this.text);
  private readonly reader: RouteReader;
  private readonly voice = new GuideVoice();
  private kind: TurnKind | null = null;
  private wait = 0;

  constructor(private readonly ctx: UiContext) { this.reader = new RouteReader(ctx.city.json); }

  update(view: SimView, dt: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = EVERY;
    const { hud } = view, { t, distance, dynamic } = this.ctx.i18n;
    // Races have their own gates, and a walker sees the line on the map.
    const racing = view.markers.some((m) => m.kind === 'checkpoint');
    const step = hud.vehicle && !racing ? this.reader.next(hud.route, view.player.pose, view.player.pose.yaw) : null;
    const say = this.voice.step(step, EVERY, Math.abs(hud.vehicle?.kmh ?? 0));
    if (say) events.emit('guide', { id: say });
    if (this.el.hidden !== !step) this.el.hidden = !step;
    if (!step) return;
    if (step.kind !== this.kind) { this.kind = step.kind; this.arrow.replaceChildren(icon(ICON[step.kind])); }
    this.setFar(step.kind === 'back' ? '' : distance(step.distance));
    const name = step.street && dynamic(`road.${step.street.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`, step.street);
    this.setText(name || t(`nav.${step.kind}`));
  }
}
