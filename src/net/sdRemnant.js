// @ts-check
import { SD_ARENA, SD_PILLAR_R, SD_PILLAR_W, SD_PILLAR_H, SD_FRAY_MAX } from './sdBrain.js';
import { sdMarksLaw, sdEndingOf, validSdMarks } from './sdMarks.js';
import { SD_FIGHTERS_MAX } from './sdLaw.js';
import {
  dpsRef, clampLv, BUCKET_DEPTH_X, GATE_HIT_HZ_MAX, HIT_KINDS, MELEE_REACH, POSE_SLACK, ABSENT_RETIRE_MS, THREAT_PICK,
  THREAT_DECAY, STEP_MAX_MS, HP_SEND_MS, STATE_SEND_MS, REPEAT_MAX, TARGET_HOLD_MS, BREATH_MS, MOVE_RESAY_M, MOVE_RESAY_MS,
  standsAt, retireShare, restoreShare, freeSeat, topDealers, damageChart, chooseAttack, wrapYaw, spendBlow, spendPurse,
} from './gateBrain.js';

export const SD_TTK_S = 420;
export const SD_SHARE_X = 1.25;
export const SD_OPENING_MS = 8000;
export const SD_LOST_MS = 30_000;
export const SD_PHASE_AT = Object.freeze([0.7, 0.35]);
export const SD_PHASE_NAMES = Object.freeze(['The Walking Hour', 'The Dragon Break', 'The Last Moment']);
export const SD_BREAK_MS = 2500;
export const SD_BODY = Object.freeze({ remnant: 0, gold: 1, silver: 2, hour: 3 });
export const SD_REM = Object.freeze({ r: 2.2, h: 7.2, speed: 2.6, keep: 19 });
export const SD_ECHO = Object.freeze({ r: 1.7, h: 5.6, speed: 3.0 });
export const SD_ECHO_SPOTS = Object.freeze([Object.freeze([-9, 2]), Object.freeze([9, 2])]);
export const SD_REM_START = Object.freeze([0, 8]);
export const SD_FAST = 0.8;
export const SD_LAST_SPEED_X = 1.25;
export const SD_ECHO_PAIR_MS = 15_000;
export const SD_ECHO_HAND_FIRST_MS = 5000;
export const SD_ECHO_HAND_EVERY_MS = 14_000;
export const SD_WALK_IN_MS = 3000;
export const SD_RESET_FIRST_MS = 50_000;
export const SD_RESET_EVERY_MS = 50_000;
export const SD_RESET_PCT = 0.7;
export const SD_RESET_HEAL = 0.08;
export const SD_HEARTS = Object.freeze([3, 8]);
export const heartCountFor = (n) => Math.max(SD_HEARTS[0], Math.min(SD_HEARTS[1], SD_HEARTS[0] + Math.floor(Math.max(0, n) / 2)));
export const SD_HEART = Object.freeze({ r: 0.9, h: 2.4, ring: Object.freeze([6, 20]), per: 2, gap: 6, pillarGap: 3, teamS: 3, min: 20 });
export const heartRingFor = (n) => [SD_HEART.ring[0], Math.min(SD_HEART.ring[1], SD_HEART.ring[0] + SD_HEART.per * Math.max(0, n - 1))];
export const heartHpFor = (lvs, n) => { const team = lvs.reduce((s, lv) => s + dpsRef(lv), 0); return Math.max(Math.min(SD_HEART.min, Math.round(team)), Math.round((SD_HEART.teamS * team) / Math.max(1, n))); };
export const SD_HEARTS_CLOSE_MS = 500;
export const SD_STUN_MS = 8000;
export const SD_STUN_HIT_X = 1.5;
export const SD_PULSE_EVERY_MS = 30_000;
export const SD_PULSE_PCT = 0.12;
export const SD_PULSE_STEP = 0.02;
export const SD_PULSE_MAX = 0.75;
export const SD_PULSE_CLEAR_MS = 4000;
const pulseStepPct = (step, n) => Math.min(SD_PULSE_MAX, SD_PULSE_PCT + step * Math.max(0, Math.floor(Number(n) || 0)));
export const pulsePct = (n) => pulseStepPct(SD_PULSE_STEP, n);
export const SD_ENDS_MS = 15 * 60_000;
export const SD_END_EVERY_MS = 2000;
export const SD_END_PCT = 0.99;
export const SD_PILLARS = Object.freeze([0, 1, 2, 3].map((k) => { const a = Math.PI / 4 + (k * Math.PI) / 2; return Object.freeze([Math.cos(a) * SD_PILLAR_R, Math.sin(a) * SD_PILLAR_R]); }));

