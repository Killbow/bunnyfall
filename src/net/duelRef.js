// @ts-check
import { ROYAL_RING, SIEGE_UNITS_PER_M, SIEGE_HIT, newFighter, refereeBlow, refereeCast, refereeStep } from './siegeRef.js';

// Equal to DUEL_START_WAIT_MS and DUEL_OUT_MS in duelSession.js; this file imports no client module.
export const DUEL_REF = Object.freeze({ startWaitMs: 8000, outMs: 2000 });
export const DUEL_REF_BOUTS_MAX = 64;
export const DUEL_REF_NOTES_MAX = 256;
export const DUEL_REF_KIND = SIEGE_HIT;

export const newDuelRef = () => ({ asks: new Map(), yes: new Map(), bouts: new Map(), of: new Map() });
const noteKey = (from, to) => `${from}>${to}`;
const prune = (map, now, ttl) => {
  for (const [k, v] of map) if (now - v.at > ttl) map.delete(k);
  while (map.size > DUEL_REF_NOTES_MAX) map.delete(map.keys().next().value);
};

export function duelNote(st, kind, from, to, s, now) {
  if (!from || !to || from === to || typeof s !== 'string') return;
  const map = kind === 'ask' ? st.asks : kind === 'yes' ? st.yes : null;
  if (!map) return;
  prune(st.asks, now, ROYAL_RING.askMs + DUEL_REF.startWaitMs);
  prune(st.yes, now, DUEL_REF.startWaitMs);
  map.set(noteKey(from, to), { s, at: now });
}

const fromCentre = (p, c) => Math.hypot((p.x - c[0]) / SIEGE_UNITS_PER_M, (p.z - c[2]) / SIEGE_UNITS_PER_M);
const poseOk = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);

export function duelOpen(st, { a, b, s, c, n }, now) {
  const ask = st.asks.get(noteKey(a?.sub, b?.sub)), yes = st.yes.get(noteKey(b?.sub, a?.sub));
  if (!ask || !yes || ask.s !== s || yes.s !== s || now - ask.at > ROYAL_RING.askMs + DUEL_REF.startWaitMs || now - yes.at > DUEL_REF.startWaitMs) return { no: 'timeout' };
  if (st.of.has(a.sub) || st.of.has(b.sub) || st.bouts.size >= DUEL_REF_BOUTS_MAX || st.bouts.has(s)) return { no: 'busy' };
  if (!Array.isArray(c) || c.length !== 3 || !c.every(Number.isFinite) || !poseOk(a.pose) || !poseOk(b.pose)) return { no: 'range' };
  if (fromCentre(a.pose, c) > ROYAL_RING.radiusM || fromCentre(b.pose, c) > ROYAL_RING.radiusM) return { no: 'range' };
  st.asks.delete(noteKey(a.sub, b.sub)); st.yes.delete(noteKey(b.sub, a.sub));
  const side = (x) => ({ sub: x.sub, id: x.id, f: newFighter(x.lv, now), pose: { ...x.pose }, poseAt: now, outAt: null, goneAt: null });
  const startMs = now + ROYAL_RING.countdownMs;
  const bout = { s, n, c: [c[0], c[1], c[2]], a: side(a), b: side(b), startMs, endMs: startMs + ROYAL_RING.boutMs };
  st.bouts.set(s, bout);
  st.of.set(a.sub, s); st.of.set(b.sub, s);
  return { bout };
}

export const duelBoutOf = (st, sub) => { const s = st.of.get(sub); return s ? st.bouts.get(s) ?? null : null; };
const sidesOf = (bout, sub) => (bout?.a.sub === sub ? [bout.a, bout.b] : bout?.b.sub === sub ? [bout.b, bout.a] : null);
export const duelVitals = (bout) => [bout.a, bout.b].map((x) => [x.id, Math.max(0, x.f.hp), x.f.max]);

