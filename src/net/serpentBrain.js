// @ts-check
import {
  LEG, MODE, legFrom, headAt, bodyAt, headExposed, nearestExposed, spinePoint, onTimeline, sameLeg, sameMode, coilAngleAt,
  BODY_LEN, LEGS_KEPT, MODES_KEPT, COIL_R, COIL_BLEND_MS, SWIM_MIN_V, DRIFT_V,
} from './serpentBody.js';
import { poseTsDiff } from './wire.js';
import { SERPENT_BRAIN_V } from './serpentLaw.js';
import { bossPartyFactor } from '../combat/balance/foes.js';

export const ARENA_R = 420;
export const ENGAGE_R = 900;
export const ADMIT_R = 1500;
export const FAN_R = 3000;
export const GUN_REACH_M = 300;
export const SERPENT_POSE_SLACK = 45;

export const CRUISE_V = 11;
export const DEEP_V = 14;
export const RAM_WIND_V = 6;
export const RAM_V = 34;
export const REAR_V = 4;
export { DRIFT_V };
export const TURN_R = 60;
export const ORBIT_R = 120;
export const ORBIT_LEAD = 0.55;
export const MAEL_ORBIT_R = 85;
export const RISE_RING = 160;
export const STEER_TURN = 0.35;
export const STEER_STRAIGHT = 0.12;
export const LEG_MIN_MS = 900;
export const DASH_V = RAM_V;
export const SERPENT_SLEEP_MS = 5000;
export const SERPENT_DRAWN_MS = 12_000;
// Turns are said this far ahead so every screen holds the word before the head takes it.
export const SERPENT_SAY_AHEAD_MS = 500;
export const CLOSE_V = 20;
export const SERPENT_CLOSE_MS = 12_000;
export const CLOSE_GAIN_V = 8;
export function closeV(f, target) {
  const p = f.players[target?.sub];
  return Math.min(DASH_V, Math.max(CLOSE_V, Math.hypot(p?.vx ?? 0, p?.vz ?? 0) + CLOSE_GAIN_V));
}
export const HUNT_TURN_R = 30;
export const SERPENT_HIT_LOOKBACK_MS = Object.freeze([0, 500, 1000]);
export const SERPENT_TARGET_R = 600;
export const SERPENT_LEAD_MAX_MS = 9000;
export const RAM_LEAD_STEPS = 6;
export const SERPENT_WAY_EASE_MS = 500;
export const SERPENT_WAY_STALE_MS = 3000;
export const SERPENT_WAY_MAX_V = 60;
export const SERPENT_TURN_MAX = 0.35;
export const SERPENT_CLOCK_SPAN_MS = 2000;
export const SERPENT_CLOCK_SKEW = 2;

export const SERPENT_TICK_MS = 250;
export const SERPENT_TRACK_WORDS = Object.freeze(new Set(['sw', 'dv', 'atk', 'coil', 'cx', 'cb', 'cr', 'mael', 'ph', 'fell', 'gone']));
export const serpentSaysTrack = (frames) => frames.some((w) => SERPENT_TRACK_WORDS.has(w.k));
export const SERPENT_HP_SEND_MS = 250;
export const SERPENT_STATE_SEND_MS = 5000;
export const SERPENT_CHECKPOINT_MS = 2000;
export const SERPENT_STEP_MAX_MS = 1000;
export const SERPENT_WAKE_SEQ = 50;
// A woken fight's sequence jumps ahead so it never repeats a number said since its checkpoint.
export function serpentWoke(f) {
  f.seq = (Number.isSafeInteger(f.seq) ? f.seq : 0) + SERPENT_WAKE_SEQ;
  if (!(f.bv >= SERPENT_BRAIN_V)) { f.bv = SERPENT_BRAIN_V; f.woke = 'law'; }
  return f;
}
export const SERPENT_OPENING_MS = 10_000;
export const SERPENT_TARGET_HOLD_MS = 8000;
export const SERPENT_BREATH_MS = 900;
export const SERPENT_REPEAT_MAX = 2;
export const SERPENT_FIGHTERS_MAX = 128;

export const SERPENT_LV_MIN = 1;
export const SERPENT_LV_MAX = 60;
export const clampSerpentLv = (lv) => Math.max(SERPENT_LV_MIN, Math.min(SERPENT_LV_MAX, Number.isFinite(lv) ? Math.floor(lv) : SERPENT_LV_MIN));
// Equal to the count of HULL in src/systems/naval/navalShips.js; -1 is aboard no ship of one's own.
export const HULLS = 5;
export const clampHull = (hl) => (Number.isInteger(hl) && hl >= 0 && hl < HULLS ? hl : -1);
export const SHIP_REF = Object.freeze([0, 3.6, 10, 13, 12]);
export const refOf = (hl) => SHIP_REF[clampHull(hl)] ?? 0;
export const SERPENT_TTK_S = 150;
export const SERPENT_HAND_SHARE = SERPENT_TTK_S * SHIP_REF[2];
export const SERPENT_BUCKET_RATE_X = 1.5;
export const SERPENT_BUCKET_DEPTH_X = 20;
export const SERPENT_HIT_CAP_X = 14;
export const SERPENT_HIT_HZ_MAX = 6;
export const SERPENT_HAND_REF = 1.5;
export const SERPENT_HAND_REACH_M = 200;
export const HEAD_X = 2;
export const STUN_X = 1.5;
export const ZONES = Object.freeze({ body: 0, head: 1, coil: 2 });

export const SERPENT_PHASE_AT = Object.freeze([0.66, 0.33]);
export const SERPENT_SHIELD_MS = 4000;
export const SERPENT_PHASE_NAMES = Object.freeze(['The Hunt', 'The Coil', 'The Maelstrom']);

export const SERPENT_POOL_TICK_MS = 1000;
export const SERPENT_ATTACK_TABLE = Object.freeze({
  lash: Object.freeze({ id: 0, key: 'lash', name: 'Tail Lash', windup: 2600, active: 400, recover: 900, shape: 'sector', r: 85, arc: 120, hull: 0.06, base: 6, sail: 0.06, crew: 2, shove: 4, mode: MODE.cruise, phase: 1, range: 170, minGap: 0, w: 3 }),
  ram: Object.freeze({ id: 1, key: 'ram', name: 'Breaching Ram', windup: 3600, active: 4400, recover: 1800, shape: 'lane', width: 18, hull: 0.14, base: 12, sail: 0.05, crew: 3, shove: 9, mode: MODE.deep, phase: 1, range: 170, minGap: 60, w: 2 }),
  breach: Object.freeze({ id: 2, key: 'breach', name: 'Rising Maw', windup: 3200, active: 400, recover: 3000, shape: 'disc', r: 20, hull: 0.07, base: 8, sail: 0.1, crew: 2, shove: 6, mode: MODE.deep, phase: 1, range: 320, minGap: 0, w: 2 }),
  spit: Object.freeze({ id: 3, key: 'spit', name: 'Venom Spit', windup: 2600, active: 300, recover: 900, shape: 'disc', r: 13, hull: 0.015, base: 2, sail: 0, crew: 1, shove: 0, pool: Object.freeze({ r: 13, ms: 9000, pct: 0.02, base: 1 }), mode: MODE.breach, phase: 1, range: 260, minGap: 30, w: 2 }),
  coil: Object.freeze({ id: 4, key: 'coil', name: 'Constrict', windup: 4800, active: 0, recover: 600, shape: 'ring', r: 36, hull: 0, base: 0, sail: 0, crew: 0, shove: 0, mode: MODE.deep, phase: 2, range: 320, minGap: 0, w: 2 }),
  roar: Object.freeze({ id: 5, key: 'roar', name: 'Abyssal Roar', windup: 2800, active: 300, recover: 1600, shape: 'rings', r0: 22, r1: 120, hull: 0.05, base: 5, sail: 0.18, crew: 1, shove: 3, mode: MODE.rear, phase: 3, range: 150, minGap: 0, w: 2 }),
  cry: Object.freeze({ id: 6, key: 'cry', name: "Satakal's Call", windup: 2600, active: 0, recover: 400, shape: 'none', hull: 0, base: 0, sail: 0, crew: 0, shove: 0, mode: MODE.rear, phase: 99, range: 9999, minGap: 0, w: 0 }),
  mael: Object.freeze({ id: 7, key: 'mael', name: 'The Maelstrom', windup: 5000, active: 0, recover: 800, shape: 'none', hull: 0, base: 0, sail: 0, crew: 0, shove: 0, mode: MODE.deep, phase: 99, range: 9999, minGap: 0, w: 0 }),
});
export const SERPENT_ATTACK_BY_ID = Object.freeze(Object.values(SERPENT_ATTACK_TABLE).sort((a, b) => a.id - b.id));
const CHOSEN = Object.freeze([SERPENT_ATTACK_TABLE.lash, SERPENT_ATTACK_TABLE.ram, SERPENT_ATTACK_TABLE.breach, SERPENT_ATTACK_TABLE.spit, SERPENT_ATTACK_TABLE.coil, SERPENT_ATTACK_TABLE.roar]);
export const SERPENT_PHASE_TURN = Object.freeze({
  2: Object.freeze(['cry', 'coil']),
  3: Object.freeze(['mael', 'roar']),
});
export const ramLen = () => RAM_V * (SERPENT_ATTACK_TABLE.ram.active / 1000);
export const ramReach = () => RAM_WIND_V * (SERPENT_ATTACK_TABLE.ram.windup / 1000) + ramLen();
export const SPIT_FLIGHT_MS = 900;
export const BREACH_LEAD_MS = 1200;

