/** Smallest key first. An item may lie in it more than once; the caller skips the old ones. */
export class Heap {
  private readonly items: Int32Array; private readonly keys: Float64Array;
  size = 0;
  constructor(room: number) { this.items = new Int32Array(room); this.keys = new Float64Array(room); }

  push(item: number, key: number): void {
    const { items, keys } = this;
    if (this.size === items.length) return;
    let i = this.size++;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up] <= key) break;
      items[i] = items[up]; keys[i] = keys[up]; i = up;
    }
    items[i] = item; keys[i] = key;
  }

  pop(): number {
    const { items, keys } = this, top = items[0], n = --this.size, item = items[n], key = keys[n];
    let i = 0;
    for (;;) {
      let k = 2 * i + 1;
      if (k >= n) break;
      if (k + 1 < n && keys[k + 1] < keys[k]) k++;
      if (keys[k] >= key) break;
      items[i] = items[k]; keys[i] = keys[k]; i = k;
    }
    items[i] = item; keys[i] = key;
    return top;
  }
}
