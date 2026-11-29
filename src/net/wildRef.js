// @ts-check
// Pure zone referee: no clock, socket, or storage; every now is an argument.
// The relay cannot see the map, so a blow lands only where both fighters said they are in the zone.
import { SIEGE_HIT, newFighter, refereeBlow, refereeCast, refereeStep } from './siegeRef.js';

// truceMs, riseMs, and creditMs equal WILD_PARTY_TRUCE_MS, WILD_DEATH_HOLD_S (in seconds), and
// WILD_KILL_CREDIT_MS in src/world/wildZone.js.
export const WILD_REF = Object.freeze({ mendMs: 30_000, pickMs: 60_000, truceMs: 10 * 60_000, riseMs: 120_000, jumpMs: 2_000, fightersMax: 200, fallsMax: 64, creditMs: 10_000 });

export const sameGuild = (/** @type {unknown} */ a, /** @type {unknown} */ b) => typeof a === 'string' && a.length > 0 && a === b;

// One kin rule for both ends: the relay asks it of every blow and cast, and the client asks it of its targets.
/** @param {{ party?: boolean, duel?: boolean, guilds?: unknown[] | null }} o */
export function wildKin({ party = false, duel = false, guilds = null } = {}) {
  return !!party || !!duel || (Array.isArray(guilds) && sameGuild(guilds[0], guilds[1]));
}

export const newWildRef = () => ({ fighters: new Map(), falls: new Map() });

export function wildZone(st, sub, { id, lv = 1, ci = '', carry = null }, z, pose, now) {
  let x = st.fighters.get(sub);
  if (!x) {
    if (!z) return null;
    if (st.fighters.size >= WILD_REF.fightersMax) for (const [k, v] of st.fighters) if (!v.zone && !v.down) { st.fighters.delete(k); break; }
    if (st.fighters.size >= WILD_REF.fightersMax) return null;
    x = { id, ci: ci || '', f: newFighter(lv, now), pose: pose ? { x: pose.x, y: Number.isFinite(pose.y) ? pose.y : 0, z: pose.z } : null, poseAt: now, zone: false, zoneAt: now, outAt: -Infinity, struckAt: -Infinity, down: false, downAt: -Infinity, jumpAt: -Infinity };
    takeCarry(x, carry, now);
    st.fighters.set(sub, x);
  } else if (z && !x.zone && carry && carry.at > x.outAt) takeCarry(x, carry, now);
  x.id = id; if (ci) x.ci = ci;
  if (z && x.down && now - x.downAt >= WILD_REF.riseMs) { x.f = newFighter(lv, now); x.down = false; x.struckAt = -Infinity; }
  if (z && !x.zone) {
    if (now - x.outAt >= WILD_REF.riseMs && !x.down) { x.f.hp = x.f.max; x.struckAt = -Infinity; }
    x.zoneAt = now;
  }
  if (!z && x.zone) x.outAt = now;
  x.zone = !!z;
  return x;
}

function takeCarry(x, carry, now) {
  if (!carry || !Number.isFinite(carry.at) || !(now - carry.at < Math.max(WILD_REF.mendMs, carry.down ? WILD_REF.riseMs : 0))) return;
  x.outAt = carry.at;
  if (carry.down && now - carry.downAt < WILD_REF.riseMs) { x.down = true; x.downAt = carry.downAt; x.f.down = true; x.f.hp = 0; return; }
  if (Number.isFinite(carry.hp) && carry.hp < x.f.max) { x.f.hp = Math.max(1, Math.min(x.f.max, Math.trunc(carry.hp))); x.struckAt = carry.at; }
}

export function wildCarryOf(v) {
  if (!v || typeof v !== 'object' || !Number.isFinite(v.at) || !Number.isFinite(v.hp) || !Number.isFinite(v.max)) return null;
  const sea = v.sea && typeof v.sea === 'object' && Number.isFinite(v.sea.h) && Number.isFinite(v.sea.at) ? { h: Math.max(0, Math.min(1, v.sea.h)), at: v.sea.at } : null;
  return { hp: Math.max(0, Math.trunc(v.hp)), max: Math.max(1, Math.trunc(v.max)), down: v.down === true, downAt: Number.isFinite(v.downAt) ? v.downAt : 0, at: v.at, ...(sea ? { sea } : {}) };
}

