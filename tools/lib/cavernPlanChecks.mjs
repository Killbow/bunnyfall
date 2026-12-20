// @ts-check
// BUNNYFALL (2026-12-03, cavern shapes): the whole-plan rules a cavern's hall kit must keep (docs/archive/superpowers/specs/
// 2026-12-03-cavern-shapes-design.md). Each check returns a list of problems, empty when the plan is fine.
import { CAVERN_MAX_GRADE, CAVERN_JUMP_M, CAVERN_REST_M, TRENCH_LIP_OFF_M } from '../../src/net/mine/cavernLayout.js';
import { VEIN_HOLE_M } from '../../src/net/mine/mineVeins.js';

const h2 = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** Every chamber with its section and chamber index. */
const chambersOf = (/** @type {any} */ L) => L.sections.flatMap((/** @type {any} */ s, /** @type {number} */ si) => s.chambers.map((/** @type {any} */ ch, /** @type {number} */ ci) => ({ ch, si, ci })));

/** Whether `p` stands on floor `f` of `ch` (the main floor reads the chamber's ellipse; others their disc). */
function onFloor(/** @type {any} */ ch, /** @type {number} */ f, /** @type {number[]} */ p, pad = 2.5, dy = 1) {
  const fl = ch.floors[f];
  if (Math.abs(p[1] - fl.at[1]) > dy) return false;
  if (f === 0) return ((p[0] - ch.c[0]) / (ch.rx + pad)) ** 2 + ((p[2] - ch.c[2]) / (ch.rz + pad)) ** 2 <= 1;
  return h2(p, fl.at) <= fl.r + pad;
}

function gradeProblems(/** @type {number[][]} */ pts, /** @type {string} */ what) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const h = h2(pts[i], pts[i - 1]), dy = Math.abs(pts[i][1] - pts[i - 1][1]);
    if (dy > CAVERN_MAX_GRADE * h + 0.02) { out.push(`${what}: step ${i} grade ${(dy / (h || 1e-9)).toFixed(2)}`); break; }
  }
  return out;
}

/**
 * The walkable route: tunnels and ramps (no climb, no drop) join the mouth to every floor not marked `climb`, and to the
 * den's main floor.
 * @param {any} L
 * @returns {string[]}
 */
export function routeWalkable(L) {
  const out = [];
  const all = chambersOf(L);
  const byId = new Map(all.map((x) => [x.ch.id, x]));
  /** @type {Map<string, Set<string>>} */
  const edges = new Map();
  const link = (/** @type {string} */ a, /** @type {string} */ b) => { (edges.get(a) ?? edges.set(a, new Set()).get(a))?.add(b); (edges.get(b) ?? edges.set(b, new Set()).get(b))?.add(a); };
  const landing = (/** @type {any} */ x, /** @type {number[]} */ p) => {
    let best = -1, bestDy = Infinity;
    x.ch.floors.forEach((/** @type {any} */ fl, /** @type {number} */ f) => { if (onFloor(x.ch, f, p) && Math.abs(p[1] - fl.at[1]) < bestDy) { best = f; bestDy = Math.abs(p[1] - fl.at[1]); } });
    return best;
  };
  for (const t of L.tunnels) {
    out.push(...gradeProblems(t.pts, `tunnel ${t.from}->${t.to}`));
    const ends = [];
    for (const [id, p] of /** @type {Array<[string, number[]]>} */ ([[t.from, t.pts[0]], [t.to, t.pts[t.pts.length - 1]]])) {
      if (id === 'mouth') { ends.push('mouth'); continue; }
      const x = byId.get(id);
      const f = x ? landing(x, p) : -1;
      if (f < 0) { out.push(`tunnel ${t.from}->${t.to}: its ${id} end lands on no floor`); continue; }
      ends.push(`${x.si}:${x.ci}:${f}`);
    }
    if (ends.length === 2) link(ends[0], ends[1]);
  }
  for (const x of all) {
    (x.ch.ramps ?? []).forEach((/** @type {number[][]} */ r, /** @type {number} */ k) => {
      out.push(...gradeProblems(r, `ramp ${x.ch.id}#${k}`));
      const a = landing(x, r[0]), b = landing(x, r[r.length - 1]);
      if (a < 0 || b < 0) { out.push(`ramp ${x.ch.id}#${k}: an end lands on no floor`); return; }
      link(`${x.si}:${x.ci}:${a}`, `${x.si}:${x.ci}:${b}`);
    });
  }
  const seen = new Set(['mouth']), stack = ['mouth'];
  while (stack.length) { const n = /** @type {string} */ (stack.pop()); for (const m of edges.get(n) ?? []) if (!seen.has(m)) { seen.add(m); stack.push(m); } }
  for (const x of all) x.ch.floors.forEach((/** @type {any} */ fl, /** @type {number} */ f) => {
    if (!fl.climb && !seen.has(`${x.si}:${x.ci}:${f}`)) out.push(`floor ${x.ch.id}#${f} is not walkable from the mouth`);
  });
  if (L.den && !seen.has(`${L.den.s}:${L.den.c}:0`)) out.push('the den is not walkable from the mouth');
  return out;
}

