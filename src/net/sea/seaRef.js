// @ts-check
import { SHIP_REF, clampHull } from '../serpentBrain.js';
import { WILD_REF } from '../wildRef.js';
import { SIEGE_UNITS_PER_M } from '../siegeRef.js';

// Base strengths must stay equal to hullHp and sailHp in HULL_BUILDS (systems/naval/navalShips.js).
export const SEA_SHIP_HP = Object.freeze([96, 240, 672, 832, 896]);
export const SEA_SAIL_HP = Object.freeze([0, 96, 256, 144, 352]);

export const SEA_REF = Object.freeze({
  toughMax: 2.4, mendMs: 120_000, creditMs: 30_000, wreckMs: 600_000, boardMs: 180_000, boardM: 40,
  reachM: 300, slackM: 30, hz: 10, rateX: 1.5, depthX: 20, capX: 14, sailCapX: 4, fireMs: 10_000, helmMs: 20_000,
  shipsMax: 200, wrecksMax: 64,
});
// A wreck awaiting its boarding is saved in room storage under this prefix, so a restarted room still signs it.
export const SEA_WRECK_PREFIX = 'seawreck:';

const shipsOf = (/** @type {any} */ st) => (st.ships ??= new Map());
const wrecksOf = (/** @type {any} */ st) => (st.wrecks ??= new Map());
const apartM = (/** @type {any} */ a, /** @type {any} */ b) => Math.hypot((a.x - b.x) / SIEGE_UNITS_PER_M, (a.z - b.z) / SIEGE_UNITS_PER_M);
export const seaTough = (/** @type {unknown} */ t) => (Number.isFinite(t) ? Math.max(1, Math.min(SEA_REF.toughMax, /** @type {number} */ (t))) : 1);
const share = (/** @type {unknown} */ h) => (Number.isFinite(h) ? Math.max(0, Math.min(1, /** @type {number} */ (h))) : 1);
function offShip(/** @type {Map<string, any>} */ ships, /** @type {string} */ sub, /** @type {any} */ s, /** @type {number} */ now) {
  if (!s || s.wrecked) return;
  if (now - s.struckAt >= SEA_REF.mendMs) ships.delete(sub);
  else s.off = true;
}

/**
 * @param {any} st
 * @param {string} sub
 * @param {{ id: string, ci?: string, hl: number, t?: number, u?: number, h?: number }} o
 * @param {number} now
 * @param {{ rid?: string, room?: string }} [w]
 */
export function seaHelm(st, sub, { id, ci = '', hl, t = 1, u = 0, h = 1 }, now, { rid = '', room = '' } = {}) {
  const ships = shipsOf(st), x = st.fighters?.get(sub);
  let s = ships.get(sub);
  if (clampHull(hl) < 0 || !x?.zone) { offShip(ships, sub, s, now); return null; }
  if (s?.wrecked) {
    if (now - s.wreckAt < SEA_REF.wreckMs) { s.at = now; return null; }
    ships.delete(sub); s = undefined;
  }
  const uid = Number.isSafeInteger(u) && u > 0 ? u : 0;
  const max = SEA_SHIP_HP[hl] * seaTough(t), sailMax = SEA_SAIL_HP[hl] * seaTough(t);
  if (!s) {
    if (ships.size >= SEA_REF.shipsMax) for (const [k, v] of ships) if (!v.wrecked && (v.off || now - v.at >= SEA_REF.helmMs)) { ships.delete(k); break; }
    if (ships.size >= SEA_REF.shipsMax) return null;
    s = { id, ci, hl, u: uid, max, sailMax, hp: max, at: now, struckAt: -Infinity, by: null, byAt: -Infinity, fireAt: -Infinity, wrecked: false, wreckAt: -Infinity, off: false, bucket: 0, bucketAt: now, rate: SEA_REF.hz, rateAt: now };
    ships.set(sub, s);
  } else if (s.hl !== hl || s.u !== uid || s.max !== max) {
    const was = s.max > 0 ? s.hp / s.max : 1;
    s.hl = hl; s.u = uid; s.max = max; s.sailMax = sailMax; s.hp = max * was;
  }
  s.id = id; if (ci) s.ci = ci; s.at = now; s.off = false;
  const c = x.seaCarry;
  if (c) { x.seaCarry = null; if (now - c.at < SEA_REF.mendMs && c.at > s.struckAt) { s.hp = s.max * c.h; s.struckAt = c.at; } }
  if (now - s.struckAt >= SEA_REF.mendMs) s.hp = s.max;
  s.hp = Math.min(s.hp, share(h) * s.max);
  if (s.hp > 1e-6) return null;
  s.hp = 0;
  if (!s.by || now - s.byAt > SEA_REF.creditMs) return null;
  const [wreck, evicted] = wreckOf(st, sub, s, s.by, now, rid, room);
  return { wreck, evicted };
}

