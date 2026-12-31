import type { GameEvents, HudSnapshot, VehicleId } from '../../core/contracts';
import { intents } from '../../core/bus';
import type { UiContext } from '../core/types';
import { VEHICLES } from '../../data/balance';
import { h, ratio, textCell, toggleCell, varCell } from '../core/dom';
import { icon, type IconName } from '../core/icons';

const TOP: Readonly<Record<VehicleId, number>> = { motorbike: 110, rickshaw: 60, van: 120, sedan: 160, hatchback: 140, truck: 100, tractor_trolley: 45, bus: 110, police_pickup: 160, ambulance: 140, chingchi: 50, loader: 110, donkey_cart: 25 };
const NS = 'http://www.w3.org/2000/svg';

function dial(): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 200 122');
  svg.setAttribute('aria-hidden', 'true');
  const ticks = Array.from({ length: 11 }, (_, i) => `<path class="tick" transform="rotate(${-90 + i * 18} 100 108)" d="M100 24v${i % 5 ? 7 : 12}"/>`).join('');
  svg.innerHTML = `<path class="track" pathLength="100" d="M12 108A88 88 0 0 1 188 108"/><path class="value" pathLength="100" d="M12 108A88 88 0 0 1 188 108"/>${ticks}`;
  return svg;
}

/** Survives a rebuild of the HUD in another language. */
let playing: GameEvents['nowPlaying'] = null;

/** Speed, fuel, condition and radio while driving. */
export class Speedo {
  private readonly speed = h('strong', null);
  private readonly unit = h('span', null);
  private readonly fuel: HTMLElement;
  private readonly body: HTMLElement;
  private readonly radio = h('span', null);
  private readonly track = h('span.song', { lang: 'en', dir: 'ltr' });
  private readonly radioRow = h('button.radio', { type: 'button', tabindex: -1 }, icon('radio'), h('span.station', null, this.radio, this.track));
  readonly el: HTMLElement;
  private readonly setSpeed = textCell(this.speed);
  private readonly setUnit = textCell(this.unit);
  private readonly setRadio = textCell(this.radio);
  private readonly setDial: (v: number) => void;
  private readonly setFuel: (v: number) => void;
  private readonly setBody: (v: number) => void;
  private readonly lowFuel: (on: boolean) => void;
  private readonly lowBody: (on: boolean) => void;

  constructor(private readonly ctx: UiContext) {
    const gauge = (name: IconName, label: string): HTMLElement => h('div.gauge', { role: 'img', 'aria-label': label }, icon(name), h('div.bar', null, h('i', null)));
    this.fuel = gauge('fuel', ctx.i18n.t('hud.fuel'));
    this.body = gauge('wrench', ctx.i18n.t('hud.body'));
    this.el = h('section.speedo', { hidden: true }, h('div.dial', null, dial(), h('div.speed.num', null, this.speed, this.unit)), h('div.gauges', null, this.fuel, this.body), this.radioRow);
    this.radioRow.title = ctx.i18n.t('act.next_track');
    this.radioRow.addEventListener('click', () => intents.emit('nextTrack', {}));
    this.song(playing);
    this.setDial = varCell(this.el, '--speed');
    this.setFuel = varCell(this.fuel, '--v');
    this.setBody = varCell(this.body, '--v');
    this.lowFuel = toggleCell(this.fuel, 'low');
    this.lowBody = toggleCell(this.body, 'low');
  }

  song(s: GameEvents['nowPlaying']): void { playing = s; this.track.textContent = s ? `♪ ${s.title} · ${s.artist}` : ''; }

  update(hud: HudSnapshot): void {
    const v = hud.vehicle;
    if (this.el.hidden !== !v) this.el.hidden = !v;
    if (!v) return;
    const { t } = this.ctx.i18n, mph = this.ctx.settings.value.units === 'mph';
    this.setSpeed(String(Math.round(Math.abs(v.kmh) * (mph ? 0.621371 : 1))));
    this.setUnit(v.kmh < -1 ? t('hud.reverse') : t(mph ? 'set.unit_mph' : 'set.unit_kmh'));
    this.setDial(ratio(Math.abs(v.kmh) / TOP[v.type]));
    const animal = VEHICLES[v.type].animal === true;
    if (this.fuel.hidden !== animal) this.fuel.hidden = this.body.hidden = this.radioRow.hidden = animal;
    this.setFuel(ratio(v.fuel));
    this.setBody(ratio(v.health));
    this.lowFuel(v.fuel < 0.15);
    this.lowBody(v.health < 0.3);
    this.setRadio(this.ctx.i18n.dynamic(`radio.${v.radio}`, t('radio.0')));
  }
}
