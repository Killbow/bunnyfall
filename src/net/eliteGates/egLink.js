// @ts-check
import { EG_ROLE, EG_FL, egWalkY } from './egBodies.js';

export const EG_FIGHT_EMPTY = Object.freeze({ h: 0, wk: 0, bodies: Object.freeze([]), blows: Object.freeze([]), zones: Object.freeze([]), tx: Object.freeze([]), mk: Object.freeze([]), pg: Object.freeze({}), gust: null, dark: 0, rail: 0, says: Object.freeze([]), fells: Object.freeze([]), gone: Object.freeze([]), phases: Object.freeze([]), told: Object.freeze([]) });
export const EG_STATE_EMPTY = Object.freeze({
  call: null, b: null, seed: 0, egv: 0, op: 0, wk: 0, h: 0, sg: 'wait', sa: 0, su: 0, cl: 0, ca: 0, hw: 0, dn: 0, tm: 0,
  co: Object.freeze([]), rd: 0, rh: 0, dg: 0, end: null,
  dc: Object.freeze([]), nx: Object.freeze([]), pr: '', wg: Object.freeze([]), td: '', sr: Object.freeze([]), geo: 0, ms: Object.freeze([]), ca2: '', mm: Object.freeze([]), rp: 0, sp: 0, as: Object.freeze([]),
  fight: EG_FIGHT_EMPTY, offer: null, tally: Object.freeze({}), asked: Object.freeze({}), got: Object.freeze([]), rises: Object.freeze([]), pings: Object.freeze([]), heals: Object.freeze([]), pz: null,
  falls: Object.freeze([]), redoubt: null, no: null, heardAt: 0,
  site: null,
  ds: Object.freeze([]), chart: null,
});
export const EG_FALLS_KEPT = 8;
export const EG_SAYS_KEPT = 12;
export const EG_GONE_KEPT = 48;
const stageOf = (w) => ({ h: w.h, sg: w.sg, sa: w.sa, su: w.su, cl: w.cl, ca: w.ca, hw: w.hw, dn: w.dn, tm: w.tm ?? 0 });
// Reads the body array that egBodyWire in egBodies.js writes, in that index order (i, role, k, pt, x, z, hp, ...).
export function egBodyOf(t, now, had = null, born = now, r = NaN) {
  const b = { i: t[0], role: t[1], k: t[2], pt: t[3], x: t[4], z: t[5], y: t[13] ?? 0, hp: t[6], max: t[7], fl: t[8], mv: t[11] > 0 ? { x: t[4], z: t[5], tx: t[9], tz: t[10], v: t[11], at: t[12], y: t[13] ?? 0, ty: t[14] ?? t[13] ?? 0 } : null, born: had ? had.born : born, yaw: Number.isFinite(t[18]) ? t[18] : had?.yaw ?? 0 };
  if (t[1] === EG_ROLE.obj) { b.st = t[15] ?? 0; b.stAt = t[16] ?? 0; }
  else if (t[1] === EG_ROLE.lord) { b.ph = t[15] ?? 0; b.sz = t[17] > 0 ? t[17] / 1000 : 1; if ((t[8] & EG_FL.fell) !== 0) b.fellAt = t[16] || had?.fellAt || now; }
  if (Number.isFinite(r)) b.r = r;
  if (had?.hurtAt != null) b.hurtAt = had.hurtAt;
  if (had?.mineAt != null) b.mineAt = had.mineAt;
  return b;
}
export function egBodyPlace(b, now) {
  const m = b?.mv;
  if (!m || !(m.v > 0)) return [b.x, b.z];
  const len = Math.hypot(m.tx - m.x, m.tz - m.z);
  if (len < 1e-6) return [m.tx, m.tz];
  const along = Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v);
  return [m.x + ((m.tx - m.x) / len) * along, m.z + ((m.tz - m.z) / len) * along];
}
export const egBodyHeight = (b, now) => (b?.mv ? egWalkY(b.mv, now) : b?.y ?? 0);
const keepLast = (list, item, n) => [...list, item].slice(-n);
function fellOf(b, now) {
  if (b.role !== EG_ROLE.lord) return b;
  if ((b.fl & EG_FL.fell) !== 0) b.fellAt ??= now;
  else delete b.fellAt;
  return b;
}