export const WILD_FALL_PREFIX = 'wildfall:';
// Reads back a fall stored under WILD_FALL_PREFIX, in the shape fallOf writes.
export function wildFallOf(v) {
  if (!v || typeof v !== 'object' || typeof v.r !== 'string' || typeof v.fallen !== 'string' || typeof v.killer !== 'string' || !Number.isFinite(v.at)) return null;
  return { r: v.r, fallen: v.fallen, fallenId: typeof v.fallenId === 'string' ? v.fallenId : '', ci: typeof v.ci === 'string' ? v.ci : '', killer: v.killer, killerId: typeof v.killerId === 'string' ? v.killerId : '', kc: typeof v.kc === 'string' ? v.kc : '', m: typeof v.m === 'string' ? v.m : '', at: v.at,
    w: Number.isInteger(v.w) ? v.w : -1, wt: Array.isArray(v.wt) && v.wt.length === 2 ? [v.wt[0], v.wt[1]] : null, picked: v.picked === true };
}

export function wildGone(st, sub, now) {
  const x = st.fighters.get(sub);
  if (x && x.zone) { x.zone = false; x.outAt = now; }
}

export const wildCarry = (st, sub, now) => { const x = st.fighters.get(sub); return x ? { hp: Math.max(0, x.f.hp), max: x.f.max, down: x.down, downAt: Number.isFinite(x.downAt) ? x.downAt : 0, at: now } : null; };

