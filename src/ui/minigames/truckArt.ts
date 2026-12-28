import type { StringKey } from '../core/i18n';
import { button, h } from '../core/dom';
import { icon } from '../core/icons';
import { uiSound } from '../core/sound';
import type { GameDeps, MiniGame } from './game';

export interface Panel { motif: number; colour: number }
const COLOURS = ['#a32b22', '#1d6b57', '#24407e', '#c26a12'] as const;
const GOLD = '#f7c163', BONE = '#f6ecd8';
const petal = (n: number, body: string): string => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i})">${body}</g>`).join('');
/** Bird, flower, fish, star. */
const MOTIFS = [
  `<path d="M-30 6Q-20-16 4-14Q12-30 24-26L36-20 25-16Q26 6 4 12Q-10 16-20 12L-38 26-34 10z" fill="${BONE}"/><path d="M-12-2Q2-14 12-2Q2 8-12-2z" fill="${GOLD}"/><path d="M-34 12Q-50 4-46-10Q-34-4-28 4zM-34 16Q-52 18-54 6" fill="${GOLD}"/><circle cx="22" cy="-20" r="2.500" fill="#0d1228"/><path d="M2 12v12M9 11v12" stroke="${GOLD}" stroke-width="3"/>`,
  petal(8, `<ellipse cy="-19" rx="8.500" ry="14" fill="${BONE}"/><ellipse cy="-17" rx="3.500" ry="8" fill="${GOLD}"/>`) + `<circle r="9" fill="${GOLD}"/><circle r="4" fill="#0d1228"/>`,
  `<path d="M-34 0Q-8-26 22 0Q-8 26-34 0z" fill="${BONE}"/><path d="M18 0L40-16 34 0 40 16z" fill="${GOLD}"/><path d="M-14-10q8 10 0 20M-3-12q9 12 0 24M8-9q6 9 0 18" stroke="#0d1228" stroke-width="2.500" fill="none"/><circle cx="-23" cy="-3" r="2.500" fill="#0d1228"/>`,
  petal(8, `<path d="M0-34L8-10H-8z" fill="${BONE}"/>`) + `<circle r="13" fill="${GOLD}"/>` + petal(8, '<path d="M0-10L3-3H-3z" fill="#0d1228"/>'),
] as const;

/** Panels are numbered left to right, top row first: 0 1 2 / 3 4 5. */
export function wishes(p: readonly Panel[]): [centre: boolean, mirror: boolean, colour: boolean] {
  const same = (a: number, b: number): boolean => p[a]!.motif === p[b]!.motif && p[a]!.colour === p[b]!.colour;
  const touching = [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 4], [2, 5]] as const;
  return [p[1]!.motif === 0 && p[4]!.motif === 0, same(0, 2) && same(3, 5), touching.every(([a, b]) => p[a]!.colour !== p[b]!.colour)];
}

/** Six panels on the side of a truck and three wishes from Ustad Rafiq. */
export class TruckArtGame implements MiniGame {
  readonly el: HTMLElement;
  readonly foot: readonly HTMLElement[];
  private readonly panels: Panel[];
  private readonly buttons: HTMLButtonElement[];
  private readonly list: HTMLElement[];
  private chosen = 0;

  constructor(private readonly d: GameDeps) {
    const { t } = d.ctx.i18n;
    // Start from a mix in which no wish is fulfilled yet.
    this.panels = [{ motif: 1, colour: 0 }, { motif: 2, colour: 0 }, { motif: 3, colour: 1 }, { motif: 2, colour: 1 }, { motif: 1, colour: 1 }, { motif: 3, colour: 2 }];
    this.buttons = this.panels.map((_, i) => { const b = h('button.art', { type: 'button' }); b.addEventListener('click', () => { this.chosen = i; uiSound('move'); this.paint(); }); return b; });
    this.list = (['w_centre', 'w_mirror', 'w_colour'] as const).map((w) => h('li', null, icon('check'), h('span', null, t(`mg.truck_art.${w}`))));
    const tools = h('div.art-tools', null, button(t('mg.truck_art.motif'), () => this.change('motif'), { kind: 'quiet', icon: 'star', sound: null }), button(t('mg.truck_art.colour'), () => this.change('colour'), { kind: 'quiet', icon: 'rotate', sound: null }));
    this.el = h('div.truck-art', null, h('div.truck-side', { dir: 'ltr' }, ...this.buttons), h('div.art-side', null, tools, h('ol.wishes', null, ...this.list)));
    this.foot = [button(t('mg.truck_art.finish'), () => this.timeUp(), { icon: 'check' })];
    this.paint();
  }

  private score(): number { return wishes(this.panels).filter(Boolean).length; }
  get scoreText(): string { return `${this.d.ctx.i18n.t('mg.score')} ${this.score()} / 3`; }
  timeUp(): void { this.d.end({ score: this.score(), success: this.score() >= this.d.need }); }
  update(): void { /* nothing moves here */ }

  private change(what: 'motif' | 'colour'): void { const p = this.panels[this.chosen]!; p[what] = (p[what] + 1) % 4; uiSound('brush'); this.paint(); }

  private paint(): void {
    const { t } = this.d.ctx.i18n;
    this.buttons.forEach((b, i) => {
      const p = this.panels[i]!;
      b.innerHTML = `<svg viewBox="-60 -46 120 92" aria-hidden="true"><rect x="-60" y="-46" width="120" height="92" fill="${COLOURS[p.colour]}"/><rect x="-54" y="-40" width="108" height="80" fill="none" stroke="${GOLD}" stroke-width="3"/>${[[-46, -32], [46, -32], [-46, 32], [46, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${BONE}"/>`).join('')}${MOTIFS[p.motif]}</svg>`;
      b.setAttribute('aria-pressed', String(i === this.chosen));
      b.setAttribute('aria-label', `${t('mg.truck_art.panel', { n: i + 1 })}: ${t(`mg.truck_art.motif_${p.motif}` as StringKey)}, ${p.colour + 1}`);
    });
    wishes(this.panels).forEach((ok, i) => this.list[i]!.classList.toggle('ok', ok));
  }
}
