import type { Localized, SimView } from '../../core/contracts';
import { events } from '../../core/bus';
import type { UiContext } from '../core/types';
import { h, ratio, setLoc, textCell, varCell } from '../core/dom';
import { uiSound } from '../core/sound';
import { Bubble } from './bubble';
import { CallCard } from './call';
import { Banner, DialogueBox, Toasts } from './messages';
import { Minimap } from './minimap';
import { MissionPlate } from './mission';
import { NavPanel } from './nav';
import { Speedo } from './speedo';
import { StatusCorner } from './status';

/** Everything drawn over the game while playing. Rebuilt when the language changes. */
export class Hud {
  readonly toasts = new Toasts();
  readonly banner: Banner;
  readonly dialogue: DialogueBox;
  private readonly minimap: Minimap;
  private readonly mission: MissionPlate;
  private readonly speedo: Speedo;
  private readonly nav: NavPanel;
  private readonly call: CallCard;
  private readonly bubble: Bubble;
  private touch = false;
  private readonly status: StatusCorner;
  private readonly district = h('p.district', null);
  private readonly promptKey = h('kbd.keycap', null);
  private readonly promptText = h('span', null);
  private readonly prompt = h('div.prompt.plate', { hidden: true, role: 'status' }, this.promptKey, this.promptText);
  private readonly stopBar = h('div.bar', null, h('i', null));
  private readonly stopping: HTMLElement;
  /** The game overlay; toasts sit outside it so they also show over menus. */
  readonly el: HTMLElement;
  private readonly setDistrict = textCell(this.district);
  private readonly setKey = textCell(this.promptKey);
  private readonly setStop = varCell(this.stopBar, '--v');
  private lastPrompt: Localized | null = null;
  private readonly off: (() => void)[];

  constructor(private readonly ctx: UiContext) {
    this.banner = new Banner(ctx);
    this.dialogue = new DialogueBox(ctx);
    this.minimap = new Minimap(ctx);
    this.mission = new MissionPlate(ctx);
    this.speedo = new Speedo(ctx);
    this.nav = new NavPanel(ctx);
    this.call = new CallCard(ctx);
    this.bubble = new Bubble(ctx);
    this.minimap.el.setAttribute('aria-label', ctx.i18n.t('act.map'));
    this.status = new StatusCorner(ctx);
    this.stopping = h('div.stopping.plate', { hidden: true, role: 'alert' }, h('span', null, ctx.i18n.t('hud.stopping')), this.stopBar);
    this.minimap.el.setAttribute('aria-label', ctx.i18n.t('map.title'));
    this.el = h('div.hud', null, this.bubble.el,
      h('div.hud-map', null, this.minimap.el, this.district), h('div.hud-mission', null, this.mission.el, this.nav.el), h('div.hud-status', null, this.status.el),
      h('div.hud-low', null, this.stopping, this.call.el, this.prompt, this.dialogue.el), h('div.hud-speed', null, this.speedo.el), this.banner.el);
    this.off = this.listen();
  }

  private listen(): (() => void)[] {
    const { i18n } = this.ctx, { t, money, loc } = i18n;
    return [
      events.on('toast', (e) => this.toasts.show(loc(e.text), e.kind)),
      events.on('call', (e) => this.call.set(e, this.touch)),
      events.on('nowPlaying', (e) => this.speedo.song(e)),
      events.on('worldReset', () => { this.call.set(null, false); this.bubble.set(null); }),
      events.on('dialogue', (e) => this.dialogue.set(e)),
      events.on('overheard', (e) => this.bubble.set(e)),
      events.on('moneyChanged', (e) => { this.status.moneyMoved(e.delta); if (e.delta > 0) uiSound('money'); }),
      events.on('starsChanged', (e) => { if (e.stars > 0) uiSound('star'); }),
      events.on('busted', (e) => this.toasts.show(t('toast.busted', { amount: money(e.fine) }), 'bad')),
      events.on('missionCompleted', (e) => { this.banner.mission(e.title, true, `+${money(e.reward)}`); uiSound('good'); }),
      events.on('missionFailed', (e) => { this.banner.mission(e.reason, false, null); uiSound('error'); }),
      events.on('chapterStarted', (e) => this.banner.chapter(e.title)),
      events.on('activityFinished', (e) => this.toasts.show(`${t('toast.activity_done')} +${money(e.reward)}`, 'money')),
      events.on('collectible', (e) => this.toasts.show(t('toast.collectible', { a: e.count, b: e.total }), 'award')),
      events.on('achievement', (e) => this.toasts.show(t('toast.achievement', { name: loc(e.title) }), 'award')),
      events.on('saved', (e) => this.toasts.show(t(e.ok ? 'toast.saved' : 'toast.save_failed'), e.ok ? 'good' : 'bad')),
      events.on('districtEntered', () => { this.district.classList.remove('fresh'); void this.district.offsetWidth; this.district.classList.add('fresh'); }),
    ];
  }

  resize(): void { this.minimap.resize(); }
  get mapElement(): HTMLElement { return this.minimap.el; }

  update(view: SimView, camYaw: number, dt: number, touch: boolean): void {
    const { hud } = view;
    this.minimap.update(view, camYaw, dt, touch);
    this.mission.update(hud);
    this.speedo.update(hud);
    this.nav.update(view, dt);
    this.touch = touch;
    this.status.update(hud, view.clock, dt);
    this.setDistrict(hud.district ? this.districtName(hud.district) : '');
    this.updatePrompt(hud.prompt, touch);
    const stop = hud.busted > 0.02;
    if (this.stopping.hidden === stop) this.stopping.hidden = !stop;
    if (stop) this.setStop(ratio(hud.busted));
    this.dialogue.update(dt);
    this.bubble.update();
    this.banner.update(dt);
  }

  private districtName(id: string): string {
    const d = this.ctx.city.json.districts.find((it) => it.id === id || it.name === id);
    return this.ctx.i18n.dynamic(`district.${d?.id ?? id}`, d?.name ?? id);
  }

  private updatePrompt(prompt: { action: 'interact' | 'enterExit'; text: Localized } | null, touch: boolean): void {
    if (this.prompt.hidden === Boolean(prompt)) this.prompt.hidden = !prompt;
    if (!prompt) { this.lastPrompt = null; return; }
    const key = touch ? '' : this.ctx.input.hint(prompt.action);
    this.promptKey.hidden = !key;
    this.setKey(key);
    if (prompt.text.en !== this.lastPrompt?.en) { this.lastPrompt = prompt.text; setLoc(this.promptText, this.ctx.i18n, prompt.text); }
  }

  dispose(): void { for (const f of this.off) f(); this.el.remove(); this.toasts.el.remove(); }
}
