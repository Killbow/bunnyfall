// @ts-check
// Pure wild-zone law: the relay reads and writes storage, and this file holds the rules for remains and halls.
// The room's object alone decides who gets each record: the first take wins it, and no client holds one.
import { WILD_ITEMS_MAX, WILD_REMAINS_ITEMS_MAX, WILD_REMAINS_MS, WILD_ROOM_REMAINS_MAX, sanitizeName, WDUN_DAY_MS, WDUN_LOCK_MS, WDUN_RESET_MS, WDUN_STALE_MS, SEA_FLEET_PERIOD_MS, SEA_FLEET_OFFSET_MS, SEA_FLEET_SAIL_MS, SEA_FLEET_LATE_MS } from './wire.js';

export const WILD_REMAINS_BYTES_MAX = 100 * 1024;
export const WILD_REMAINS_PREFIX = 'wild:';
export const wildRemainsKey = (r) => `${WILD_REMAINS_PREFIX}${r}`;

export function newRemains({ r, os = null, oid = null, nm = '', p, now, gi = null, wh = null, wn = 0, wk = null, wi = -1, we = false }) {
  return { r, gi: typeof gi === 'string' && gi ? gi : null, os: typeof os === 'string' && os ? os : null, oid: typeof oid === 'string' && oid ? oid : null, nm: sanitizeName(nm ?? ''), p: [p[0], p[1], p[2]], at: now, lastAt: now, open: true, items: [],
    wh: typeof wh === 'string' ? wh : null, wn: Number.isSafeInteger(wn) ? wn : 0, wk: typeof wk === 'string' && wk ? wk : null, wi: Number.isSafeInteger(wi) ? wi : -1, we: we === true && typeof wk === 'string' && !!wk, wc: null, ok: false };
}
// Equals REALM_TRADE_RECORD_MAX in realmTradeLaw.js so a chunk and its order fit WILD_DATA_MAX in wire.js.
export const WILD_RECORD_BYTES_MAX = 4096;
export const WILD_TOMB_MIN_MS = 3 * 60_000;
export const WILD_STALL_MS = 10_000;
// Keeps the same records foldFall would, so every honest deposit digests to the account service's order.
export function remainsFit(items) {
  const out = [];
  let bytes = 2;
  for (const it of Array.isArray(items) ? items : []) {
    if (out.length >= WILD_REMAINS_ITEMS_MAX) break;
    const size = JSON.stringify(it).length + 1;
    if (bytes + size > WILD_REMAINS_BYTES_MAX) break;
    bytes += size;
    out.push(it);
  }
  return out;
}
export const recordFits = (it) => JSON.stringify(it).length <= WILD_RECORD_BYTES_MAX;

export const remainsLive = (rec, now) => !!rec && now - rec.at < WILD_REMAINS_MS;
export const remainsEmpty = (rec) => !rec.open && rec.items.every((it) => it == null);
// A spent remains stays as a tombstone, so the account service's order for it never lays records twice.
export const remainsSpent = (rec) => !!rec?.ok && remainsEmpty(rec);
export function remainsTakeover(rec, oid, now) {
  if (!rec || rec.ok || rec.oid === oid || now - (rec.lastAt ?? rec.at) < WILD_STALL_MS) return false;
  rec.oid = oid; rec.items = []; rec.open = true; rec.lastAt = now;
  return true;
}
export const remainsTtl = (rec, now) => Math.max(0, Math.min(WILD_REMAINS_MS, rec.at + WILD_REMAINS_MS - now));

export function foldFall(rec, { oid, items, last }, now = null) {
  if (!rec || !rec.open || rec.oid !== oid) return null;
  if (Number.isFinite(now)) rec.lastAt = now;
  const off = rec.items.length;
  let bytes = JSON.stringify(rec.items).length;
  const kept = [];
  for (const it of items) {
    if (rec.items.length >= WILD_REMAINS_ITEMS_MAX) break;
    const size = JSON.stringify(it).length + 1;
    if (bytes + size > WILD_REMAINS_BYTES_MAX) break;
    bytes += size;
    rec.items.push(it);
    kept.push(it);
  }
  if (last === 1) rec.open = false;
  return { off, items: kept };
}

export const remainsNamedFor = (rec, i) => (rec?.wk && i === rec.wi ? rec.wk : null);

// Answers 'mint' for the killer's first ask and 'again' for later ones, so one collect is never signed twice.
export function collectAsk(rec, i, sub) {
  if (!rec?.ok || !rec.we) return null;
  const named = remainsNamedFor(rec, i);
  if (!named || sub !== named) return null;
  if (typeof rec.wc === 'string' && rec.wc) return 'again';
  return rec.items?.[i] ? 'mint' : null;
}

