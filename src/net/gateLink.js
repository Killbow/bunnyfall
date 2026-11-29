// @ts-check
import { readReceipt } from './gateReceipt.js';
import { gateRoomKey } from './gateLaw.js';
import { t } from '../ui/textManager.js';
import { ATTACKS, nearestCourt, COURTS, WALKS, WALKWAY, hostAt, planOf, SUNDER_PAIR_MS, HALF } from './gateBrain.js';

/**
 * @typedef {{day: number|null, boss: string|null, phase: number, hp: number, max: number, x: number, z: number, yaw: number, move: any, atk: any, shieldUntil: number, wrathAt: number|null, fighters: number, fell: any, wrath: number|null, heardAt: number, md: ReadonlyArray<string>|null, fed: {ns: ReadonlyArray<string>, at: number}|null, xa: ReadonlyArray<number|null>, cx: {i: number, m: number, c: number[][], broke: ReadonlyArray<{c: number, n: string, at: number}>}|null, stunUntil: number, stunAt: number, rk: number, lg: GateHost|null, openUntil?: number, pt?: ReadonlyArray<string>|null, vg?: number[]|null, vgw?: {e: number, s: number, w: number, at: number}|null, sd?: GateSunder|null, tithe?: {c: number, at: number}|null, cp?: GateCaptive|null}} GateState
 * @typedef {{at: number, n: number, f: number, w: number, s: number}} GateCaptive
 * @typedef {{two: boolean, m: number, h: number[], kn: number[], lo: number[], rj: number, fl: {x: number, z: number, yaw: number, move: any, atk: any, sh: number, ct: number, su: number, sa: number}}} GateSunder
 * @typedef {{ads: ReadonlyArray<{i: number, k: number, h: number, m: number, x: number, z: number, mv: any, atk: {at: number, x: number, z: number}|null, rose: number, yaw: number}>, gone: ReadonlyArray<{i: number, k: number, x: number, z: number, w: number, n: string|null, at: number}>, ward?: {n: number, at: number, is?: ReadonlyArray<number>}}} GateHost
 */
/** @type {Readonly<GateState>} */
export const GATE_STATE_EMPTY = Object.freeze({
  day: null, boss: null, phase: 1, hp: 0, max: 0, x: 0, z: 0, yaw: 0, move: null, atk: null, shieldUntil: 0,
  wrathAt: null, fighters: 0, fell: null, wrath: null, heardAt: 0, md: null, fed: null,
  xa: Object.freeze([]), cx: null, stunUntil: 0, stunAt: 0, rk: 0, lg: null, openUntil: 0, pt: null, vg: null, vgw: null, sd: null, tithe: null, cp: null,
});

export const captiveOfState = (c) => (Array.isArray(c) && c.length === 5 ? { at: c[0], n: c[1], f: c[2], w: c[3], s: c[4] } : null);

