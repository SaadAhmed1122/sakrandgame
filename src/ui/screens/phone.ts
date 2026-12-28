import type { MissionListItem } from '../../core/contracts';
import { intents } from '../../core/bus';
import type { Screen, UiContext } from '../core/types';
import type { StringKey } from '../core/i18n';
import { button, h, locSpan } from '../core/dom';
import { icon, type IconName } from '../core/icons';
import { mapScreen } from './map';
import { saveScreen } from './saves';

type AppId = 'missions' | 'contacts' | 'bank' | 'stats';
const CONTACTS = ['amma', 'bilawal', 'rafiq', 'rashida', 'sikandar', 'farzana', 'yousuf', 'shah'] as const;
const CONTACT_PLACE: Readonly<Record<(typeof CONTACTS)[number], string>> = { amma: 'safehouse', bilawal: 'bus_stop', rafiq: 'garage', rashida: 'cinema_chowk', sikandar: 'dargah', farzana: 'hospital', yousuf: 'grid', shah: 'police' };
const STATUS: Readonly<Record<MissionListItem['status'], StringKey>> = { locked: 'status.locked', available: 'status.available', active: 'status.active', done: 'status.completed' };
let lastApp: AppId = 'missions';

/** GPS to a place, then back to the game. */
function routeTo(ctx: UiContext, place: string): void {
  let spot;
  try { spot = ctx.city.placeRoadside(place); } catch (err) { console.error(`No route: unknown place "${place}"`, err); ctx.announce(ctx.i18n.t('phone.no_route')); return; }
  ctx.waypoint = { x: spot.x, z: spot.z };
  intents.emit('setWaypoint', ctx.waypoint);
  ctx.resume();
}

function missions(ctx: UiContext): Node[] {
  const { t, money, dynamic } = ctx.i18n;
  const list = ctx.sim()?.missions() ?? [];
  if (!list.length) return [h('p.empty', null, t('phone.no_missions'))];
  const out: Node[] = [];
  let chapter = -1, group: HTMLElement | null = null;
  const rank = { active: 0, available: 1, done: 3, locked: 2 } as const;
  const open = list.filter((m) => rank[m.status] < 2);
  if (!open.length) out.push(h('p.lead', null, t('phone.no_missions')));
  // Chapters with something to do come first; the shops of the town are one of them.
  const live = new Set(open.map((m) => m.chapter));
  for (const m of [...list.filter((l) => live.has(l.chapter)), ...list.filter((l) => !live.has(l.chapter))]) {
    if (m.chapter !== chapter) {
      chapter = m.chapter;
      group = h('ul.rows', null);
      out.push(h('h2.group', null, dynamic(`chapter.${chapter}`, String(chapter))), group);
    }
    const act = m.status === 'available' ? button(t('phone.start'), () => { ctx.resume(); intents.emit('startMission', { id: m.id }); })
      : m.status === 'active' ? button(t('phone.route'), () => routeTo(ctx, m.place), { kind: 'quiet', icon: 'pin' }) : null;
    group!.append(h('li', { class: `row is-${m.status}` }, icon(m.status === 'locked' ? 'lock' : m.status === 'done' ? 'check' : 'flag'),
      h('span.grow', null, locSpan(ctx.i18n, m.title, 'name'), h('p.small', null, t(STATUS[m.status]))), h('span.price', null, money(m.reward)), act));
  }
  return out;
}

function contacts(ctx: UiContext): Node[] {
  const { t } = ctx.i18n;
  return [h('ul.rows', null, ...CONTACTS.map((c) => h('li.row', null, icon('person'), h('span.grow', null, h('h3', null, t(`contact.${c}`)), h('p.small', null, t(`contact.${c}_info`))), button(t('phone.route'), () => routeTo(ctx, CONTACT_PLACE[c]), { kind: 'quiet', icon: 'pin' }))))];
}