export function takeFrom(rec, i, n, sub = null) {
  // Nothing is takeable until the account service's order has vouched for the records (ok).
  if (!rec?.ok) return null;
  const named = remainsNamedFor(rec, i);
  if (named && sub !== named) return null;
  const it = rec?.items?.[i];
  if (!it) return null;
  const stack = Number.isInteger(it.stackCount) && it.stackCount > 1 ? it.stackCount : 1;
  if (n >= stack) { rec.items[i] = null; return { it, n: stack }; }
  it.stackCount = stack - n;
  return { it: { ...it, stackCount: n }, n };
}

export function remainsWords(rec, now) {
  if (!rec?.ok || !remainsLive(rec, now) || remainsEmpty(rec)) return [];
  const head = { t: 'wild', k: 'ri', r: rec.r, p: rec.p, nm: rec.nm, os: rec.os, oid: rec.oid, ttl: remainsTtl(rec, now), ...(rec.wk ? { wk: rec.wk, wi: rec.wi } : {}) };
  const out = [];
  const total = rec.items.length;
  if (!total) return [{ ...head, off: 0, items: [], end: rec.open ? 0 : 1 }];
  for (let off = 0; off < total; off += WILD_ITEMS_MAX) {
    const items = rec.items.slice(off, off + WILD_ITEMS_MAX);
    out.push({ ...head, off, items, end: !rec.open && off + WILD_ITEMS_MAX >= total ? 1 : 0 });
  }
  return out;
}

export function remainsEvict(map, now = Infinity) {
  if (map.size < WILD_ROOM_REMAINS_MAX) return null;
  let old = null;
  for (const rec of map.values()) {
    if (remainsSpent(rec) && now - rec.at < WILD_TOMB_MIN_MS) continue;
    if (!old || rec.at < old.at) old = rec;
  }
  return old?.r ?? '';
}

// The stored shape: keep in step with newRemains.
export function remainsOf(v) {
  if (!v || typeof v !== 'object' || typeof v.r !== 'string' || !Array.isArray(v.items) || !Array.isArray(v.p) || v.p.length !== 3 || !Number.isFinite(v.at)) return null;
  return { r: v.r, gi: typeof v.gi === 'string' && v.gi ? v.gi : null, os: typeof v.os === 'string' ? v.os : null, oid: typeof v.oid === 'string' ? v.oid : null, nm: typeof v.nm === 'string' ? v.nm : '', p: [Number(v.p[0]) || 0, Number(v.p[1]) || 0, Number(v.p[2]) || 0], at: v.at, lastAt: Number.isFinite(v.lastAt) ? v.lastAt : v.at, open: v.open === true, items: v.items.map((it) => (it && typeof it === 'object' ? it : null)),
    wh: typeof v.wh === 'string' ? v.wh : null, wn: Number.isSafeInteger(v.wn) ? v.wn : 0, wk: typeof v.wk === 'string' ? v.wk : null, wi: Number.isSafeInteger(v.wi) ? v.wi : -1, ok: v.ok === true,
    we: v.we === true, wc: typeof v.wc === 'string' && v.wc ? v.wc : null };
}