export const HOST_GONE_KEPT = 16;
const facingIn = (x, z) => { const c = COURTS[nearestCourt(x, z)]; return Math.atan2(c[0] - x, c[1] - z); };
function hostOfState(lg, prev) {
  if (!lg) return null;
  const ads = lg.map((t) => {
    const had = prev?.ads.find((a) => a.i === t[0]);
    const mv = t[8] > 0 ? { x: t[4], z: t[5], tx: t[6], tz: t[7], v: t[8], at: t[9] } : null;
    return { i: t[0], k: t[1], h: t[2], m: t[3], x: t[4], z: t[5], mv, atk: t[10] ? { at: t[10], x: t[11], z: t[12] } : null,
      rose: had ? had.rose : -Infinity, yaw: mv ? Math.atan2(mv.tx - mv.x, mv.tz - mv.z) : had ? had.yaw : facingIn(t[4], t[5]) };
  });
  const ward = prev?.ward && ads.some((a) => a.k === 2 && prev.ward.is?.includes(a.i)) ? prev.ward : null;
  return { ads, gone: prev?.gone ?? [], ...(ward ? { ward } : {}) };
}
function foldHost(s, g, now) {
  const H = s.lg ?? { ads: [], gone: [] };
  switch (g.k) {
    case 'ad': return { ...s, lg: { ...H, ads: [...H.ads.filter((a) => !g.a.some((q) => q[0] === a.i)), ...g.a.map(([i, x, z]) => ({ i, k: g.w, h: g.m, m: g.m, x, z, mv: null, atk: null, rose: g.at, yaw: facingIn(x, z) }))],
      ...(g.w === 2 ? { ward: { n: g.a.length, at: g.at, is: g.a.map((q) => q[0]) } } : {}) }, heardAt: now };
    case 'amv': {
      const by = new Map(g.m.map((t) => [t[0], t]));
      return { ...s, lg: { ...H, ads: H.ads.map((a) => {
        const t = by.get(a.i);
        if (!t) return a;
        const mv = t[5] > 0 ? { x: t[1], z: t[2], tx: t[3], tz: t[4], v: t[5], at: t[6] } : null;
        return { ...a, x: t[1], z: t[2], mv, yaw: mv ? Math.atan2(mv.tx - mv.x, mv.tz - mv.z) : a.yaw };
      }) }, heardAt: now };
    }
    case 'aatk': {
      const by = new Map(g.a.map((t) => [t[0], t]));
      return { ...s, lg: { ...H, ads: H.ads.map((a) => { const t = by.get(a.i); return t ? { ...a, atk: { at: t[1], x: t[2], z: t[3] } } : a; }) }, heardAt: now };
    }
    case 'ah': {
      const by = new Map(g.h.map((t) => [t[0], t[1]]));
      return { ...s, lg: { ...H, ads: H.ads.map((a) => (by.has(a.i) ? { ...a, h: by.get(a.i) } : a)) }, heardAt: now };
    }
    case 'adie': {
      const out = [], ads = [];
      for (const a of H.ads) {
        if (!g.is.includes(a.i)) { ads.push(a); continue; }
        const [x, z] = hostAt(a, g.at);
        out.push({ i: a.i, k: a.k, x, z, w: g.w, n: g.n ?? null, at: g.at });
      }
      const gone = [...H.gone, ...out].slice(-HOST_GONE_KEPT);
      return { ...s, lg: { ...H, ads, gone }, ...(g.h != null ? { hp: g.h, max: g.m } : {}), heardAt: now };
    }
    default: return s;
  }
}

const flameStill = (s) => (s.sd ? { sd: { ...s.sd, fl: { ...s.sd.fl, atk: null, move: null } } } : {});
const sunderOfState = (d) => (d ? {
  two: d.two === 1, m: d.m, h: [...d.h], kn: [...d.kn], lo: [...d.lo], rj: d.rj,
  fl: { x: d.fl.x, z: d.fl.z, yaw: d.fl.yw, move: d.fl.mv, atk: d.fl.atk, sh: d.fl.sh, ct: d.fl.ct, su: d.fl.su, sa: d.kn[HALF.flame] || 0 },
} : null);
function foldSunder(s, g, now, place) {
  const S = s.sd;
  if (!S) return s;
  const F = S.fl;
  switch (g.k) {
    case 'mv': return { ...s, sd: { ...S, fl: { ...F, atk: null, move: { x: g.x, z: g.z, tx: g.tx, tz: g.tz, v: g.v, at: g.at }, x: g.x, z: g.z, yaw: g.v > 0 ? Math.atan2(g.tx - g.x, g.tz - g.z) : F.yaw } }, heardAt: now };
    case 'atk': return { ...s, sd: { ...S, fl: { ...F, atk: { i: g.i, a: g.a, at: g.at, x: g.x, z: g.z, yw: g.yw, tg: g.tg, ...(g.pk ? { pk: g.pk } : {}) }, move: null, x: g.x, z: g.z, yaw: g.yw } }, heardAt: now, ...crossLaid(s, g) };
    case 'ph': return { ...s, sd: { ...S, fl: { ...F, sh: g.until } }, heardAt: now };
    case 'sdh': return { ...s, sd: { ...S, h: [...g.h], m: g.m }, heardAt: now };
    case 'kn': {
      const kn = [...S.kn], h = [...S.h], lo = [...S.lo];
      kn[g.b] = g.at; h[g.b] = 0; lo[g.b] = 0;
      if (g.b === HALF.flame) { const [x, z] = bossAt(F, g.at); return { ...s, sd: { ...S, kn, h, lo, fl: { ...F, atk: null, move: null, x, z, su: g.at + SUNDER_PAIR_MS, sa: g.at } }, heardAt: now }; }
      const [x, z] = place(s, g.at);
      return { ...s, sd: { ...S, kn, h, lo }, atk: null, move: null, x, z, stunUntil: g.at + SUNDER_PAIR_MS, stunAt: g.at, heardAt: now };
    }
    case 'kr': {
      const kn = [...S.kn], h = [...S.h];
      kn[g.b] = 0; h[g.b] = g.h;
      return g.b === HALF.flame ? { ...s, sd: { ...S, kn, h, fl: { ...F, su: 0 } }, heardAt: now } : { ...s, sd: { ...S, kn, h }, stunUntil: 0, heardAt: now };
    }
    case 'rj': return { ...s, sd: { ...S, rj: g.at, kn: [0, 0], h: [0, 0], lo: [0, 0], fl: { ...F, su: 0 } }, stunUntil: 0, heardAt: now };
    default: return s;
  }
}

