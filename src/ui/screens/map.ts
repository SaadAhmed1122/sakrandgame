import type { PlaceData } from '../../core/contracts';
import { intents } from '../../core/bus';
import type { Screen, UiContext } from '../core/types';
import { button, h } from '../core/dom';
import { routeLength } from '../core/guidance';
import { icon } from '../core/icons';
import { GROUPS, mapPlaces, placeGroup, placeIcon, type PlaceGroup } from '../core/places';
import { board, inGame } from '../core/board';
import { MapCanvas, type MapPoint } from './mapCanvas';
import { attachMapGestures } from './mapGestures';

/** Metres per minute through town, for the estimate on the card. */
const PACE = 520;

export function mapScreen(ctx: UiContext): Screen {
  const { t, lang, distance } = ctx.i18n;
  const map = new MapCanvas(ctx), me = ctx.sim()?.view.player.pose;
  map.el.setAttribute('aria-label', `${t('map.title')}. ${t('map.keys')}`);
  const title = h('strong', null), about = h('p', { role: 'status' }), sign = h('div.map-sign', null);
  const go = button(t('map.directions'), () => { if (map.picked) setPoint(map.picked); }, { icon: 'route' });
  const stop = button(t('map.clear'), () => { setPoint(null); close(); }, { kind: 'quiet', icon: 'close' });
  const card = h('section.map-card', { hidden: true }, sign, h('div.grow', null, title, about), go, stop);
  const help = h('p.map-status', null, t('map.help'));

  const setPoint = (p: MapPoint | null): void => {
    ctx.waypoint = p;
    if (inGame(ctx)) intents.emit('setWaypoint', p);
    map.view.dirty = true;
    describe();
  };
  /** Along the streets when the route goes there, otherwise as the crow flies. */
  const describe = (): void => {
    const p = map.picked, on = Boolean(p && ctx.waypoint && p.x === ctx.waypoint.x && p.z === ctx.waypoint.z), route = ctx.sim()?.view.hud.route ?? [];
    go.hidden = on || !inGame(ctx); stop.hidden = !ctx.waypoint;
    if (!p || !me) { about.textContent = ''; return; }
    const far = on && route.length > 1 ? routeLength(route) : Math.hypot(p.x - me.x, p.z - me.z);
    about.textContent = on ? `${distance(far)} · ${t('map.minutes', { n: Math.max(1, Math.round(far / PACE)) })}` : t('map.away', { d: distance(far) });
  };
  const open = (p: MapPoint, place: PlaceData | null): void => {
    map.picked = p;
    title.textContent = place ? ctx.city.placeName(place.id, lang) : districtName(ctx, p);
    sign.replaceChildren(icon(place ? placeIcon(place) : 'pin'));
    sign.style.setProperty('--c', place ? GROUPS[placeGroup(place)].map : '#e5392f');
    card.hidden = false; help.hidden = true;
    map.view.dirty = true;
    describe();
  };
  const close = (): void => { map.picked = null; card.hidden = true; help.hidden = false; map.view.dirty = true; };
  const choose = (p: PlaceData, glide: boolean): void => {
    const at = ctx.city.placeRoadside(p.id);
    if (glide) map.view.show(p.x, -p.y, Math.max(map.view.scale, 0.9));
    open({ x: at.x, z: at.z }, p);
  };
  attachMapGestures(map.el, map.view, (px, py) => {
    const p = map.placeAt(px, py);
    if (p) choose(p, false); else open(map.toWorld(px, py), null);
  });
  if (ctx.waypoint) {
    const { x, z } = ctx.waypoint;
    open(ctx.waypoint, mapPlaces(ctx.city.json).find((p) => { const at = ctx.city.placeRoadside(p.id); return at.x === x && at.z === z; }) ?? null);
  }

  const tools = h('div.map-tools', null,
    button(t('map.zoom_in'), () => map.view.zoom(1.6), { kind: 'icon', icon: 'plus' }), button(t('map.zoom_out'), () => map.view.zoom(1 / 1.6), { kind: 'icon', icon: 'minus' }),
    button(t('map.centre'), () => { const p = ctx.sim()?.view.player.pose; if (p) map.view.show(p.x, p.z); }, { kind: 'icon', icon: 'centre' }));
  const stage = h('div.map-stage', null, map.el, tools, h('div.map-note', null, help, card), h('p.map-credit', { lang: 'en', dir: 'ltr' }, '© OpenStreetMap contributors, ODbL'));
  const side = sidePanel(ctx, map, (p) => choose(p, true));
  const screen = board(ctx, { title: t('map.title'), size: 'wide', cls: 'map', body: [side, stage] });
  return { el: screen.el, update: (dt) => map.frame(dt), onBack: () => { if (card.hidden || ctx.waypoint) return false; close(); return true; } };
}