export const COIL_MS = 24_000;
export const COIL_ESC_MS = 3000;
export const COIL_TEAM_S = 4;
export const COIL_HP_MIN = 60;
export const SERPENT_STUN_MS = 9000;
export const COIL_HELD_SLACK = 40;
export const COIL_WORD_EARLY_MS = 1000;
export const CRUSH = Object.freeze({ hull: 0.25, base: 15, sail: 0.2, crew: 4, shove: 12 });
export const GRIP = Object.freeze({ hull: 0.008, base: 1, crew: 0.15 });
export const SERPENT_COIL_PASS = 0.5;

export const MAEL_R = 230;
export const MAEL_EYE_R = 40;
export const MAEL_PULL = Object.freeze([1.0, 3.8]);
export const MAEL_SWIRL = 4;
export const MAEL_GRIND = Object.freeze({ hull: 0.012, base: 1 });
export const MAEL_REAR_EVERY_MS = 14_000;
export const MAEL_REAR_MS = 6000;

export const SERPENT_RECEIPT_SHARE = 0.06;
export const SERPENT_PART_SHARE = 0.025;
export const SERPENT_STOOD_SHARE = 0.25;
export const SERPENT_STAND_R = 600;
export const SERPENT_IDLE_RETIRE_MS = 90_000;
export const SERPENT_ABSENT_RETIRE_MS = 45_000;
export const SERPENT_SEAT_KEEP_MS = 45_000;
export const serpentHasPart = (p) => (p.share > 0 && p.dealt >= SERPENT_RECEIPT_SHARE * p.share) || p.stoodMs >= SERPENT_SEAT_KEEP_MS;
// Every caller asks this first: a wrecked ship's share never comes back.
export const serpentShareWanted = (p, now) => !p.wreck && !p.stale && p.aboard !== false && now - (p.seenAt ?? p.joinedAt) <= SERPENT_ABSENT_RETIRE_MS && !(p.share > 0 && now - (p.hitAt ?? p.joinedAt) > SERPENT_IDLE_RETIRE_MS);
export const serpentShipsFighting = (f) => Object.values(f.players).filter((p) => p.share > 0 && !p.retired).length;
const recount = (f) => { f.ships = serpentShipsFighting(f); };
export const serpentOnShip = (p) => (p.on ?? p.hl) >= 0;
export const SERPENT_THREAT_PICK = 0.6;
export const SERPENT_THREAT_DECAY = 0.08;
export const SERPENT_DAMAGE_CHART_MAX = 32;

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const nearestPoint = (pts, x, z) => { let d = Infinity; for (const p of pts ?? []) d = Math.min(d, dist(p.x, p.z, x, z)); return d; };
const r2 = (v) => Math.round(v * 100) / 100;
const r4 = (v) => Math.round(v * 10000) / 10000;
export const serpentWrapYaw = (a) => { let x = (a + Math.PI) % (2 * Math.PI); if (x < 0) x += 2 * Math.PI; return x - Math.PI; };
// Legs are rounded so the relay and every client hold the same bits and draw the same body.
function roundLeg(L) {
  const o = { k: L.k, at: Math.round(L.at), x: r2(L.x), z: r2(L.z), yw: r4(serpentWrapYaw(L.yw)), v: r2(Math.max(SWIM_MIN_V, L.v)) };
  if (L.k === LEG.arc) { o.r = r2(L.r); o.sd = L.sd < 0 ? -1 : 1; }
  if (L.j) o.j = 1;
  return o;
}
export function keepIn(x, z, r = ARENA_R) {
  const d = Math.hypot(x, z);
  return d <= r ? [x, z] : [(x / d) * r, (z / d) * r];
}
export function serpentWayOf(p, b, now) {
  if (!p) return;
  const rest = () => { p.vx = 0; p.vz = 0; p.vw = 0; };
  if (!Number.isFinite(b.ts)) { rest(); p.wts = null; return; }
  if (!Number.isFinite(p.wts)) { p.wx = b.x; p.wz = b.z; p.wts = b.ts; p.wAt = now; p.cAt = now; p.cTs = b.ts; rest(); return; }
  const dt = poseTsDiff(b.ts, p.wts);
  if (!(dt > 0)) { if (now - p.wAt > SERPENT_WAY_STALE_MS) rest(); return; }
  if (now - p.cAt >= SERPENT_CLOCK_SPAN_MS) {
    const rate = poseTsDiff(b.ts, p.cTs) / (now - p.cAt);
    p.skew = !(rate >= 1 / SERPENT_CLOCK_SKEW && rate <= SERPENT_CLOCK_SKEW);
    p.cAt = now; p.cTs = b.ts;
  }
  const vx = ((b.x - p.wx) * 1000) / dt, vz = ((b.z - p.wz) * 1000) / dt;
  if (p.skew || dt > SERPENT_WAY_STALE_MS || Math.hypot(vx, vz) > SERPENT_WAY_MAX_V) rest();
  else {
    const k = Math.min(1, dt / SERPENT_WAY_EASE_MS);
    const was = Math.hypot(p.vx ?? 0, p.vz ?? 0) > 0.5 ? Math.atan2(p.vx, p.vz) : null;
    p.vx = (p.vx ?? 0) + (vx - (p.vx ?? 0)) * k;
    p.vz = (p.vz ?? 0) + (vz - (p.vz ?? 0)) * k;
    const now = Math.hypot(p.vx, p.vz) > 0.5 ? Math.atan2(p.vx, p.vz) : null;
    const w = was == null || now == null ? 0 : Math.max(-SERPENT_TURN_MAX, Math.min(SERPENT_TURN_MAX, (serpentWrapYaw(now - was) * 1000) / dt));
    p.vw = (p.vw ?? 0) + (w - (p.vw ?? 0)) * k;
  }
  p.wx = b.x; p.wz = b.z; p.wts = b.ts; p.wAt = now;
}
export function serpentLeadOf(f, target, ms, r = ARENA_R + 60) {
  const p = f.players[target.sub];
  const s = Math.max(0, Math.min(ms, SERPENT_LEAD_MAX_MS)) / 1000;
  const vx = p?.vx ?? 0, vz = p?.vz ?? 0, v = Math.hypot(vx, vz), w = p?.vw ?? 0;
  let dx = vx * s, dz = vz * s;
  if (v > 0.5 && Math.abs(w) > 1e-3) {
    const a = Math.atan2(vx, vz) + (w * SERPENT_WAY_EASE_MS) / 1000, R = v / w;
    dx = R * (Math.cos(a) - Math.cos(a + w * s)); dz = R * (Math.sin(a + w * s) - Math.sin(a));
  }
  const [x, z] = keepIn(target.x + dx, target.z + dz, r);
  return { ...target, x, z };
}