const SD_HAND_LEN = 34;
export const SD_BLOWS = Object.freeze({
  stomp: Object.freeze({ id: 0, key: 'stomp', name: 'Brass Stomp', windup: 1800, active: 1500, recover: 1200, shape: 'stomp', r: 7, r1: 22, wave: 10, width: 1.2, pct: 0.5, base: 14, ringPct: 0.3, ringBase: 8, aim: 'self', range: 5, w: 2 }),
  hand: Object.freeze({ id: 1, key: 'hand', name: 'The Hour-Hand', windup: 1600, active: 4000, recover: 1000, shape: 'sweep', len: SD_HAND_LEN, width: 3, arc: Math.PI, pct: 0.45, base: 12, aim: 'target', range: SD_HAND_LEN - SD_REM.r, w: 2 }),
  volley: Object.freeze({ id: 2, key: 'volley', name: 'Gear Volley', windup: 2000, active: 300, recover: 900, shape: 'disc', r: 3, max: 5, pct: 0.4, base: 10, aim: 'players', range: 40, w: 2, pool: Object.freeze({ r: 3, ms: 6000, pct: 0.06, base: 3 }) }),
  pulse: Object.freeze({ id: 3, key: 'pulse', name: 'Mantella Pulse', windup: 2500, active: 300, recover: 0, shape: 'all', pct: SD_PULSE_PCT, base: 0, aim: 'all', range: 999, w: 0 }),
  reset: Object.freeze({ id: 4, key: 'reset', name: 'The Reset', windup: 8000, active: 600, recover: 1800, shape: 'all', pct: SD_RESET_PCT, base: 0, aim: 'all', range: 999, w: 0 }),
  end: Object.freeze({ id: 5, key: 'end', name: 'The Hour Ends', windup: 2000, active: 0, recover: 0, shape: 'all', pct: SD_END_PCT, base: 0, aim: 'all', range: 999, w: 0 }),
});
export const SD_BLOW_BY_ID = Object.freeze(Object.values(SD_BLOWS).sort((a, b) => a.id - b.id));
const CHOSEN = Object.freeze([SD_BLOWS.stomp, SD_BLOWS.hand, SD_BLOWS.volley]);
export const windupFor = (A, phase, body) => (CHOSEN.includes(A) && (body === SD_BODY.gold || body === SD_BODY.silver || phase >= 3) ? Math.round(A.windup * SD_FAST) : A.windup);
const _shapes = new WeakMap();
/** @returns {any} */
export function blowShape(atk) {
  const A = /** @type {any} */ (atk ? SD_BLOW_BY_ID[atk.a] ?? null : null);
  if (!A || !atk.sh) return A;
  let S = _shapes.get(atk);
  if (S) return S;
  const sh = atk.sh, pick = (k, v) => (sh[k] != null ? sh[k] : v);
  S = Object.freeze({
    ...A, r: pick('r', A.r), r1: pick('r1', A.r1), wave: pick('wave', A.wave), arc: pick('arc', A.arc), active: pick('active', A.active), el: sh.el ?? null,
    ...(A.pool ? { pool: Object.freeze({ ...A.pool, r: pick('pr', A.pool.r), ms: pick('pm', A.pool.ms) }) } : {}),
  });
  _shapes.set(atk, S);
  return S;
}
const sized = (atk, A) => (atk && atk.sh ? blowShape(atk) ?? A : A);
export const atkWindup = (atk, A, phase, body) => (atk?.sh?.w != null ? atk.sh.w : windupFor(A, phase, body));
export const pulsePctOf = (atk) => (atk?.sh?.ps != null ? pulseStepPct(atk.sh.ps, atk.n) : pulsePct(atk?.n ?? 0));

const _profiles = new Map();
export function sdFightProfile(mk = null) {
  const key = validSdMarks(mk) ? mk.join(',') : '';
  const had = _profiles.get(key);
  if (had) return had;
  const L = key ? sdMarksLaw(mk) : {}, x = (k) => L[k] ?? 1, S = SD_BLOWS.stomp, H = SD_BLOWS.hand, V = SD_BLOWS.volley;
  const P = Object.freeze({
    mk: key ? Object.freeze([...mk]) : null, el: key ? sdEndingOf(mk)?.el ?? null : null,
    hpX: x('hpX'), windX: x('windX'), heartX: x('heartX'),
    endsMs: L.endsMs ?? SD_ENDS_MS, pulseMs: L.pulseMs ?? SD_PULSE_EVERY_MS, pulseStep: L.pulseStep ?? SD_PULSE_STEP,
    resetMs: L.resetMs ?? SD_RESET_EVERY_MS, resetFirstMs: L.resetMs ?? SD_RESET_FIRST_MS,
    pairMs: L.pairMs ?? SD_ECHO_PAIR_MS, pairHandMs: L.pairHandMs ?? SD_ECHO_HAND_EVERY_MS,
    remSpeed: SD_REM.speed * x('remSpeedX'), echoSpeed: SD_ECHO.speed * x('echoSpeedX'),
    volleyMax: L.volleyMax ?? V.max, fray: L.fray ?? SD_FRAY_MAX,
    stomp: Object.freeze({ r: L.stompR ?? S.r, r1: L.stompR1 ?? S.r1, wave: L.stompWave ?? S.wave }),
    hand: Object.freeze({ arc: L.handArc ?? H.arc, active: L.handActive ?? H.active }),
    pool: Object.freeze({ r: V.pool.r * x('poolRX'), ms: Math.round(V.pool.ms * x('poolMsX')) }),
  });
  _profiles.set(key, P);
  return P;
}
export const sdProfileOf = (f) => sdFightProfile(f?.mk ?? null);
export function shapeStamp(P, A, w) {
  /** @type {Record<string, any>} */
  const sh = {};
  if (CHOSEN.includes(A)) {
    if (P.el) sh.el = P.el;
    if (P.windX !== 1) sh.w = w;
  }
  const S = SD_BLOWS.stomp, H = SD_BLOWS.hand, V = SD_BLOWS.volley;
  if (A === S) { if (P.stomp.r !== S.r) sh.r = P.stomp.r; if (P.stomp.r1 !== S.r1) sh.r1 = P.stomp.r1; if (P.stomp.wave !== S.wave) sh.wave = P.stomp.wave; }
  if (A === H) { if (P.hand.arc !== H.arc) sh.arc = P.hand.arc; if (P.hand.active !== H.active) sh.active = P.hand.active; }
  if (A === V) { if (P.pool.r !== V.pool.r) sh.pr = P.pool.r; if (P.pool.ms !== V.pool.ms) sh.pm = P.pool.ms; }
  if (A === SD_BLOWS.pulse && P.pulseStep !== SD_PULSE_STEP) sh.ps = P.pulseStep;
  return Object.keys(sh).length ? sh : null;
}

