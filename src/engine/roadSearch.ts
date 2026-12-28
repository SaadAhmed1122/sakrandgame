import type { CityJson, RoadClass } from '../core/contracts';

/** Speed limits in m/s; also the time weights of the path search. */
export const SPEED_LIMIT: Readonly<Record<RoadClass, number>> = {
  trunk: 22, trunk_link: 13, primary: 15, primary_link: 11, secondary: 13, tertiary: 12,
  unclassified: 9.5, residential: 7, living_street: 4, service: 5, track: 4,
};
const TOP_LIMIT = Math.max(...Object.values(SPEED_LIMIT));
/** A route that has to break one-way rules should do so as little as possible. */
const WRONG_WAY_FACTOR = 4;

/** Costs to leave the start node(s) and to finish from the end node(s), in seconds. -1 = unused. */
export interface SearchEnds { startA: number; costA: number; startB: number; costB: number; endA: number; tailA: number; endB: number; tailB: number }

/** A* over typed arrays with an indexed binary heap. All buffers are reused between searches. */
export class RoadSearch {
  readonly nodeX: Float64Array;
  readonly nodeZ: Float64Array;
  /** Arcs of node n are first[n] .. first[n + 1] - 1; both directions are stored. */
  private readonly first: Int32Array;
  private readonly to: Int32Array;
  private readonly seconds: Float64Array;
  private readonly wrongWay: Uint8Array;
  private readonly cost: Float64Array;
  private readonly rank: Float64Array;
  private readonly from: Int32Array;
  private readonly slot: Int32Array;
  private readonly seen: Uint32Array;
  private readonly heap: Int32Array;
  private size = 0;
  private run = 0;

  constructor(city: CityJson) {
    const { nodes, edges } = city.graph;
    const n = nodes.length;
    this.nodeX = Float64Array.from(nodes, (p) => p[0]);
    this.nodeZ = Float64Array.from(nodes, (p) => -p[1]);
    this.first = new Int32Array(n + 1);
    for (const [a, b] of edges) { this.first[a + 1]++; this.first[b + 1]++; }
    for (let i = 0; i < n; i++) this.first[i + 1] += this.first[i];
    this.to = new Int32Array(edges.length * 2);
    this.seconds = new Float64Array(edges.length * 2);
    this.wrongWay = new Uint8Array(edges.length * 2);
    const cursor = this.first.slice();
    for (const [a, b, length, cls, road] of edges) {
      const time = length / SPEED_LIMIT[cls];
      const forward = cursor[a]++, back = cursor[b]++;
      this.to[forward] = b; this.to[back] = a;
      this.seconds[forward] = this.seconds[back] = time;
      this.wrongWay[back] = city.roads[road].oneway ? 1 : 0;
    }
    this.cost = new Float64Array(n);
    this.rank = new Float64Array(n);
    this.from = new Int32Array(n);
    this.slot = new Int32Array(n);
    this.seen = new Uint32Array(n);
    this.heap = new Int32Array(n);
  }

  /** Nodes from start to end, or [] when unreachable. (goalX, goalZ) is the exact destination. */
  find(ends: SearchEnds, goalX: number, goalZ: number, ignoreOneWay: boolean): number[] {
    this.run++;
    this.size = 0;
    if (ends.startA >= 0) this.relax(ends.startA, -1, ends.costA, goalX, goalZ);
    if (ends.startB >= 0) this.relax(ends.startB, -1, ends.costB, goalX, goalZ);
    let best = Infinity, bestNode = -1;
    while (this.size > 0) {
      const node = this.heap[0];
      if (this.rank[node] >= best) break;
      this.popTop();
      const cost = this.cost[node];
      if (node === ends.endA && cost + ends.tailA < best) { best = cost + ends.tailA; bestNode = node; }
      if (node === ends.endB && cost + ends.tailB < best) { best = cost + ends.tailB; bestNode = node; }
      for (let k = this.first[node]; k < this.first[node + 1]; k++) {
        if (this.wrongWay[k] && !ignoreOneWay) continue;
        this.relax(this.to[k], node, cost + this.seconds[k] * (this.wrongWay[k] ? WRONG_WAY_FACTOR : 1), goalX, goalZ);
      }
    }
    const path: number[] = [];
    for (let n = bestNode; n >= 0; n = this.from[n]) path.push(n);
    return path.reverse();
  }

  /** Marks the largest set of nodes that can all reach each other legally. */
  mainNetwork(): Uint8Array {
    const n = this.first.length - 1;
    const done = new Uint8Array(n);
    let main = new Uint8Array(n), mainSize = 0;
    for (let seed = 0; seed < n && mainSize < n / 2; seed++) {
      if (done[seed]) continue;
      const ahead = this.flood(seed, false), behind = this.flood(seed, true);
      const both = new Uint8Array(n);
      let size = 0;
      for (let i = 0; i < n; i++) if (ahead[i] && behind[i]) { both[i] = done[i] = 1; size++; }
      if (size > mainSize) { main = both; mainSize = size; }
    }
    return main;
  }

  private flood(seed: number, against: boolean): Uint8Array {
    const reached = new Uint8Array(this.first.length - 1);
    const stack = [seed];
    reached[seed] = 1;
    for (let node = stack.pop(); node !== undefined; node = stack.pop()) {
      for (let k = this.first[node]; k < this.first[node + 1]; k++) {
        // Against the flow, an arc is usable when its opposite direction is legal.
        const legal = against ? this.reverseLegal(node, k) : !this.wrongWay[k];
        if (legal && !reached[this.to[k]]) { reached[this.to[k]] = 1; stack.push(this.to[k]); }
      }
    }
    return reached;
  }

  private reverseLegal(node: number, arc: number): boolean {
    const other = this.to[arc];
    for (let k = this.first[other]; k < this.first[other + 1]; k++) if (this.to[k] === node && !this.wrongWay[k]) return true;
    return false;
  }

  private relax(node: number, parent: number, cost: number, goalX: number, goalZ: number): void {
    if (this.seen[node] === this.run) {
      if (cost >= this.cost[node]) return;
    } else {
      this.seen[node] = this.run;
      this.slot[node] = -1;
    }
    this.cost[node] = cost;
    this.from[node] = parent;
    this.rank[node] = cost + Math.hypot(this.nodeX[node] - goalX, this.nodeZ[node] - goalZ) / TOP_LIMIT;
    if (this.slot[node] < 0) this.slot[node] = this.size++;
    this.siftUp(node, this.slot[node]);
  }

  private siftUp(node: number, at: number): void {
    const { heap, rank, slot } = this;
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (rank[heap[parent]] <= rank[node]) break;
      heap[at] = heap[parent];
      slot[heap[at]] = at;
      at = parent;
    }
    heap[at] = node;
    slot[node] = at;
  }

  private popTop(): void {
    const { heap, rank, slot } = this;
    slot[heap[0]] = -1;
    const node = heap[--this.size];
    if (this.size === 0) return;
    let at = 0;
    for (;;) {
      let child = at * 2 + 1;
      if (child >= this.size) break;
      if (child + 1 < this.size && rank[heap[child + 1]] < rank[heap[child]]) child++;
      if (rank[heap[child]] >= rank[node]) break;
      heap[at] = heap[child];
      slot[heap[at]] = at;
      at = child;
    }
    heap[at] = node;
    slot[node] = at;
  }
}