export function newSerpentFight(day, now, soundAt, boss, sx, sz, yaw = 0) {
  const start = { k: LEG.arc, at: now, x: -RISE_RING * Math.cos(yaw), z: RISE_RING * Math.sin(yaw), yw: yaw, v: CRUISE_V, r: RISE_RING, sd: 1, j: 1 };
  return {
    v: 1, bv: SERPENT_BRAIN_V, day, boss, startedAt: now, soundAt, sx, sz,
    phase: 1, shieldUntil: 0, stunUntil: 0, hp: 0, max: 0,
    legs: [roundLeg(start)],
    modes: [{ at: now, m: MODE.deep }, { at: now + 1500, m: MODE.breach }, { at: now + 6500, m: MODE.cruise }],
    coil: null, mael: null,
    atk: null, lastA: -1, runA: 0, freeAt: 0, nextAt: now + SERPENT_OPENING_MS, openUntil: now + SERPENT_OPENING_MS, seq: 0, coils: 0,
    target: null, targetAt: 0, queue: [], pending: null, rearAt: 0, closing: null,
    /** @type {Record<string, {name: string, lv: number, hl: number, ref: number, share: number, dealt: number, clipped: number, bucket: number, bucketAt: number, rate: number, rateAt: number, stoodMs: number, joinedAt: number, seenAt: number, retired: boolean, hits: number, best: number, cd: number, bq?: any, bqAt?: number}>} */
    players: {},
    liveMs: 0,
    /** @type {Record<string, number>} */
    threat: {},
    /** @type {{at: number, top: string[], n: number, dm?: any[]}|null} */
    fell: null,
    /** @type {{at: number}|null} */
    gone: null,
    lastHpAt: 0, lastHpSent: -1, lastNSent: -1, lastStateAt: now, lastTickAt: now,
  };
}

export const serpentStandsAt = (f) => (f.max > 0 ? f.hp / f.max : Number.isFinite(f.idle) ? f.idle : 1);
// D13 (fix plan R4.4), as every boss: a fleet of `n` ships is as tough as `1 + 0.75 (n - 1)` of its average ship, each
// ship's share being SERPENT_TTK_S of its hull's broadside. A lone ship's serpent is as before; more ships end it sooner.
export function serpentHealthFor(f) {
  let sum = 0, n = 0;
  for (const p of Object.values(f.players)) if (p.share > 0 && !p.retired) { sum += p.share; n++; }
  return n ? (sum / n) * bossPartyFactor(n) : 0;
}
// Resizes the health to the ships fighting now, keeping the fraction it stands at (a late ship joins at it).
function resize(f) {
  const frac = serpentStandsAt(f);
  f.max = serpentHealthFor(f);
  f.hp = f.max * frac;
  if (!(f.max > 0)) f.idle = frac;
}
export function retireSerpentShare(f, p) { if (p.retired) return; p.retired = true; resize(f); }
export function restoreSerpentShare(f, p) { if (!p.retired) return; p.retired = false; resize(f); }

/**
 * @returns {boolean}
 */
export function joinSerpentFight(f, sub, name, lv, hl, now, admits, present = null, near = true) {
  const known = f.players[sub];
  if (known) {
    if (typeof name === 'string' && name) known.name = name.slice(0, 24);
    if (f.fell || f.gone) return true;
    const hull = clampHull(hl), ref = refOf(hull);
    if (ref > known.ref || (ref > 0 && ref < known.ref)) {
      const share = SERPENT_TTK_S * ref;
      Object.assign(known, { hl: hull, ref, share, ...(ref > known.ref ? { bucket: 0, bucketAt: now, hitAt: now } : {}), retired: !!known.wreck });
      resize(f);
    }
    known.on = hull;
    known.aboard = ref >= known.ref;
    if (!known.aboard) retireSerpentShare(f, known);
    if (near) { known.seenAt = now; if (serpentShareWanted(known, now)) restoreSerpentShare(f, known); }
    recount(f);
    return true;
  }
  if (f.fell || f.gone || !admits) return false;
  if (Object.keys(f.players).length >= SERPENT_FIGHTERS_MAX && !freeSerpentSeat(f, present)) return false;
  const hull = clampHull(hl), ref = refOf(hull), share = SERPENT_TTK_S * ref, frac = serpentStandsAt(f);
  f.players[sub] = {
    name: String(name ?? '').slice(0, 24), lv: clampSerpentLv(lv), hl: hull, ref, share, dealt: 0, clipped: 0,
    bucket: frac >= 1 ? SERPENT_BUCKET_DEPTH_X * ref : 0, bucketAt: now, rate: SERPENT_HIT_HZ_MAX, rateAt: now, stoodMs: 0, joinedAt: now,
    seenAt: near ? now : now - SERPENT_ABSENT_RETIRE_MS - 1, hitAt: now, retired: !near, wreck: false, on: hull, aboard: true, hits: 0, best: 0, cd: 0,
  };
  resize(f);
  recount(f);
  return true;
}
/**
 * @returns {boolean}
 */
export function serpentWreck(f, sub, w, now, out = []) {
  const p = f.players[sub];
  if (!p || f.fell || f.gone) return false;
  const wreck = !!w;
  if (wreck === !!p.wreck) return false;
  p.wreck = wreck;
  if (wreck) {
    retireSerpentShare(f, p);
    if (f.target === sub) f.target = null;
    const c = f.coil;
    if (c && c.s === sub && coilHolds(f, now)) { c.why = 'wreck'; releaseCoil(f, now, out); out.push({ k: 'cx', i: c.i, at: c.off }); }
  } else { p.hitAt = now; if (serpentShareWanted(p, now)) restoreSerpentShare(f, p); }
  recount(f);
  return true;
}
export function freeSerpentSeat(f, present) {
  if (!present) return false;
  for (const [sub, p] of Object.entries(f.players)) {
    if (present.has(sub) || serpentHasPart(p)) continue;
    delete f.players[sub]; delete f.threat[sub];
    if (!p.retired) resize(f);
    if (f.target === sub) f.target = null;
    return true;
  }
  return false;
}

function spendBlow(p, now) {
  p.rate = Math.min(SERPENT_HIT_HZ_MAX, p.rate + (Math.max(0, now - p.rateAt) / 1000) * SERPENT_HIT_HZ_MAX);
  p.rateAt = now;
  if (!(p.rate >= 1)) return false;
  p.rate -= 1;
  return true;
}
function spendPurse(p, d, left, now, hand = false) {
  const ref = hand ? SERPENT_HAND_REF : p.ref;
  const was = hand ? (Number.isFinite(p.hb) ? p.hb : 0) : p.bucket, at = hand ? (Number.isFinite(p.hbAt) ? p.hbAt : p.joinedAt ?? now) : p.bucketAt;
  const bucket = Math.min(SERPENT_BUCKET_DEPTH_X * ref, was + (Math.max(0, now - at) / 1000) * SERPENT_BUCKET_RATE_X * ref);
  const got = Math.max(0, Math.min(d, SERPENT_HIT_CAP_X * ref, bucket, left));
  if (hand) { p.hb = bucket - got; p.hbAt = now; p.hd = (p.hd ?? 0) + got; } else { p.bucket = bucket - got; p.bucketAt = now; }
  p.clipped += Math.max(0, d - got);
  p.dealt += got;
  return got;
}
export const coilHolds = (f, now) => !!f.coil && !(f.coil.off > 0) && now >= f.coil.at;
export const stunned = (f, now) => now < (f.stunUntil ?? 0);