export function blowsFor(gap, lastA = -1, run = 1, pair = false) {
  const out = CHOSEN.filter((A) => gap <= A.range && !(pair && A === SD_BLOWS.hand));
  const fresh = out.filter((A) => A.id !== lastA);
  return fresh.length ? fresh : run >= REPEAT_MAX ? [] : out;
}

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const r2 = (v) => Math.round(v * 100) / 100;
export const arenaOf = (x, z) => [x - SD_ARENA.x, z - SD_ARENA.z];
// Squared compare: Math.hypot boxes its numbers, and the arena read runs every frame.
export const inArena = (x, z, pad = 0) => Number.isFinite(x) && Number.isFinite(z) && x * x + z * z <= (SD_ARENA.r + pad) * (SD_ARENA.r + pad);
export const SD_ARENA_SLACK = 1.5;
export const SD_POSE_FRESH_MS = 25_000;
export function keepInArena(x, z, r, out = null) {
  const d = Math.sqrt(x * x + z * z), o = out ?? [0, 0];
  if (d <= r) { o[0] = x; o[1] = z; } else { o[0] = (x / d) * r; o[1] = (z / d) * r; }
  return o;
}
export function stompRingAt(atk, now) {
  const A = sized(atk, SD_BLOWS.stomp), k = now - atk.at;
  if (!(k >= 0 && k <= A.active)) return null;
  return Math.min(A.r1, A.r + (A.wave * k) / 1000);
}
export function stompFrontAt(atk, now) {
  const A = sized(atk, SD_BLOWS.stomp);
  return Math.min(A.r1, A.r + (A.wave * Math.min(A.active, Math.max(0, now - atk.at))) / 1000);
}
export function ringPassed(atk, d, t0, t1, was = d > stompFrontAt(atk, t0)) {
  const A = sized(atk, SD_BLOWS.stomp);
  if (!(Math.min(t1, atk.at + A.active) >= Math.max(t0, atk.at))) return false;
  return was && d <= stompFrontAt(atk, t1);
}
export function handAngleAt(atk, now) {
  const A = sized(atk, SD_BLOWS.hand), k = (now - atk.at) / A.active;
  if (!(k >= 0 && k <= 1)) return null;
  return wrapYaw(atk.yw + (atk.sw ?? 1) * (-A.arc / 2 + A.arc * k));
}
export function handSwept(atk, x, z, t0, t1) {
  const A = sized(atk, SD_BLOWS.hand), d = dist(x, z, atk.x, atk.z);
  if (d > A.len) return false;
  const k0 = Math.max(0, (t0 - atk.at) / A.active), k1 = Math.min(1, (t1 - atk.at) / A.active);
  if (!(k1 >= k0)) return false;
  const half = d > A.width / 2 ? Math.asin(A.width / 2 / d) : Math.PI;
  const u = (atk.sw ?? 1) * wrapYaw(Math.atan2(x - atk.x, z - atk.z) - atk.yw) + A.arc / 2;
  return u + half >= A.arc * k0 && u - half <= A.arc * k1;
}
export const SD_PILLAR_OVER_Y = SD_PILLAR_H - 0.5;
export function behindPillar(ox, oz, x, z) {
  const w = SD_PILLAR_W / 2, dx = x - ox, dz = z - oz;
  for (let i = 0; i < SD_PILLARS.length; i++) {
    const px = SD_PILLARS[i][0], pz = SD_PILLARS[i][1];
    let t0 = 0, t1 = 1;
    if (Math.abs(dx) < 1e-9) { if (ox < px - w || ox > px + w) continue; } else {
      const a = (px - w - ox) / dx, b = (px + w - ox) / dx;
      t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      if (t0 > t1) continue;
    }
    if (Math.abs(dz) < 1e-9) { if (oz < pz - w || oz > pz + w) continue; } else {
      const a = (pz - w - oz) / dz, b = (pz + w - oz) / dz;
      t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      if (t0 > t1) continue;
    }
    if (t0 < 1) return true;
  }
  return false;
}

const newBody = (x, z, yw) => ({ x, z, yw, mv: null, atk: null, lastA: -1, runA: 0, freeAt: 0, nextAt: 0, walkUntil: 0, tg: null, tgAt: 0 });

/**
 * @param {number} s
 * @param {number} fi
 * @param {number} now
 * @param {any} [mk]
 */