// Hub storage record under WDUN_KEY: locks, inside, empty, crows, piles, eps, giants, and fleets.
export const WDUN_KEY = 'wdun';
export const WDUN_ACCTS_MAX = 20000;
export const wdunDay = (now) => Math.floor(now / WDUN_DAY_MS);
export const wdunEmpty = () => ({ locks: {}, inside: {}, empty: {}, crows: {}, piles: {}, eps: {}, giants: {}, fleets: {} });
export function wdunOf(v) {
  const out = wdunEmpty();
  if (!v || typeof v !== 'object') return out;
  for (const k of Object.keys(out)) if (v[k] && typeof v[k] === 'object' && !Array.isArray(v[k])) out[k] = v[k];
  return out;
}
export function wdunPrune(st, now) {
  let moved = false;
  for (const [acct, halls] of Object.entries(st.locks)) {
    for (const [h, until] of Object.entries(halls)) if (!(until > now)) { delete halls[h]; moved = true; }
    if (!Object.keys(halls).length) { delete st.locks[acct]; moved = true; }
  }
  for (const [acct, p] of Object.entries(st.piles)) if (!(p?.until > now)) { delete st.piles[acct]; moved = true; }
  for (const [h, until] of Object.entries(st.crows)) if (!(until > now)) { delete st.crows[h]; moved = true; }
  for (const [g, until] of Object.entries(st.giants ?? {})) if (!(until > now)) { delete st.giants[g]; moved = true; }
  for (const [n, until] of Object.entries(st.fleets ?? {})) if (!(until > now)) { delete st.fleets[n]; moved = true; }
  for (const [h, who] of Object.entries(st.inside)) {
    let last = 0;
    for (const [acct, seen] of Object.entries(who)) if (!(now - seen < WDUN_STALE_MS)) { last = Math.max(last, seen); delete who[acct]; moved = true; }
    if (!Object.keys(who).length) { delete st.inside[h]; if (!(st.empty[h] > 0)) st.empty[h] = last || now; moved = true; }
  }
  for (const [h, since] of Object.entries(st.empty)) if (now - since > WDUN_DAY_MS) { delete st.empty[h]; moved = true; }
  for (const [h, e] of Object.entries(st.eps)) if (!(now - (e?.at ?? 0) < 2 * WDUN_DAY_MS)) { delete st.eps[h]; moved = true; }
  return moved;
}
export function wdunLockLeft(st, acct, h, now) { const u = st.locks[acct]?.[h] ?? 0; return u > now ? u - now : 0; }
export function wdunEnter(st, acct, h, now) {
  const left = wdunLockLeft(st, acct, h, now);
  const pile = st.piles[acct];
  if (left > 0 && !(pile && pile.h === h && pile.until > now)) return { ok: false, left, reset: false, ep: st.eps[h]?.n ?? 0 };
  const since = st.empty[h];
  const occupied = st.inside[h] && Object.keys(st.inside[h]).length > 0;
  const reset = !occupied && since > 0 && now - since >= WDUN_RESET_MS;
  delete st.empty[h];
  (st.inside[h] ??= {})[acct] = now;
  // A reset starts a new epoch, and clients key the hall's chests by it, so a reset refills them for everyone.
  const ep = (st.eps[h]?.n ?? 0) + (reset ? 1 : 0);
  st.eps[h] = { n: ep, at: now };
  return { ok: true, left: 0, reset, ep };
}
export function wdunHere(st, acct, h, now) { if (st.inside[h]?.[acct] != null) { st.inside[h][acct] = now; return true; } return false; }
export function wdunLeave(st, acct, h, now) {
  const halls = (st.locks[acct] ??= {});
  halls[h] = now + WDUN_LOCK_MS;
  if (st.inside[h]) { delete st.inside[h][acct]; if (!Object.keys(st.inside[h]).length) { delete st.inside[h]; st.empty[h] = now; } }
  return WDUN_LOCK_MS;
}
export function wdunDie(st, acct, h, now, until = now + WILD_REMAINS_MS) {
  wdunLeave(st, acct, h, now);
  st.piles[acct] = { h, until };
  st.crows[h] = Math.max(st.crows[h] ?? 0, until);
}
export function wdunGone(st, acct, now) {
  const p = st.piles[acct];
  if (!p) return false;
  delete st.piles[acct];
  const still = Object.values(st.piles).filter((q) => q.h === p.h && q.until > now).reduce((m, q) => Math.max(m, q.until), 0);
  if (still) st.crows[p.h] = still; else delete st.crows[p.h];
  return true;
}
export function wdunState(st, acct, now) {
  return {
    t: 'wdun', k: 'st', day: wdunDay(now), now,
    locks: Object.entries(st.locks[acct] ?? {}).filter(([, u]) => u > now).map(([h, u]) => [h, u - now]),
    crows: wdunCrows(st, now),
    giants: wdunGiants(st, now),
    fleets: wdunFleets(st, now),
  };
}
export const wdunCrows = (st, now) => Object.entries(st.crows).filter(([, u]) => u > now).map(([h, u]) => [h, u - now]);
export function wdunBound(st) {
  const accts = Object.keys(st.locks);
  if (accts.length <= WDUN_ACCTS_MAX) return false;
  const soon = accts.map((a) => /** @type {[string, number]} */ ([a, Math.max(.../** @type {number[]} */ (Object.values(st.locks[a])))])).sort((x, y) => x[1] - y[1]);
  for (const [a] of soon.slice(0, accts.length - WDUN_ACCTS_MAX)) delete st.locks[a];
  return true;
}

export const WDUN_GIANTS = 8;
export const WDUN_GIANT_DOWN_MS = 30 * 60_000;
export function wdunGiantDie(st, g, now) {
  if (!(Number.isSafeInteger(g) && g >= 0 && g < WDUN_GIANTS)) return false;
  st.giants ??= {};
  if (st.giants[g] > now) return false;
  st.giants[g] = now + WDUN_GIANT_DOWN_MS;
  return true;
}
export const wdunGiants = (st, now) => Object.entries(st.giants ?? {}).filter(([, u]) => u > now).map(([g, u]) => [Number(g), u - now]);

// A sinking counts only from the sailing's start until SEA_FLEET_LATE_MS after its sail time ends.
export function wdunFleetSunk(st, n, now) {
  const start = Number.isSafeInteger(n) ? n * SEA_FLEET_PERIOD_MS + SEA_FLEET_OFFSET_MS : NaN;
  if (!(now >= start && now <= start + SEA_FLEET_SAIL_MS + SEA_FLEET_LATE_MS)) return false;
  st.fleets ??= {};
  if (st.fleets[n] > now) return false;
  st.fleets[n] = (n + 2) * SEA_FLEET_PERIOD_MS;
  return true;
}
export const wdunFleets = (st, now) => Object.entries(st.fleets ?? {}).filter(([, u]) => u > now).map(([n]) => Number(n)).sort((a, b) => a - b);