export function applySerpentHit(f, sub, d, z, pose, now, hand = false) {
  const out = [];
  const p = f.players[sub];
  if (!p || f.fell || f.gone || !Number.isFinite(d) || !(d > 0) || now >= f.soundAt) return out;
  if (hand && serpentOnShip(p)) return out;
  if (now < f.shieldUntil) return out;
  if (!spendBlow(p, now)) return out;
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z) || Math.hypot(pose.x, pose.z) > ENGAGE_R + SERPENT_POSE_SLACK) return out;
  const reach = (hand ? SERPENT_HAND_REACH_M : GUN_REACH_M) + SERPENT_POSE_SLACK;
  let pts = null, at = now;
  for (const back of SERPENT_HIT_LOOKBACK_MS) {
    const seen = bodyAt(f, now - back);
    const near = nearestExposed(seen, pose.x, pose.z);
    if (near && near.d <= reach) { pts = seen; at = now - back; break; }
  }
  if (!pts) return out;
  p.hitAt = now;
  if (p.retired && serpentShareWanted(p, now)) restoreSerpentShare(f, p);
  const stun = stunned(f, at);
  if (z === ZONES.coil && coilHolds(f, now)) {
    const got = spendPurse(p, d * (stun ? STUN_X : 1), f.coil.h, now, hand);
    p.cd += got;
    if (got > 0) { p.hits++; p.best = Math.max(p.best, got); f.threat[sub] = (f.threat[sub] ?? 0) + got; }
    f.coil.h -= got;
    f.hp -= Math.min(f.hp, got * SERPENT_COIL_PASS);
    if (f.coil.h <= 1e-6) breakCoil(f, now, p.name, out);
    if (f.hp <= 1e-6 && f.max > 0) fall(f, now, out);
    return out;
  }
  const x = (z === ZONES.head && headExposed(f, pts, at, stun) ? HEAD_X : 1) * (stun ? STUN_X : 1);
  const got = spendPurse(p, d * x, f.hp, now, hand);
  if (got > 0) { p.hits++; p.best = Math.max(p.best, got); f.threat[sub] = (f.threat[sub] ?? 0) + got; }
  f.hp -= got;
  if (f.hp <= 1e-6 && f.max > 0) fall(f, now, out);
  return out;
}

function fall(f, now, out) {
  f.hp = 0;
  f.fell = { at: now, top: serpentTopDealers(f, 3), n: Object.keys(f.players).length, dm: serpentDamageChart(f) };
  f.atk = null; f.queue = []; f.pending = null;
  const go = now + SERPENT_SAY_AHEAD_MS;
  if (coilHolds(f, now) || (f.coil && !(f.coil.off > 0))) { f.coil.off = go; f.coil.why = 'fell'; out.push({ k: 'cx', i: f.coil.i, at: go }); }
  pushMode(f, go, MODE.dying, out);
  pushLeg(f, legFrom(f.legs, go, LEG.line, DRIFT_V), out);
  out.push({ k: 'fell', at: now, top: f.fell.top, n: f.fell.n, dm: f.fell.dm });
}
function sound(f, now, out) {
  f.gone = { at: f.soundAt };
  f.atk = null; f.queue = []; f.pending = null;
  const go = now + SERPENT_SAY_AHEAD_MS;
  if (coilHolds(f, now) || (f.coil && !(f.coil.off > 0))) { f.coil.off = go; f.coil.why = 'gone'; out.push({ k: 'cx', i: f.coil.i, at: go }); }
  pushMode(f, go, MODE.deep, out);
  pushLeg(f, legFrom(f.legs, go, LEG.line, DEEP_V), out);
  out.push({ k: 'gone', at: f.gone.at });
}

export function serpentTopDealers(f, k) {
  return Object.values(f.players).filter((q) => q.dealt > 0).sort((a, b) => b.dealt - a.dealt || a.joinedAt - b.joinedAt).slice(0, k).map((q) => q.name);
}
export function serpentDamageChart(f) {
  return Object.values(f.players).filter((q) => q.dealt > 0 || q.stoodMs > 0)
    .sort((a, b) => b.dealt - a.dealt || a.joinedAt - b.joinedAt).slice(0, SERPENT_DAMAGE_CHART_MAX)
    .map((q) => ({ n: q.name, h: q.hl, d: Math.round(q.dealt), c: Math.min(Math.round(q.dealt), Math.round(q.cd ?? 0)), x: q.hits ?? 0, b: Math.round(q.best ?? 0) }));
}
export function serpentEarned(f, sub) {
  const p = f.players[sub];
  if (!p || !f.fell) return false;
  const fight = Math.max(1, Number.isFinite(f.liveMs) ? f.liveMs : f.fell.at - f.startedAt);
  const share = partOf(p);
  return (share > 0 && p.dealt >= SERPENT_PART_SHARE * share) || p.stoodMs >= SERPENT_STOOD_SHARE * fight;
}
const partOf = (p) => (p.share > 0 ? p.share : p.hd > 0 ? SERPENT_HAND_SHARE : 0);
export function serpentKinOf(f) {
  if (!f.fell) return [];
  return Object.entries(f.players).filter(([sub, p]) => (p.stoodMs > 0 || p.dealt > 0) && !serpentEarned(f, sub))
    .slice(0, SERPENT_FIGHTERS_MAX).map(([sub, p]) => [sub, p.hl, p.lv]);
}
export const serpentEarnedBy = (f, sub) => { const p = f.players[sub]; return p && partOf(p) > 0 && p.dealt >= SERPENT_RECEIPT_SHARE * partOf(p) ? 'dealt' : 'stood'; };

export function pickSerpentTarget(f, bodies, rng, shipOnly = false) {
  const live = bodies.filter((b) => !b.dead && f.players[b.sub] && !f.players[b.sub].wreck && Math.hypot(b.x, b.z) <= SERPENT_TARGET_R);
  const ships = live.filter((b) => serpentOnShip(f.players[b.sub]));
  const pool = ships.length || shipOnly ? ships : live;
  if (!pool.length) return null;
  if (rng() < SERPENT_THREAT_PICK) {
    let best = null, t = 0;
    for (const b of pool) { const v = f.threat[b.sub] ?? 0; if (v > t) { t = v; best = b; } }
    if (best) return best;
  }
  return pool[Math.floor(rng() * pool.length) % pool.length];
}
export function serpentAttacksFor(phase, gap, ship, lastA = -1, run = 1) {
  const out = CHOSEN.filter((a) => a.phase <= phase && gap <= a.range && gap >= a.minGap && (a !== SERPENT_ATTACK_TABLE.coil || ship));
  const fresh = out.filter((a) => a.id !== lastA);
  return fresh.length ? fresh : run >= SERPENT_REPEAT_MAX ? [] : out;
}
export function chooseSerpentAttack(can, rng) {
  const total = can.reduce((s, a) => s + a.w, 0);
  let x = rng() * total;
  for (const a of can) { x -= a.w; if (x < 0) return a; }
  return can[can.length - 1];
}

