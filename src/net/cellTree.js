// @ts-check
// A quadtree over the open country's 16-pixel cells. L0 keys stay world:<cx>,<cy>; coarser nodes (L1 to L4) are
// cell:<L>:<nx>,<ny>, a name no page may ask for. A tree stores the nodes that differ from its base level.
import { WORLD_CELL, cellOfRoom } from './wire.js';

/**
 * @typedef {object} CellTree
 * @property {1} v
 * @property {number} base
 * @property {readonly string[]} split
 * @property {readonly string[]} joined
 */
/**
 * @typedef {object} ParsedNode
 * @property {number} L
 * @property {number} nx
 * @property {number} ny
 */
/**
 * @typedef {object} TreeMove
 * @property {'split' | 'merge'} kind
 * @property {string[]} from
 * @property {string[]} to
 */
/**
 * @typedef {object} MoveDwell
 * @property {Record<string, number>} over
 * @property {Record<string, number>} under
 */
/**
 * @typedef {object} MoveLaw
 * @property {number} splitAt
 * @property {number} splitDwellMs
 * @property {number} mergeAt
 * @property {number} mergeDwellMs
 */

export const CELL_LEVEL_MAX = 4;
/** @param {number} level */
export const nodeSize = (level) => WORLD_CELL * 2 ** level;
const NODE_RE = /^cell:([1-4]):(-?\d{1,3}),(-?\d{1,3})$/;
export const cellNodeKey = (/** @type {number} */ level, /** @type {number} */ nx, /** @type {number} */ ny) => (level === 0 ? `world:${nx},${ny}` : `cell:${level}:${nx},${ny}`);
/**
 * @param {unknown} key
 * @returns {ParsedNode | null}
 */
export function parseNode(key) {
  const cell = cellOfRoom(key);
  if (cell) return { L: 0, nx: cell[0], ny: cell[1] };
  const match = NODE_RE.exec(String(key ?? ''));
  return match ? { L: Number(match[1]), nx: Number(match[2]), ny: Number(match[3]) } : null;
}
/** @param {unknown} key */
export const isNodeRoom = (key) => parseNode(key) != null;
/** @param {unknown} key */
export const isCoarseNode = (key) => NODE_RE.test(String(key ?? ''));
/** @param {unknown} key */
export const nodeLevelOf = (key) => parseNode(key)?.L ?? null;
/**
 * @param {number} level
 * @param {number} cx
 * @param {number} cy
 */
export const nodeAt = (level, cx, cy) => cellNodeKey(level, Math.floor(cx / 2 ** level), Math.floor(cy / 2 ** level));
/** @param {unknown} key */
export function nodeBounds(key) {
  const parsed = parseNode(key);
  if (!parsed) return null;
  const size = nodeSize(parsed.L);
  return { x0: parsed.nx * size, y0: parsed.ny * size, x1: (parsed.nx + 1) * size, y1: (parsed.ny + 1) * size };
}
/**
 * @param {unknown} key
 * @param {number} px
 * @param {number} py
 */
export const nodeHolds = (key, px, py) => {
  const bounds = nodeBounds(key);
  return !!bounds && Number.isFinite(px) && Number.isFinite(py) && px >= bounds.x0 && px < bounds.x1 && py >= bounds.y0 && py < bounds.y1;
};
/**
 * @param {unknown} node
 * @param {unknown} cellKey
 */
export function nodeHoldsCell(node, cellKey) {
  const parsed = parseNode(node),
    cell = cellOfRoom(cellKey);
  return !!parsed && !!cell && nodeAt(parsed.L, cell[0], cell[1]) === node;
}
// The page and the relay both use this: a socket's cover is the key of its coarse node, or of its own room.
/**
 * @param {unknown} cover
 * @param {unknown} key
 */
export const coversCell = (cover, key) => typeof key === 'string' && (key === cover || (isCoarseNode(cover) && nodeHoldsCell(cover, key)));
/** @param {unknown} key */
export function cellsOfNode(key) {
  const parsed = parseNode(key);
  if (!parsed) return null;
  const size = 2 ** parsed.L;
  return [parsed.nx * size, parsed.ny * size, (parsed.nx + 1) * size, (parsed.ny + 1) * size];
}
/** @param {unknown} cells */
export function nodeOfCells(cells) {
  if (!Array.isArray(cells) || cells.length !== 4 || !cells.every((value) => Number.isInteger(value))) return null;
  const [x0, y0, x1, y1] = /** @type {number[]} */ (cells);
  const size = x1 - x0,
    level = Math.log2(size);
  if (y1 - y0 !== size || !Number.isInteger(level) || level < 0 || level > CELL_LEVEL_MAX || x0 % size !== 0 || y0 % size !== 0) return null;
  const key = cellNodeKey(level, x0 / size, y0 / size);
  return parseNode(key) ? key : null;
}
/** @param {unknown} key */
export function parentNode(key) {
  const parsed = parseNode(key);
  return parsed && parsed.L < CELL_LEVEL_MAX ? cellNodeKey(parsed.L + 1, Math.floor(parsed.nx / 2), Math.floor(parsed.ny / 2)) : null;
}
/**
 * @param {unknown} key
 * @returns {string[]}
 */
