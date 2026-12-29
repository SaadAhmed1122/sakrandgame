import type { Settings } from '../../core/contracts';
import type { Screen, UiContext } from '../core/types';
import type { StringKey } from '../core/i18n';
import { LANGUAGES } from '../core/i18n';
import { button, h } from '../core/dom';
import { board, confirmScreen, inGame } from '../core/board';
import { bindingRows } from './bindings';
import { setSoundRing, soundRing } from '../battle/prefs';
import { fullscreenSupported, toggleFullscreen } from './fullscreen';

type TabId = 'graphics' | 'audio' | 'controls' | 'gameplay' | 'accessibility' | 'language';
type NumberKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
type FlagKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
const TABS: readonly TabId[] = ['graphics', 'audio', 'controls', 'gameplay', 'accessibility', 'language'];
let lastTab: TabId = 'graphics';
let rowId = 0;

class Rows {
  constructor(readonly ctx: UiContext, readonly out: HTMLElement) {}

  row(label: string, control: Node, forId?: string): void {
    const text = forId ? h('label', { for: forId, id: `${forId}-label` }, label) : h('span', null, label);
    this.out.append(h('div.setting', null, text, h('div.control', null, control)));
  }

  slider(key: StringKey, name: NumberKey, min: number, max: number, step: number, show: (v: number) => string): void {
    const id = `set-${rowId++}`;
    const output = h('output.num', { for: id });
    const input = h('input', { type: 'range', id, min, max, step, value: this.ctx.settings.value[name] });
    const paint = (): void => {
      const v = Number(input.value);
      input.style.setProperty('--v', String((v - min) / (max - min)));
      input.setAttribute('aria-valuetext', show(v));
      output.textContent = show(v);
    };
    input.addEventListener('input', () => { this.ctx.settings.set(name, Number(input.value)); paint(); });
    paint();
    const wrap = document.createDocumentFragment();
    wrap.append(input, output);
    this.row(this.ctx.i18n.t(key), wrap, id);
  }

  choice<K extends keyof Settings>(key: StringKey, name: K, options: readonly { value: Settings[K]; text: string; lang?: string }[]): void {
    this.pick(this.ctx.i18n.t(key), options, () => this.ctx.settings.value[name], (v) => this.ctx.settings.set(name, v));
  }

  pick<T>(label: string, options: readonly { value: T; text: string; lang?: string }[], now: () => T, set: (v: T) => void): void {
    const group = h('div.seg', { role: 'radiogroup', 'aria-label': label });
    for (const o of options) {
      const b = button(o.text, () => {
        set(o.value);
        for (const other of group.children) other.setAttribute('aria-checked', String(other === b));
      }, { kind: 'quiet' });
      if (o.lang) b.lang = o.lang;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(now() === o.value));
      group.append(b);
    }
    this.row(label, group);
  }

  flag(key: StringKey, name: FlagKey): void {
    const { t } = this.ctx.i18n;
    this.choice(key, name, [{ value: false, text: t('common.off') }, { value: true, text: t('common.on') }]);
  }
}

const percent = (v: number): string => `${Math.round(v * 100)}%`;