// The relay and every client apply onTimeline alike, so a leg said now supersedes any still to come.
function pushLeg(f, L, out) {
  const leg = roundLeg(L);
  if (!onTimeline(f.legs, leg, sameLeg)) return leg;
  while (f.legs.length > LEGS_KEPT * 2) f.legs.shift();
  out?.push({ k: 'sw', l: leg });
  return leg;
}
export function pruneLegs(f, t) {
  while (f.legs.length > 1) {
    const second = f.legs[1];
    if (second.at > t) break;
    if (!second.j && trackSince(f.legs, t, second.at) < BODY_LEN) break;
    f.legs.shift();
  }
  while (f.legs.length > LEGS_KEPT * 2) f.legs.shift();
}
function trackSince(legs, t, since) {
  let len = 0, end = t;
  for (let i = legs.length - 1; i >= 0 && end > since; i--) {
    const L = legs[i];
    if (L.at > end) continue;
    const from = Math.max(L.at, since);
    len += (Math.max(SWIM_MIN_V, L.v) * (end - from)) / 1000;
    end = L.at;
  }
  return len;
}
function pushMode(f, at, m, out) {
  const d = { at: Math.round(at), m };
  if (!onTimeline(f.modes, d, sameMode)) return;
  while (f.modes.length > MODES_KEPT) f.modes.shift();
  out?.push({ k: 'dv', ...d });
}
/**
 * @param {{x: number, z: number}} p
 * @param {number} yw
 * @param {number} r1
 * @param {{x: number, z: number}} c
 */
export function wayOnto(p, yw, r1, c, r2 = 0, s2 = 1) {
  let best = null;
  for (const s1 of [1, -1]) {
    const cx = p.x + s1 * r1 * Math.cos(yw), cz = p.z - s1 * r1 * Math.sin(yw);
    const dx = c.x - cx, dz = c.z - cz, d = Math.hypot(dx, dz), k = s2 * r2 - s1 * r1;
    if (!(d > 1e-9) || Math.abs(k) > d * (1 + 1e-9)) continue;
    const ys = Math.atan2(dx, dz) - Math.asin(Math.max(-1, Math.min(1, k / d)));
    let turn = s1 * serpentWrapYaw(ys - yw);
    if (turn < 0) turn += 2 * Math.PI;
    if (turn > 2 * Math.PI - 1e-6) turn = 0;
    const len = Math.sqrt(Math.max(0, d * d - k * k));
    if (!best || turn * r1 + len < best.turn * r1 + best.len) best = { s1, turn, len, yw: ys, r: r1 };
  }
  return best;
}
export const wayLen = (way) => (way ? way.turn * way.r + way.len : 0);
function swimWay(f, t, way, v, out, lead = 0, vLead = v) {
  let at = Math.round(t);
  if (!way) return at;
  const turn = way.turn * way.r, run = Math.max(0, way.len - lead), rise = Math.min(lead, way.len);
  if (turn >= 0.05) { pushLeg(f, legFrom(f.legs, at, LEG.arc, v, way.r, way.s1), out); at = Math.round(at + (turn * 1000) / v); }
  if (run >= 0.05) { pushLeg(f, legFrom(f.legs, at, LEG.line, v), out); at = Math.round(at + (run * 1000) / v); }
  if (rise >= 0.05) { pushLeg(f, legFrom(f.legs, at, LEG.line, vLead), out); at = Math.round(at + (rise * 1000) / vLead); }
  return at;
}
const dashPace = (len, ms) => Math.max(SWIM_MIN_V, Math.min(DASH_V, len / Math.max(1e-3, ms / 1000)));
function dashOf(A, h, target) {
  if (A === SERPENT_ATTACK_TABLE.breach) {
    const [px, pz] = keepIn(target?.x ?? 0, target?.z ?? 0, ARENA_R + 60);
    const way = wayOnto(h, h.yw, HUNT_TURN_R, { x: px, z: pz });
    return { way, rise: Math.min((CRUISE_V * BREACH_LEAD_MS) / 1000, way?.len ?? 0) };
  }
  if (A === SERPENT_ATTACK_TABLE.coil) return { way: wayOnto(h, h.yw, HUNT_TURN_R, { x: target?.x ?? 0, z: target?.z ?? 0 }, COIL_R, -1), rise: 0 };
  return null;
}
export function maelTurnToFit(h) {
  const R = HUNT_TURN_R;
  let best = { a: 0, sd: -1 }, bestD = Infinity;
  for (let a = 0; a < 2 * Math.PI; a += Math.PI / 90) {
    for (const sd of [-1, 1]) {
      const cx = h.x + sd * R * Math.cos(h.yw), cz = h.z - sd * R * Math.sin(h.yw);
      const yw = h.yw + sd * a, px = cx - sd * R * Math.cos(yw), pz = cz + sd * R * Math.sin(yw);
      const d = Math.hypot(px - Math.cos(yw) * MAEL_ORBIT_R, pz + Math.sin(yw) * MAEL_ORBIT_R);
      if (d <= ARENA_R - MAEL_ORBIT_R) return { a, sd };
      if (d < bestD) { bestD = d; best = { a, sd }; }
    }
  }
  return best;
}
export function dashFits(f, A, now, target) {
  const d = dashOf(A, headAt(f.legs, now + SERPENT_SAY_AHEAD_MS), serpentLeadOf(f, target, serpentWindupOf(A)));
  if (!d) return true;
  return ((wayLen(d.way) - d.rise) / DASH_V + d.rise / CRUISE_V) * 1000 <= serpentWindupOf(A) - SERPENT_SAY_AHEAD_MS + 1;
}

function steer(f, now, aim, v, out) {
  const go = now + SERPENT_SAY_AHEAD_MS;
  const L = f.legs[f.legs.length - 1];
  if (L && L.at > go) return;
  const h = headAt(f.legs, go);
  const err = serpentWrapYaw(Math.atan2(aim[0] - h.x, aim[1] - h.z) - h.yw);
  const young = L && go - L.at < LEG_MIN_MS;
  const arc = L?.k === LEG.arc;
  if (Math.abs(err) > STEER_TURN && (!arc || L.sd !== Math.sign(err) || L.r !== TURN_R) && !young) { pushLeg(f, legFrom(f.legs, go, LEG.arc, v, TURN_R, Math.sign(err)), out); return; }
  if (Math.abs(err) <= STEER_STRAIGHT && arc && !young) { pushLeg(f, legFrom(f.legs, go, LEG.line, v), out); return; }
  if (L && Math.abs(L.v - v) > 0.5 && !young) pushLeg(f, L.k === LEG.arc ? legFrom(f.legs, go, LEG.arc, v, L.r, L.sd) : legFrom(f.legs, go, LEG.line, v), out);
}
function aimOf(f, now, target) {
  const h = headAt(f.legs, now);
  let cx = 0, cz = 0, r = 200;
  if (f.mael) { cx = f.mael.x; cz = f.mael.z; r = MAEL_ORBIT_R; }
  else if (target) { cx = target.x; cz = target.z; r = ORBIT_R; }
  const a = Math.atan2(h.x - cx, h.z - cz) + ORBIT_LEAD;
  return keepIn(cx + Math.sin(a) * r, cz + Math.cos(a) * r);
}

export const serpentWindupOf = (A) => A.windup;
export function serpentAtkFrame(a) {
  return { i: a.i, a: a.a, at: a.at, x: r2(a.x), z: r2(a.z), yw: r4(serpentWrapYaw(a.yw)), tg: a.tg.map((p) => [r2(p[0]), r2(p[1])]), ...(a.s ? { s: a.s } : {}) };
}

