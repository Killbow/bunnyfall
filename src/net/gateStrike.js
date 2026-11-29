// @ts-check
import { ATTACK_BY_ID, ATTACKS, BASE_PROFILE, windupOf, isDagons, HOST_BLOWS, CHAIN_HOLD_M, CHAIN_PULL_TO_M, CHAIN_PULL_MAX_M, GAZE_HALF_DEG, GAZE_RANGE_M } from './gateBrain.js';
import { segmentDistance } from '../world/segment.js';

export const STRIKE_LATE_MS = 400;

const DEG = Math.PI / 180;
const wrap = (a) => { let x = (a + Math.PI) % (2 * Math.PI); if (x < 0) x += 2 * Math.PI; return x - Math.PI; };

export { segmentDistance };

export function spokeLanes(atk) {
  const A = ATTACK_BY_ID[atk?.a];
  if (!A || A.shape !== 'spokes') return [];
  const out = [];
  for (let k = 0; k < A.n; k++) {
    const a = atk.yw + (k * 2 * Math.PI) / A.n;
    out.push([atk.x, atk.z, atk.x + Math.sin(a) * A.len, atk.z + Math.cos(a) * A.len]);
  }
  return out;
}

export const wheelSpin = (atk) => ((Math.abs(atk?.i | 0) % 2) === 1 ? 1 : -1);
export function wheelAngle(atk, now) {
  const A = ATTACKS.wheel;
  const k = Math.max(0, Math.min(A.active, now - atk.at));
  return atk.yw + (wheelSpin(atk) * A.spin * k) / 1000;
}
export function wheelBlades(atk, now) {
  const A = ATTACKS.wheel, a0 = wheelAngle(atk, now), out = [];
  for (let k = 0; k < A.n; k++) { const a = a0 + (k * 2 * Math.PI) / A.n; out.push([atk.x, atk.z, atk.x + Math.sin(a) * A.len, atk.z + Math.cos(a) * A.len]); }
  return out;
}
const TAU = 2 * Math.PI;
const wrap0 = (a) => ((a % TAU) + TAU) % TAU;
export function wheelStrikes(atk, px, pz, now, prev = -Infinity, P = BASE_PROFILE) {
  const A = ATTACKS.wheel;
  if (ATTACK_BY_ID[atk?.a] !== A || now < atk.at || prev > atk.at + A.active || !Number.isFinite(px) || !Number.isFinite(pz)) return false;
  const dx = px - atk.x, dz = pz - atk.z, d = Math.hypot(dx, dz), half = A.width / 2;
  if (d > A.len + half) return false;
  if (d <= half) return true;
  const a0 = wheelAngle(atk, Math.max(prev, atk.at)), a1 = wheelAngle(atk, Math.min(now, atk.at + A.active));
  const slack = wheelSlack(d, A.len, half), phi = Math.atan2(dx, dz);
  for (let k = 0; k < A.n; k++) {
    const off = (k * TAU) / A.n, lo = Math.min(a0, a1) + off - slack, span = Math.abs(a1 - a0) + 2 * slack;
    if (wrap0(phi - lo) <= span) return true;
  }
  return false;
}
export function wheelSlack(d, len, half) {
  const side = d <= Math.hypot(len, half) ? Math.asin(Math.min(1, half / d)) : 0;
  const tip = d > len ? Math.acos(Math.max(-1, Math.min(1, (d * d + len * len - half * half) / (2 * d * len)))) : 0;
  return Math.max(side, tip);
}
export function inWedges(atk, px, pz, r = ATTACKS.unmake.r) {
  const A = ATTACKS.unmake, c = atk?.tg?.[0];
  if (!c || !Number.isFinite(px) || !Number.isFinite(pz)) return false;
  const dx = px - c[0], dz = pz - c[1];
  if (Math.hypot(dx, dz) > r) return false;
  const per = (2 * TAU) / A.n, a = Math.atan2(dx, dz) - atk.yw;
  return Math.abs(a - per * Math.round(a / per)) <= TAU / (2 * A.n);
}

/**
 * @param {{a: number, x: number, z: number, yw: number, tg: number[][], at?: number}} atk
 * @param {number} px
 * @param {number} pz
 * @param {ReturnType<typeof import('./gateBrain.js').fightProfile>} [P]
 */