// A pose past a run the referee allows is believed too, but the fighter strikes nothing for WILD_REF.jumpMs.
export function wildPose(st, sub, p, now) {
  const x = st.fighters.get(sub);
  if (!x || !p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return false;
  if (x.pose && !refereeStep(x.pose, p, now - x.poseAt, x.f)) x.jumpAt = now;
  x.pose = { x: p.x, y: Number.isFinite(p.y) ? p.y : 0, z: p.z }; x.poseAt = now;
  return true;
}

const mend = (x, now) => { if (!x.down && now - x.struckAt >= WILD_REF.mendMs && now - x.zoneAt >= WILD_REF.mendMs) x.f.hp = x.f.max; };

/**
 * @param {any} st
 * @param {string} by
 * @param {string} to
 * @param {{ d?: number, r?: number, held?: any, wa?: any, kin?: boolean, rid?: string, room?: string }} o
 * @param {number} now
 */
export function wildBlow(st, by, to, { d = 0, r = SIEGE_HIT.Melee, held = null, wa = null, kin = false, rid = '', room = '' } = {}, now) {
  const a = st.fighters.get(by), t = st.fighters.get(to);
  if (!a || !t || by === to) return { ok: false, dealt: 0, fell: false, fall: null, why: 'no-fighter' };
  if (!a.zone || !t.zone) return { ok: false, dealt: 0, fell: false, fall: null, why: 'zone' };
  if (a.down || t.down) return { ok: false, dealt: 0, fell: false, fall: null, why: 'down' };
  if (kin) return { ok: false, dealt: 0, fell: false, fall: null, why: 'kin' };
  if (now - a.jumpAt < WILD_REF.jumpMs) return { ok: false, dealt: 0, fell: false, fall: null, why: 'jump' };
  mend(a, now); mend(t, now);
  const res = r === SIEGE_HIT.Spell
    ? refereeCast(a.f, t.f, { from: a.pose, at: t.pose, d }, now)
    : refereeBlow(a.f, t.f, { from: a.pose, at: t.pose, held, d, r, wa }, now);
  if (!res.ok || !res.dealt) return { ok: res.ok, dealt: 0, fell: false, fall: null, why: res.why };
  t.struckAt = now;
  t.by = { sub: by, at: now, room: typeof room === 'string' ? room : '' };
  if (!res.fell) return { ok: true, dealt: res.dealt, fell: false, fall: null, why: null };
  const { fall, evicted } = fallOf(st, rid, to, t, by, a, room, now);
  return { ok: true, dealt: res.dealt, fell: true, fall, evicted, why: null };
}

// A full room's oldest fall is returned as evicted, so the caller signs it without a pick.
function fallOf(/** @type {any} */ st, /** @type {string} */ rid, /** @type {string} */ to, /** @type {any} */ t, /** @type {string} */ by, /** @type {any} */ a, /** @type {unknown} */ room, /** @type {number} */ now) {
  t.down = true; t.downAt = now; t.by = null;
  t.fell = { r: rid, at: now, pose: t.pose ? { ...t.pose } : null };
  let evicted = null;
  if (st.falls.size >= WILD_REF.fallsMax) { evicted = st.falls.values().next().value; evicted.picked = true; st.falls.delete(evicted.r); }
  const fall = { r: rid, fallen: to, fallenId: t.id, ci: t.ci, killer: by, killerId: a.id, kc: a.ci || '', m: typeof room === 'string' ? room : '', at: now, w: -1, wt: null, picked: false };
  st.falls.set(rid, fall);
  return { fall, evicted };
}

// A death the referee did not see falls to the last fair player whose blow landed within WILD_REF.creditMs.
export function wildCredit(/** @type {any} */ st, /** @type {string} */ sub, /** @type {string} */ rid, /** @type {number} */ now) {
  const t = st.fighters.get(sub), by = t?.by;
  if (!t || t.down || !by || !(now - by.at <= WILD_REF.creditMs)) return null;
  const a = st.fighters.get(by.sub);
  if (!a || by.sub === sub) return null;
  return fallOf(st, rid, sub, t, by.sub, a, by.room, now);
}

export function wildPick(st, killer, rid, w, now, wt = null) {
  const fall = st.falls.get(rid);
  if (!fall || fall.killer !== killer || fall.picked || now - fall.at > WILD_REF.pickMs) return null;
  if (!Number.isInteger(w) || w < -1 || w >= 16) return null;
  fall.w = w; fall.picked = true;
  if (Array.isArray(wt) && wt.length === 2 && wt.every((n) => Number.isSafeInteger(n) && n >= 0 && n < 65536)) fall.wt = [wt[0], wt[1]];
  return fall;
}

export function wildSignNow(st, rid) {
  const fall = st.falls.get(rid);
  if (!fall || fall.picked) return null;
  fall.picked = true;
  return fall;
}

export const wildSigned = (st, rid) => { st.falls.delete(rid); };

export function wildStep(st, now) {
  const out = [];
  for (const fall of st.falls.values()) if (!fall.picked && now - fall.at > WILD_REF.pickMs) { fall.picked = true; out.push(fall); }
  return out;
}

// Under this margin the word would kill a risen fallen again: its own game counts the rise on its own clock.
export const WILD_DOWN_SAY_MIN_MS = 5_000;

/**
 * @param {any} st
 * @param {string} sub
 * @param {number} now
 * @returns {{ k: 'down', ms: number, r?: string, p?: number[] } | null}
 */
export function wildDownWord(st, sub, now) {
  const fighter = st.fighters.get(sub);
  if (!fighter || !fighter.down) return null;
  const left = WILD_REF.riseMs - (now - fighter.downAt);
  if (left < WILD_DOWN_SAY_MIN_MS) return null;
  const word = { k: /** @type {'down'} */ ('down'), ms: Math.ceil(left) };
  const body = fighter.fell && fighter.fell.at === fighter.downAt ? fighter.fell : null;
  if (!body) return word;
  const where = body.pose ? { p: [body.pose.x, body.pose.y, body.pose.z] } : {};
  return { ...word, r: body.r, ...where };
}

export const wildVitals = (st, a, b) => [a, b].map((sub) => { const x = st.fighters.get(sub); return [x.id, Math.max(0, x.f.hp), x.f.max]; });