function begin(f, A, now, target, rng, out) {
  let at = now + serpentWindupOf(A);
  const h = headAt(f.legs, now);
  let tg = [], yw = h.yw;
  const tx = target?.x ?? 0, tz = target?.z ?? 0;
  /** @type {{at: number, m: number}[]} */
  const rides = [];
  if (A === SERPENT_ATTACK_TABLE.lash) {
    const p = spinePoint(f.legs, now, BODY_LEN * 0.65);
    const aim = target ? serpentLeadOf(f, target, A.windup) : { x: tx, z: tz };
    yw = Math.atan2(aim.x - p.x, aim.z - p.z);
    tg = [[p.x, p.z]];
  } else if (A === SERPENT_ATTACK_TABLE.ram) {
    const go = now + SERPENT_SAY_AHEAD_MS, h1 = headAt(f.legs, go);
    at = go + serpentWindupOf(A);
    const crawl = RAM_WIND_V * (A.windup / 1000);
    let aim = { x: tx, z: tz };
    for (let k = 0; target && k < RAM_LEAD_STEPS; k++) {
      const y = Math.atan2(aim.x - h1.x, aim.z - h1.z);
      const reach = dist(h1.x + Math.sin(y) * crawl, h1.z + Math.cos(y) * crawl, aim.x, aim.z);
      aim = serpentLeadOf(f, target, at - now + (reach / RAM_V) * 1000);
    }
    yw = Math.atan2(aim.x - h1.x, aim.z - h1.z);
    const x0 = h1.x + Math.sin(yw) * crawl, z0 = h1.z + Math.cos(yw) * crawl;
    tg = [[x0, z0], [x0 + Math.sin(yw) * ramLen(), z0 + Math.cos(yw) * ramLen()]];
    pushLeg(f, { k: LEG.line, at: go, x: h1.x, z: h1.z, yw, v: RAM_WIND_V }, out);
    pushLeg(f, { k: LEG.line, at, x: tg[0][0], z: tg[0][1], yw, v: RAM_V }, out);
    pushLeg(f, { k: LEG.line, at: at + A.active, x: tg[1][0], z: tg[1][1], yw, v: CRUISE_V }, out);
    rides.push({ at: at + A.active, m: MODE.breach });
  } else if (A === SERPENT_ATTACK_TABLE.breach) {
    const go = now + SERPENT_SAY_AHEAD_MS;
    const { way, rise } = /** @type {any} */ (dashOf(A, headAt(f.legs, go), target && serpentLeadOf(f, target, serpentWindupOf(A))));
    const len = wayLen(way), budget = A.windup - SERPENT_SAY_AHEAD_MS, slow = (len * 1000) / budget;
    if (slow <= CRUISE_V) { const v = Math.max(SWIM_MIN_V, slow); at = Math.max(at, swimWay(f, go, way, v, out, rise, v)); }
    else { const riseMs = (rise / CRUISE_V) * 1000; at = Math.max(at, swimWay(f, go, way, dashPace(len - rise, budget - riseMs), out, rise, CRUISE_V)); }
    const burst = headAt(f.legs, at);
    tg = [[burst.x, burst.z]];
    yw = burst.yw;
    rides.push({ at, m: MODE.breach });
  } else if (A === SERPENT_ATTACK_TABLE.coil) {
    const aim = target ? serpentLeadOf(f, target, serpentWindupOf(A)) : { x: tx, z: tz };
    tg = [[aim.x, aim.z]];
    yw = Math.atan2(aim.x - h.x, aim.z - h.z);
    const go = now + SERPENT_SAY_AHEAD_MS;
    const { way } = /** @type {any} */ (dashOf(A, headAt(f.legs, go), aim));
    const on = swimWay(f, go, way, dashPace(wayLen(way), A.windup - SERPENT_SAY_AHEAD_MS), out);
    pushLeg(f, legFrom(f.legs, on, LEG.arc, DRIFT_V, COIL_R, -1), out);
    at = Math.max(at, on);
    rides.push({ at, m: MODE.coil });
  } else if (A === SERPENT_ATTACK_TABLE.spit) {
    const aim = target ? serpentLeadOf(f, target, A.windup) : { x: tx, z: tz };
    tg = [[aim.x, aim.z]];
    yw = Math.atan2(aim.x - h.x, aim.z - h.z);
  } else if (A === SERPENT_ATTACK_TABLE.roar) {
    const go = now + SERPENT_SAY_AHEAD_MS, h1 = headAt(f.legs, go);
    tg = [[h1.x, h1.z]];
    pushLeg(f, legFrom(f.legs, go, LEG.line, REAR_V), out);
  } else if (A === SERPENT_ATTACK_TABLE.cry) {
    pushLeg(f, legFrom(f.legs, now + SERPENT_SAY_AHEAD_MS, LEG.line, REAR_V), out);
  } else if (A === SERPENT_ATTACK_TABLE.mael) {
    const go = now + SERPENT_SAY_AHEAD_MS, h1 = headAt(f.legs, go);
    const [ex, ez] = keepIn(h1.x - Math.cos(h1.yw) * MAEL_ORBIT_R, h1.z + Math.sin(h1.yw) * MAEL_ORBIT_R, ARENA_R - MAEL_ORBIT_R);
    const way = wayOnto(h1, h1.yw, HUNT_TURN_R, { x: ex, z: ez }, MAEL_ORBIT_R, -1);
    let on;
    if (way) on = swimWay(f, go, way, dashPace(wayLen(way), A.windup - SERPENT_SAY_AHEAD_MS), out);
    else {
      const fit = maelTurnToFit(h1), len = fit.a * HUNT_TURN_R, v = dashPace(len, A.windup - SERPENT_SAY_AHEAD_MS);
      if (len >= 0.05) pushLeg(f, legFrom(f.legs, go, LEG.arc, v, HUNT_TURN_R, fit.sd), out);
      on = Math.round(go + (len * 1000) / v);
    }
    const round = pushLeg(f, legFrom(f.legs, on, LEG.arc, CRUISE_V, MAEL_ORBIT_R, -1), out);
    tg = [[round.x + round.sd * round.r * Math.cos(round.yw), round.z - round.sd * round.r * Math.sin(round.yw)]];
    at = Math.max(at, on);
    rides.push({ at, m: MODE.rear });
  }
  const go = now + SERPENT_SAY_AHEAD_MS, dive = Math.max(go, at - serpentWindupOf(A));
  if (dive > go) pushMode(f, go, MODE.cruise, out);
  pushMode(f, dive, A.mode, out);
  for (const r of rides) pushMode(f, r.at, r.m, out);
  f.atk = { i: ++f.seq, a: A.id, at, x: h.x, z: h.z, yw, tg, until: at + A.active + A.recover, ...(target ? { s: target.sub } : {}) };
  out.push({ k: 'atk', ...serpentAtkFrame(f.atk) });
}

function closeOrBegin(f, A, now, target, rng, out) {
  if (!target || dashFits(f, A, now, target)) { f.closing = null; begin(f, A, now, target, rng, out); return; }
  if (!f.closing) f.closing = { a: A.id, s: target.sub, at: now };
  f.target = target.sub;
  closeOn(f, now, target, out);
}
function closeOn(f, now, target, out) {
  const go = now + SERPENT_SAY_AHEAD_MS, v = closeV(f, target), [ax, az] = closeAim(f, now, target);
  const L = f.legs[f.legs.length - 1];
  const s = L && L.k === LEG.line && Math.abs(L.v - v) <= 0.5 ? headAt(f.legs, Math.max(go, L.at)) : null;
  if (s && Math.abs(serpentWrapYaw(Math.atan2(ax - s.x, az - s.z) - s.yw)) <= STEER_STRAIGHT) return;
  const h = headAt(f.legs, go), way = wayOnto(h, h.yw, HUNT_TURN_R, { x: ax, z: az });
  const turn = way && way.turn * way.r >= 0.05 ? (way.turn * way.r * 1000) / v : 0;
  if (turn) pushLeg(f, legFrom(f.legs, go, LEG.arc, v, HUNT_TURN_R, way.s1), out);
  pushLeg(f, legFrom(f.legs, Math.round(go + turn), LEG.line, v), out);
}
export function closeAim(f, now, target0) {
  const h = headAt(f.legs, now + SERPENT_SAY_AHEAD_MS);
  const target = serpentLeadOf(f, target0, SERPENT_SAY_AHEAD_MS + (dist(h.x, h.z, target0.x, target0.z) / closeV(f, target0)) * 1000);
  const err = serpentWrapYaw(Math.atan2(target.x - h.x, target.z - h.z) - h.yw);
  const sd = err >= 0 ? 1 : -1;
  const cx = h.x + sd * HUNT_TURN_R * Math.cos(h.yw), cz = h.z - sd * HUNT_TURN_R * Math.sin(h.yw);
  if (Math.abs(err) > STEER_STRAIGHT && Math.hypot(target.x - cx, target.z - cz) < HUNT_TURN_R) return [h.x + Math.sin(h.yw) * HUNT_TURN_R * 2, h.z + Math.cos(h.yw) * HUNT_TURN_R * 2];
  return keepIn(target.x, target.z, ARENA_R + 60);
}