/**
 * @param {Readonly<GateState>} s
 * @param {any} g
 * @param {number} now
 * @param {(s: Readonly<GateState>, now: number) => number[]} [place]
 * @returns {Readonly<GateState>}
 */
export function foldGate(s, g, now, place = bossAt) {
  if (!g) return s;
  if (g.k === 'st') {
    const same = s.day === g.d;
    const cx = g.cx ? { i: g.cx.i, m: g.cx.m, c: g.cx.c.map((q) => [q[0], q[1], q[2]]), broke: same && s.cx?.i === g.cx.i ? s.cx.broke : [] } : null;
    return {
      day: g.d, boss: g.b, phase: g.ph, hp: g.h, max: g.m, x: g.x, z: g.z, yaw: g.yw, move: g.mv, atk: g.atk, shieldUntil: g.sh, wrathAt: g.wr, fighters: g.n, fell: g.fell, wrath: g.wrath, heardAt: now, md: g.md ?? null, vg: g.vg ?? null, vgw: same ? s.vgw ?? null : null, fed: same ? s.fed ?? null : null,
      xa: g.xa ?? [], cx, stunUntil: g.su ?? 0, stunAt: same && s.stunUntil === (g.su ?? 0) ? s.stunAt : (g.su ? now : 0), rk: g.rk ?? 0,
      lg: hostOfState(g.lg, same ? s.lg : null),
      openUntil: g.op ?? 0,
      pt: g.pt ?? null,
      sd: sunderOfState(g.sd),
      tithe: same ? s.tithe ?? null : null,
      cp: captiveOfState(g.cp),
      ...(g.sd?.kn?.[HALF.blade] ? { stunAt: g.sd.kn[HALF.blade] } : {}),
    };
  }
  if (s.day === null) return s;
  if (g.b === HALF.flame || g.k === 'sdh' || g.k === 'kn' || g.k === 'kr' || g.k === 'rj') return foldSunder(s, g, now, place);
  switch (g.k) {
    case 'mv': return { ...s, atk: null, move: { x: g.x, z: g.z, tx: g.tx, tz: g.tz, v: g.v, at: g.at }, x: g.x, z: g.z, yaw: g.v > 0 ? Math.atan2(g.tx - g.x, g.tz - g.z) : s.yaw, heardAt: now, cx: null };
    case 'atk': return { ...s, atk: { i: g.i, a: g.a, at: g.at, x: g.x, z: g.z, yw: g.yw, tg: g.tg, ...(g.pk ? { pk: g.pk } : {}) }, move: null, x: g.x, z: g.z, yaw: g.yw, heardAt: now, cx: s.cx && s.cx.i === g.i ? s.cx : null, ...(g.a === ATTACKS.wrath.id ? { stunUntil: 0, ...flameStill(s) } : {}), ...crossLaid(s, g) };
    case 'hp': return { ...s, hp: g.h, max: g.m, heardAt: now };
    case 'ph': return { ...s, phase: g.n, shieldUntil: g.until, heardAt: now };
    case 'wrath': return { ...s, wrath: g.at, atk: null, heardAt: now, lg: s.lg ? { ...s.lg, ads: [] } : null, ...flameStill(s) };
    case 'fed': return { ...s, hp: g.h, max: g.m, fed: { ns: g.ns, at: g.at }, heardAt: now };
    case 'cx': return { ...s, cx: { i: g.i, m: g.m, c: g.c.map((q) => [q[0], q[1], g.m]), broke: [] }, heardAt: now };
    case 'cxh': return s.cx && s.cx.i === g.i ? { ...s, cx: { ...s.cx, c: s.cx.c.map((q, k) => [q[0], q[1], Number.isFinite(g.h[k]) ? g.h[k] : q[2]]) }, heardAt: now } : s;
    case 'cxb': return s.cx && s.cx.i === g.i && s.cx.c[g.c] ? { ...s, cx: { ...s.cx, c: s.cx.c.map((q, k) => (k === g.c ? [q[0], q[1], 0] : q)), broke: [...s.cx.broke, { c: g.c, n: g.n, at: g.at }] }, heardAt: now } : s;
    case 'vgw': {
      let xa = s.xa;
      if (g.x !== undefined) { const w = [...(s.xa ?? [])]; while (w.length < g.x) w.push(null); if (!Number.isFinite(w[g.x])) w[g.x] = g.at; xa = w; }
      return { ...s, vg: [g.s + (g.e === 1 || g.e === 3 ? 1 : 0), g.e === 1 || g.e === 3 ? 0 : g.w], xa, vgw: { e: g.e, s: g.s, w: g.w, at: g.at }, heardAt: now };
    }
    case 'tithe': return { ...s, tithe: { c: g.c, at: g.at }, heardAt: now };
    case 'cpf': return s.cp ? { ...s, cp: { ...s.cp, f: s.cp.f || g.at }, heardAt: now } : s;
    case 'cpw': return s.cp ? { ...s, cp: { ...s.cp, w: g.i }, heardAt: now } : s;
    case 'stun': return { ...s, stunUntil: g.until, stunAt: g.at, atk: null, move: null, cx: s.cx ? { ...s.cx, c: s.cx.c.map((q) => [q[0], q[1], 0]) } : null, heardAt: now };
    case 'ad': case 'amv': case 'aatk': case 'ah': case 'adie': return foldHost(s, g, now);
    case 'fell': {
      if (g.d !== undefined && g.d !== s.day) return s;
      if (s.fell) return g.dm && !s.fell.dm ? { ...s, fell: { ...s.fell, dm: g.dm }, heardAt: now } : { ...s, heardAt: now };
      const [x, z] = place(s, g.at);
      return { ...s, fell: { at: g.at, top: g.top, n: g.n, ...(g.dm ? { dm: g.dm } : {}) }, x, z, hp: 0, atk: null, move: null, heardAt: now, lg: s.lg ? { ...s.lg, ads: [] } : null };
    }
    default: return s;
  }
}

