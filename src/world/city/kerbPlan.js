// @ts-check
// GRAND CITIES, Part 5: where a city's kerbs run (docs/superpowers/specs/2026-12-06-grand-cities-design.md, "Lanes and
// squares": kerb stones and a gutter where paving meets a wall or the grass). Read from the town's ground tiles after
// the paving (townPaving.js), the same on every client:
//   - a paving tile (setts, flags) is paving to all four sides;
//   - an edge tile (the cities' 59, 60) is paving in one corner's half, its border corner to corner: the
//     corner is its turn's (Daggerfall's towns agree, 97% of the edges whose neighbours tell: t0 east-north, t1
//     east-south, t2 west-south, t3 west-north; pavingArt.js draws the cities' edges with that straight border);
//   - a kerb runs along every side of the paving that meets other ground (dirt, grass, a path, water, a building's
//     ground), and along every edge tile's border; where a wall stands just across it, a gutter alone.
// Runs are joined end to end along a straight line and mitred where they turn, so a corner closes.
import { RANK } from './towerLaw.js';

export const KERB_LAW = Object.freeze({
  /** The kerb stone: across (m), its top above the ground, sunk below it, the chamfer on its outer edge. */
  kerb: 0.22, height: 0.13, sink: 0.04, chamfer: 0.025,
  /** The gutter on the paving side of the kerb: across, its stones' top above the ground. */
  gutter: 0.3, gutterLift: 0.02,
  /** A wall this near across the border (m) takes a gutter alone. */
  wallReach: 0.8,
  /** The kerb is cut where the ground rises this much between two of its stations (a terrace's wall). */
  jump: 0.5,
  /** Stations along a run, at most this far apart (m); a station is dropped where the ground is straight to this. */
  step: 1.6, flat: 0.008,
  /** A mitre's reach, at most, in its offset's lengths (a sharp turn's point). */
  mitre: 2.5,
});

// The town's own paving only (townPaving.js): setts, flags and the cities' edges. Daggerfall's 46, 47 and 55 left in a
// city are a road's (the road painter lays them through a town's open tiles, to its streets): no kerb runs along a
// road, nor across one where it meets a street.
const PAVING = new Set([56, 57]), EDGE = new Set([59, 60]), ROAD = new Set([46, 47, 55]);
/** An edge tile's paving corner by its turn, (x, y) in its tile, x east, y south. */
export const EDGE_CORNER = Object.freeze([[1, 0], [1, 1], [0, 1], [0, 0]]);
// The four sides: east, west, south, north (x east, y south): the neighbour, the side's ends, its normal into the tile.
const SIDES = Object.freeze([
  { dx: 1, dy: 0, a: [1, 0], b: [1, 1], n: [-1, 0] },
  { dx: -1, dy: 0, a: [0, 0], b: [0, 1], n: [1, 0] },
  { dx: 0, dy: 1, a: [0, 1], b: [1, 1], n: [0, -1] },
  { dx: 0, dy: -1, a: [0, 0], b: [1, 0], n: [0, 1] },
]);
const OPPOSITE = [1, 0, 3, 2];

/** @typedef {{ a: number[], b: number[], n: number[], d: number[], len: number, k0: number, k1: number, gutter: boolean }} KerbRun
 *  From `a` to `b` (town frame, metres), `n` into the paving, `d` along it; `k0`, `k1` the mitres at its ends: at an
 *  offset s into the paving, the run starts `k0 * s` before `a` and ends `k1 * s` past `b`. `gutter`: a gutter alone. */

/**
 * @param {{ width: number, height: number, recordAt: (x: number, y: number) => number, turnAt: (x: number, y: number) => number,
 *   rank: number, tile?: number, wallAt?: ((x: number, z: number) => boolean) | null }} o
 *   tiles x east, y south (the tilemap's rows), -1 off the town; `wallAt` a building stands at (x, z), metres
 * @returns {{ runs: KerbRun[], seams: number, borders: number }}
 */