function districtName(ctx: UiContext, p: MapPoint): string {
  const id = ctx.city.districtAt(p.x, p.z), d = ctx.city.json.districts.find((it) => it.id === id);
  return d ? ctx.i18n.dynamic(`district.${d.id}`, d.name) : ctx.i18n.t('map.point');
}

/** Search, filters and the same places as a list, nearest first, so the map also works without a pointer. */
function sidePanel(ctx: UiContext, map: MapCanvas, choose: (p: PlaceData) => void): HTMLElement {
  const { t, lang, distance } = ctx.i18n, me = ctx.sim()?.view.player.pose;
  const far = (p: PlaceData): number => (me ? Math.hypot(p.x - me.x, -p.y - me.z) : 0);
  const all = [...mapPlaces(ctx.city.json)].sort((a, b) => far(a) - far(b));
  const list = h('ul.place-list', { 'aria-label': t('map.places') });
  const search = h('input.map-search', { type: 'search', placeholder: t('map.search'), 'aria-label': t('map.search'), autocomplete: 'off', spellcheck: 'false' });
  const found = (): PlaceData[] => {
    const q = search.value.trim().toLowerCase();
    // The English name also matches, because that is what most keyboards type.
    return all.filter((p) => !map.hidden.has(placeGroup(p)) && (!q || ctx.city.placeName(p.id, lang).toLowerCase().includes(q) || p.name.toLowerCase().includes(q)));
  };
  const fill = (): void => {
    const rows = found().map((p) => {
      const b = h('button.btn.place', { type: 'button', style: `--c:${GROUPS[placeGroup(p)].color}` }, icon(placeIcon(p)), h('span.grow', null, ctx.city.placeName(p.id, lang)), me ? h('span.num.far', null, distance(far(p))) : null);
      b.addEventListener('click', () => choose(p));
      return h('li', null, b);
    });
    list.replaceChildren(...(rows.length ? rows : [h('li.none', null, t('map.nothing'))]));
  };
  search.addEventListener('input', fill);
  // Letters typed here must not reach the game or the menu keys.
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!search.value) return; search.value = ''; fill(); } else if (e.key === 'Enter') { const first = found()[0]; if (first) choose(first); }
    e.stopPropagation();
  });
  const filters = h('div.filters', { role: 'group', 'aria-label': t('map.places') }, ...(Object.keys(GROUPS) as PlaceGroup[]).map((g) => {
    const b = h('button.btn.filter', { type: 'button', 'aria-pressed': 'true', 'aria-label': t(`kind.${g}`), title: t(`kind.${g}`), style: `--c:${GROUPS[g].color}` }, icon(GROUPS[g].icon));
    b.addEventListener('click', () => {
      if (!map.hidden.delete(g)) map.hidden.add(g);
      b.setAttribute('aria-pressed', String(!map.hidden.has(g)));
      fill(); map.view.dirty = true;
    });
    return b;
  }));
  fill();
  return h('div.map-side', null, search, filters, list);
}