export function newRemnantFight(s, fi, now, mk = null) {
  const op = now + SD_OPENING_MS, P = sdFightProfile(mk);
  return {
    v: 1, s, fi, startedAt: now, op, phase: 1, hp: 0, max: 0,
    ...(P.mk ? { mk: [...P.mk] } : {}),
    rem: newBody(SD_REM_START[0], SD_REM_START[1], Math.PI), outUntil: 0,
    /** @type {null | Array<{e: number, h: number, m: number, up: number, downAt: number | null, body: ReturnType<typeof newBody>}>} */
    ec: null,
    ecHandAt: 0,
    seq: 0,
    clock: null, pulses: 0, pulseAt: op + P.pulseMs, endsAt: op + P.endsMs,
    /** @type {{at: number} | null} */
    ended: null,
    resetAt: 0, cx: null, cxSent: '', cxSentAt: 0, stunUntil: 0,
    /** @type {Record<string, any>} */
    players: {},
    /** @type {Record<string, number>} */
    threat: {}, target: null, liveMs: 0, emptySince: null,
    /** @type {{at: number, top: string[], n: number, dm?: ReturnType<typeof damageChart>} | null} */
    fell: null,
    /** @type {{at: number} | null} */
    lost: null,
    lastHpAt: 0, lastHpSent: -1, ecSent: '', ecSentAt: 0, lastStateAt: now, lastTickAt: now,
  };
}
const over = (f, now) => !!(f.fell || f.lost || now >= f.endsAt);
const closed = (f, now) => over(f, now) || !!f.ended;
const floorOf = (f) => (f.phase === 1 ? SD_PHASE_AT[0] * f.max : f.phase === 2 ? SD_PHASE_AT[1] * f.max : 0);
export const remnantOpen = (f, now) => !over(f, now) && now >= f.op && f.phase !== 2 && now >= (f.outUntil ?? 0);
function rescaleEchoes(f) {
  if (f.phase !== 2 || !f.ec) return;
  const pool = Math.max(0, f.hp - SD_PHASE_AT[1] * f.max), sum = f.ec.reduce((s, E) => s + E.h, 0);
  if (!(sum > 0) || Math.abs(pool - sum) < 1e-9) return;
  const k = pool / sum;
  for (const E of f.ec) { E.h *= k; E.m *= k; }
}

/**
 * @param {Set<string>|null} [present]
 */
export function joinRemnant(f, sub, name, lv, now, present = null) {
  const known = f.players[sub];
  if (known) {
    if (typeof name === 'string' && name) known.name = name.slice(0, 24);
    if (!closed(f, now)) { known.seenAt = now; restoreShare(f, known); rescaleEchoes(f); }
    return true;
  }
  if (closed(f, now)) return false;
  if (Object.keys(f.players).length >= SD_FIGHTERS_MAX && !freeSeat(f, present)) return false;
  const level = clampLv(lv), share = SD_TTK_S * dpsRef(level) * SD_SHARE_X * sdProfileOf(f).hpX, frac = standsAt(f), fresh = frac >= 1;
  f.max += share;
  f.hp += share * frac;
  rescaleEchoes(f);
  f.players[sub] = {
    name: String(name ?? '').slice(0, 24), lv: level, share, dealt: 0, clipped: 0,
    bucket: fresh ? BUCKET_DEPTH_X * dpsRef(level) : 0, bucketAt: now, rate: GATE_HIT_HZ_MAX, rateAt: now, stoodMs: 0, joinedAt: now,
    seenAt: now, retired: false, cxd: 0, hits: 0, best: 0, falls: 0, down: false, ed: 0,
  };
  return true;
}

const poseIn = (pose) => !!pose && Number.isFinite(pose.x) && Number.isFinite(pose.z) && inArena(pose.x, pose.z, SD_ARENA_SLACK);
const struck = (f, sub, p, got) => { if (got > 0) { f.threat[sub] = (f.threat[sub] ?? 0) + got; p.hits = (p.hits ?? 0) + 1; p.best = Math.max(p.best ?? 0, got); } };
// A blow is a sighting: a retired fighter's share returns before its blow is judged.
function sighted(f, p, now) {
  p.seenAt = now;
  if (!p.retired) return;
  restoreShare(f, p);
  rescaleEchoes(f);
}

export function applyRemnantHit(f, sub, d, r, pose, now, seq = null) {
  const p = f.players[sub];
  if (!p || !remnantOpen(f, now) || !Number.isFinite(d) || !(d > 0)) return 0;
  if (!spendBlow(p, now, seq, 'b')) return 0;
  if (!poseIn(pose)) return 0;
  const B = f.rem;
  if (r === HIT_KINDS.Melee && dist(pose.x, pose.z, B.x, B.z) - SD_REM.r > MELEE_REACH + POSE_SLACK) return 0;
  sighted(f, p, now);
  const got = spendPurse(p, d * (now < f.stunUntil ? SD_STUN_HIT_X : 1), Math.max(0, f.hp - floorOf(f)), now);
  struck(f, sub, p, got);
  f.hp -= got;
  if (f.phase === 3 && f.hp <= 1e-6 && f.max > 0) fall(f, now);
  return got;
}
function fall(f, now) {
  stepWalk(f.rem, now);
  f.hp = 0;
  f.fell = { at: now, top: topDealers(f, 3), n: Object.keys(f.players).length, dm: damageChart(f) };
  f.rem.mv = null; f.rem.atk = null; f.cx = null; f.clock = null;
}