export function childNodes(key) {
  const parsed = parseNode(key);
  if (!parsed || parsed.L === 0) return [];
  return [[0, 0], [1, 0], [0, 1], [1, 1]].map(([dx, dy]) => cellNodeKey(parsed.L - 1, parsed.nx * 2 + dx, parsed.ny * 2 + dy));
}

export const L0_TREE = Object.freeze({ v: 1, base: 0, split: Object.freeze([]), joined: Object.freeze([]) });
export const TREE_NODES_MAX = 4096;
const listSets = new WeakMap();
/** @param {{split: readonly string[], joined: readonly string[]}} tree */
const setsOf = (tree) => {
  let members = listSets.get(tree);
  if (!members) {
    members = { split: new Set(tree.split), joined: new Set(tree.joined) };
    listSets.set(tree, members);
  }
  return members;
};

/**
 * @param {unknown} raw
 * @returns {CellTree | null}
 */
export function readTree(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = /** @type {{v?: unknown, base?: unknown, split?: unknown, joined?: unknown}} */ (raw);
  if (candidate.v !== 1 || !Number.isInteger(candidate.base) || /** @type {number} */ (candidate.base) < 0 || /** @type {number} */ (candidate.base) > CELL_LEVEL_MAX) return null;
  const base = /** @type {number} */ (candidate.base);
  const list = (/** @type {unknown} */ listed, /** @type {(level: number) => boolean} */ side) => {
    if (!Array.isArray(listed) || listed.length > TREE_NODES_MAX) return null;
    const nodes = new Set();
    for (const key of listed) {
      const level = isCoarseNode(key) ? nodeLevelOf(key) : null;
      if (level == null || !side(level) || nodes.has(key)) return null;
      nodes.add(key);
    }
    return Object.freeze([...nodes]);
  };
  const split = list(candidate.split ?? [], (level) => level <= base),
    joined = list(candidate.joined ?? [], (level) => level > base);
  return split && joined ? Object.freeze({ v: 1, base, split, joined }) : null;
}

/**
 * @param {{base: number, split: readonly string[], joined: readonly string[]}} tree
 * @param {string} key
 */
export function isSplit(tree, key) {
  const level = nodeLevelOf(key);
  if (!level) return false;
  const members = setsOf(tree);
  return level > tree.base ? !members.joined.has(key) : members.split.has(key);
}

/**
 * @param {{base: number, split: readonly string[], joined: readonly string[]}} tree
 * @param {unknown} fineKey
 */
export function leafOf(tree, fineKey) {
  const cell = cellOfRoom(fineKey);
  if (!cell) return null;
  let level = CELL_LEVEL_MAX;
  let node = nodeAt(level, cell[0], cell[1]);
  while (level > 0 && isSplit(tree, node)) {
    level--;
    node = nodeAt(level, cell[0], cell[1]);
  }
  return node;
}

/**
 * @template T
 * @param {Iterable<T>} rows
 * @param {(row: T) => ([number, number] | null)} pixelOf
 * @param {string[]} targets
 * @returns {{ by: Map<string, T[]>, rest: T[] }}
 */
export function partitionRows(rows, pixelOf, targets) {
  const by = new Map(targets.map((target) => [target, /** @type {T[]} */ ([])]));
  const rest = /** @type {T[]} */ ([]);
  for (const row of rows) {
    const pixel = pixelOf(row);
    const target = pixel ? targets.find((key) => nodeHolds(key, pixel[0], pixel[1])) : undefined;
    if (target) /** @type {T[]} */ (by.get(target)).push(row);
    else rest.push(row);
  }
  return { by, rest };
}

/**
 * @param {unknown} level
 * @returns {CellTree | null}
 */
export function seedTree(level) {
  if (!Number.isInteger(level) || /** @type {number} */ (level) < 0 || /** @type {number} */ (level) > CELL_LEVEL_MAX) return null;
  return level === 0 ? L0_TREE : Object.freeze({ v: 1, base: /** @type {number} */ (level), split: Object.freeze([]), joined: Object.freeze([]) });
}
/** @param {{base: number, joined: readonly string[]}} tree */
export const isL0Tree = (tree) => tree.base === 0 && tree.joined.length === 0;
/**
 * @param {any} tree
 * @param {string} key
 */