export function inAttack(atk, px, pz, P = BASE_PROFILE) {
  const A = ATTACK_BY_ID[atk?.a];
  if (!A || !Number.isFinite(px) || !Number.isFinite(pz)) return false;
  const r = P.atk[A.key].r;
  const dx = px - atk.x, dz = pz - atk.z, d = Math.hypot(dx, dz);
  switch (A.shape) {
    case 'cone': return d <= r && (d <= P.bossR || Math.abs(wrap(Math.atan2(dx, dz) - atk.yw)) <= (A.arc / 2) * DEG);
    case 'disc': return A.aim === 'self' ? d <= r : (A.aim === 'point' ? (atk.tg ?? []).slice(0, 1) : (atk.tg ?? [])).some((p) => Math.hypot(px - p[0], pz - p[1]) <= r);
    case 'lane': { const e = atk.tg?.[0]; return !!e && segmentDistance(px, pz, atk.x, atk.z, e[0], e[1]) <= Math.max(A.width / 2, P.bossR); }
    case 'ring': return d >= A.r0 && d <= A.r1;
    case 'spokes': return spokeLanes(atk).some((l) => segmentDistance(px, pz, l[0], l[1], l[2], l[3]) <= A.width / 2);
    case 'wheel': return d <= A.width / 2 || wheelBlades(atk, atk.at).some((l) => segmentDistance(px, pz, l[0], l[1], l[2], l[3]) <= A.width / 2);
    case 'wedges': return inWedges(atk, px, pz, r);
    case 'all': return true;
    default: return false;
  }
}

/**
 * @param {any} atk
 * @param {ReturnType<typeof import('./gateBrain.js').fightProfile>} [P]
 */
export function landingPools(atk, P = BASE_PROFILE) {
  const A = ATTACK_BY_ID[atk?.a], G = A ? P.atk[A.key].pool : null;
  if (!G || !Number.isFinite(atk.at)) return [];
  const spots = A.aim === 'point' ? (atk.tg ?? []).slice(0, 1) : A.aim === 'self' ? [[atk.x, atk.z]] : (atk.tg ?? []);
  return spots.map((p) => ({ x: p[0], z: p[1], r: G.r, from: atk.at, until: atk.at + G.ms, pct: G.pct, base: G.base, el: P.el }));
}

export function poolUnder(pools, px, pz, now) {
  for (const p of pools ?? []) if (now >= p.from && now < p.until && Math.hypot(px - p.x, pz - p.z) <= p.r) return p;
  return null;
}

export function chargeHead(atk, now) {
  const A = ATTACK_BY_ID[atk?.a], e = atk?.tg?.[0];
  if (A !== ATTACKS.charge || !e || now < atk.at || now > atk.at + A.active) return null;
  const k = Math.min(1, (now - atk.at) / A.active);
  return [atk.x + (e[0] - atk.x) * k, atk.z + (e[1] - atk.z) * k];
}

export function chargeStrikes(atk, px, pz, now, prev = -Infinity, P = BASE_PROFILE) {
  const A = ATTACKS.charge;
  if (ATTACK_BY_ID[atk?.a] !== A || now < atk.at || prev > atk.at + A.active) return false;
  const a = chargeHead(atk, Math.max(prev, atk.at)), b = chargeHead(atk, Math.min(now, atk.at + A.active));
  if (!a || !b) return false;
  return segmentDistance(px, pz, a[0], a[1], b[0], b[1]) <= Math.max(A.width / 2, P.bossR);
}

/**
 * @param {{a: number, at: number, x: number, z: number, yw: number, tg: number[][]}} atk
 * @param {number} px
 * @param {number} pz
 * @param {number} now
 * @param {number} [prev]
 * @param {ReturnType<typeof import('./gateBrain.js').fightProfile>} [P]
 * @returns {'hit'|'miss'|'wait'}
 */
export function strikeVerdict(atk, px, pz, now, prev = -Infinity, P = BASE_PROFILE) {
  const A = ATTACK_BY_ID[atk?.a];
  if (!A || !Number.isFinite(atk.at) || isMarkedBlow(A)) return 'miss';
  if (now < atk.at) return 'wait';
  if (now > atk.at + Math.max(A.active, 1) + STRIKE_LATE_MS) return 'miss';
  if (A === ATTACKS.charge) return chargeStrikes(atk, px, pz, now, prev, P) ? 'hit' : now >= atk.at + A.active ? 'miss' : 'wait';
  if (A === ATTACKS.wheel) return wheelStrikes(atk, px, pz, now, prev, P) ? 'hit' : now >= atk.at + A.active ? 'miss' : 'wait';
  return inAttack(atk, px, pz, P) ? 'hit' : 'miss';
}