const echoesOf = (f) => (f.ec ? f.ec.map((E) => [Math.ceil(E.h), Math.ceil(E.m), E.up, E.downAt ?? 0]) : null);
export function applyEchoHit(f, sub, e, d, r, pose, now, seq = null) {
  const out = [];
  const p = f.players[sub], E = f.phase === 2 && f.ec && Number.isInteger(e) ? f.ec[e] ?? null : null;
  if (!p || over(f, now) || !E || !(E.h > 0) || now < E.up || !Number.isFinite(d) || !(d > 0)) return out;
  if (!spendBlow(p, now, seq, `e${e}`)) return out;
  if (!poseIn(pose)) return out;
  if (r === HIT_KINDS.Melee && dist(pose.x, pose.z, E.body.x, E.body.z) - SD_ECHO.r > MELEE_REACH + POSE_SLACK) return out;
  sighted(f, p, now);
  const got = spendPurse(p, d, E.h, now);
  struck(f, sub, p, got);
  p.ed = (p.ed ?? 0) + got;
  E.h -= got;
  f.hp -= got;
  if (E.h > 1e-6) return out;
  E.h = 0;
  E.downAt = now;
  stepWalk(E.body, now);
  E.body.atk = null; E.body.mv = null;
  f.ecSent = JSON.stringify(echoesOf(f)); f.ecSentAt = now;
  out.push({ k: 'ec', e: echoesOf(f), d: e, n: p.name, at: now });
  return out;
}

export const heartsOpen = (f, now) => !!f.rem.atk && f.rem.atk.a === SD_BLOWS.reset.id && !!f.cx && now < f.rem.atk.at - SD_HEARTS_CLOSE_MS;
export function applyHeartHit(f, sub, c, d, r, pose, now, seq = null) {
  const out = [];
  const p = f.players[sub], X = f.cx, q = X && Number.isInteger(c) ? X.c[c] ?? null : null;
  if (!p || over(f, now) || !q || !(q.h > 0) || !Number.isFinite(d) || !(d > 0) || !heartsOpen(f, now)) return out;
  if (!spendBlow(p, now, seq, `x${c}`)) return out;
  if (!poseIn(pose)) return out;
  if (r === HIT_KINDS.Melee && dist(pose.x, pose.z, q.x, q.z) - SD_HEART.r > MELEE_REACH + POSE_SLACK) return out;
  sighted(f, p, now);
  const got = spendPurse(p, d, q.h, now);
  p.cxd = (p.cxd ?? 0) + got;
  q.h -= got;
  if (q.h > 1e-6) return out;
  q.h = 0;
  out.push({ k: 'cxb', i: X.i, c, n: p.name, at: now });
  if (X.c.every((o) => o.h <= 0)) {
    f.cx = null;
    stepWalk(f.rem, now);
    f.rem.atk = null; f.rem.mv = null; f.rem.tg = null;
    f.stunUntil = now + SD_STUN_MS;
    f.rem.nextAt = f.stunUntil;
    f.resetAt = f.stunUntil + sdProfileOf(f).resetMs;
    out.push({ k: 'stun', until: f.stunUntil, at: now });
  }
  return out;
}