function bank(ctx: UiContext): Node[] {
  const { t, money } = ctx.i18n;
  const rows = ctx.ledger.map((e) => h('li.row', null, h('span', { class: `grow price ${e.delta < 0 ? 'out' : ''}` }, `${e.delta > 0 ? '+' : ''}${money(e.delta)}`), h('span.num', null, money(e.balance))));
  return [h('p.balance', null, h('span', null, t('phone.balance')), h('strong', null, money(ctx.sim()?.view.hud.money ?? 0))), h('h2.group', null, t('phone.recent')), rows.length ? h('ul.rows', null, ...rows) : h('p.empty', null, t('phone.no_transactions'))];
}

function statValue(ctx: UiContext, key: string, value: number): string {
  if (key === 'walked' || key === 'driven') return ctx.i18n.distance(value);
  if (key === 'top_speed') return `\u2066${Math.round(value)} km/h\u2069`;
  if (key === 'earned' || key === 'spent' || key === 'best_fish') return ctx.i18n.money(value);
  if (key === 'time') return `\u2066${Math.floor(value / 3600)}:${String(Math.floor(value / 60) % 60).padStart(2, '0')}\u2069`;
  if (key === 'food') return `\u2066${Math.round(value)}%\u2069`;
  return String(Math.round(value));
}

function stats(ctx: UiContext): Node[] {
  const values = Object.entries(ctx.sim()?.stats() ?? {});
  if (!values.length) return [h('p.empty', null, ctx.i18n.t('phone.no_stats'))];
  const list = h('dl.stats', null);
  for (const [raw, value] of values) {
    const key = raw.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
    list.append(h('div', null, h('dt', null, ctx.i18n.dynamic(`stat.${key}`, key.replaceAll('_', ' '))), h('dd', null, statValue(ctx, key, value))));
  }
  return [list];
}

const APPS: Readonly<Record<AppId, { icon: IconName; build(ctx: UiContext): Node[] }>> = {
  missions: { icon: 'flag', build: missions }, contacts: { icon: 'person', build: contacts }, bank: { icon: 'bank', build: bank }, stats: { icon: 'stats', build: stats },
};

/** A handset lying on its side: app rail on one edge, the open app on the screen. */
export function phoneScreen(ctx: UiContext, openCamera?: () => void): Screen {
  const { t } = ctx.i18n;
  const title = h('h1', { id: 'phone-title' });
  const body = h('div.board-body', { role: 'tabpanel', 'aria-labelledby': 'phone-title' });
  const rail = h('div.rail', { role: 'tablist', 'aria-label': t('phone.title') });
  const show = (id: AppId): void => {
    lastApp = id;
    title.textContent = t(`phone.${id}`);
    body.replaceChildren(...APPS[id].build(ctx));
    body.scrollTop = 0;
    for (const el of rail.children) if (el.getAttribute('role') === 'tab') el.setAttribute('aria-selected', String(el.id === `app-${id}`));
  };
  const item = (text: string, name: IconName, go: () => void): HTMLButtonElement => { const b = button(text, go, { kind: 'quiet', icon: name }); b.className = 'btn app'; return b; };
  for (const id of Object.keys(APPS) as AppId[]) {
    const b = item(t(`phone.${id}`), APPS[id].icon, () => show(id));
    b.id = `app-${id}`;
    b.setAttribute('role', 'tab');
    if (id === lastApp) b.dataset['autofocus'] = '';
    rail.append(b);
  }
  rail.append(item(t('phone.map'), 'map', () => ctx.screens.open('map', mapScreen(ctx))));
  if (openCamera) rail.append(item(t('phone.camera'), 'camera', () => { ctx.resume(); openCamera(); }));
  rail.append(item(t('pause.save'), 'save', () => ctx.screens.open('save', saveScreen(ctx))));
  const close = button(t('common.close'), () => ctx.screens.back(), { kind: 'icon', icon: 'close', sound: null });
  const el = h('section.screen.phone', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'phone-title' },
    h('div.handset', null, rail, h('div.phone-page', null, h('header.board-head', null, title, close), h('div.hem', null), body)));
  show(lastApp);
  return { el };
}