/**
 * Every lip guards a drop a player may jump (`<= CAVERN_JUMP_M`), or stands beside a climb line or on the rim of a
 * shaft that has one.
 * @param {any} L
 * @returns {string[]}
 */
export function dropsFair(L) {
  const out = [];
  for (const { ch } of chambersOf(L)) for (const lip of ch.lips ?? []) {
    const m = [(lip.a[0] + lip.b[0]) / 2, (lip.a[1] + lip.b[1]) / 2, (lip.a[2] + lip.b[2]) / 2];
    let below = -Infinity;
    for (const fl of ch.floors) if (fl.at[1] < m[1] - 1 && h2(m, fl.at) <= fl.r + 4) below = Math.max(below, fl.at[1]);
    // a lip along a ramp's trench guards the drop into the trench
    for (const r of ch.ramps ?? []) for (const q of r) if (q[1] < m[1] - 1 && h2(m, q) <= TRENCH_LIP_OFF_M + 0.3) below = Math.max(below, q[1]);
    if (below === -Infinity) continue;
    const drop = m[1] - below;
    // beside a climb, or on the rim of a shaft a climb line runs up (the way out of it is on its far side)
    const climbed = (ch.climbs ?? []).some((/** @type {any} */ c) => h2(c.b, m) <= 3)
      || (ch.shafts ?? []).some((/** @type {any} */ sh) => h2(sh.b, m) <= sh.r + 1.5 && Math.abs(sh.b[1] - m[1]) <= 1
        && (ch.climbs ?? []).some((/** @type {any} */ c) => h2(c.a, sh.a) <= sh.r + 0.5 && Math.abs(c.b[1] - sh.b[1]) <= 1));
    if (drop > CAVERN_JUMP_M + 0.01 && !climbed) out.push(`lip in ${ch.id} guards a ${drop.toFixed(1)} m drop with no climb`);
  }
  return out;
}

/**
 * Every climb line has rest points (its foot, slab tops and floors beside it, its top) at most CAVERN_REST_M apart.
 * @param {any} L
 * @returns {string[]}
 */
export function climbsRested(L) {
  const out = [];
  for (const { ch } of chambersOf(L)) for (const c of ch.climbs ?? []) {
    const lo = c.a[1], hi = c.b[1];
    const rests = [lo, hi];
    for (const s of ch.slabs ?? []) if (h2(s.c, c.a) <= s.r + 2.5 && s.c[1] > lo && s.c[1] < hi) rests.push(s.c[1]);
    for (const fl of ch.floors) if (h2(fl.at, c.a) <= fl.r + 2.5 && fl.at[1] > lo && fl.at[1] < hi) rests.push(fl.at[1]);
    rests.sort((a, b) => a - b);
    for (let i = 1; i < rests.length; i++) if (rests[i] - rests[i - 1] > CAVERN_REST_M + 0.01) { out.push(`climb in ${ch.id} has a ${(rests[i] - rests[i - 1]).toFixed(1)} m stretch with no rest`); break; }
  }
  return out;
}

/**
 * No wall slot stands within VEIN_HOLE_M in xz of a hole on another floor (mineVeins would drop the slot).
 * @param {any} L
 * @returns {string[]}
 */
export function veinsKept(L) {
  const out = [];
  for (const { ch } of chambersOf(L)) for (const h of ch.holes) {
    if (!h.f) continue;
    for (const w of ch.walls) if (h2(h.at, w.at) < VEIN_HOLE_M) out.push(`${ch.id}: wall ${w.k} within ${VEIN_HOLE_M} m of hole ${h.k} on floor ${h.f}`);
  }
  return out;
}
