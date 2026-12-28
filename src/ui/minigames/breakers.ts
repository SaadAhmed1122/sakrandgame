import type { StringKey } from '../core/i18n';
import { button, h } from '../core/dom';
import { uiSound } from '../core/sound';
import type { GameDeps, MiniGame } from './game';

const AREAS = ['lailabad', 'old_sakrand', 'asghar', 'hussainabad', 'wapda', 'azeem'] as const;
const TRIES = 3;

export interface Puzzle { loads: number[]; capacity: number[] }

/** Loads that are certain to fit: shared out first, then each transformer gets a little spare. */
export function makePuzzle(random: () => number): Puzzle {
  const loads = AREAS.map(() => 2 + Math.floor(random() * 7)), order = AREAS.map((_, i) => i).sort((a, b) => loads[b]! - loads[a]! || a - b), capacity = [0, 0, 0];
  order.forEach((area, i) => { capacity[i < 3 ? i : random() < 0.5 ? 2 - (i % 3) : i % 3]! += loads[area]!; });
  const spare = Math.floor(random() * 3);
  return { loads, capacity: capacity.map((c, i) => c + (i === spare ? 1 : 0)) };
}

export const carried = (loads: readonly number[], where: readonly number[], transformer: number): number => loads.reduce((sum, l, i) => sum + (where[i] === transformer ? l : 0), 0);

/** Share six areas among three transformers without overloading any. */
export class BreakersGame implements MiniGame {
  readonly el: HTMLElement;
  readonly foot: readonly HTMLElement[];
  private readonly puzzle = makePuzzle(Math.random);
  private readonly where: number[] = AREAS.map(() => -1);
  private readonly areas: HTMLButtonElement[];
  private readonly gauges: HTMLElement[];
  private readonly note = h('p.mg-note', { role: 'status' });
  private tries = TRIES;
  private wait = -1;

  constructor(private readonly d: GameDeps) {
    const { t } = d.ctx.i18n;
    this.areas = AREAS.map((_, i) => { const b = h('button.area', { type: 'button' }); b.addEventListener('click', () => this.move(i)); return b; });
    this.gauges = this.puzzle.capacity.map(() => h('div.transformer', null));
    this.el = h('div.breakers', null, h('div.areas', null, ...this.areas), h('div.transformers', null, ...this.gauges), this.note);
    this.foot = [button(t('mg.breakers.close'), () => this.close(), { icon: 'lights', sound: null })];
    this.paint();
  }

  get scoreText(): string { return `${this.d.ctx.i18n.t('mg.tries')} ${this.tries}`; }
  timeUp(): void { this.d.end({ score: 0, success: false }); }

  update(dt: number): void {
    if (this.wait < 0) return;
    this.wait -= dt;
    if (this.wait <= 0) { this.wait = -1; this.d.end({ score: this.tries, success: true, note: this.d.ctx.i18n.t('mg.breakers.good') }); }
  }

  private move(i: number): void {
    if (this.wait >= 0) return;
    this.where[i] = (this.where[i]! + 1) % 3;
    this.el.classList.remove('tripped');
    this.note.textContent = '';
    uiSound('breaker');
    this.paint();
  }

  private paint(): void {
    const { t } = this.d.ctx.i18n, { loads, capacity } = this.puzzle;
    this.areas.forEach((b, i) => {
      const at = this.where[i]!, place = at < 0 ? t('mg.breakers.unassigned') : t('mg.breakers.transformer', { n: at + 1 });
      b.dataset['at'] = String(at);
      b.replaceChildren(h('span.grow', null, h('b', null, t(`district.${AREAS[i]!}` as StringKey)), h('small', null, place)), h('span.num', null, `${loads[i]} MW`), h('i.lever', null));
    });
    this.gauges.forEach((g, i) => {
      const load = carried(loads, this.where, i), max = capacity[i]!;
      g.className = `transformer ${load > max ? 'over' : load === max ? 'full' : ''}`;
      g.style.setProperty('--v', String(Math.min(1, load / max)));
      g.replaceChildren(h('b', null, t('mg.breakers.transformer', { n: i + 1 })), h('div.bar', null, h('i', null)), h('span.num', null, t('mg.breakers.unit', { a: load, b: max })));
    });
  }

  private close(): void {
    const { t } = this.d.ctx.i18n, { loads, capacity } = this.puzzle;
    if (this.wait >= 0) return;
    if (this.where.includes(-1)) { this.note.textContent = t('mg.breakers.missing'); uiSound('error'); return; }
    if (capacity.every((max, i) => carried(loads, this.where, i) <= max)) { this.el.classList.add('live'); this.note.textContent = t('mg.pass'); uiSound('good'); this.wait = 1.1; return; }
    this.tries--;
    uiSound('trip');
    this.el.classList.add('tripped');
    this.note.textContent = t('mg.breakers.trip', { n: this.tries });
    if (this.tries <= 0) this.timeUp();
  }
}