export function crossLaid(s, g) {
  if (g.a !== ATTACKS.cross.id || !g.tg?.[0]) return {};
  const to = nearestCourt(g.tg[0][0], g.tg[0][1]), from = nearestCourt(g.x, g.z), at = g.at - ATTACKS.cross.windup;
  const own = planOf(s).walks.find((i) => i >= WALKWAY.rift && WALKS[i].a === from && WALKS[i].b === to);
  if (own != null) {
    if (Number.isFinite(s.xa?.[own])) return {};
    const xa = [...(s.xa ?? [])];
    xa[own] = at;
    return { xa };
  }
  const k = to - 1;
  if (!(k >= 0) || k > WALKWAY.third || Number.isFinite(s.xa?.[k])) return {};
  const xa = [...(s.xa ?? [])];
  for (let j = 0; j <= k; j++) if (!Number.isFinite(xa[j])) xa[j] = g.at - ATTACKS.cross.windup;
  return { xa };
}

/**
 * @param {Readonly<GateState>} s
 * @param {number} now
 */
export function bossAt(s, now) {
  const m = s.move;
  if (!m || !(m.v > 0)) return [s.x, s.z];
  const len = Math.hypot(m.tx - m.x, m.tz - m.z);
  if (len < 1e-6) return [m.tx, m.tz];
  const along = Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v);
  return [m.x + ((m.tx - m.x) / len) * along, m.z + ((m.tz - m.z) / len) * along];
}

