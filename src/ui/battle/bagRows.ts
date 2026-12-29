import type { ItemId } from '../../core/battle';
import { BATTLE_ITEMS } from '../../data/battleItems';
import { h, textCell, varCell } from '../core/dom';
import { icon } from '../core/icons';
import type { UiContext } from '../core/types';
import { focusables } from '../core/nav';
import { uiSound } from '../core/sound';
import { itemIcon, itemName } from './items';

export interface RowOptions {
  id: ItemId;
  /** What a press on the row does; without it the row only shows. */ act?: { text: string; go(): void };
  /** The button at the end. */ drop?: { text: string; go(): void };
}

/** One line of the bag: a picture, the name, how many, and one or two things to do with it. */
export class ItemRow {
  readonly el: HTMLLIElement;
  readonly setCount: (v: string) => void; readonly setDone: (v: number) => void;
  constructor(ctx: UiContext, o: RowOptions) {
    const count = h('span.num.count', null), { tier } = BATTLE_ITEMS[o.id], name = itemName(ctx, o.id);
    // How good a thing is, is told by the number of lozenges, not by colour alone.
    const words = h('span.words', null, h('span.name', null, name), h('span.tier', { 'aria-hidden': 'true' }, ...Array.from({ length: tier }, () => h('i', null))));
    const inside = [h('span.art', null, itemIcon(o.id)), words, count, o.act ? h('span.verb', null, o.act.text) : null];
    let main: HTMLElement;
    if (o.act) {
      const { go, text } = o.act;
      main = h('button.bag-main', { type: 'button', 'aria-label': `${text}: ${name}` }, ...inside);
      main.addEventListener('click', () => { uiSound('select'); go(); });
    } else main = h('div.bag-main', null, ...inside);
    this.el = h('li.bag-row', { 'data-tier': tier }, main, o.drop ? dropButton(`${o.drop.text}: ${name}`, o.drop.go) : null);
    this.setCount = textCell(count); this.setDone = varCell(this.el, '--v');
  }
}

export function dropButton(label: string, go: () => void): HTMLButtonElement {
  const b = h('button.bag-drop', { type: 'button', 'aria-label': label, title: label }, icon('put'));
  b.addEventListener('click', () => { uiSound('back'); go(); });
  return b;
}

/** A list that keeps its rows, so that a changing world does not steal the focus or restart a press. */
export class RowList {
  readonly el: HTMLUListElement;
  private readonly rows = new Map<string, ItemRow>(); private readonly seen = new Set<string>(); private readonly none: HTMLElement;
  constructor(label: string, none: string) { this.none = h('li.none', null, none); this.el = h('ul.bag-list', { 'aria-label': label }); }

  begin(): void { this.seen.clear(); }
  put(key: string, make: () => ItemRow): ItemRow {
    let row = this.rows.get(key);
    if (!row) this.rows.set(key, (row = make()));
    // Rows arrive in the order of the list, so the place is the number of rows before.
    if (this.el.children[this.seen.size] !== row.el) this.el.insertBefore(row.el, this.el.children[this.seen.size] ?? null);
    this.seen.add(key);
    return row;
  }
  end(): void {
    for (const [key, row] of this.rows) if (!this.seen.has(key)) this.remove(key, row);
    const empty = this.rows.size === 0;
    if (empty !== this.none.isConnected) { if (empty) this.el.append(this.none); else this.none.remove(); }
  }

  private remove(key: string, row: ItemRow): void {
    this.rows.delete(key);
    if (!row.el.contains(document.activeElement)) { row.el.remove(); return; }
    // Whoever takes one thing after the other with the keyboard stays in the list.
    const near = row.el.nextElementSibling ?? row.el.previousElementSibling, panel = this.el.closest<HTMLElement>('.screen');
    row.el.remove();
    const next = (near instanceof HTMLElement ? focusables(near)[0] : undefined) ?? (panel ? focusables(panel)[0] : undefined);
    next?.focus({ preventScroll: true });
  }
}
