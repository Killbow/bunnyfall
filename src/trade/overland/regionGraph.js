// @ts-check
// Overland trade: each Daggerfall region is a node; two regions are neighbours when their land touches.
// Build the graph from the raw POLITIC map, not the one the world wraps with etherPoliticIndex: the Eltheric box
// reuses region 19 (ETHER_REGION), which is a real region too, so a region number alone cannot tell them apart.
// Regions are read as the game's own getRegionIndexAt (src/formats/mapsFile.js) does: politic - 128, with the bad value
// 128 + 105 meaning the Wrothgarian Mountains (16). Trade regions run 0 (the Alik'r Desert) to 61, except 31 (the sea).

export const SEA_COAST_REGION = 31;
export const MAX_REGION = 61;
/** The bad politic remainder DFU reads as the Wrothgarian Mountains. */
const BAD_POLITIC_REGION = 105;
const WROTHGARIAN_REGION = 16;

/** A region that can be traded through: 0..61 except the sea. @param {any} n */
export const isTradeRegion = (n) => Number.isSafeInteger(n) && n >= 0 && n <= MAX_REGION && n !== SEA_COAST_REGION;

/** @param {number} p a POLITIC.PAK value (`128 + region`; 64 is the sea).  @returns {number|null} */
export function regionOfPolitic(p) {
  if (!Number.isFinite(p)) return null;
  const r = (p | 0) - 128;
  if (r === BAD_POLITIC_REGION) return WROTHGARIAN_REGION;
  return isTradeRegion(r) ? r : null;
}

/**
 * @param {(x: number, y: number) => number} politicAt
 * @returns {Map<number, Set<number>>}
 */
export function buildRegionGraph(politicAt, w = 1000, h = 500) {
  /** @type {Map<number, Set<number>>} */
  const graph = new Map();
  /** @param {number|null} a @param {number|null} b */
  const link = (a, b) => {
    if (a === null || b === null || a === b) return;
    let sa = graph.get(a); if (!sa) graph.set(a, sa = new Set());
    let sb = graph.get(b); if (!sb) graph.set(b, sb = new Set());
    sa.add(b); sb.add(a);
  };
  /** @type {Array<number|null>} */
  let prev = new Array(w).fill(null);
  for (let y = 0; y < h; y++) {
    /** @type {Array<number|null>} */
    const row = new Array(w);
    for (let x = 0; x < w; x++) {
      const r = regionOfPolitic(politicAt(x, y));
      row[x] = r;
      if (r === null) continue;
      if (!graph.has(r)) graph.set(r, new Set());
      if (x > 0) link(r, row[x - 1]);
      if (y > 0) link(r, prev[x]);
    }
    prev = row;
  }
  return graph;
}

/** Towns in a region set its cost to join the chain. @returns {1|2|3} */
export function regionCost(townCount) {
  return townCount <= 10 ? 1 : townCount <= 30 ? 2 : 3;
}

/**
 * Shortest path from `from` to `to` through invested regions only, or null.
 * @param {Map<number, Set<number>>} graph @param {Set<number>} invested @param {number} from @param {number} to
 * @returns {number[]|null}
 */
export function chainPath(graph, invested, from, to) {
  if (!invested.has(from) || !invested.has(to)) return null;
  if (from === to) return [from];
  const parent = new Map([[from, from]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const nb of graph.get(cur) ?? []) {
      if (!invested.has(nb) || parent.has(nb)) continue;
      parent.set(nb, cur);
      if (nb === to) {
        const path = [to];
        for (let p = cur; p !== from; p = /** @type {number} */ (parent.get(p))) path.push(p);
        path.push(from);
        return path.reverse();
      }
      queue.push(nb);
    }
  }
  return null;
}

/** @param {Map<number, Set<number>>} graph @param {Set<number>} invested @param {number} from @param {number} to */
export const chainLinked = (graph, invested, from, to) => chainPath(graph, invested, from, to) !== null;
