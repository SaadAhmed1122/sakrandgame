import type { HudSnapshot, Localized } from '../../core/contracts';
import type { UiContext } from '../core/types';
import { h, ratio, setLoc, textCell, timerText, toggleCell, varCell } from '../core/dom';

/** The job board: title, what to do now, and whichever of timer, count and meter the job uses. */
export class MissionPlate {
  private readonly title = h('h2', null);
  private readonly objective = h('p.objective', { 'aria-live': 'polite' });
  private readonly time = h('span.mission-time.num', null);
  private readonly count = h('span.num', null);
  private readonly fill = h('i', null);
  private readonly bar = h('div.bar', null, this.fill);
  private readonly meterLabel = h('span', null);
  private readonly meterBar = h('div.bar.meter', null, h('i', null));
  private readonly progressRow = h('div.mission-row', null, this.bar, this.count);
  private readonly meterRow = h('div.mission-row', null, this.meterLabel, this.meterBar);
  readonly el = h('section.mission.plate', { hidden: true }, h('div.mission-head', null, this.title, this.time), this.objective, this.progressRow, this.meterRow);
  private readonly setTime = textCell(this.time);
  private readonly setCount = textCell(this.count);
  private readonly setMeter = textCell(this.meterLabel);
  private readonly setFill = varCell(this.bar, '--v');
  private readonly setMeterFill = varCell(this.meterBar, '--v');
  private readonly urgent = toggleCell(this.time, 'urgent');
  private readonly meterLow = toggleCell(this.meterBar, 'low');
  private lastTitle: Localized | null = null;
  private lastObjective = '';

  constructor(private readonly ctx: UiContext) {}

  update(hud: HudSnapshot): void {
    const { mission, activity } = hud;
    const title = mission?.title ?? activity?.title ?? null;
    if (this.el.hidden !== !title) this.el.hidden = !title;
    if (!title) { this.lastTitle = null; this.lastObjective = ''; return; }
    if (title.en !== this.lastTitle?.en) { this.lastTitle = title; setLoc(this.title, this.ctx.i18n, title); }
    const objective = mission?.objective.en ?? '';
    if (objective !== this.lastObjective) {
      this.lastObjective = objective;
      if (mission) setLoc(this.objective, this.ctx.i18n, mission.objective);
      this.objective.classList.remove('fresh');
      void this.objective.offsetWidth; // restart the highlight
      this.objective.classList.add('fresh');
    }
    this.objective.hidden = !objective;
    this.times(mission?.timeLeft ?? activity?.timeLeft ?? null);
    this.counts(mission?.progress ?? null, activity?.score ?? null);
    this.meter(mission?.meter ?? null);
  }

  private times(left: number | null): void {
    this.time.hidden = left === null;
    if (left === null) return;
    this.setTime(timerText(left));
    this.urgent(left <= 15);
  }

  private counts(progress: { value: number; max: number } | null, score: number | null): void {
    this.progressRow.hidden = !progress && score === null;
    this.bar.hidden = !progress;
    if (progress) {
      this.setFill(ratio(progress.value / Math.max(1e-6, progress.max)));
      this.setCount(`${Math.floor(progress.value)} / ${Math.round(progress.max)}`);
    } else if (score !== null) this.setCount(`${this.ctx.i18n.t('mg.score')} ${Math.round(score)}`);
  }

  private meter(meter: { label: string; value: number } | null): void {
    this.meterRow.hidden = !meter;
    if (!meter) return;
    this.setMeter(this.ctx.i18n.dynamic(`meter.${meter.label}`, this.ctx.i18n.dynamic(meter.label, meter.label)));
    this.setMeterFill(ratio(meter.value));
    this.meterLow(meter.value < 0.35);
  }
}