export function kerbPlan({ width, height, recordAt, turnAt, rank, tile = 6.4, wallAt = null }) {
  const out = { runs: /** @type {KerbRun[]} */ ([]), seams: 0, borders: 0 };
  if (rank < RANK.city) return out;
  const kindAt = (x, y) => { const r = recordAt(x, y); return r < 0 || ROAD.has(r) ? 'off' : PAVING.has(r) ? 'paving' : EDGE.has(r) ? 'edge' : 'ground'; };
  /** The sides (0..3) of a tile that are paving. */
  const pavedSides = (x, y) => {
    const k = kindAt(x, y);
    if (k === 'paving') return [0, 1, 2, 3];
    if (k !== 'edge') return [];
    const [cx, cy] = EDGE_CORNER[turnAt(x, y) & 3];
    return [cx ? 0 : 1, cy ? 2 : 3];
  };
  /** Ground meets this side of the tile across it: other ground, or an edge tile's ground half. */
  const groundAcross = (x, y, side) => {
    const s = SIDES[side], nx = x + s.dx, ny = y + s.dy, k = kindAt(nx, ny);
    return k === 'ground' || (k === 'edge' && !pavedSides(nx, ny).includes(OPPOSITE[side]));
  };
  /** @type {Array<{ a: number[], b: number[], n: number[], gutter: boolean }>} */
  const segs = [];
  const add = (a, b, n) => {
    // A wall just across: test three points along it, a little way into the ground.
    let walls = 0;
    if (wallAt) for (const t of [0.25, 0.5, 0.75]) if (wallAt(a[0] + (b[0] - a[0]) * t - n[0] * KERB_LAW.wallReach, a[1] + (b[1] - a[1]) * t - n[1] * KERB_LAW.wallReach)) walls++;
    // Laid along d, n turned a quarter: d = (-n.z, n.x).
    const d = [-n[1], n[0]], fwd = (b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1] > 0;
    segs.push({ a: fwd ? a : b, b: fwd ? b : a, n, gutter: walls >= 2 });
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const sides = pavedSides(x, y);
    for (const side of sides) {
      if (!groundAcross(x, y, side)) continue;
      const s = SIDES[side];
      add([(x + s.a[0]) * tile, (y + s.a[1]) * tile], [(x + s.b[0]) * tile, (y + s.b[1]) * tile], s.n);
      out.seams++;
    }
    if (kindAt(x, y) === 'edge') {
      const [cx, cy] = EDGE_CORNER[turnAt(x, y) & 3], r = Math.SQRT1_2;
      add([(x + 1 - cx) * tile, (y + cy) * tile], [(x + cx) * tile, (y + 1 - cy) * tile], [(cx ? 1 : -1) * r, (cy ? 1 : -1) * r]);
      out.borders++;
    }
  }
  out.runs = joinRuns(segs);
  mitre(out.runs);
  return out;
}

const key = (p) => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`;

/** Segments joined end to end where they run on along one line, the same way and kind. @returns {KerbRun[]} */
function joinRuns(segs) {
  const from = new Map(), into = new Set();
  for (const s of segs) {
    const k = `${key(s.a)}|${s.n[0].toFixed(3)},${s.n[1].toFixed(3)}|${s.gutter ? 1 : 0}`;
    from.set(k, s);
  }
  const next = (s) => from.get(`${key(s.b)}|${s.n[0].toFixed(3)},${s.n[1].toFixed(3)}|${s.gutter ? 1 : 0}`);
  for (const s of segs) { const t = next(s); if (t && t !== s) into.add(t); }
  const runs = [], used = new Set();
  const chain = (s0) => {
    let s = s0, b = s0.b;
    used.add(s);
    for (let t = next(s); t && !used.has(t); t = next(s)) { used.add(t); s = t; b = t.b; }
    const d = [-s0.n[1], s0.n[0]];
    runs.push({ a: s0.a, b, n: s0.n, d, len: Math.hypot(b[0] - s0.a[0], b[1] - s0.a[1]), k0: 0, k1: 0, gutter: s0.gutter });
  };
  for (const s of segs) if (!into.has(s) && !used.has(s)) chain(s);
  for (const s of segs) if (!used.has(s)) chain(s);   // a closed ring: start anywhere
  return runs;
}

/**
 * Each run's ends mitred against the run that turns away at the same point: the two offset lines meet on the bisector.
 * A turn round the paving's corner (outside) is taken before one into it (inside), as two paving corners can touch.
 * @param {KerbRun[]} runs
 */
function mitre(runs) {
  const at = new Map();
  runs.forEach((r, i) => {
    for (const [end, p, e] of [[0, r.a, [-r.d[0], -r.d[1]]], [1, r.b, r.d]]) {
      const k = key(p);
      if (!at.has(k)) at.set(k, []);
      at.get(k).push({ i, end, e, n: r.n });
    }
  });
  for (const ends of at.values()) {
    for (const E of ends) {
      let best = null, score = 0;
      for (const F of ends) {
        if (F === E || F.i === E.i || Math.abs(E.e[0] * F.e[1] - E.e[1] * F.e[0]) < 1e-6) continue;
        const dot = F.n[0] * E.e[0] + F.n[1] * E.e[1];
        // Outside turns (the partner's paving lies back along this run) rank first, then inside ones.
        const s = dot < -1e-6 ? 2 - dot : dot > 1e-6 ? dot : 0;
        if (s > score) { score = s; best = F; }
      }
      if (!best) continue;
      // E.p + n s + t e = F.p + n' s + t' e', at s = 1: t e - t' e' = n' - n.
      const det = -E.e[0] * best.e[1] + best.e[0] * E.e[1], rx = best.n[0] - E.n[0], ry = best.n[1] - E.n[1];
      const t = (rx * -best.e[1] + best.e[0] * ry) / det, k = Math.max(-KERB_LAW.mitre, Math.min(KERB_LAW.mitre, t));
      if (E.end === 0) runs[E.i].k0 = k; else runs[E.i].k1 = k;
    }
  }
}
