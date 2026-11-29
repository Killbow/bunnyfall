import { GLOBAL_SCALE } from '../world/meshReader.js';

// A probe's hit point sits on a surface, so an exact box test is unreliable against float error.
export const AABB_TOLERANCE = 0.05;

const GRID_CELL = 4;

// A row spanning more cells than this joins the always-scanned list instead of the grid.
const MAX_CELLS_PER_ROW = 512;

export const ELEMENT_MODELS = 'Models';
export const ELEMENT_ACTION_MODELS = 'Action Models';
export const ELEMENT_NAMES = [ELEMENT_MODELS, ELEMENT_ACTION_MODELS];

// Action doors are not in the model, which the reveal law relies on; the interior's Doors element stays empty.
export const ELEMENT_DOORS = 'Doors';
export const INTERIOR_ELEMENT_NAMES = [ELEMENT_MODELS, ELEMENT_DOORS];

/** @returns {number|null} */
export function automapWaterLevel(nativeBlockWaterLevel) {
  // A native water level of 10000 means no water.
  if (nativeBlockWaterLevel == null || nativeBlockWaterLevel === 10000) return null;
  return nativeBlockWaterLevel * -1 * GLOBAL_SCALE;
}

// Accepts the object form and the flat six-array; every row past this gate is the object form.
export function normalizeAabb(a) {
  if (!a) return null;
  if (Array.isArray(a)) {
    if (a.length !== 6) return null;
    for (const v of a) if (!Number.isFinite(v)) return null;
    return { min: [a[0], a[1], a[2]], max: [a[3], a[4], a[5]] };
  }
  const { min, max } = a;
  if (!Array.isArray(min) || !Array.isArray(max) || min.length !== 3 || max.length !== 3) return null;
  for (let i = 0; i < 3; i++) if (!Number.isFinite(min[i]) || !Number.isFinite(max[i])) return null;
  return { min: [min[0], min[1], min[2]], max: [max[0], max[1], max[2]] };
}

export function aabbContains(aabb, p, tol = 0) {
  const { min, max } = aabb;
  return p[0] >= min[0] - tol && p[0] <= max[0] + tol
    && p[1] >= min[1] - tol && p[1] <= max[1] + tol
    && p[2] >= min[2] - tol && p[2] <= max[2] + tol;
}

const aabbVolume = ({ min, max }) => (max[0] - min[0]) * (max[1] - min[1]) * (max[2] - min[2]);

const cellKey = (x, y, z) => `${Math.floor(x / GRID_CELL)},${Math.floor(y / GRID_CELL)},${Math.floor(z / GRID_CELL)}`;

export function buildAutomapModel(entries) {
  const rows = [];
  let seq = 0;
  for (const e of entries ?? []) {
    // The saved key is the action system's stable key, never the classic walk position, which shifts with a layout.
    if (e == null || e.key == null) continue;
    const aabb = normalizeAabb(e.aabb);
    if (!aabb) continue;
    rows.push({
      key: e.key,
      aabb,
      blockIndex: e.blockIndex ?? -1,
      blockName: e.blockName ?? '',
      elementIndex: e.elementIndex ?? -1,
      elementName: e.elementName ?? '',
      modelIndex: e.modelIndex ?? -1,
      waterLevel: e.waterLevel ?? null,
      positions: e.positions ?? null,
      indices: e.indices ?? null,
      matrix: e.matrix ?? null,
      _seq: seq++,
    });
  }
  // Rows sort into the classic walk order (block, element, model), and insertion order breaks ties.
  rows.sort((a, b) => (a.blockIndex - b.blockIndex)
    || (a.elementIndex - b.elementIndex)
    || (a.modelIndex - b.modelIndex)
    || (a._seq - b._seq));

  const grid = new Map();
  const oversize = [];
  for (const row of rows) {
    const { min, max } = row.aabb;
    const x0 = Math.floor((min[0] - AABB_TOLERANCE) / GRID_CELL);
    const x1 = Math.floor((max[0] + AABB_TOLERANCE) / GRID_CELL);
    const y0 = Math.floor((min[1] - AABB_TOLERANCE) / GRID_CELL);
    const y1 = Math.floor((max[1] + AABB_TOLERANCE) / GRID_CELL);
    const z0 = Math.floor((min[2] - AABB_TOLERANCE) / GRID_CELL);
    const z1 = Math.floor((max[2] + AABB_TOLERANCE) / GRID_CELL);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > MAX_CELLS_PER_ROW) { oversize.push(row); continue; }
    for (let gx = x0; gx <= x1; gx++) {
      for (let gy = y0; gy <= y1; gy++) {
        for (let gz = z0; gz <= z1; gz++) {
          const k = `${gx},${gy},${gz}`;
          let cell = grid.get(k);
          if (!cell) { cell = []; grid.set(k, cell); }
          cell.push(row);
        }
      }
    }
  }

  const byKey = new Map();
  for (const row of rows) if (!byKey.has(row.key)) byKey.set(row.key, row);

  const blockNames = [];
  for (const row of rows) {
    if (!(row.blockIndex >= 0)) continue;
    // Gaps fill with null so a missing block never saves as a hole that the layout guard refuses.
    while (blockNames.length <= row.blockIndex) blockNames.push(null);
    if (blockNames[row.blockIndex] == null) blockNames[row.blockIndex] = row.blockName ?? null;
  }

  function queryPoint(p, tol = AABB_TOLERANCE) {
    const out = [];
    const cell = grid.get(cellKey(p[0], p[1], p[2]));
    if (cell) for (const row of cell) if (aabbContains(row.aabb, p, tol)) out.push(row);
    for (const row of oversize) if (aabbContains(row.aabb, p, tol)) out.push(row);
    return out;
  }

  // The tightest enclosing box wins, and the walk order breaks ties, so the answer depends only on the point.
  function resolveAt(p, tol = AABB_TOLERANCE) {
    let best = null;
    let bestVol = Infinity;
    for (const row of queryPoint(p, tol)) {
      const v = aabbVolume(row.aabb);
      if (v < bestVol) { best = row; bestVol = v; }
    }
    return best;
  }

  // A key that is not in revealed is undiscovered even if it is still in visitedThisRun.
  function partition(rec) {
    const visited = [];
    const revealed = [];
    const undiscovered = [];
    for (const row of rows) {
      if (!rec?.revealed?.has(row.key)) undiscovered.push(row);
      else if (rec?.visitedThisRun?.has(row.key)) visited.push(row);
      else revealed.push(row);
    }
    return { visited, revealed, undiscovered };
  }

  function exploredPercentage(rec) {
    if (rows.length === 0) return 0;
    let explored = 0;
    for (const row of rows) if (rec?.revealed?.has(row.key)) explored++;
    return Math.floor((explored / rows.length) * 100);
  }

  return {
    rows,
    byKey,
    blockNames,
    get length() { return rows.length; },
    queryPoint,
    resolveAt,
    partition,
    exploredPercentage,
  };
}

// A layout mismatch restores nothing, where classic restores the blocks before the mismatch.
export function restoreMatchesLayout(model, savedBlockNames) {
  if (!Array.isArray(savedBlockNames)) return true;
  const have = model?.blockNames ?? [];
  if (have.length !== savedBlockNames.length) return false;
  for (let i = 0; i < have.length; i++) if ((have[i] ?? null) !== (savedBlockNames[i] ?? null)) return false;
  return true;
}
