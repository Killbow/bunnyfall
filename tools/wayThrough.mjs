// WILD LANDS: the way-through check. On a grid of ground heights (units, 1.25 m), a step between 8-neighbours steeper
// than the walk limit is a wall edge. Walkable land is split into connected parts; a wall edge whose two cells lie in
// different large parts (not a rock top or a pocket under 50 cells) splits the land. For a sample of wall edges, the
// walking distance from one side to the other is measured (Dijkstra, capped at 3 km) and the worst is reported.
// Run on the game's ground through tools/wayThrough.test.mjs.

const DX = [1, -1, 0, 0, 1, -1, 1, -1], DY = [0, 0, 1, -1, 1, 1, -1, -1];
const UNIT_M = 1.25;

/**
 * @param {Float32Array} h heights, index y * dim + x
 * @param {number} dim
 * @param {number} cellM metres between samples
 * @param {number} limitDeg
 * @param {{ margin?: number, samples?: number, small?: number }} [o] margin: wall edges this many cells from the edge
 *   are not judged; samples: wall edges measured by walking; small: parts under this many cells are rock tops
 * @returns {{ walls: number, split: number, worst: number }}
 */
export function wayThrough(h, dim, cellM, limitDeg = 70, o = {}) {
  const margin = o.margin ?? 0, samples = o.samples ?? 20, small = o.small ?? 50;
  const tan = Math.tan((limitDeg * Math.PI) / 180), N = dim * dim;
  const len = DX.map((x, k) => Math.hypot(x, DY[k]) * cellM);
  const ok = (i, j, k) => (Math.abs(h[i] - h[j]) * UNIT_M) / len[k] <= tan;
  // Parts.
  const part = new Int32Array(N).fill(-1), size = [];
  const stack = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (part[s] >= 0) continue;
    const id = size.length; let top = 0, n = 0;
    stack[top++] = s; part[s] = id;
    while (top) {
      const i = stack[--top]; n++;
      const x = i % dim, y = (i / dim) | 0;
      for (let k = 0; k < 8; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (nx < 0 || ny < 0 || nx >= dim || ny >= dim) continue;
        const j = ny * dim + nx;
        if (part[j] < 0 && ok(i, j, k)) { part[j] = id; stack[top++] = j; }
      }
    }
    size.push(n);
  }
  // Wall edges inside the margin.
  const edges = [];
  let split = 0;
  for (let y = margin; y < dim - margin; y++) for (let x = margin; x < dim - margin; x++) {
    const i = y * dim + x;
    for (let k = 0; k < 8; k += 2) {
      const nx = x + DX[k], ny = y + DY[k];
      if (nx < margin || ny < margin || nx >= dim - margin || ny >= dim - margin) continue;
      const j = ny * dim + nx;
      if (ok(i, j, k)) continue;
      if (size[part[i]] < small || size[part[j]] < small) continue;
      edges.push(i, j);
      if (part[i] !== part[j]) split++;
    }
  }
  // Walking distances for a spread of edges.
  let worst = 0;
  const walls = edges.length / 2, step = Math.max(1, Math.floor(walls / samples));
  const dist = new Float64Array(N), cap = 3000;
  for (let e = 0; e < walls; e += step) {
    const a = edges[2 * e], b = edges[2 * e + 1];
    if (part[a] !== part[b]) continue;
    dist.fill(Infinity); dist[a] = 0;
    const heap = [[0, a]];
    let found = Infinity;
    while (heap.length) {
      // A binary heap on [distance, cell].
      const [d, i] = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last; let k = 0;
        for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[k][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c; }
      }
      if (d > dist[i]) continue;
      if (i === b) { found = d; break; }
      if (d > cap) break;
      const x = i % dim, y = (i / dim) | 0;
      for (let k = 0; k < 8; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (nx < 0 || ny < 0 || nx >= dim || ny >= dim) continue;
        const j = ny * dim + nx;
        if (!ok(i, j, k)) continue;
        const nd = d + len[k];
        if (nd < dist[j]) {
          dist[j] = nd; heap.push([nd, j]);
          let c = heap.length - 1;
          while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; }
        }
      }
    }
    if (found > worst) worst = found;
  }
  return { walls, split, worst };
}