const BUILD: Readonly<Record<TabId, (r: Rows) => void>> = {
  graphics(r) {
    const { t } = r.ctx.i18n;
    r.choice('set.quality', 'quality', [{ value: 'auto', text: t('set.auto') }, { value: 'low', text: t('set.quality_0') }, { value: 'medium', text: t('set.quality_1') }, { value: 'high', text: t('set.quality_2') }]);
    r.out.append(h('p.note.small', null, t('set.quality_note')));
    r.slider('set.fov', 'fov', 50, 90, 1, (v) => `${v}°`);
    if (fullscreenSupported()) r.row(t('set.fullscreen'), button(`${t('common.on')} / ${t('common.off')}`, () => void toggleFullscreen(r.ctx), { kind: 'quiet', icon: 'fullscreen' }));
  },
  audio(r) {
    r.slider('set.vol_master', 'master', 0, 1, 0.05, percent);
    r.slider('set.vol_music', 'music', 0, 1, 0.05, percent);
    r.slider('set.vol_voice', 'voice', 0, 1, 0.05, percent);
    const { t } = r.ctx.i18n;
    r.choice('set.voice_lang', 'voiceLang', [{ value: 'ur', text: 'اردو', lang: 'ur' }, { value: 'sd', text: 'سنڌي', lang: 'sd' }, { value: 'en', text: 'English', lang: 'en' }, { value: 'off', text: t('common.off') }]);
    r.flag('set.guide', 'guide');
    r.slider('set.vol_radio', 'radio', 0, 1, 0.05, percent);
    r.slider('set.vol_sfx', 'sfx', 0, 1, 0.05, percent);
    r.slider('set.vol_ambient', 'ambient', 0, 1, 0.05, percent);
  },
  controls(r) {
    const { t } = r.ctx.i18n;
    r.choice('set.steer', 'steerMode', [{ value: 'buttons', text: t('set.steer_buttons') }, { value: 'wheel', text: t('set.steer_wheel') }, { value: 'tilt', text: t('set.steer_tilt') }]);
    r.flag('set.left_handed', 'leftHanded');
    r.slider('set.sensitivity', 'sensitivity', 0.2, 3, 0.1, (v) => v.toFixed(1));
    r.flag('set.invert_y', 'invertY');
    r.out.append(...bindingRows(r.ctx));
  },
  gameplay(r) {
    const { t } = r.ctx.i18n;
    r.choice('set.difficulty', 'difficulty', [{ value: 'easy', text: t('new.easy') }, { value: 'normal', text: t('new.normal') }, { value: 'hard', text: t('new.hard') }]);
    r.choice('set.units', 'units', [{ value: 'kmh', text: t('set.unit_kmh') }, { value: 'mph', text: t('set.unit_mph') }]);
  },
  accessibility(r) {
    const { t } = r.ctx.i18n;
    r.flag('set.subtitles', 'subtitles');
    r.pick(t('set.sound_ring'), [{ value: false, text: t('common.off') }, { value: true, text: t('common.on') }], () => soundRing(r.ctx.root.hasAttribute('data-touch')), setSoundRing);
    r.slider('set.text_scale', 'textScale', 0.9, 1.5, 0.05, percent);
    r.flag('set.reduced', 'reducedMotion');
    r.slider('set.shake', 'shake', 0, 1, 0.1, percent);
  },
  language(r) {
    r.choice('set.language', 'language', LANGUAGES.map((l) => ({ value: l.id, text: l.name, lang: l.id })));
  },
};

export function settingsScreen(ctx: UiContext): Screen {
  const { t } = ctx.i18n;
  const tabs = h('div.tabs', { role: 'tablist', 'aria-label': t('set.title') });
  const panel = h('div', { role: 'tabpanel', id: 'set-panel', class: 'rows' });
  const show = (id: TabId): void => {
    lastTab = id;
    panel.replaceChildren();
    BUILD[id](new Rows(ctx, panel));
    panel.setAttribute('aria-labelledby', `tab-${id}`);
    for (const el of tabs.children) el.setAttribute('aria-selected', String(el.id === `tab-${id}`));
    panel.parentElement?.scrollTo(0, 0);
  };
  for (const id of TABS) {
    const tab = button(t(`set.${id}`), () => show(id), { kind: 'quiet' });
    tab.className = 'btn tab';
    tab.id = `tab-${id}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'set-panel');
    if (id === lastTab) tab.dataset['autofocus'] = '';
    tabs.append(tab);
  }
  const reset = button(t('set.reset'), () => ctx.screens.open('confirm', confirmScreen(ctx, t('set.reset'), t('set.reset_confirm'), t('set.reset'), () => { ctx.settings.reset(); setSoundRing(null); show(lastTab); })), { kind: 'quiet' });
  const screen = board(ctx, { title: t('set.title'), size: 'wide', cls: 'settings', cloth: !inGame(ctx), body: [panel], foot: [reset] });
  screen.body.before(tabs, h('div.tab-line', null));
  show(lastTab);
  return screen;
}