function wreckOf(/** @type {any} */ st, /** @type {string} */ sub, /** @type {any} */ s, /** @type {string} */ by, /** @type {number} */ now, /** @type {string} */ rid, /** @type {string} */ room) {
  s.wrecked = true; s.wreckAt = now; s.hp = 0;
  const k = st.fighters?.get(by), wrecks = wrecksOf(st), lay = st.fighters?.get(sub)?.pose;
  const w = { r: rid, fallen: sub, fallenId: s.id, ci: s.ci, killer: by, killerId: k?.id ?? '', kc: k?.ci ?? '', u: s.u, m: typeof room === 'string' ? room : '', x: lay ? lay.x : null, z: lay ? lay.z : null, at: now, boarded: false };
  let evicted = null;
  if (wrecks.size >= SEA_REF.wrecksMax) { evicted = wrecks.values().next().value; wrecks.delete(evicted.r); }
  wrecks.set(rid, w);
  return [w, evicted];
}

function spendWord(/** @type {any} */ s, /** @type {number} */ now) {
  s.rate = Math.min(SEA_REF.hz, s.rate + (Math.max(0, now - s.rateAt) / 1000) * SEA_REF.hz);
  s.rateAt = now;
  if (!(s.rate >= 1)) return false;
  s.rate -= 1;
  return true;
}

/**
 * @param {any} st
 * @param {string} by
 * @param {string} to
 * @param {{ d?: number, s?: number, f?: boolean, kin?: boolean, rid?: string, room?: string }} o
 * @param {number} now
 */
export function seaShot(st, by, to, { d = 0, s: sail = 0, f = false, kin = false, rid = '', room = '' } = {}, now) {
  const no = (/** @type {string} */ why) => ({ ok: false, dealt: 0, frac: 0, sail: 0, fire: false, left: 1, wreck: null, evicted: null, why });
  const a = st.fighters?.get(by), x = st.fighters?.get(to);
  if (!a || !x || by === to) return no('no-fighter');
  if (!a.zone || !x.zone) return no('zone');
  if (a.down || x.down) return no('down');
  if (kin) return no('kin');
  const ships = shipsOf(st), me = ships.get(by), her = ships.get(to);
  if (!me || !her || me.wrecked || her.wrecked || me.off || her.off || !(me.hp > 1e-6) || !(her.hp > 1e-6)) return no('ship');
  if (now - me.at > SEA_REF.helmMs) return no('helm');
  if (now - a.jumpAt < WILD_REF.jumpMs) return no('jump');
  if (!a.pose || !x.pose || apartM(a.pose, x.pose) > SEA_REF.reachM + SEA_REF.slackM) return no('reach');
  const ref = SHIP_REF[clampHull(me.hl)] ?? 0;
  if (!(ref > 0)) return no('guns');
  if (!spendWord(me, now)) return no('rate');
  const bucket = Math.min(SEA_REF.depthX * ref, me.bucket + (Math.max(0, now - me.bucketAt) / 1000) * SEA_REF.rateX * ref);
  const got = Math.max(0, Math.min(Number.isFinite(d) ? d : 0, SEA_REF.capX * ref, bucket, her.hp));
  me.bucket = bucket - got; me.bucketAt = now;
  const canvas = her.sailMax > 0 ? Math.max(0, Math.min(Number.isFinite(sail) ? sail : 0, SEA_REF.sailCapX * ref)) / her.sailMax : 0;
  const fire = !!f && now - her.fireAt >= SEA_REF.fireMs;
  if (fire) her.fireAt = now;
  if (!(got > 0) && !(canvas > 0) && !fire) return { ok: true, dealt: 0, frac: 0, sail: 0, fire: false, left: her.max > 0 ? her.hp / her.max : 0, wreck: null, evicted: null, why: null };
  her.struckAt = now;
  if (got > 0) { her.hp -= got; her.by = by; her.byAt = now; }
  const frac = her.max > 0 ? got / her.max : 0;
  const [wreck, evicted] = her.hp <= 1e-6 ? wreckOf(st, to, her, by, now, rid, room) : [null, null];
  return { ok: true, dealt: got, frac, sail: Math.min(1, canvas), fire, left: her.max > 0 ? Math.max(0, her.hp) / her.max : 0, wreck, evicted, why: null };
}

