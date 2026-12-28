/** Dense uniform grid stored as two typed arrays (compressed rows). Built once, then read only. */
export interface SpatialGrid {
  readonly minX: number; readonly minZ: number; readonly cell: number;
  readonly cols: number; readonly rows: number;
  /** Items of cell c are items[start[c]] .. items[start[c + 1] - 1]. */
  readonly start: Int32Array; readonly items: Int32Array;
}

const MAX_CELLS = 1_000_000;

/** bounds holds minX, minZ, maxX, maxZ for each item. */
export function buildGrid(count: number, bounds: Float64Array, wantedCell: number): SpatialGrid {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < count * 4; i += 4) {
    minX = Math.min(minX, bounds[i]); minZ = Math.min(minZ, bounds[i + 1]);
    maxX = Math.max(maxX, bounds[i + 2]); maxZ = Math.max(maxZ, bounds[i + 3]);
  }
  if (count === 0) minX = minZ = maxX = maxZ = 0;
  const cell = Math.max(wantedCell, Math.sqrt(((maxX - minX) * (maxZ - minZ)) / MAX_CELLS), (maxX - minX) / MAX_CELLS, (maxZ - minZ) / MAX_CELLS);
  const cols = Math.floor((maxX - minX) / cell) + 1;
  const rows = Math.floor((maxZ - minZ) / cell) + 1;
  const start = new Int32Array(cols * rows + 1);
  const forEachCell = (i: number, visit: (c: number) => void): void => {
    const x1 = Math.floor((bounds[i * 4 + 2] - minX) / cell), z1 = Math.floor((bounds[i * 4 + 3] - minZ) / cell);
    for (let cz = Math.floor((bounds[i * 4 + 1] - minZ) / cell); cz <= z1; cz++) {
      for (let cx = Math.floor((bounds[i * 4] - minX) / cell); cx <= x1; cx++) visit(cz * cols + cx);
    }
  };
  for (let i = 0; i < count; i++) forEachCell(i, (c) => { start[c + 1]++; });
  for (let c = 0; c < cols * rows; c++) start[c + 1] += start[c];
  const items = new Int32Array(start[cols * rows]);
  const cursor = start.slice();
  for (let i = 0; i < count; i++) forEachCell(i, (c) => { items[cursor[c]++] = i; });
  return { minX, minZ, cell, cols, rows, start, items };
}

/**
 * Visits cells in growing square rings around a point. Every item not yet seen is at least
 * (ring * cell) away when visitRing returns, so searches can stop early.
 */
export function searchRings(g: SpatialGrid, x: number, z: number, visit: (item: number) => void, done: (clearance: number) => boolean): void {
  const cx = Math.floor((x - g.minX) / g.cell), cz = Math.floor((z - g.minZ) / g.cell);
  const last = Math.max(cx, cz, g.cols - 1 - cx, g.rows - 1 - cz, 0);
  // Rings that lie wholly outside the grid are skipped.
  const first = Math.max(0, -cx, -cz, cx - g.cols + 1, cz - g.rows + 1);
  for (let ring = first; ring <= last; ring++) {
    if (ring > first && done((ring - 1) * g.cell)) return;
    for (let iz = Math.max(0, cz - ring); iz <= Math.min(g.rows - 1, cz + ring); iz++) {
      const edgeRow = iz === cz - ring || iz === cz + ring;
      const stride = edgeRow ? 1 : Math.max(1, ring * 2);
      for (let ix = cx - ring; ix <= cx + ring; ix += stride) {
        if (ix < 0 || ix >= g.cols) continue;
        const c = iz * g.cols + ix;
        for (let k = g.start[c]; k < g.start[c + 1]; k++) visit(g.items[k]);
      }
    }
  }
}