function chooseTarget(f, here, rng) {
  if (!here.length) return null;
  if (rng() < THREAT_PICK) {
    let best = null, t = 0;
    for (const b of here) { const v = f.threat[b.sub] ?? 0; if (v > t) { t = v; best = b; } }
    if (best) return best;
  }
  return here[Math.floor(rng() * here.length) % here.length];
}
function stepWalk(B, now) {
  const m = B.mv;
  if (!m) return;
  const len = dist(m.x, m.z, m.tx, m.tz);
  if (len < 1e-6) { B.x = m.tx; B.z = m.tz; return; }
  const along = Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v);
  [B.x, B.z] = keepInArena(m.x + ((m.tx - m.x) / len) * along, m.z + ((m.tz - m.z) / len) * along, SD_REM.keep);
}
const bodyR = (b) => (b === SD_BODY.remnant ? SD_REM.r : SD_ECHO.r);
const speedOf = (f, b) => { const P = sdProfileOf(f); return b === SD_BODY.remnant ? P.remSpeed * (f.phase >= 3 ? SD_LAST_SPEED_X : 1) : P.echoSpeed; };
const mvFrame = (b, B, now) => ({ k: 'mv', b, x: r2(B.mv ? B.mv.x : B.x), z: r2(B.mv ? B.mv.z : B.z), tx: r2(B.mv ? B.mv.tx : B.x), tz: r2(B.mv ? B.mv.tz : B.z), v: B.mv ? B.mv.v : 0, at: B.mv ? B.mv.at : now });
function walkToward(f, b, B, target, now, out) {
  stepWalk(B, now);
  const dx = target.x - B.x, dz = target.z - B.z, d = Math.hypot(dx, dz);
  const stop = Math.max(0, d - (bodyR(b) + 1));
  const [tx, tz] = keepInArena(B.x + (d > 0 ? (dx / d) * stop : 0), B.z + (d > 0 ? (dz / d) * stop : 0), SD_REM.keep);
  const m = B.mv;
  if (m && dist(m.tx, m.tz, tx, tz) < MOVE_RESAY_M && now - m.at < MOVE_RESAY_MS) return;
  B.mv = { x: B.x, z: B.z, tx, tz, v: speedOf(f, b), at: now };
  if (d > 0) B.yw = Math.atan2(dx, dz);
  out.push(mvFrame(b, B, now));
}
export function atkFrameOf(b, a) {
  return { k: 'atk', b, i: a.i, a: a.a, at: a.at, x: r2(a.x), z: r2(a.z), yw: r2(a.yw), tg: a.tg.map((q) => [r2(q[0]), r2(q[1])]), ...(a.sw ? { sw: a.sw } : {}), ...(Number.isInteger(a.n) ? { n: a.n } : {}), ...(a.sh ? { sh: { ...a.sh } } : {}) };
}
function begin(f, b, B, A, now, target, here, rng, out, sw = 0) {
  const P = sdProfileOf(f), w = CHOSEN.includes(A) && P.windX !== 1 ? Math.round(windupFor(A, f.phase, b) * P.windX) : windupFor(A, f.phase, b);
  const at = now + w, sh = shapeStamp(P, A, w), active = A === SD_BLOWS.hand ? P.hand.active : A.active;
  if (target) B.yw = Math.atan2(target.x - B.x, target.z - B.z);
  let tg = [];
  if (A === SD_BLOWS.volley) {
    const live = [...here];
    for (let i = live.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)) % (i + 1); const t = live[i]; live[i] = live[j]; live[j] = t; }
    tg = live.slice(0, P.volleyMax).map((o) => keepInArena(o.x, o.z, SD_ARENA.r - 1));
  }
  const way = A === SD_BLOWS.hand ? (sw || (b === SD_BODY.silver ? -1 : b === SD_BODY.gold ? 1 : rng() < 0.5 ? 1 : -1)) : 0;
  B.atk = { i: ++f.seq, a: A.id, at, x: B.x, z: B.z, yw: B.yw, tg, until: at + active + A.recover, ...(way ? { sw: way } : {}), ...(sh ? { sh } : {}) };
  out.push(atkFrameOf(b, B.atk));
}
function beatBody(f, b, B, now, here, rng, out, { hold = false, pair = false } = {}) {
  if (B.atk) {
    if (now < B.atk.until) return;
    B.runA = B.atk.a === B.lastA ? B.runA + 1 : 1;
    B.lastA = B.atk.a;
    if (B.atk.a === SD_BLOWS.hand.id || B.atk.a === SD_BLOWS.volley.id) B.walkUntil = now + SD_WALK_IN_MS;
    B.freeAt = now;
    B.atk = null;
    B.nextAt = now + BREATH_MS;
  }
  if (hold) { stepWalk(B, now); if (B.mv) { B.mv = null; out.push(mvFrame(b, B, now)); } return; }
  if (now < B.nextAt) { stepWalk(B, now); return; }
  let target = B.tg ? here.find((o) => o.sub === B.tg) ?? null : null;
  if (!target || now - B.tgAt >= TARGET_HOLD_MS) {
    target = chooseTarget(f, here, rng);
    B.tg = target?.sub ?? null;
    B.tgAt = now;
  }
  if (!target) {
    if (B.mv) { stepWalk(B, now); B.mv = null; out.push(mvFrame(b, B, now)); }
    return;
  }
  stepWalk(B, now);
  const gap = dist(target.x, target.z, B.x, B.z) - bodyR(b);
  if (now - B.freeAt >= SD_WALK_IN_MS * 2) B.runA = 0;
  const near = gap <= SD_BLOWS.stomp.range;
  const can = now < B.walkUntil && !near ? [] : blowsFor(gap, B.lastA, B.runA, pair);
  if (!can.length) { walkToward(f, b, B, target, now, out); return; }
  if (B.mv) { B.mv = null; out.push(mvFrame(b, B, now)); }
  begin(f, b, B, chooseAttack(can, rng), now, target, here, rng, out);
}
export function pairWay(G, S, T) {
  if (!T) return -1;
  return (T.x - G.x) * (T.x - S.x) + (T.z - G.z) * (T.z - S.z) > 0 ? 1 : -1;
}
function pairHand(f, standing, now, here, rng, out) {
  const aims = standing.map((X) => { stepWalk(X.body, now); return (X.body.tg ? here.find((o) => o.sub === X.body.tg) : null) ?? chooseTarget(f, here, rng); });
  const one = aims.length === 2 && !!aims[0] && aims[0].sub === aims[1]?.sub;
  const way = one ? pairWay(standing[0].body, standing[1].body, aims[0]) : -1;
  standing.forEach((X, k) => {
    const b = X.e === 0 ? SD_BODY.gold : SD_BODY.silver, B = X.body, target = aims[k];
    if (B.atk) { B.runA = B.atk.a === B.lastA ? B.runA + 1 : 1; B.lastA = B.atk.a; B.freeAt = now; B.atk = null; }
    if (B.mv) { B.mv = null; out.push(mvFrame(b, B, now)); }
    if (!target) return;
    B.tg = target.sub; B.tgAt = now;
    begin(f, b, B, SD_BLOWS.hand, now, target, here, rng, out, b === SD_BODY.silver ? way : 0);
  });
  f.ecHandAt = now + sdProfileOf(f).pairHandMs;
}