export const courtWatchText = () => t('net.gate.courtWatch', 'The Burning Court is full. You watch from its edge until a place opens.');
const WATCHED_NO = Object.freeze({ 'the court is full': true });

export const GATE_NO_TEXT = Object.freeze({
  'the gate is closed': 'The gate is closed.',
  'the gate is sealed': 'The gate has sealed.',
  'the gate is closing': 'The Warden has fallen. The gate is closing.',
  'the court is full': 'The Burning Court is full.',
});

export const GATE_OUTDATED_TEXT = 'Your game is older than this gate. Save, then reload or update the app to enter.';
export const gateRefusalText = (word) => (word === 'the gate is closed' ? GATE_OUTDATED_TEXT : GATE_NO_TEXT[word] ?? word);

/** @param {{now: () => number, say?: (text: string) => void, onFell?: (day: number, fell: {at: number, top: string[], n: number, c?: number, cs?: number}) => void, onReceipt?: (receipt: string) => void, onRefused?: (why: string) => void, place?: (s: Readonly<GateState>, now: number) => number[], watches?: () => boolean}} deps */
export function createGateLink({ now, say = () => {}, onFell = () => {}, onReceipt = () => {}, onRefused = () => {}, place = bossAt, watches = () => true }) {
  /** @type {Readonly<GateState>} */
  let state = GATE_STATE_EMPTY;
  const falls = new Map();
  const receipts = new Map();
  const courts = new Map();
  const courtFalls = new Set();
  let watching = false;
  return {
    word(g) {
      if (!g) return;
      if (g.k === 'no' && WATCHED_NO[g.m] === true && watches()) { if (!watching) say(courtWatchText()); watching = true; return; }
      if (g.k === 'no') { say(gateRefusalText(g.m)); onRefused(g.m); return; }
      if (g.k === 'st' && g.me === 1) watching = false;
      if (g.k === 'rcpt') { const c = readReceipt(g.r); if (c) { receipts.set(c.d, g.r); onReceipt(g.r); } return; }
      if (g.k === 'go') { courts.set(g.d, g.c); state = GATE_STATE_EMPTY; watching = false; return; }
      if (g.k === 'cf') { const k = `${g.d}.${g.c}`; if (!courtFalls.has(k)) { courtFalls.add(k); onFell(g.d, { at: g.at, top: g.top, n: g.n, c: g.c, cs: g.cs ?? 0 }); } return; }
      if (g.k === 'fell' && g.d !== undefined) {
        const day = g.d;
        if (Number.isSafeInteger(day) && !falls.has(day)) { const f = { at: g.at, top: g.top, n: g.n }; falls.set(day, f); if (![...courtFalls].some((k) => k.startsWith(`${day}.`))) onFell(day, f); }
        return;
      }
      state = foldGate(state, g, now(), place);
    },
    state: () => state,
    fellAt: (day) => falls.get(day)?.at ?? null,
    room: (day) => gateRoomKey(day, courts.get(day) ?? 0),
    withCourt: (gate) => ({ ...gate, c: courts.get(gate.day) ?? 0 }),
    seatFor: (gate) => { if (Number.isSafeInteger(gate?.c) && gate.c > 0) courts.set(gate.day, gate.c); return gate; },
    receipt: (day) => receipts.get(day) ?? null,
    watching: () => watching,
    leave() { state = GATE_STATE_EMPTY; watching = false; courts.clear(); },
  };
}
