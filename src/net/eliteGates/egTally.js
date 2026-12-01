// @ts-check
import { healRef, HEAL_REFILL_S, HEAL_DEPTH_X } from '../gateBrain.js';

export const EG_TALLY_ROWS = 8;
const T_D = 0, T_L = 1, T_H = 2, T_B = 3, T_F = 4, T_HL = 5;
const rowOf = (F, sub) => ((F.tl[sub] ??= [0, 0, 0, 0, 0, 0]));
const whole = (v) => Math.max(0, Math.round(v || 0));

export function egTallyWake(F, kind) {
  if (F && kind === 'court') F.tl = {};
}
/**
 * @param {any} m
 * @param {any} F
 * @param {string} sub
 * @param {number} got
 * @param {boolean} lord
 */
export function egTallyBlow(m, F, sub, got, lord) {
  if (!m || !(got > 0) || !Number.isFinite(got)) return;
  m.dt = (m.dt ?? 0) + got;
  if (!F?.tl) return;
  const r = rowOf(F, sub);
  r[T_D] += got;
  if (lord) r[T_L] += got;
  r[T_H] += 1;
  r[T_B] = Math.max(r[T_B], got);
}
export function egTallyFall(F, sub) {
  if (F?.tl) rowOf(F, sub)[T_F] += 1;
}
/**
 * @param {any} B
 * @param {string} sub
 * @param {Array<[string, number]>} pairs
 * @param {number} now
 * @param {(by: string) => boolean} [cast] WP-31 (NET-12): mender credit only for a healer whose cast at `sub` the
 *   relay saw (`_egCastSaw`); the healed client's word alone credits nobody and drains nothing.
 */
export function egTallyHeal(B, sub, pairs, now, cast = () => true) {
  const m = B?.mem?.[sub];
  if (!m || !m.in || m.forsaken || B.end || !Array.isArray(pairs)) return 0;
  const ref = healRef(m.lv), depth = HEAL_DEPTH_X * ref;
  m.hb = Math.min(depth, (Number.isFinite(m.hb) ? m.hb : depth) + (Math.max(0, now - (Number.isFinite(m.hbAt) ? m.hbAt : now)) / 1000) * (ref / HEAL_REFILL_S));
  m.hbAt = now;
  let all = 0;
  for (const [by, n] of pairs) {
    const q = B.mem[by];
    if (!q || !q.in || by === sub || !Number.isFinite(n) || !(n > 0) || !cast(by)) continue;
    const got = Math.max(0, Math.min(n, m.hb));
    if (!(got > 0)) continue;
    m.hb -= got;
    q.ht = (q.ht ?? 0) + got;
    if (B.F?.tl) rowOf(B.F, by)[T_HL] += got;
    all += got;
  }
  return all;
}
/** @param {any} B */
export function egChartOf(B) {
  const F = B?.F;
  if (!F?.tl) return [];
  const order = B.co.map((c) => c.sub);
  const subs = order.filter((s) => B.mem[s] && (F.tl[s] || (B.mem[s].in && B.mem[s].alive && !B.mem[s].home)));
  return subs.map((s) => {
    const r = F.tl[s] ?? [0, 0, 0, 0, 0, 0], d = whole(r[T_D]);
    return [s, Math.max(1, B.mem[s].lv | 0), d, whole(r[T_L]), r[T_H] | 0, whole(r[T_B]), r[T_F] | 0, whole(r[T_HL])];
  }).sort((a, b) => b[2] - a[2] || order.indexOf(a[0]) - order.indexOf(b[0])).slice(0, EG_TALLY_ROWS);
}
export function egTalliesOf(B) {
  return (B?.co ?? []).filter((c) => B.mem[c.sub]?.in).slice(0, EG_TALLY_ROWS).map((c) => [c.sub, whole(B.mem[c.sub].dt), whole(B.mem[c.sub].ht)]);
}