function foldFight(f, w, now) {
  switch (w.k) {
    case 'efs': {
      const same = f.h === w.h, had = same ? new Map(f.bodies.map((b) => [b.i, b])) : null;
      return { ...EG_FIGHT_EMPTY, h: w.h, wk: w.wk, bodies: w.b.map((t, j) => egBodyOf(t, now, had?.get(t[0]) ?? null, 0, w.r?.[j])), blows: w.bl, tx: w.tx, mk: w.mk, pg: w.pg, zones: w.zs ?? (same ? f.zones : []), says: same ? f.says : [], gone: same ? f.gone : [], fells: same ? f.fells : [], phases: same ? f.phases : [], told: same ? f.told ?? [] : [], gust: f.gust, dark: f.dark, rail: f.rail, bridges: (f.bridges ?? []).filter((q) => q.h === w.h) };
    }
    case 'ead': { const had = new Set(f.bodies.map((b) => b.i)); return { ...f, bodies: [...f.bodies, ...w.a.flatMap((t, j) => (had.has(t[0]) ? [] : [egBodyOf(t, now, null, now, w.r?.[j])]))] }; }
    case 'emv': {
      const by = new Map(w.m.map((t) => [t[0], t]));
      return { ...f, bodies: f.bodies.map((b) => { const t = by.get(b.i); return t ? { ...b, x: t[1], z: t[2], y: t[7] ?? b.y, yaw: Number.isFinite(t[9]) ? t[9] : b.yaw, mv: t[5] > 0 ? { x: t[1], z: t[2], tx: t[3], tz: t[4], v: t[5], at: t[6], y: t[7] ?? b.y, ty: t[8] ?? t[7] ?? b.y } : null } : b; }) };
    }
    case 'ehp': { const by = new Map(w.h.map((t) => [t[0], t[1]])); return { ...f, bodies: f.bodies.map((b) => (by.has(b.i) ? { ...b, hp: by.get(b.i), hurtAt: by.get(b.i) < b.hp ? now : b.hurtAt } : b)) }; }
    case 'edie': {
      const gone = f.bodies.filter((b) => w.is.includes(b.i)).map((b) => ({ ...b, goneAt: w.at, w: w.w, n: w.n }));
      return { ...f, bodies: f.bodies.filter((b) => !w.is.includes(b.i)), gone: [...f.gone, ...gone].slice(-EG_GONE_KEPT), tx: f.tx.filter((t) => !w.is.includes(t[0]) && !w.is.includes(t[1])) };
    }
    case 'efl': return { ...f, bodies: f.bodies.map((b) => (b.i === w.i ? fellOf({ ...b, fl: w.fl }, now) : b)) };
    case 'eb': return { ...f, blows: [...f.blows.filter((b) => b.i !== w.i && now <= b.at + Math.max(1, b.sp) + 1500), { ...w, heard: now }].slice(-40), told: (f.told ?? []).filter((b) => b.i !== w.i) };
    case 'tell': return { ...f, told: [...(f.told ?? []).filter((b) => b.i !== w.i && now <= b.at + 1500), { ...w, heard: now }].slice(-16) };
    case 'untell': return { ...f, told: (f.told ?? []).filter((b) => b.i !== w.i) };
    case 'ecut': return { ...f, blows: f.blows.map((b) => (b.i === w.i ? { ...b, cut: Number.isFinite(w.at) ? Math.min(now, w.at) : now } : b)) };
    case 'etx': return { ...f, tx: w.t };
    case 'emk': return { ...f, mk: w.m };
    case 'eph': return { ...f, bodies: f.bodies.map((b) => (b.i === w.i ? { ...b, ph: w.ph } : b)), phases: w.ph > 1 ? keepLast(f.phases, { i: w.i, ph: w.ph, at: now }, 6) : f.phases };
    case 'efell': return { ...f, bodies: f.bodies.map((b) => (b.i === w.i ? { ...b, fellAt: w.at, hp: 0 } : b)), fells: keepLast(f.fells, { i: w.i, at: w.at, n: w.n }, 6) };
    case 'eob': return { ...f, bodies: f.bodies.map((b) => (b.i === w.i ? { ...b, st: w.st, stAt: w.at } : b)) };
    case 'ez': return { ...f, zones: [...f.zones.filter((z) => z.i !== w.i && z.until > now - 2000), w].slice(-32) };
    case 'esay': return { ...f, says: keepLast(f.says, { ...w, at: now }, EG_SAYS_KEPT) };
    case 'egust': return { ...f, gust: w };
    case 'edark': return { ...f, dark: w.until };
    case 'erail': return { ...f, rail: w.until };
    case 'ebridge': return { ...f, bridges: [...(f.bridges ?? []).filter((q) => q.h === w.h && q.until > now - 1000), { h: w.h, g: w.g, at: w.at, until: w.until, s: w.s, n: w.n }].slice(-8) };
    default: return f;
  }
}
const FIGHT_WORDS = new Set(['efs', 'ead', 'emv', 'ehp', 'edie', 'efl', 'eb', 'ecut', 'etx', 'emk', 'eph', 'efell', 'eob', 'ez', 'esay', 'egust', 'edark', 'erail', 'tell', 'untell', 'ebridge']);

