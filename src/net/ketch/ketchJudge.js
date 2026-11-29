// @ts-check
import { posAt, posAfter, posYAt } from '../bossRef.js';
import { deepIn, BODY_AFTER_MS } from '../bossBody.js';
import { egInShape } from '../eliteGates/egShape.js';
import { hazardsBetween, deckZoneAt } from './ketchDeck.js';

export const KT_STOREY_BAND = 2.5;
export const KT_HAZARD_SPAN_S = 2;

const inBlow = (a, x, z) => (a.s ?? []).some((s) => egInShape(s, x, z));
function deepAtLanding(a, b) {
  const p0 = posAt(b, a.at), p1 = posAfter(b, a.at);
  if (!p0) return false;
  const y0 = posYAt(b, a.at);
  if (Number.isFinite(a.y) && Number.isFinite(y0) && Math.abs(y0 - a.y) > KT_STOREY_BAND) return false;
  const test = (x, z) => inBlow(a, x, z);
  return deepIn(test, p0[0], p0[1]) && deepIn(test, p1[0], p1[1]);
}
function caughtWhile(a, b, from, until) {
  for (const e of b.tr ?? []) {
    if (e[0] <= from || e[0] > until) continue;
    if (Number.isFinite(a.y) && Number.isFinite(e[3]) && Math.abs(e[3] - a.y) > KT_STOREY_BAND) continue;
    if (deepIn((x, z) => inBlow(a, x, z), e[1], e[2])) return true;
  }
  return false;
}
const sideOf = (s, x, z) => (s[3] - s[1]) * (z - s[2]) - (s[4] - s[2]) * (x - s[1]);
function crossesLane(s, x0, z0, x1, z1) {
  const d0 = sideOf(s, x0, z0), d1 = sideOf(s, x1, z1);
  if (!(d0 * d1 < 0)) return false;
  const t = d0 / (d0 - d1);
  return egInShape(s, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
}
function crossedWhile(a, b, from, until) {
  const lanes = (a.s ?? []).filter((s) => s[0] === 'l'), tr = b.tr ?? [];
  if (!lanes.length) return false;
  const off = (e) => Number.isFinite(a.y) && Number.isFinite(e[3]) && Math.abs(e[3] - a.y) > KT_STOREY_BAND;
  for (let k = 1; k < tr.length; k++) {
    const p = tr[k - 1], q = tr[k];
    if (p[0] <= from || q[0] > until || off(p) || off(q)) continue;
    if (lanes.some((s) => crossesLane(s, p[1], p[2], q[1], q[2]))) return true;
  }
  return false;
}
function judgeOne(a, live, now, hits, struck) {
  if (a.bj || now < a.at + BODY_AFTER_MS) return;
  a.bh ??= [];
  const sp = Math.max(0, a.sp ?? 0), share = a.el == null && !a.jp ? Math.min(1, Math.max(0, a.p)) : 0;
  for (const b of live) {
    if (a.bh.includes(b.sub)) continue;
    const met = deepAtLanding(a, b) || (sp > 0 && (caughtWhile(a, b, a.at, Math.min(now, a.at + sp)) || crossedWhile(a, b, a.at, Math.min(now, a.at + sp))));
    if (!met) continue;
    a.bh.push(b.sub);
    if (!a.jp) struck.add(b.sub);
    if (share > 0) hits.push({ sub: b.sub, share });
  }
  if (now >= a.at + sp + BODY_AFTER_MS) a.bj = true;
}

/**
 * @param {any} V
 * @param {Array<{sub: string, x: number, z: number, y?: number, dead: boolean, tr?: number[][]}>} bodies
 * @param {number} now
 */
export function judgeVoyage(V, bodies, now) {
  const hits = [], struck = new Set();
  const live = bodies.filter((b) => !b.dead && V.players?.[b.sub]);
  for (const a of V.blows ?? []) judgeOne(a, live, now, hits, struck);
  const zones = new Set(live.map((b) => deckZoneAt(b.x, b.y ?? 0, b.z)));
  const gallery = zones.has('gallery') || zones.has('landing'), hold = zones.has('hold');
  const t1 = (now - BODY_AFTER_MS) / 1000, t0 = Math.max(Number.isFinite(V.hzAt) ? V.hzAt : t1 - 0.25, t1 - KT_HAZARD_SPAN_S);
  V.hzq ??= [];
  if ((gallery || hold) && t1 > t0) for (const hz of hazardsBetween(t0, t1, { gallery, hold })) V.hzq.push(hz);
  V.hzAt = t1;
  for (const hz of V.hzq) judgeOne(hz, live, now, hits, struck);
  V.hzq = V.hzq.filter((hz) => !hz.bj).slice(-64);
  return { hits, struck };
}
