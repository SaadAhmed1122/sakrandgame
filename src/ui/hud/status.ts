import type { ClockSnapshot, HudSnapshot, Weather } from '../../core/contracts';
import type { UiContext } from '../core/types';
import { clockText, h, textCell } from '../core/dom';
import { icon, type IconName } from '../core/icons';

const WEATHER_ICON: Readonly<Record<Weather, IconName>> = { clear: 'sun', haze: 'haze', dust: 'dust', rain: 'rain' };

/** Money, stars, clock and weather. */
export class StatusCorner {
  private readonly money = h('strong.money.num', null);
  private readonly delta = h('span.delta.num', { 'aria-hidden': 'true' });
  private readonly stars = h('div.stars', { role: 'img' }, ...Array.from({ length: 5 }, () => icon('star')));
  private readonly time = h('span.num', null);
  private readonly weather = h('span.weather', { role: 'img' });
  private readonly outage: HTMLElement;
  readonly el: HTMLElement;
  private readonly setMoney = textCell(this.money);
  private readonly setTime = textCell(this.time);
  private shown = NaN;
  private lastStars = -1;
  private lastEvading = false;
  private lastSky = '';

  constructor(private readonly ctx: UiContext) {
    this.outage = h('p.outage.small', { hidden: true }, ctx.i18n.t('hud.outage'));
    this.el = h('div.status', null, h('div.cash', null, this.delta, this.money), this.stars, h('div.clock', null, this.weather, this.time), this.outage);
  }

  update(hud: HudSnapshot, clock: ClockSnapshot, dt: number): void {
    if (Number.isNaN(this.shown)) this.shown = hud.money;
    if (this.shown !== hud.money) {
      const step = (hud.money - this.shown) * Math.min(1, dt * 7);
      this.shown = Math.abs(hud.money - this.shown) < 1 || this.ctx.settings.value.reducedMotion ? hud.money : this.shown + step;
    }
    this.setMoney(this.ctx.i18n.money(this.shown));
    this.setTime(clockText(clock.minutes));
    this.updateStars(hud.stars, hud.evading);
    const night = clock.night > 0.5 && (clock.weather === 'clear' || clock.weather === 'haze');
    const sky = `${clock.weather}${night}`;
    if (sky !== this.lastSky) {
      this.lastSky = sky;
      this.weather.replaceChildren(icon(night ? 'moon' : WEATHER_ICON[clock.weather]));
      this.weather.setAttribute('aria-label', this.ctx.i18n.t(`weather.${clock.weather}`));
    }
    if (this.outage.hidden === clock.outage) this.outage.hidden = !clock.outage;
  }

  private updateStars(stars: number, evading: boolean): void {
    if (stars === this.lastStars && evading === this.lastEvading) return;
    this.lastStars = stars; this.lastEvading = evading;
    this.stars.classList.toggle('evading', evading);
    this.stars.classList.toggle('none', stars === 0);
    this.stars.setAttribute('aria-label', this.ctx.i18n.t('hud.wanted', { n: stars }));
    [...this.stars.children].forEach((el, i) => el.classList.toggle('on', i < stars));
  }

  moneyMoved(delta: number): void {
    if (!delta) return;
    this.delta.textContent = `${delta > 0 ? '+' : ''}${this.ctx.i18n.money(delta)}`;
    this.delta.className = `delta num ${delta > 0 ? 'in' : 'out'}`;
    void this.delta.offsetWidth; // restart the animation
    this.delta.classList.add('go');
  }
}
