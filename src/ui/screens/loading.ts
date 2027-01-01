import type { Screen, UiContext } from '../core/types';
import type { StringKey } from '../core/i18n';
import { h, ratio } from '../core/dom';

interface Photo { file: string; author: string; licence: string; tall?: boolean; alt: StringKey }
/** The only photos the game ships. Authors and licences from reference/README.md. */
export const PHOTOS: readonly Photo[] = [
  { file: 'dargah-street.webp', author: 'ArslanShahh', licence: 'CC BY-SA 4.0', alt: 'photo.alt_dargah' },
  { file: 'house-view-1.webp', author: 'Safdar Hisbani', licence: 'CC BY-SA 3.0', alt: 'photo.alt_roofs' },
  { file: 'dargah-front.webp', author: 'ArslanShahh', licence: 'CC BY-SA 4.0', alt: 'photo.alt_door', tall: true },
  { file: 'house-view-2.webp', author: 'Safdar Hisbani', licence: 'CC BY-SA 3.0', alt: 'photo.alt_roofs' },
];
const FACTS: readonly StringKey[] = ['fact.1', 'tip.1', 'fact.2', 'fact.3', 'tip.2', 'fact.4', 'fact.5', 'fact.7', 'tip.3', 'fact.6', 'fact.8'];
const FACT_SECONDS = 7;
let turn = Math.floor(Date.now() / 60000);

const pictureOf = (photo: Photo): HTMLImageElement => h('img', { src: `${import.meta.env.BASE_URL}photos/${photo.file}`, decoding: 'async', fetchpriority: 'high' });
let early: HTMLImageElement | null = null;
/** Fetches the photo of the next loading screen ahead of the town: on a slow line it would arrive after the wait is over. */
export function preparePhoto(): void { early ??= pictureOf(PHOTOS[turn % PHOTOS.length]!); }

export interface LoadingScreen extends Screen { progress(ratio: number, label: string): void }

export function loadingScreen(ctx: UiContext): LoadingScreen {
  const { t, dynamic } = ctx.i18n;
  const photo = PHOTOS[turn % PHOTOS.length]!;
  let fact = turn * 3;
  turn++;
  const img = early ?? pictureOf(photo);
  early = null; img.alt = t(photo.alt);
  const factEl = h('p.loading-fact', null, t(FACTS[fact % FACTS.length]!));
  const title = h('h1', { id: 'loading-title' }, t('loading.title'));
  const bar = h('div.loading-bar', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-labelledby': 'loading-title' }, h('i', null));
  const el = h('section.screen.loading', { role: 'dialog', 'aria-labelledby': 'loading-title' },
    h('div', { class: `loading-photo ${photo.tall ? 'tall' : ''}` }, img),
    h('div.loading-panel', null, h('div.hem', null), factEl, h('div.loading-line', null, title, bar),
      h('p.loading-credit', null, t('loading.photo', { author: `\u2066${photo.author}\u2069`, licence: `\u2066${photo.licence}\u2069` }))));
  let time = 0, done = 0;
  return {
    el,
    onBack: () => true,
    progress(value, label) {
      const p = done = Math.max(done, ratio(value)); // downloading and starting count as one way, and a bar never runs back
      bar.style.setProperty('--p', p.toFixed(3));
      bar.setAttribute('aria-valuenow', String(Math.round(p * 100)));
      title.textContent = p >= 1 ? t('loading.ready') : dynamic(label.startsWith('loading.') ? label : `loading.${label}`, t('loading.title'));
    },
    update(dt) {
      time += dt;
      if (time < FACT_SECONDS) return;
      time = 0;
      factEl.textContent = t(FACTS[++fact % FACTS.length]!);
    },
  };
}
