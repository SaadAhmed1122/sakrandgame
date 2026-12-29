import type { SoundCue } from '../../core/battle';
import { button, h } from '../core/dom';
import { icon } from '../core/icons';
import { board } from '../core/board';
import type { Screen, UiContext } from '../core/types';
import { MapCanvas } from '../screens/mapCanvas';
import { attachMapGestures } from '../screens/mapGestures';
import { followed, MarkPainter, Projection } from './marks';

const EVERY = 0.12; // seconds between pictures of the moving things

/** The whole town with circles, crates, planes and marks. The match goes on. */
export function battleMapScreen(ctx: UiContext, cues: () => readonly SoundCue[]): Screen {
  const { t } = ctx.i18n, map = new MapCanvas(ctx), p = new Projection();
  let marks: MarkPainter | null = null;
  map.marks = (c, v) => {
    const view = ctx.sim()?.view, b = view?.battle;
    if (!view || !b) return;
    marks ??= new MarkPainter(c, p, ctx.city.json);
    const at = followed(view).pose, u = 11 * v.grow;
    p.set(v.x, v.z, 0, v.scale, v.w / 2, v.h / 2);
    marks.yards(u * 0.8); marks.zone(b, at.x, at.z, v.w, v.h, u * 0.7); marks.planes(b, u); marks.cues(cues(), at.x, at.z, u);
    marks.me(p.px(at.x, at.z), p.py(at.x, at.z), Math.PI - at.yaw, u, u * 4); marks.crates(b, u); marks.pings(b, u);
  };
  map.el.setAttribute('aria-label', `${t('map.title')}. ${t('map.keys')}`);
  attachMapGestures(map.el, map.view, () => undefined);
  const centre = (): void => { const v = ctx.sim()?.view; if (v) { const at = followed(v).pose; map.view.show(at.x, at.z); } };
  const zone = ctx.sim()?.view.battle?.zone.blue;
  const tools = h('div.map-tools', null, button(t('map.zoom_in'), () => map.view.zoom(1.6), { kind: 'icon', icon: 'plus' }), button(t('map.zoom_out'), () => map.view.zoom(1 / 1.6), { kind: 'icon', icon: 'minus' }), button(t('map.centre'), centre, { kind: 'icon', icon: 'centre' }));
  const line = (cls: string, text: string, sign?: Node): HTMLElement => h('li', null, h('span', { class: `key ${cls}` }, sign), text);
  const legend = h('ul.map-legend', null, line('k-white', t('battle.l_white')), line('k-blue', t('battle.l_blue')), line('k-crate', t('battle.l_crate'), icon('crate')), line('k-ping', t('battle.l_ping'), icon('message')), line('k-yard', t('battle.l_yard'), icon('dome')));
  // On a phone the explanation would cover half the town, so it opens on request.
  legend.hidden = window.innerHeight < 460;
  const explain = button(t('battle.legend'), () => { legend.hidden = !legend.hidden; explain.setAttribute('aria-expanded', String(!legend.hidden)); }, { kind: 'icon', icon: 'info' });
  explain.setAttribute('aria-expanded', String(!legend.hidden));
  const stage = h('div.map-stage', null, map.el, tools, h('div.legend-box', null, explain, legend), h('p.map-credit', { lang: 'en', dir: 'ltr' }, '© OpenStreetMap contributors, ODbL'));
  const screen = board(ctx, { title: t('map.title'), size: 'wide', cls: 'map bt-map', body: [stage] });
  let wait = 0, fitted = false;
  return {
    el: screen.el,
    update: (dt) => {
      // The first look shows the whole circle.
      if (!fitted && zone && map.el.clientHeight) { fitted = true; map.view.show(zone.x, zone.z, Math.min(map.el.clientHeight, map.el.clientWidth) / (zone.r * 2.25 + 40)); }
      if ((wait -= dt) <= 0) { wait = EVERY; map.view.dirty = true; }
      map.frame(dt);
    },
  };
}