function attackBeat(f, now, here, out) {
  const a = f.atk, A = SERPENT_ATTACK_BY_ID[a.a];
  if (A === SERPENT_ATTACK_TABLE.coil) {
    if (!a.done && now >= a.at) { a.done = true; beginCoil(f, a, now, here, out); }
  } else if (A === SERPENT_ATTACK_TABLE.mael) {
    if (!a.done && now >= a.at) {
      a.done = true;
      const x = r2(a.tg[0][0]), z = r2(a.tg[0][1]);
      f.mael = { at: a.at, x, z };
      out.push({ k: 'mael', at: a.at, x, z });
      f.rearAt = a.at;
    }
  }
}

function beginCoil(f, a, now, here, out) {
  const cx = a.tg[0][0], cz = a.tg[0][1];
  const h = headAt(f.legs, a.at);
  const th = Math.atan2(h.x - cx, h.z - cz);
  const refs = here.reduce((s, b) => { const p = f.players[b.sub]; return s + (p && !p.wreck && (f.threat[b.sub] ?? 0) > 0 ? p.ref : 0); }, 0);
  const m = Math.max(COIL_HP_MIN, Math.round(COIL_TEAM_S * refs));
  f.coil = { i: a.i, s: a.s ?? null, x: r2(cx), z: r2(cz), th: r4(th), at: a.at, w: now + SERPENT_SAY_AHEAD_MS, until: a.at + COIL_MS, off: 0, h: m, m, held: false, why: null };
  f.coils = (f.coils ?? 0) + 1;
  out.push(coilFrame(f.coil));
  if (a.word) out.push(...coilWord(f, a.word.sub, a.word.k, a.i, a.word.x, a.word.z, Math.max(now, f.coil.at)));
}
function coilRound(f, c, now, out) {
  const t0 = Math.max(now + SERPENT_SAY_AHEAD_MS, (c.w > c.at ? c.w : c.at) + COIL_BLEND_MS), h = headAt(f.legs, t0);
  const onRing = (t) => { const a = coilAngleAt(c, t); return { x: c.x + Math.sin(a) * COIL_R, z: c.z + Math.cos(a) * COIL_R, a }; };
  let t1 = t0 + 1, p = onRing(t1);
  for (let k = 0; k < 8; k++) {
    const need = t0 + Math.max(1, Math.ceil((dist(h.x, h.z, p.x, p.z) * 1000) / DASH_V));
    if (need <= t1) break;
    t1 = need; p = onRing(t1);
  }
  pushLeg(f, { k: LEG.line, at: t0, x: h.x, z: h.z, yw: Math.atan2(p.x - h.x, p.z - h.z), v: (dist(h.x, h.z, p.x, p.z) * 1000) / (t1 - t0) }, out);
  pushLeg(f, { k: LEG.arc, at: t1, x: p.x, z: p.z, yw: p.a - Math.PI / 2, v: DRIFT_V, r: COIL_R, sd: -1 }, out);
}
export const coilFrame = (c) => ({ k: 'coil', i: c.i, s: c.s, x: c.x, z: c.z, th: c.th, at: c.at, ...(Number.isFinite(c.w) ? { w: c.w } : {}), until: c.until, h: Math.ceil(c.h), m: c.m });
function releaseCoil(f, now, out, v = CRUISE_V) {
  const go = now + SERPENT_SAY_AHEAD_MS;
  f.coil.off = go;
  pushLeg(f, legFrom(f.legs, go, LEG.line, v), out);
  pushMode(f, go, MODE.cruise, out);
}
function breakCoil(f, now, by, out) {
  f.coil.h = 0;
  f.coil.why = 'broken';
  f.stunUntil = now + SERPENT_STUN_MS;
  releaseCoil(f, now, out, DRIFT_V);
  if (f.atk) f.atk.until = Math.min(f.atk.until, now);
  out.push({ k: 'cb', i: f.coil.i, n: by, at: f.coil.off, su: f.stunUntil });
}
export function coilWord(f, sub, k, i, x, z, now) {
  const out = [];
  const c = f.coil;
  const a = f.atk;
  if ((!c || c.i !== i) && a && a.i === i && a.a === SERPENT_ATTACK_TABLE.coil.id && !a.done && a.s === sub && !a.word && now >= a.at - COIL_WORD_EARLY_MS && (k === 'held' || k === 'esc')) {
    a.word = { sub, k, x: Number.isFinite(x) ? x : null, z: Number.isFinite(z) ? z : null };
    return out;
  }
  if (!c || c.i !== i || c.s !== sub || !coilHolds(f, now) || c.held) return out;
  if (k === 'esc') {
    if (now - c.at > COIL_ESC_MS) return out;
    c.why = 'esc';
    releaseCoil(f, now, out);
    out.push({ k: 'cx', i: c.i, at: c.off });
    return out;
  }
  if (k === 'held') {
    c.held = true;
    const moved = Number.isFinite(x) && Number.isFinite(z) && dist(x, z, c.x, c.z) <= COIL_HELD_SLACK && dist(x, z, c.x, c.z) >= 0.01;
    if (moved) { c.x = r2(x); c.z = r2(z); }
    out.push(coilFrame(c));
    if (moved) coilRound(f, c, now, out);
  }
  return out;
}

export function serpentResume(f, now) {
  const out = [];
  const t0 = f.lastTickAt;
  const law = f.woke === 'law';
  if (f.fell || f.gone || (!law && !(now - t0 > SERPENT_SLEEP_MS))) return out;
  delete f.woke;
  if (!law && now - t0 <= SERPENT_DRAWN_MS) {
    const L = f.legs[f.legs.length - 1];
    const from = Math.max(now + SERPENT_SAY_AHEAD_MS, L?.at ?? 0);
    const h = headAt(f.legs, from);
    if (Math.hypot(h.x, h.z) <= ARENA_R + 60) return out;
    f.lastTickAt = now;
    pushLeg(f, legFrom(f.legs, from, LEG.arc, CRUISE_V, ORBIT_R, h.x * Math.cos(h.yw) - h.z * Math.sin(h.yw) <= 0 ? 1 : -1), out);
    return out;
  }
  f.lastTickAt = now;
  if (coilHolds(f, now)) { if (law) coilRound(f, f.coil, now, out); return out; }
  if (f.atk) { f.atk = null; f.target = null; f.nextAt = Math.max(f.nextAt, now + SERPENT_BREATH_MS); }
  f.closing = null;
  const h = headAt(f.legs, t0);
  const sd = h.x * Math.cos(h.yw) - h.z * Math.sin(h.yw) <= 0 ? 1 : -1;
  pushLeg(f, legFrom(f.legs, t0, LEG.arc, CRUISE_V, ORBIT_R, sd), out);
  pushMode(f, t0, MODE.cruise, out);
  return out;
}