export function isReached(tree, key) {
  if (!isNodeRoom(key)) return false;
  for (let ancestor = parentNode(key); ancestor; ancestor = parentNode(ancestor)) if (!isSplit(tree, ancestor)) return false;
  return true;
}
/**
 * @param {any} tree
 * @param {string} key
 */
export const isLeaf = (tree, key) => isReached(tree, key) && !isSplit(tree, key);

/**
 * @param {any} tree
 * @param {{ whole?: string[], cut?: string[], drop?: string[] }} change
 */
function changed(tree, { whole = [], cut = [], drop = [] }) {
  const members = setsOf(tree),
    split = new Set(members.split),
    joined = new Set(members.joined);
  for (const key of drop) {
    split.delete(key);
    joined.delete(key);
  }
  for (const key of whole) {
    if (/** @type {number} */ (nodeLevelOf(key)) > tree.base) joined.add(key);
    else split.delete(key);
  }
  for (const key of cut) {
    if (/** @type {number} */ (nodeLevelOf(key)) > tree.base) joined.delete(key);
    else split.add(key);
  }
  if (split.size > TREE_NODES_MAX || joined.size > TREE_NODES_MAX) return null;
  return Object.freeze({ v: 1, base: tree.base, split: Object.freeze([...split].sort()), joined: Object.freeze([...joined].sort()) });
}
/**
 * @param {any} tree
 * @param {string} key
 */
export function splitTree(tree, key) {
  if (!isLeaf(tree, key) || !nodeLevelOf(key)) return null;
  return changed(tree, { cut: [key], whole: childNodes(key) });
}
/**
 * @param {any} tree
 * @param {string} parent
 */
export function mergeTree(tree, parent) {
  const children = childNodes(parent);
  if (!children.length || !isReached(tree, parent) || !isSplit(tree, parent) || !children.every((key) => isLeaf(tree, key))) return null;
  return changed(tree, { drop: children, whole: [parent] });
}
/**
 * @param {any} tree
 * @param {{kind: string, from: string[], to: string[]}} move
 */
export const treeAfter = (tree, move) => (move.kind === 'split' ? splitTree(tree, move.from[0]) : move.kind === 'merge' ? mergeTree(tree, move.to[0]) : null);

/**
 * @param {any} tree
 * @param {Map<string, number>} counts
 * @param {MoveDwell} dwell
 * @param {Record<string, number>} cool
 * @param {number} now
 * @param {MoveLaw} law
 * @returns {{ move: TreeMove | null, dwell: MoveDwell }}
 */
export function cellMoveDue(tree, counts, dwell, cool, now, law) {
  const movable = (/** @type {string} */ key) => !(now < (cool[key] ?? -Infinity));
  const playersIn = (/** @type {string} */ key) => counts.get(key) ?? 0;
  const over = /** @type {Record<string, number>} */ ({}),
    under = /** @type {Record<string, number>} */ ({});
  const splits = [],
    merges = [];
  for (const [key, players] of counts) {
    if (!(players > law.splitAt) || !nodeLevelOf(key) || !isLeaf(tree, key) || !movable(key)) continue;
    over[key] = dwell.over[key] ?? now;
    if (now - over[key] >= law.splitDwellMs) splits.push(key);
  }
  const parents = new Set([...counts.keys()].map(parentNode).filter((parent) => parent != null));
  for (const parent of /** @type {Set<string>} */ (parents)) {
    const children = childNodes(parent);
    if (!isReached(tree, parent) || !isSplit(tree, parent) || !children.every((key) => isLeaf(tree, key) && movable(key)) || !movable(parent)) continue;
    if (!(children.reduce((sum, key) => sum + playersIn(key), 0) < law.mergeAt)) continue;
    under[parent] = dwell.under[parent] ?? now;
    if (now - under[parent] >= law.mergeDwellMs) merges.push(parent);
  }
  const first = (/** @type {string[]} */ candidates, /** @type {Record<string, number>} */ since) => candidates.sort((left, right) => since[left] - since[right] || (left < right ? -1 : 1))[0];
  const splitting = first(splits, over),
    merging = splitting ? null : first(merges, under);
  const move = /** @type {TreeMove | null} */ (splitting ? { kind: 'split', from: [splitting], to: childNodes(splitting) } : merging ? { kind: 'merge', from: childNodes(merging), to: [merging] } : null);
  return { move, dwell: { over, under } };
}

/** @param {unknown} value */
export const cellSeedOf = (value) => (value == null || value === '' || value === 'off' ? 0 : /^[1-4]$/.test(String(value)) ? Number(value) : undefined);
