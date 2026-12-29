import { NAV } from '../../../data/battleBots';
import type { Arena } from '../types';
import { Heap } from './heap';

/** The road graph for people on foot: one-way signs do not count, only the length does. */
export class Streets {
  readonly x: Float64Array; readonly z: Float64Array;
  /** Metres of the way found last. */ length = 0;
  private readonly first: Int32Array; private readonly to: Int32Array; private readonly metres: Float32Array;
  private readonly cost: Float64Array; private readonly from: Int32Array; private readonly mark: Uint32Array; private readonly shut: Uint32Array;
  private readonly heap = new Heap(8192);
  private run = 0;

  constructor(private readonly a: Arena) {
    const { nodes, edges } = a.city.json.graph, n = nodes.length, { area } = a, reach = area.r + NAV.margin - 5;
    this.x = Float64Array.from(nodes, (p) => p[0]); this.z = Float64Array.from(nodes, (p) => -p[1]);
    const good = nodes.map((p, i) => p[2] < NAV.bridge && Math.hypot(this.x[i] - area.x, this.z[i] - area.z) < reach && !a.closed(this.x[i], this.z[i], NAV.yard));
    const used = edges.filter(([p, q]) => good[p] && good[q]);
    this.first = new Int32Array(n + 1);
    for (const [p, q] of used) { this.first[p + 1]++; this.first[q + 1]++; }
    for (let i = 0; i < n; i++) this.first[i + 1] += this.first[i];
    this.to = new Int32Array(used.length * 2); this.metres = new Float32Array(used.length * 2);
    const next = this.first.slice();
    for (const [p, q, length] of used) { this.to[next[p]] = q; this.metres[next[p]++] = length; this.to[next[q]] = p; this.metres[next[q]++] = length; }
    this.cost = new Float64Array(n); this.from = new Int32Array(n); this.mark = new Uint32Array(n); this.shut = new Uint32Array(n);
  }

  /** Writes the crossings on the way, first to last, and returns how many. 0 when there is no way. */
  find(ax: number, az: number, bx: number, bz: number, out: Int32Array): number {
    const { cost, from, mark, shut, heap } = this, s = this.a.roads.nearestOnRoad(ax, az, 0).edge, e = this.a.roads.nearestOnRoad(bx, bz, 0).edge;
    this.length = Infinity;
    if (!s || !e) return 0;
    const run = ++this.run;
    heap.size = 0;
    for (let k = 0; k < 2; k++) {
      const n = k ? s.b : s.a;
      if (this.first[n + 1] === this.first[n]) continue;
      mark[n] = run; from[n] = -1; cost[n] = Math.hypot(this.x[n] - ax, this.z[n] - az);
      heap.push(n, cost[n] + this.beeline(n, bx, bz));
    }
    let end = -1;
    while (heap.size) {
      const n = heap.pop();
      if (shut[n] === run) continue;
      shut[n] = run;
      if (n === e.a || n === e.b) { end = n; break; }
      for (let k = this.first[n]; k < this.first[n + 1]; k++) {
        const m = this.to[k], c = cost[n] + this.metres[k];
        if (shut[m] === run || (mark[m] === run && cost[m] <= c)) continue;
        mark[m] = run; cost[m] = c; from[m] = n;
        heap.push(m, c + this.beeline(m, bx, bz));
      }
    }
    this.length = end < 0 ? Infinity : cost[end] + this.beeline(end, bx, bz);
    return this.write(end, out);
  }

  /** When the way is longer than the list, its end is left out: the next search goes on from there. */
  private write(end: number, out: Int32Array): number {
    let n = 0;
    for (let k = end; k >= 0; k = this.from[k]) n++;
    const count = Math.min(n, out.length);
    for (let k = end, i = n - 1; k >= 0; k = this.from[k], i--) if (i < count) out[i] = k;
    return count;
  }

  private beeline(n: number, x: number, z: number): number { return Math.hypot(this.x[n] - x, this.z[n] - z); }
}
