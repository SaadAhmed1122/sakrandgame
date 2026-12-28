import { clamp, lerp, yawTo, type CityJson, type RoadEdge, type RoadGraphService, type Vec3 } from '../core/contracts';
import { RoadSearch, SPEED_LIMIT, type SearchEnds } from './roadSearch';
import { buildGrid, searchRings, type SpatialGrid } from './spatialGrid';

const SEGMENT_CELL = 30;
const NODE_CELL = 40;
/** One metre of height difference counts as this many metres of distance when snapping. */
const HEIGHT_WEIGHT = 5;
/** Height differences up to this are ignored (kerbs, suspension, camera targets). */
const HEIGHT_SLACK = 1;
const LANE_WIDTH = 3.5;
/** Two-way roads narrower than this have no painted lanes; drivers keep only slightly left. */
const NARROW = 6;
const MIN_POINT_GAP = 0.05;

/** Result of snapping to the raw (undirected) edge list. */
interface Snap { edge: number; t: number; x: number; y: number; z: number; dist: number }

const laneCount = (oneway: boolean, width: number): number => (oneway && width >= 9 ? 2 : 1);

const heightPenalty = (dy: number): number => Math.max(0, Math.abs(dy) - HEIGHT_SLACK) * HEIGHT_WEIGHT;

/** Offset to the left of the edge direction, in metres. */
function laneOffset(edge: RoadEdge, oneway: boolean, lane: number): number {
  if (oneway) return ((edge.lanes - 1) / 2 - clamp(lane, 0, edge.lanes - 1)) * Math.min(LANE_WIDTH, edge.width / edge.lanes);
  return edge.width < NARROW ? edge.width * 0.21 : edge.width * 0.25;
}

class RoadGraph implements RoadGraphService {
  private readonly nodes: Vec3[];
  private readonly out: RoadEdge[][];
  /** Directed edge for each raw edge, in its stored direction. */
  private readonly forward: RoadEdge[] = [];
  private readonly oneway: boolean[];
  private readonly search: RoadSearch;
  private readonly segments: SpatialGrid;
  private readonly nodeGrid: SpatialGrid;
  private readonly main: Uint8Array;
  private readonly snap: Snap = { edge: -1, t: 0, x: 0, y: 0, z: 0, dist: 0 };

  // Search state shared with the ring visitors, which are created once so queries do not allocate closures.
  private qx = 0;
  private qz = 0;
  private qy: number | undefined;
  private best = Infinity;
  private bestNode = -1;

