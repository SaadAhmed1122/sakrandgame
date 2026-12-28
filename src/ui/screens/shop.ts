import type { GameEvents, ShopItem } from '../../core/contracts';
import { events, intents } from '../../core/bus';
import type { Screen, UiContext } from '../core/types';
import { button, h, locSpan } from '../core/dom';
import { board } from '../core/board';
import { icon } from '../core/icons';

type Offer = GameEvents['shop'];

export interface ShopScreen extends Screen { refresh(offer: Offer): void }

export function shopScreen(ctx: UiContext, first: Offer): ShopScreen {
  const { t, money, loc } = ctx.i18n;
  let offer = first;
  // The HUD snapshot stands still while the game is paused behind this screen, so follow the balance itself.
  let balance = ctx.sim()?.view.hud.money ?? 0;
  const cash = (): number => balance;
  const list = h('ul.rows', null);
  const purse = h('p.purse', { role: 'status' });
  const itemRow = (item: ShopItem): HTMLElement => {
    const short = item.price - cash();
    const can = !item.owned && short <= 0 && (item.affordable || short <= 0);
    const buy = item.owned ? h('span.owned', null, icon('check'), t('shop.owned')) : button(t('shop.buy'), () => intents.emit('buy', { shop: offer.id, item: item.id }), { disabled: !can, label: `${t('shop.buy')}: ${loc(item.name)}, ${money(item.price)}`, sound: null });
    return h('li.row', null, h('span.grow', null, locSpan(ctx.i18n, item.name, 'name'), !item.owned && short > 0 ? h('p.note.small', null, t('shop.short', { n: money(short) })) : null), h('span.price', null, money(item.price)), buy);
  };
  const paint = (): void => {
    const at = [...list.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement);
    purse.textContent = t('shop.balance', { n: money(cash()) });
    list.replaceChildren(...offer.items.map(itemRow));
    if (at >= 0) (list.querySelectorAll<HTMLButtonElement>('button:not([disabled])')[at] ?? list.querySelector<HTMLButtonElement>('button:not([disabled])') ?? el.querySelector<HTMLButtonElement>('.btn-back'))?.focus();
  };
  const leave = (): void => { intents.emit('closeShop', {}); ctx.resume(); };
  const { el } = board(ctx, { title: loc(offer.title), body: [offer.items.length ? list : h('p.empty', null, t('shop.empty'))], head: [purse] });
  paint();
  const off = events.on('moneyChanged', (e) => { balance = e.balance; queueMicrotask(paint); });
  return { el, dispose: off, onBack: () => { leave(); return true; }, refresh(next) { offer = next; paint(); } };
}

export function bribeScreen(ctx: UiContext, amount: number): Screen {
  const { t, money } = ctx.i18n;
  const answer = (accept: boolean): void => { ctx.resume(); intents.emit('bribe', { accept }); };
  const pay = button(t('bribe.pay'), () => answer(false));
  pay.dataset['autofocus'] = '';
  const { el } = board(ctx, {
    title: t('bribe.title'), size: 'narrow', cls: 'dialog', noBack: true,
    body: [h('p', null, t('bribe.text', { amount: money(amount) })), h('p.note', null, t('bribe.risk'))],
    foot: [button(t('bribe.offer'), () => answer(true), { kind: 'quiet' }), pay],
  });
  return { el, onBack: () => true };
}