/**
 * @param {any} s
 * @param {any} w
 * @param {number} now
 */
export function foldEg(s, w, now) {
  if (!w) return s;
  if (FIGHT_WORDS.has(w.k)) {
    if (w.k !== 'efs' && w.k !== 'esay' && s.fight.h && s.fight.h !== s.h) return { ...s, fight: foldFight(EG_FIGHT_EMPTY, w, now), heardAt: now };
    return { ...s, fight: foldFight(s.fight, w, now), heardAt: now };
  }
  switch (w.k) {
    case 'call': return s.b === w.b || egLiveHeld(s) ? { ...s, call: w, heardAt: now } : { ...EG_STATE_EMPTY, call: w, b: w.b, seed: w.seed, op: w.op, rh: w.rh, heardAt: now };
    case 'st': {
      const same = s.b === w.b;
      return { ...(same ? s : EG_STATE_EMPTY), call: same ? s.call : null, b: w.b, seed: w.seed, egv: w.egv, op: w.op, wk: w.wk, ...stageOf(w), co: w.co, rd: w.rd, rh: w.rh, dg: w.dg, end: w.end,
        dc: w.dc, nx: w.nx ?? [], pr: w.pr, wg: w.wg, td: w.td, sr: w.sr, geo: w.geo, ms: w.ms, ca2: w.ca2, mm: w.mm, rp: w.rp, sp: w.sp, as: w.as,
        site: w.site ?? (same ? s.site : null),
        ds: w.ds ?? [],
        fight: same && s.fight.h === w.h ? s.fight : EG_FIGHT_EMPTY, heardAt: now };
    }
    case 'sg': return { ...s, ...stageOf(w), ...(w.h !== s.h ? { dg: 0 } : {}), fight: w.h === s.fight.h ? s.fight : EG_FIGHT_EMPTY, offer: w.sg === 'rest' ? s.offer : null, heardAt: now };
    case 'co': return { ...s, co: w.co, heardAt: now };
    case 'fall': return { ...s, falls: keepLast(s.falls, { s: w.s, n: w.n, at: w.at, fin: w.fin }, EG_FALLS_KEPT), heardAt: now };
    case 'rd': return { ...s, rd: w.w, redoubt: { w: w.w, h: w.h, at: w.at, cl: w.cl, g: w.g, v: w.v, cov: w.cov }, chart: w.dm ? { at: w.at, h: w.h, dm: w.dm } : s.chart, heardAt: now };
    case 'end': return { ...s, end: w.why, sg: 'end', offer: null, as: [], ds: w.ds?.length ? w.ds : s.ds, chart: w.dm ? { at: w.at, h: s.h, dm: w.dm } : s.chart, heardAt: now };
    case 'no': return { ...s, no: w.m, heardAt: now };
    case 'offer': return { ...s, offer: w.v.length && w.n > 0 ? { v: w.v, n: w.n, at: now } : null, heardAt: now };
    case 'ask': return { ...s, as: [...s.as.filter((a) => a[0] !== w.q), [w.q, w.o, w.until]], heardAt: now };
    case 'asked': return { ...s, as: s.as.filter((a) => a[0] !== w.q), asked: { ...s.asked, [w.q]: w.r }, heardAt: now };
    case 'tally': return { ...s, tally: { ...s.tally, [w.q]: w.v }, heardAt: now };
    case 'egot': return { ...s, got: keepLast(s.got, { w: w.w, at: now }, 8), heardAt: now };
    case 'run': return { ...s, ms: [...s.ms.filter((r) => r[0] !== w.r[0]), w.r], heardAt: now };
    case 'rise': return { ...s, rises: keepLast(s.rises, { ...w, at: now }, 4), heardAt: now };
    case 'eping': return { ...s, pings: keepLast(s.pings.filter((p) => now - p.at < 6000), { ...w, at: now }, 16), heardAt: now };
    case 'eheal': return { ...s, heals: keepLast(s.heals, { p: w.p, why: w.why, at: now }, 6), heardAt: now };
    case 'pz': return { ...s, pz: { ...w, at: now }, fight: { ...s.fight, pg: { ...s.fight.pg, st: w.st, f: w.f, lit: w.lit } }, heardAt: now };
    case 'rcpt': return s;
    default: return s;
  }
}
export const egLiveHeld = (s) => !!s?.b && (s.co?.length ?? 0) > 0 && !s.end;
export const egCountAt = (s, now) => (s.ca > 0 ? Math.max(0, s.cl - Math.max(0, now - s.ca)) : s.cl);
export function egMemberOf(s, sub) {
  const t = s.co.find((c) => c[0] === sub);
  return t ? { sub: t[0], name: t[1], n: t[2], alive: t[3] === 1, home: t[4] === 1, in: t[5] === 1, wit: t[6] === 1, forsaken: t[7] === 1, falls: t[8] ?? 0, recall: t[9] === 1, here: t[10] === 1 } : null;
}
export function egRunOfMember(s, sub) {
  const r = s.ms.find((x) => x[0] === sub);
  return r ? { rel: r[1], lumen: r[2], shards: r[3], tonics: r[4], cant: r[5], vs: r[6], mast: r[7], rw: Array.isArray(r[8]) ? r[8] : [] } : { rel: 0, lumen: 0, shards: 0, tonics: 0, cant: [], vs: [], mast: -1, rw: [] };
}
export const egLivingCount = (s) => s.co.filter((c) => c[3] === 1 && c[4] === 0 && c[5] === 1).length;
export function egGatherOf(s) {
  const waits = s.wk > 0 ? s.co.filter((c) => c[3] === 1 && c[4] === 0 && c[5] === 1) : s.co.filter((c) => c[3] === 1 && c[4] === 0);
  return { here: waits.filter((c) => c[10] === 1).length, n: waits.length };
}

/** @param {{ now: () => number, say?: (text: string) => void, onReceipt?: (r: string) => void, onRefused?: (word: string) => (boolean|void) }} deps */
export function createEgLink({ now, say = () => {}, onReceipt = () => {}, onRefused = () => {} }) {
  let s = EG_STATE_EMPTY;
  return {
    word(w) {
      if (!w) return;
      if (w.k === 'rcpt') { onReceipt(w.r); return; }
      s = foldEg(s, w, now());
      if (w.k === 'no' && !onRefused(w.m)) say(w.m.charAt(0).toUpperCase() + w.m.slice(1) + '.');
    },
    state: () => /** @type {any} */ (s),
    now,
    clear() { s = s.call ? { ...EG_STATE_EMPTY, call: s.call, b: s.call.b, seed: s.call.seed, op: s.call.op, rh: s.call.rh } : EG_STATE_EMPTY; },
    forget() { s = EG_STATE_EMPTY; },
  };
}