export function stepSerpentBrain(f, now, bodies, rng) {
  const out = serpentResume(f, now);
  const dt = Math.min(SERPENT_STEP_MAX_MS, Math.max(0, now - f.lastTickAt));
  f.lastTickAt = now;
  pruneLegs(f, now - SERPENT_HIT_LOOKBACK_MS[SERPENT_HIT_LOOKBACK_MS.length - 1]);
  if (f.fell || f.gone) { stateFrame(f, now, out); return out; }
  if (now >= f.soundAt) { sound(f, now, out); return out; }
  const here = bodies.filter((b) => !b.dead && f.players[b.sub] && Math.hypot(b.x, b.z) <= ENGAGE_R);
  const pts = here.length ? bodyAt(f, now) : null;
  for (const b of here) if (nearestPoint(pts, b.x, b.z) <= SERPENT_STAND_R) f.players[b.sub].stoodMs += dt;
  if (here.length) f.liveMs += dt;
  for (const b of here) { f.players[b.sub].seenAt = now; serpentWayOf(f.players[b.sub], b, now); }
  for (const p of Object.values(f.players)) { if (serpentShareWanted(p, now)) restoreSerpentShare(f, p); else retireSerpentShare(f, p); }
  recount(f);
  const keep = Math.pow(1 - SERPENT_THREAT_DECAY, dt / 1000);
  for (const k of Object.keys(f.threat)) { f.threat[k] *= keep; if (f.threat[k] < 0.5) delete f.threat[k]; }
  if (f.max > 0 && f.phase < 3 && f.hp / f.max <= SERPENT_PHASE_AT[f.phase - 1]) {
    f.phase++;
    f.shieldUntil = now + SERPENT_SHIELD_MS;
    f.stunUntil = 0;
    if (coilHolds(f, now)) { f.coil.why = 'turn'; releaseCoil(f, now, out); out.push({ k: 'cx', i: f.coil.i, at: f.coil.off }); }
    out.push({ k: 'ph', n: f.phase, until: f.shieldUntil });
    f.queue = [...SERPENT_PHASE_TURN[f.phase]];
    f.pending = null;
    f.closing = null;
    if (!f.atk) { const [first, ...rest] = f.queue; f.queue = rest; begin(f, SERPENT_ATTACK_TABLE[first], now, null, rng, out); }
  }
  if (coilHolds(f, now) && now >= f.coil.until) {
    f.coil.why = 'crushed';
    releaseCoil(f, now, out);
    out.push({ k: 'cr', i: f.coil.i, at: f.coil.off });
  }
  if (stunned(f, now)) { endFrames(f, now, out); return out; }
  if (f.atk) {
    attackBeat(f, now, here, out);
    const A = SERPENT_ATTACK_BY_ID[f.atk.a];
    if (now < f.atk.until || (A === SERPENT_ATTACK_TABLE.coil && coilHolds(f, now))) { endFrames(f, now, out); return out; }
    const was = f.atk;
    f.runA = was.a === f.lastA ? (f.runA ?? 0) + 1 : 1;
    f.lastA = was.a;
    f.freeAt = now;
    f.atk = null;
    f.target = null;
    f.nextAt = now + SERPENT_BREATH_MS;
    if (A.mode !== MODE.cruise && A !== SERPENT_ATTACK_TABLE.coil && A !== SERPENT_ATTACK_TABLE.mael) pushMode(f, now + SERPENT_SAY_AHEAD_MS, MODE.cruise, out);
    if (f.queue.length) { f.pending = f.queue.shift(); f.nextAt = now + SERPENT_BREATH_MS; }
  }
  if (f.closing) {
    const c = f.closing, A = SERPENT_ATTACK_BY_ID[c.a];
    const t = here.find((b) => b.sub === c.s && !f.players[b.sub]?.wreck && (A !== SERPENT_ATTACK_TABLE.coil || serpentOnShip(f.players[b.sub]))) ?? null;
    if (t && now - c.at < SERPENT_CLOSE_MS) { closeOrBegin(f, A, now, t, rng, out); endFrames(f, now, out); return out; }
    f.closing = null;
  }
  if (f.pending && now >= f.nextAt) {
    const A = SERPENT_ATTACK_TABLE[f.pending];
    f.pending = null;
    const t = A === SERPENT_ATTACK_TABLE.coil ? pickSerpentTarget(f, here, rng, true) : null;
    if (A && (A !== SERPENT_ATTACK_TABLE.coil || t)) { closeOrBegin(f, A, now, t, rng, out); endFrames(f, now, out); return out; }
  }
  let target = f.target ? here.find((b) => b.sub === f.target) ?? null : null;
  if (!target || now - f.targetAt >= SERPENT_TARGET_HOLD_MS) { target = pickSerpentTarget(f, here, rng); f.target = target?.sub ?? null; f.targetAt = now; }
  if (now >= f.nextAt && now >= f.openUntil && target && !f.pending) {
    const h = headAt(f.legs, now);
    if (now - (f.freeAt ?? 0) >= 6000) f.runA = 0;
    const can = serpentAttacksFor(f.phase, dist(target.x, target.z, h.x, h.z), serpentOnShip(f.players[target.sub]), f.lastA, f.runA);
    if (can.length) { closeOrBegin(f, chooseSerpentAttack(can, rng), now, target, rng, out); endFrames(f, now, out); return out; }
  }
  if (f.mael && !f.atk) {
    const m = f.modes[f.modes.length - 1]?.m;
    if (m === MODE.rear && now - f.rearAt >= MAEL_REAR_MS) { pushMode(f, now + SERPENT_SAY_AHEAD_MS, MODE.cruise, out); f.rearAt = now; }
    else if (m !== MODE.rear && now - f.rearAt >= MAEL_REAR_EVERY_MS) { pushMode(f, now + SERPENT_SAY_AHEAD_MS, MODE.rear, out); f.rearAt = now; }
  }
  steer(f, now, aimOf(f, now, target), f.mael && f.modes[f.modes.length - 1]?.m === MODE.rear ? REAR_V + 2 : CRUISE_V, out);
  endFrames(f, now, out);
  return out;
}

function endFrames(f, now, out) { hpFrame(f, now, out); coilHpFrame(f, now, out); stateFrame(f, now, out); }
function hpFrame(f, now, out) {
  const h = Math.round(f.hp), n = f.ships ?? 0;
  if ((h !== f.lastHpSent || n !== f.lastNSent) && now - f.lastHpAt >= SERPENT_HP_SEND_MS) { f.lastHpSent = h; f.lastNSent = n; f.lastHpAt = now; out.push({ k: 'hp', h, m: Math.round(f.max), n }); }
}
function coilHpFrame(f, now, out) {
  const c = f.coil;
  if (!c || !coilHolds(f, now)) return;
  const h = Math.ceil(c.h);
  if (h !== c.sent && now - (c.sentAt ?? 0) >= SERPENT_HP_SEND_MS) { c.sent = h; c.sentAt = now; out.push({ k: 'ch', i: c.i, h }); }
}
function stateFrame(f, now, out) {
  if (now - f.lastStateAt < SERPENT_STATE_SEND_MS) return;
  f.lastStateAt = now;
  out.push(serpentStateOf(f));
}
export function serpentStateOf(f) {
  const c = f.coil;
  return {
    k: 'st', d: f.day, b: f.boss, sx: f.sx, sz: f.sz, ph: f.phase, h: Math.round(f.hp), m: Math.round(f.max),
    legs: f.legs.slice(-LEGS_KEPT * 2), modes: f.modes.slice(-MODES_KEPT),
    coil: c ? { i: c.i, s: c.s, x: c.x, z: c.z, th: c.th, at: c.at, ...(Number.isFinite(c.w) ? { w: c.w } : {}), until: c.until, off: c.off > 0 ? c.off : 0, h: Math.ceil(c.h), m: c.m } : null,
    mael: f.mael ? { at: f.mael.at, x: f.mael.x, z: f.mael.z } : null,
    atk: f.atk ? serpentAtkFrame(f.atk) : null, sh: f.shieldUntil, su: f.stunUntil > 0 ? f.stunUntil : 0, sa: f.soundAt,
    n: f.ships ?? 0, op: f.openUntil,
    fell: f.fell ? { at: f.fell.at, top: f.fell.top, n: f.fell.n, ...(f.fell.dm ? { dm: f.fell.dm } : {}) } : null,
    gone: f.gone ? f.gone.at : null,
  };
}