/**
 * @param {any} st
 * @param {string} sub
 * @param {string} to
 * @param {{ d?: number, r?: number, held?: any, wa?: any }} o
 * @param {number} now
 */
export function duelBlow(st, sub, to, { d = 0, r = SIEGE_HIT.Melee, held = null, wa = null } = {}, now) {
  const bout = duelBoutOf(st, sub), sides = sidesOf(bout, sub);
  if (!bout || !sides) return { ok: false, dealt: 0, fell: false, bout: null, why: 'no-bout' };
  const [me, them] = sides;
  if (them.id !== to) return { ok: false, dealt: 0, fell: false, bout, why: 'not-opponent' };
  if (now < bout.startMs || now >= bout.endMs) return { ok: false, dealt: 0, fell: false, bout, why: 'not-live' };
  const res = r === SIEGE_HIT.Spell
    ? refereeCast(me.f, them.f, { from: me.pose, at: them.pose, d }, now)
    : refereeBlow(me.f, them.f, { from: me.pose, at: them.pose, held, d, r, wa }, now);
  return { ok: res.ok, dealt: res.dealt, fell: res.fell, bout, why: res.why };
}

export function duelPose(st, sub, p, now) {
  const bout = duelBoutOf(st, sub), me = sidesOf(bout, sub)?.[0];
  if (!bout || !me || !poseOk(p)) return false;
  if (refereeStep(me.pose, p, now - me.poseAt, me.f)) { me.pose = { x: p.x, y: Number.isFinite(p.y) ? p.y : 0, z: p.z }; me.poseAt = now; }
  if (fromCentre(p, bout.c) > ROYAL_RING.radiusM + ROYAL_RING.outSlackM) me.outAt ??= now; else me.outAt = null;
  return true;
}

export function duelEnd(st, bout, winner, why) {
  st.bouts.delete(bout.s);
  if (st.of.get(bout.a.sub) === bout.s) st.of.delete(bout.a.sub);
  if (st.of.get(bout.b.sub) === bout.s) st.of.delete(bout.b.sub);
  const w = winner === bout.a.sub ? 0 : winner === bout.b.sub ? 1 : null;
  return { s: bout.s, n: bout.n, f: [bout.a.sub, bout.b.sub], ids: [bout.a.id, bout.b.id], w, why };
}

export function duelForfeit(st, sub, why, now) {
  const bout = duelBoutOf(st, sub), sides = sidesOf(bout, sub);
  if (!bout || !sides) return null;
  if (now < bout.startMs) return duelEnd(st, bout, null, 'cancelled');
  return duelEnd(st, bout, sides[1].sub, why === 'yield' ? 'yield' : 'left');
}

export function duelStep(st, here, now) {
  const out = [];
  for (const bout of [...st.bouts.values()]) {
    if (now >= bout.endMs) { out.push(duelEnd(st, bout, null, 'draw')); continue; }
    for (const x of [bout.a, bout.b]) { if (here(x.sub)) x.goneAt = null; else x.goneAt ??= now; }
    const goneA = bout.a.goneAt != null && now - bout.a.goneAt >= ROYAL_RING.goneMs;
    const goneB = bout.b.goneAt != null && now - bout.b.goneAt >= ROYAL_RING.goneMs;
    if (goneA || goneB) { out.push(duelEnd(st, bout, goneA && goneB ? null : goneA ? bout.b.sub : bout.a.sub, goneA && goneB ? 'draw' : 'left')); continue; }
    if (now < bout.startMs) continue;
    const outA = bout.a.outAt != null && now - bout.a.outAt >= DUEL_REF.outMs;
    const outB = bout.b.outAt != null && now - bout.b.outAt >= DUEL_REF.outMs;
    if (outA || outB) out.push(duelEnd(st, bout, outA && outB ? null : outA ? bout.b.sub : bout.a.sub, outA && outB ? 'draw' : 'left'));
  }
  return out;
}
