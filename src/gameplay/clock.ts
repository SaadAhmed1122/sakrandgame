import { SPREAD } from '../data/shopHours';
import type { ClockSnapshot, SaveData, Weather } from '../core/contracts';
import { CLOCK } from '../data/balance';
import { TEXT } from './content/text';
import type { World } from './world';

const NEXT_WEATHER: readonly (readonly [Weather, number])[] = [['clear', 52], ['haze', 32], ['dust', 10], ['rain', 6]];
const OUTAGE_MINUTES = 40;

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0 in daylight, 1 at night, with dawn and dusk between. */
export const nightAt = (minutes: number): number => Math.max(1 - smooth(5.4 * 60, 6.8 * 60, minutes), smooth(18 * 60, 19.4 * 60, minutes));

/** Time of day, weather and load-shedding. */
export class WorldClock {
  readonly view: ClockSnapshot = { day: 1, minutes: CLOCK.startMinutes, night: 0, weather: 'clear', weatherBlend: 1, outage: false };
  /** Set while a wait objective fast-forwards. */
  skipping = false;
  private weatherUntil = 300;
  private forcedWeather: Weather | null = null;
  private forcedOutage = false;
  private sheddingStart = 0;
  private sheddingDay = 0;

  constructor(private readonly w: World) { this.planShedding(); }

  get hour(): number { return Math.floor(this.view.minutes / 60) % 24; }
  /** Continuous minutes since the start of day 1. */
  get total(): number { return this.view.day * 1440 + this.view.minutes; }
  get shopsOpen(): boolean { return this.view.minutes >= CLOCK.open && this.view.minutes < CLOCK.close; }
  /** The hour in which the keepers come and pull up their shutters. */
  get opening(): boolean { return this.view.minutes >= CLOCK.open - SPREAD && this.view.minutes < CLOCK.open; }
  get bazaarOpen(): boolean { return this.shopsOpen || (this.view.minutes >= CLOCK.nightBazaarOpen && this.view.minutes < CLOCK.nightBazaarClose); }

  step(dt: number): void {
    this.advance(dt * CLOCK.minutesPerSecond * (this.skipping ? CLOCK.skipFactor : 1));
    this.view.weatherBlend = Math.min(1, this.view.weatherBlend + dt / CLOCK.blendSeconds);
    this.stepWeather(dt);
    this.stepOutage();
    this.view.night = nightAt(this.view.minutes);
  }

  advance(minutes: number): void {
    this.view.minutes += minutes;
    while (this.view.minutes >= 1440) {
      this.view.minutes -= 1440;
      this.view.day++;
      this.planShedding();
      this.w.economy.newDay();
    }
  }

  /** Missions hold a weather until they release it with null. */
  forceWeather(weather: Weather | null): void {
    this.forcedWeather = weather;
    if (weather) this.setWeather(weather);
  }

  forceOutage(on: boolean): void {
    this.forcedOutage = on;
    this.setOutage(on);
  }

  restore(c: SaveData['clock']): void {
    this.view.day = c.day; this.view.minutes = c.minutes; this.view.weather = c.weather;
    this.view.weatherBlend = 1; this.view.night = nightAt(c.minutes);
    this.forcedWeather = null; this.forcedOutage = false; this.view.outage = false;
    this.planShedding();
  }

  private setWeather(weather: Weather): void {
    if (weather === this.view.weather) return;
    this.view.weather = weather;
    this.view.weatherBlend = 0;
  }

  private stepWeather(dt: number): void {
    if (this.forcedWeather) return;
    this.weatherUntil -= dt;
    if (this.weatherUntil > 0) return;
    this.setWeather(this.w.rng.weighted(NEXT_WEATHER));
    const rough = this.view.weather === 'dust' || this.view.weather === 'rain';
    this.weatherUntil = rough ? this.w.rng.range(70, 150) : this.w.rng.range(240, 600);
  }

  private planShedding(): void {
    this.sheddingDay = this.view.day;
    this.sheddingStart = this.w.rng.range(13 * 60, 22 * 60);
  }

  private stepOutage(): void {
    if (this.forcedOutage) return;
    const m = this.view.minutes;
    this.setOutage(this.sheddingDay === this.view.day && m >= this.sheddingStart && m < this.sheddingStart + OUTAGE_MINUTES);
  }

  private setOutage(on: boolean): void {
    if (on === this.view.outage) return;
    this.view.outage = on;
    this.w.toast(on ? TEXT.powerOut : TEXT.powerBack, on ? 'info' : 'good');
  }
}