  constructor(city: CityJson) {
    const { nodes, edges } = city.graph;
    this.nodes = nodes.map(([x, y, h]) => ({ x, y: h, z: -y }));
    this.out = nodes.map(() => []);
    this.oneway = city.roads.map((r) => r.oneway);
    let id = 0;
    for (const [a, b, length, cls, road] of edges) {
      const { oneway, width } = city.roads[road];
      const base = { length, cls, width, road, lanes: laneCount(oneway, width), speed: SPEED_LIMIT[cls] };
      const edge: RoadEdge = { id: id++, a, b, ...base };
      this.forward.push(edge);
      this.out[a].push(edge);
      if (!oneway) this.out[b].push({ id: id++, a: b, b: a, ...base });
    }
    this.search = new RoadSearch(city);
    this.main = this.search.mainNetwork();
    const nodeBounds = new Float64Array(nodes.length * 4);
    this.nodes.forEach((p, i) => nodeBounds.set([p.x, p.z, p.x, p.z], i * 4));
    this.nodeGrid = buildGrid(nodes.length, nodeBounds, NODE_CELL);
    const segmentBounds = new Float64Array(edges.length * 4);
    this.forward.forEach((e, i) => {
      const a = this.nodes[e.a], b = this.nodes[e.b];
      segmentBounds.set([Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)], i * 4);
    });
    this.segments = buildGrid(edges.length, segmentBounds, SEGMENT_CELL);
  }

  nearestNode(x: number, z: number, y?: number): number {
    this.begin(x, z, y);
    this.bestNode = -1;
    searchRings(this.nodeGrid, x, z, this.visitNode, this.closeEnough);
    return this.bestNode;
  }

  nodePosition(id: number): Vec3 {
    const p = this.nodes[id];
    if (!p) throw new RangeError(`Road node ${id} does not exist`);
    return { x: p.x, y: p.y, z: p.z };
  }

  edgesFrom(node: number): readonly RoadEdge[] {
    const edges = this.out[node];
    if (!edges) throw new RangeError(`Road node ${node} does not exist`);
    return edges;
  }

  nearestOnRoad(x: number, z: number, y?: number): { x: number; y: number; z: number; yaw: number; dist: number; edge: RoadEdge | null } {
    const s = this.snapTo(x, z, y);
    if (s.edge < 0) return { x, y: y ?? 0, z, yaw: 0, dist: Infinity, edge: null };
    const edge = this.forward[s.edge], a = this.nodes[edge.a], b = this.nodes[edge.b];
    return { x: s.x, y: s.y, z: s.z, yaw: yawTo(b.x - a.x, b.z - a.z), dist: s.dist, edge };
  }

  findPath(from: Vec3, to: Vec3): Vec3[] {
    const s = { ...this.snapTo(from.x, from.z, from.y) };
    const e = { ...this.snapTo(to.x, to.z, to.y) };
    if (s.edge < 0 || e.edge < 0) return [];
    let middle: number[] = [];
    const direct = s.edge === e.edge && (e.t >= s.t || !this.oneway[this.forward[s.edge].road]);
    if (!direct) {
      middle = this.search.find(this.searchEnds(s, e, false), e.x, e.z, false);
      if (middle.length === 0) middle = this.search.find(this.searchEnds(s, e, true), e.x, e.z, true);
      if (middle.length === 0) return [];
    }
    const path: Vec3[] = [{ x: from.x, y: from.y, z: from.z }];
    const add = (p: Vec3): void => {
      const last = path[path.length - 1];
      if (Math.hypot(p.x - last.x, p.z - last.z) > MIN_POINT_GAP) path.push({ x: p.x, y: p.y, z: p.z });
    };
    add(s);
    for (const node of middle) add(this.nodes[node]);
    add(e);
    // The destination itself always closes the route, even when it lies on the road.
    if (path.length > 1 && Math.hypot(to.x - path[path.length - 1].x, to.z - path[path.length - 1].z) <= MIN_POINT_GAP) path.pop();
    path.push({ x: to.x, y: to.y, z: to.z });
    return path;
  }

  /** Obeys one-way roads. [a] when a === b, [] when b cannot be reached legally. */
  findNodePath(a: number, b: number): number[] {
    const goal = this.nodePosition(b);
    this.nodePosition(a);
    const ends: SearchEnds = { startA: a, costA: 0, startB: -1, costB: 0, endA: b, tailA: 0, endB: -1, tailB: 0 };
    return this.search.find(ends, goal.x, goal.z, false);
  }

  /** t runs from 0 at edge.a to 1 at edge.b. Lane 0 is the leftmost lane. */
  lanePoint(edge: RoadEdge, t: number, lane: number, out: Vec3): Vec3 {
    const a = this.nodes[edge.a], b = this.nodes[edge.b];
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz) || 1;
    const offset = laneOffset(edge, this.oneway[edge.road], lane);
    out.x = lerp(a.x, b.x, t) + (dz / length) * offset;
    out.y = lerp(a.y, b.y, t);
    out.z = lerp(a.z, b.z, t) - (dx / length) * offset;
    return out;
  }

  /**
   * Uniform choice among nodes between rMin and rMax that belong to the main network, so traffic
   * placed there can always drive on. Falls back to the nearest node when the ring is empty.
   */
  randomNodeNear(x: number, z: number, rMin: number, rMax: number, rng: () => number): number {
    const g = this.nodeGrid;
    const x0 = Math.max(0, Math.floor((x - rMax - g.minX) / g.cell)), x1 = Math.min(g.cols - 1, Math.floor((x + rMax - g.minX) / g.cell));
    const z0 = Math.max(0, Math.floor((z - rMax - g.minZ) / g.cell)), z1 = Math.min(g.rows - 1, Math.floor((z + rMax - g.minZ) / g.cell));
    let seen = 0, chosen = -1;
    for (let cz = z0; cz <= z1; cz++) {
      for (let c = cz * g.cols + x0; c <= cz * g.cols + x1; c++) {
        for (let k = g.start[c]; k < g.start[c + 1]; k++) {
          const node = g.items[k], p = this.nodes[node], dist = Math.hypot(p.x - x, p.z - z);
          if (dist < rMin || dist > rMax || !this.main[node]) continue;
          if (rng() * ++seen < 1) chosen = node;
        }
      }
    }
    return chosen >= 0 ? chosen : this.nearestNode(x, z);
  }

  private begin(x: number, z: number, y: number | undefined): void {
    this.qx = x; this.qz = z; this.qy = y;
    this.best = Infinity;
  }

  private readonly closeEnough = (clearance: number): boolean => clearance >= this.best;

  private readonly visitNode = (node: number): void => {
    const p = this.nodes[node];
    const cost = Math.hypot(p.x - this.qx, p.z - this.qz) + (this.qy === undefined ? 0 : heightPenalty(p.y - this.qy));
    if (cost < this.best) { this.best = cost; this.bestNode = node; }
  };

  private readonly visitSegment = (index: number): void => {
    const edge = this.forward[index], a = this.nodes[edge.a], b = this.nodes[edge.b];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = clamp(((this.qx - a.x) * dx + (this.qz - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const x = a.x + dx * t, y = lerp(a.y, b.y, t), z = a.z + dz * t;
    const dist = Math.hypot(x - this.qx, z - this.qz);
    const cost = dist + (this.qy === undefined ? 0 : heightPenalty(y - this.qy));
    if (cost >= this.best) return;
    this.best = cost;
    const s = this.snap;
    s.edge = index; s.t = t; s.x = x; s.y = y; s.z = z; s.dist = dist;
  };

  /** The returned object is reused by the next call. */
  private snapTo(x: number, z: number, y: number | undefined): Snap {
    this.begin(x, z, y);
    this.snap.edge = -1;
    searchRings(this.segments, x, z, this.visitSegment, this.closeEnough);
    return this.snap;
  }

  /** Costs from the start point to its edge's ends, and from the target edge's ends to the target. */
  private searchEnds(s: Snap, e: Snap, ignoreOneWay: boolean): SearchEnds {
    const se = this.forward[s.edge], ee = this.forward[e.edge];
    const startTime = se.length / se.speed, endTime = ee.length / ee.speed;
    const startBack = ignoreOneWay || !this.oneway[se.road], endBack = ignoreOneWay || !this.oneway[ee.road];
    return {
      startA: startBack ? se.a : -1, costA: s.t * startTime, startB: se.b, costB: (1 - s.t) * startTime,
      endA: ee.a, tailA: e.t * endTime, endB: endBack ? ee.b : -1, tailB: (1 - e.t) * endTime,
    };
  }
}

export const createRoadGraph = (city: CityJson): RoadGraphService => new RoadGraph(city);
