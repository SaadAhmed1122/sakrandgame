import type { Screen, UiContext } from '../core/types';
import type { StringKey } from '../core/i18n';
import { h } from '../core/dom';
import { board, inGame } from '../core/board';

const ENTRIES: readonly (readonly [StringKey, StringKey])[] = [
  ['credits.map', 'credits.map_text'], ['credits.photos', 'credits.photos_text'], ['credits.fonts', 'credits.fonts_text'],
  ['credits.engine', 'credits.engine_text'], ['credits.sound', 'credits.sound_text'], ['credits.note', 'credits.note_text'],
];
const LINKS: readonly (readonly [string, string])[] = [
  ['openstreetmap.org/copyright', 'https://www.openstreetmap.org/copyright'],
  ['CDLA Permissive 2.0', 'https://cdla.dev/permissive-2-0/'],
  ['incompetech.com', 'https://incompetech.com'],
  ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
  ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
  ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'],
];

export function creditsScreen(ctx: UiContext): Screen {
  const { t } = ctx.i18n;
  const list = h('dl.credits', null);
  for (const [title, text] of ENTRIES) list.append(h('dt', null, t(title)), h('dd', null, t(text)));
  const links = h('p.links', { lang: 'en', dir: 'ltr' }, ...LINKS.map(([name, href]) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, name)));
  return board(ctx, { title: t('credits.title'), cloth: !inGame(ctx), body: [list, links] });
}