function raiseHearts(f, now, here, rng, out) {
  const n = heartCountFor(here.length), m = Math.round(heartHpFor(here.map((b) => f.players[b.sub].lv), n) * sdProfileOf(f).heartX), spots = [];
  const [r0, r1] = heartRingFor(n), B = f.rem, clear = SD_REM.r + SD_HEART.r + 1;
  for (let tries = 0; spots.length < n && tries < n * 80; tries++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(r0 * r0 + rng() * (r1 * r1 - r0 * r0));
    const x = r2(Math.sin(a) * r), z = r2(Math.cos(a) * r);
    if (spots.some((q) => dist(q[0], q[1], x, z) < SD_HEART.gap)) continue;
    if (SD_PILLARS.some(([px, pz]) => dist(px, pz, x, z) < SD_HEART.pillarGap)) continue;
    if (dist(B.x, B.z, x, z) < clear) continue;
    spots.push([x, z]);
  }
  const rm = (r0 + r1) / 2, a0 = Math.atan2(B.x, B.z) + Math.PI / n;
  for (let k = spots.length; k < n; k++) { const a = a0 + (k / n) * Math.PI * 2; spots.push([r2(Math.sin(a) * rm), r2(Math.cos(a) * rm)]); }
  f.cx = { i: f.rem.atk.i, m, c: spots.map(([x, z]) => ({ x, z, h: m })) };
  f.cxSent = cxKey(f.cx); f.cxSentAt = now;
  out.push({ k: 'cx', i: f.cx.i, m, c: spots.map((q) => [q[0], q[1]]) });
}
const cxKey = (X) => X.c.map((q) => Math.ceil(q.h)).join(',');
function cxFrame(f, now, out) {
  if (!f.cx || now - f.cxSentAt < HP_SEND_MS) return;
  const key = cxKey(f.cx);
  if (key === f.cxSent) return;
  f.cxSent = key; f.cxSentAt = now;
  out.push({ k: 'cxh', i: f.cx.i, h: f.cx.c.map((q) => Math.ceil(q.h)) });
}
function hpFrame(f, now, out) {
  const h = Math.round(f.hp);
  if (h !== f.lastHpSent && now - f.lastHpAt >= HP_SEND_MS) { f.lastHpSent = h; f.lastHpAt = now; out.push({ k: 'hp', h, m: Math.round(f.max) }); }
}
function ecFrame(f, now, out) {
  if (!f.ec || now - f.ecSentAt < HP_SEND_MS) return;
  const key = JSON.stringify(echoesOf(f));
  if (key === f.ecSent) return;
  f.ecSent = key; f.ecSentAt = now;
  out.push({ k: 'ec', e: echoesOf(f), at: now });
}
function stateFrame(f, now, out) {
  if (now - f.lastStateAt < STATE_SEND_MS) return;
  f.lastStateAt = now;
  out.push(remnantStateOf(f));
}
function clockBlow(f, A, at, out, n = null) {
  const sh = shapeStamp(sdProfileOf(f), A, A.windup);
  f.clock = { i: ++f.seq, a: A.id, at, x: 0, z: 0, yw: 0, tg: [], until: at + A.active, ...(Number.isInteger(n) ? { n } : {}), ...(sh ? { sh } : {}) };
  out.push(atkFrameOf(SD_BODY.hour, f.clock));
}

