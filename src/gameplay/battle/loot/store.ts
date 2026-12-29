import type { LootView } from '../../../core/battle';
import type { LootState } from '../types';

/** A thing on the ground, with what the drawing does not need to know. */
export interface LootItem extends LootView { state: LootState | undefined; /** Lies on a roof that only a parachute reaches. */ high: boolean; /** Number of the crate it lies in, 0 for none. */ crate: number }

const CELL = 12;
const key = (cx: number, cz: number): number => cx * 100_003 + cz;

/** Things by place: a hash of 12 m squares. Searching allocates nothing. */
export class LootStore {
  private readonly byId = new Map<number, LootItem>();
  private readonly cells = new Map<number, LootItem[]>();
  private readonly keys: number[] = [];
  private lastId = 0;

  get size(): number { return this.byId.size; }
  get(id: number): LootItem | undefined { return this.byId.get(id); }

  add(o: Omit<LootItem, 'id'>): LootItem {
    const it: LootItem = { ...o, id: ++this.lastId };
    this.byId.set(it.id, it);
    const k = key(Math.floor(it.x / CELL), Math.floor(it.z / CELL)), list = this.cells.get(k);
    if (list) list.push(it); else this.cells.set(k, [it]);
    return it;
  }

  remove(it: LootItem): void {
    if (!this.byId.delete(it.id)) return;
    const list = this.cells.get(key(Math.floor(it.x / CELL), Math.floor(it.z / CELL)));
    if (!list) return;
    const i = list.indexOf(it), last = list.pop();
    if (last && last !== it) list[i] = last;
  }

  /** Fills `out` with everything in the circle, lowest rank first, at most `most`. `rank` gets the metres; Infinity leaves a thing out. */
  collect(x: number, z: number, reach: number, out: LootItem[], most: number, rank: (it: LootItem, metres: number) => number): void {
    const keys = this.keys, x1 = Math.floor((x + reach) / CELL), z1 = Math.floor((z + reach) / CELL);
    let n = 0;
    for (let cx = Math.floor((x - reach) / CELL); cx <= x1; cx++) for (let cz = Math.floor((z - reach) / CELL); cz <= z1; cz++) {
      const list = this.cells.get(key(cx, cz));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const it = list[i]!, dx = it.x - x, dz = it.z - z, d2 = dx * dx + dz * dz;
        if (d2 > reach * reach) continue;
        const r = rank(it, Math.sqrt(d2));
        if (r === Infinity || (n === most && r >= keys[n - 1]!)) continue;
        let at = n < most ? n++ : n - 1;
        for (; at > 0 && keys[at - 1]! > r; at--) { keys[at] = keys[at - 1]!; out[at] = out[at - 1]!; }
        keys[at] = r; out[at] = it;
      }
    }
    out.length = n;
  }
}