export const markedOf = (atk) => (Array.isArray(atk?.pk) ? atk.pk : NO_PK);
const NO_PK = Object.freeze([]);
export function markedAt(atk, k, me, mine, placeOf) {
  const id = markedOf(atk)[k];
  if (id && id === me && mine) return mine;
  const p = id && id !== me ? placeOf?.(id) : null;
  return p ?? atk?.tg?.[k] ?? null;
}
export const markedMe = (atk, me) => !!me && markedOf(atk).includes(me);
export const chainHolds = (atk, px, pz) => Number.isFinite(px) && Number.isFinite(pz) && Math.hypot(px - atk.x, pz - atk.z) <= CHAIN_HOLD_M;
export function chainPull(atk, px, pz, decay) {
  const dx = atk.x - px, dz = atk.z - pz, d = Math.hypot(dx, dz);
  const run = Math.min(CHAIN_PULL_MAX_M, d - CHAIN_PULL_TO_M);
  if (!(run > 0) || !(decay > 0)) return null;
  const v = Math.sqrt(2 * decay * run);
  return [(dx / d) * v, (dz / d) * v];
}
export function brandOn(atk, me, px, pz, placeOf, P = BASE_PROFILE) {
  const r = P.atk.brand.r, pk = markedOf(atk), self = markedMe(atk, me);
  let burst = false;
  const n = Math.max(pk.length, atk?.tg?.length ?? 0);
  for (let k = 0; k < n && !burst; k++) {
    if (pk[k] && pk[k] === me) continue;
    if (!pk[k] && self) continue;
    const p = markedAt(atk, k, me, null, placeOf);
    if (p && Math.hypot(px - p[0], pz - p[1]) <= r) burst = true;
  }
  return { self, burst };
}
export function tormentShare(atk, me, px, pz, placeOf, others, P = BASE_PROFILE) {
  const c = markedAt(atk, 0, me, [px, pz], placeOf);
  if (!c) return 0;
  const r = P.atk.torment.r;
  if (Math.hypot(px - c[0], pz - c[1]) > r) return 0;
  let k = 1;
  for (const o of others ?? NO_PK) if (o && Math.hypot(o[0] - c[0], o[1] - c[1]) <= r) k++;
  return k;
}
export function gazeHolds(bx, bz, px, pz, yaw) {
  if (!Number.isFinite(yaw) || !Number.isFinite(px) || !Number.isFinite(pz)) return false;
  const dx = bx - px, dz = bz - pz, d = Math.hypot(dx, dz);
  if (d > GAZE_RANGE_M) return false;
  if (d < 1e-6) return true;
  const off = Math.atan2(dx, dz) - yaw;
  return Math.abs(wrap(off)) <= (GAZE_HALF_DEG * Math.PI) / 180;
}
export function markedVerdict(atk, now) {
  const A = ATTACK_BY_ID[atk?.a];
  if (!A || !Number.isFinite(atk.at)) return 'miss';
  if (atk.at > now) return 'wait';
  return now > atk.at + Math.max(A.active, 1) + STRIKE_LATE_MS ? 'miss' : 'judge';
}
export const MARKED_SHAPES = Object.freeze(['tether', 'brand', 'torment', 'gaze']);
export const isMarkedBlow = (A) => !!A && MARKED_SHAPES.includes(A.shape);

export const blowOf = (atk, P = BASE_PROFILE) => {
  const A = ATTACK_BY_ID[atk?.a];
  if (!A) return null;
  const L = P.atk[A.key];
  return { pct: L.pct, base: L.base, el: L.el, name: L.name, saved: L.el != null && !isDagons(A) };
};

export const strikeDamage = (pct, maxHealth, base = 0) => Math.max(1, Math.round(pct * Math.max(1, maxHealth) + Math.max(0, base)));

export const savedShare = (dmg, savePct) => Math.trunc((dmg * Math.max(0, Math.min(100, savePct))) / 100);

/**
 * @param {{a: number, at: number}} atk
 * @param {number} phase
 * @param {number} now
 */
export function telegraphAt(atk, phase, now) {
  const A = ATTACK_BY_ID[atk?.a];
  if (!A || !Number.isFinite(atk.at)) return null;
  const w = windupOf(A, phase), span = Math.max(A.active, 1);
  const t = w > 0 ? Math.max(0, Math.min(1, (now - (atk.at - w)) / w)) : 1;
  return { t, landing: now >= atk.at && now < atk.at + span, over: now >= atk.at + span, key: A.key, since: now - atk.at };
}

/**
 * @param {{at: number, x: number, z: number}|null} atk
 * @param {number} k
 * @param {number} px
 * @param {number} pz
 * @param {number} now
 * @returns {'hit'|'miss'|'wait'}
 */
export function hostVerdict(atk, k, px, pz, now) {
  const B = HOST_BLOWS[k];
  if (!B || !atk || !Number.isFinite(atk.at)) return 'miss';
  if (!(now >= atk.at)) return 'wait';
  if (now > atk.at + Math.max(B.active, 1) + STRIKE_LATE_MS) return 'miss';
  return Number.isFinite(px) && Number.isFinite(pz) && Math.hypot(px - atk.x, pz - atk.z) <= B.r ? 'hit' : 'miss';
}
export function hostTelegraphAt(atk, k, now) {
  const B = HOST_BLOWS[k];
  if (!B || !atk || !Number.isFinite(atk.at)) return null;
  const span = Math.max(B.active, 1);
  return { t: Math.max(0, Math.min(1, (now - (atk.at - B.windup)) / B.windup)), landing: now >= atk.at && now < atk.at + span, over: now >= atk.at + span, since: now - atk.at, key: B.key };
}