export function stepRemnant(f, now, bodies, rng) {
  const out = [];
  const dt = Math.min(STEP_MAX_MS, Math.max(0, now - f.lastTickAt));
  f.lastTickAt = now;
  if (f.fell || f.lost) return out;
  const here = bodies.filter((b) => !b.dead && f.players[b.sub] && inArena(b.x, b.z, SD_ARENA_SLACK));
  for (const b of here) f.players[b.sub].stoodMs += dt;
  if (here.length) { f.liveMs += dt; f.emptySince = null; } else if (f.emptySince == null) f.emptySince = now;
  for (const b of bodies) { const p = f.players[b.sub]; if (!p) continue; if (b.dead && !p.down) p.falls = (p.falls ?? 0) + 1; p.down = !!b.dead; }
  for (const b of bodies) { const p = f.players[b.sub]; if (p && inArena(b.x, b.z, SD_ARENA_SLACK)) { p.seenAt = now; restoreShare(f, p); } }
  for (const p of Object.values(f.players)) if (!p.retired && now - (p.seenAt ?? p.joinedAt) > ABSENT_RETIRE_MS) retireShare(f, p);
  rescaleEchoes(f);
  if ((f.emptySince != null && now - f.emptySince >= SD_LOST_MS) || (f.ended && now - f.ended.at >= SD_LOST_MS)) {
    f.lost = { at: now };
    out.push({ k: 'lost', at: now });
    return out;
  }
  const keep = Math.pow(1 - THREAT_DECAY, dt / 1000);
  for (const k of Object.keys(f.threat)) { f.threat[k] *= keep; if (f.threat[k] < 0.5) delete f.threat[k]; }
  if (now < f.op) { hpFrame(f, now, out); stateFrame(f, now, out); return out; }
  const E = SD_BLOWS.end;
  if (f.ended || now >= f.endsAt - E.windup) {
    if (!f.ended) {
      f.ended = { at: f.endsAt };
      for (const B of [f.rem, ...(f.ec ?? []).map((x) => x.body)]) { stepWalk(B, now); B.mv = null; B.atk = null; }
      f.cx = null; f.stunUntil = 0;
      clockBlow(f, E, f.endsAt, out);
    } else if (now >= f.clock.at) clockBlow(f, E, f.clock.at + SD_END_EVERY_MS, out);
    hpFrame(f, now, out); stateFrame(f, now, out);
    return out;
  }
  const P = SD_BLOWS.pulse;
  if (f.clock && now >= f.clock.until) f.clock = null;
  if (!f.clock && now >= f.pulseAt - P.windup) {
    const R = f.rem.atk && f.rem.atk.a === SD_BLOWS.reset.id ? f.rem.atk : null;
    if (R && f.pulseAt < R.at + SD_PULSE_CLEAR_MS) f.pulseAt = R.at + SD_PULSE_CLEAR_MS;
    else { clockBlow(f, P, f.pulseAt, out, f.pulses); f.pulses++; f.pulseAt += sdProfileOf(f).pulseMs; }
  }
  if (f.phase === 1 && f.max > 0 && f.hp <= SD_PHASE_AT[0] * f.max) {
    f.phase = 2;
    stepWalk(f.rem, now);
    f.rem.mv = null; f.rem.atk = null; f.rem.tg = null;
    const m = Math.max(0, f.hp - SD_PHASE_AT[1] * f.max) / 2, up = now + SD_BREAK_MS;
    f.ec = SD_ECHO_SPOTS.map(([x, z], e) => ({ e, h: m, m, up, downAt: null, body: { ...newBody(x, z, Math.PI), nextAt: up } }));
    f.ecHandAt = up + SD_ECHO_HAND_FIRST_MS;
    f.ecSent = JSON.stringify(echoesOf(f)); f.ecSentAt = now;
    out.push({ k: 'ph', n: 2, at: now, up });
    out.push({ k: 'ec', e: echoesOf(f), at: now });
  }
  if (f.phase === 2 && f.ec) {
    const [g, s] = f.ec;
    if (g.h <= 0 && s.h <= 0) {
      f.phase = 3;
      f.ec = null;
      f.hp = Math.min(f.hp, SD_PHASE_AT[1] * f.max);
      f.outUntil = now + SD_BREAK_MS;
      f.rem = { ...newBody(0, 0, Math.PI), nextAt: f.outUntil };
      f.resetAt = f.outUntil + sdProfileOf(f).resetFirstMs;
      out.push({ k: 'ph', n: 3, at: now, up: f.outUntil });
    } else {
      for (const X of f.ec) {
        if (X.h > 0 || X.downAt == null || now - X.downAt < sdProfileOf(f).pairMs) continue;
        X.h = X.m / 2;
        f.hp += X.h;
        X.downAt = null;
        X.up = now + SD_BREAK_MS;
        X.body = { ...newBody(SD_ECHO_SPOTS[X.e][0], SD_ECHO_SPOTS[X.e][1], Math.PI), nextAt: X.up };
        f.ecSent = JSON.stringify(echoesOf(f)); f.ecSentAt = now;
        out.push({ k: 'ec', e: echoesOf(f), r: X.e, at: now });
      }
    }
  }
  if (f.phase === 2) {
    const standing = (f.ec ?? []).filter((X) => X.h > 0 && now >= X.up), both = standing.length === 2;
    const due = both && now >= f.ecHandAt;
    if (due && standing.every((X) => !X.body.atk || now >= X.body.atk.until) && here.length) pairHand(f, standing, now, here, rng, out);
    else for (const X of standing) beatBody(f, X.e === 0 ? SD_BODY.gold : SD_BODY.silver, X.body, now, here, rng, out, { hold: due, pair: both });
  } else if (now >= f.outUntil && now >= f.stunUntil) {
    const B = f.rem;
    if (B.atk && B.atk.a === SD_BLOWS.reset.id && now >= B.atk.at && f.cx) {
      f.cx = null;
      f.hp = Math.min(f.max, f.hp + SD_RESET_HEAL * f.max);
    }
    if (B.atk && B.atk.a === SD_BLOWS.reset.id && now >= B.atk.until) { f.resetAt = now + sdProfileOf(f).resetMs; }
    if (f.phase === 3 && !B.atk && f.resetAt > 0 && now >= f.resetAt && now >= B.nextAt && !(f.clock && f.clock.a === SD_BLOWS.pulse.id)) {
      stepWalk(B, now);
      if (B.mv) { B.mv = null; out.push(mvFrame(SD_BODY.remnant, B, now)); }
      f.resetAt = 0;
      begin(f, SD_BODY.remnant, B, SD_BLOWS.reset, now, null, here, rng, out);
      raiseHearts(f, now, here, rng, out);
    } else beatBody(f, SD_BODY.remnant, B, now, here, rng, out);
  }
  hpFrame(f, now, out);
  ecFrame(f, now, out);
  cxFrame(f, now, out);
  stateFrame(f, now, out);
  return out;
}

const bodyOf = (b, B) => ({ x: r2(B.x), z: r2(B.z), yw: r2(B.yw), mv: B.mv ? { x: r2(B.mv.x), z: r2(B.mv.z), tx: r2(B.mv.tx), tz: r2(B.mv.tz), v: B.mv.v, at: B.mv.at } : null, atk: B.atk ? atkFrameOf(b, B.atk) : null });
export function remnantStateOf(f) {
  return {
    k: 'st', s: f.s, fi: f.fi, ph: f.phase, h: Math.round(f.hp), m: Math.round(f.max), op: f.op, ou: f.outUntil ?? 0,
    rem: bodyOf(SD_BODY.remnant, f.rem),
    ec: f.ec ? f.ec.map((E) => ({ h: Math.ceil(E.h), m: Math.ceil(E.m), up: E.up, dn: E.downAt ?? 0, ...bodyOf(E.e === 0 ? SD_BODY.gold : SD_BODY.silver, E.body) })) : null,
    clk: f.clock ? atkFrameOf(SD_BODY.hour, f.clock) : null, pu: f.pulses, pa: f.pulseAt, ends: f.endsAt, ended: f.ended ? f.ended.at : 0,
    cx: f.cx ? { i: f.cx.i, m: f.cx.m, c: f.cx.c.map((q) => [q.x, q.z, Math.ceil(q.h)]) } : null,
    su: f.stunUntil > 0 ? f.stunUntil : 0, rk: f.resetAt > 0 ? f.resetAt : 0, n: Object.values(f.players).filter((p) => !p.retired).length,
    fell: f.fell ? { at: f.fell.at, top: f.fell.top, n: f.fell.n, ...(f.fell.dm ? { dm: f.fell.dm } : {}) } : null,
    lost: f.lost ? f.lost.at : 0,
    ...(f.mk ? { mk: [...f.mk] } : {}),
  };
}