/**
 * @param {any} st
 * @param {string} by
 * @param {string} r
 * @param {number} now
 */
export function seaBoard(st, by, r, now) {
  const wrecks = wrecksOf(st), w = wrecks.get(r);
  if (!w || w.killer !== by || w.boarded || now - w.at > SEA_REF.boardMs) return null;
  const a = st.fighters?.get(by), her = st.fighters?.get(w.fallen)?.pose;
  const near = (/** @type {any} */ p) => !!p && apartM(a.pose, p) <= SEA_REF.boardM + SEA_REF.slackM;
  if (!a?.pose || now - a.jumpAt < WILD_REF.jumpMs) return null;
  if (!(near(her) || near(Number.isFinite(w.x) && Number.isFinite(w.z) ? { x: w.x, z: w.z } : null))) return null;
  w.boarded = true;
  wrecks.delete(r);
  return w;
}

export function seaStep(/** @type {any} */ st, /** @type {number} */ now) {
  const out = [], ships = shipsOf(st);
  for (const [r, w] of wrecksOf(st)) if (now - w.at > SEA_REF.boardMs) { wrecksOf(st).delete(r); out.push(w); }
  for (const [k, s] of ships) {
    if (s.wrecked) { if (now - s.wreckAt >= SEA_REF.wreckMs) ships.delete(k); continue; }
    if (s.off || !st.fighters?.get(k)?.zone) offShip(ships, k, s, now);
  }
  return out;
}

export function seaCarry(/** @type {any} */ st, /** @type {string} */ sub) {
  const s = shipsOf(st).get(sub);
  if (!s || !Number.isFinite(s.struckAt)) return null;
  return { h: s.max > 0 ? Math.max(0, Math.min(1, s.hp / s.max)) : 0, at: s.struckAt };
}

export function seaWreckOf(/** @type {any} */ v) {
  if (!v || typeof v !== 'object' || typeof v.r !== 'string' || typeof v.fallen !== 'string' || typeof v.killer !== 'string' || !Number.isFinite(v.at)) return null;
  return { r: v.r, fallen: v.fallen, fallenId: typeof v.fallenId === 'string' ? v.fallenId : '', ci: typeof v.ci === 'string' ? v.ci : '', killer: v.killer, killerId: typeof v.killerId === 'string' ? v.killerId : '', kc: typeof v.kc === 'string' ? v.kc : '', u: Number.isSafeInteger(v.u) ? v.u : 0, m: typeof v.m === 'string' ? v.m : '', x: Number.isFinite(v.x) ? v.x : null, z: Number.isFinite(v.z) ? v.z : null, at: v.at, boarded: v.boarded === true };
}

export function seaGone(/** @type {any} */ st, /** @type {string} */ sub, /** @type {number} */ now) {
  offShip(shipsOf(st), sub, shipsOf(st).get(sub), now);
}
