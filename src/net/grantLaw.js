// @ts-check
import { _b64url, SIG_BYTES, ID_RE, characterLevelIssuable, renownIssuable } from './identityToken.js';
import { coversCell } from './cellTree.js';
import { EG_CALL_SG_RE, roomOf, tokenGate } from './wire.js';

// The signed bytes start with this version and a newline, so a receipt or call signature never verifies as a grant.
export const GRANT_SIG_V = 'spawn-grant1';

export const GRANT_TTL_MS = 10 * 60 * 1000;
export const GRANT_SKEW_MS = 60 * 1000;

// Copies of ELITE_FOE_OVERWORLD_CHANCE, ELITE_FOE_MIN_RENOWN, and CHAMPION_PER_MILLE; keep them equal.
export const GRANT_ELITE_CHANCE = 0.05;
export const GRANT_ELITE_MIN_RENOWN = 5;
export const GRANT_CHAMPION_PER_MILLE = 70;
export const GRANT_CHAMPION_TRAITS = 5;

export const GRANT_KINDS = Object.freeze({
  enc: Object.freeze({ max: 4, rate: 1 / 60, cap: 6, hostile: true }),
  camp: Object.freeze({ max: 25, rate: 1 / 20, cap: 9, hostile: true }),
  band: Object.freeze({ max: 24, rate: 1 / 30, cap: 6, hostile: true }),
  bounty: Object.freeze({ max: 8, rate: 1 / 60, cap: 4, hostile: true }),
  loose: Object.freeze({ max: 12, rate: 1 / 10, cap: 12, hostile: true }),
  site: Object.freeze({ max: 25, rate: 1 / 20, cap: 8, hostile: true }),
  managed: Object.freeze({ max: 8, rate: 1 / 5, cap: 16, hostile: true }),
  giant: Object.freeze({ max: 10, rate: 1 / 120, cap: 2, hostile: true }),
  rev: Object.freeze({ max: 4, rate: 1 / 60, cap: 4, hostile: true }),
  quest: Object.freeze({ max: 1, rate: 1 / 5, cap: 24, hostile: true }),
  ally: Object.freeze({ max: 4, rate: 1 / 30, cap: 6, hostile: false }),
  watch: Object.freeze({ max: 10, rate: 1 / 30, cap: 6, hostile: true }),
  kept: Object.freeze({ max: 24, rate: 1 / 600, cap: 2, hostile: true }),
  encr: Object.freeze({ max: 4, rate: 1 / 60, cap: 6, hostile: true }),
  star: Object.freeze({ max: 24, rate: 1 / 10, cap: 8, hostile: true }),
});
export const GRANT_OPEN_KINDS = Object.freeze(['enc', 'camp', 'bounty', 'giant', 'encr', 'star']);
export const grantKindRolled = (k, roll) => (k === 'enc' && roll ? 'encr' : k);
/** @param {any} o */
export function grantKindOf(o) {
  if (o?.allied) return 'ally';
  if (o?.questBehaviour) return 'quest';
  if (o?.zoneGiant != null) return 'giant';
  if (o?.revenant) return 'rev';
  if (o?.kept) return 'kept';
  if (o?.managed) return 'managed';
  if (o?.replacing || o?.loose) return 'loose';
  if (o?.site || o?.placed) return 'site';
  return 'band';
}
export const GRANT_CELL_CEILING = 192;

export const GRANT_REFUSALS = Object.freeze(['kind', 'size', 'bucket', 'ceiling', 'unsigned', 'sender', 'cell', 'expired', 'member', 'marks']);

// Each die has its own seeded stream, because chooseRandomEnemy draws a variable count that shifts a shared one.
export const GRANT_DICE = Object.freeze(['species', 'level', 'weapon', 'health']);

// The same FNV-1a and mulberry32 as eliteHash and eliteRng in characters/eliteFoes.js; keep them identical.
function grantHash(...parts) {
  let h = 0x811c9dc5;
  for (const p of parts) {
    const t = String(p);
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    h ^= 0x2c; h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
/**
 * @param {number} s
 * @param {string} salt
 * @returns {() => number}
 */
export function grantRng(s, salt) {
  let a = grantHash('grant', s >>> 0, salt);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {number} s
 * @param {number} i
 * @returns {Readonly<Record<string, () => number>>}
 */
export function grantDice(s, i) {
  return Object.freeze(Object.fromEntries(GRANT_DICE.map((d) => [d, grantRng(s, `${d}:${i}`)])));
}

// Three draws per member, always, and the elite draw comes before the Renown check, so a repeat mint rolls alike.
/**
 * @param {number} s
 * @param {number} n
 * @param {number} r
 * @returns {{ e: number, c: number[] }}
 */
export function grantMarks(s, n, r) {
  const rng = grantRng(s, 'marks');
  let e = 0;
  const c = [];
  for (let i = 0; i < n; i++) {
    const elite = rng() < GRANT_ELITE_CHANCE, chance = rng(), trait = rng();
    if (elite && r >= GRANT_ELITE_MIN_RENOWN) { e |= 1 << i; c.push(-1); continue; }
    c.push(chance * 1000 < GRANT_CHAMPION_PER_MILLE ? Math.floor(trait * GRANT_CHAMPION_TRAITS) : -1);
  }
  return { e, c };
}

export const GRANT_MARKLESS = Object.freeze(['quest', 'ally', 'rev', 'watch', 'kept']);
export const grantMarksFor = (k, s, n, r) => (GRANT_MARKLESS.includes(k) ? { e: 0, c: Array(n).fill(-1) } : grantMarks(s, n, r));

/** @typedef {{ g: number, o: string, q: string, a: string, k: string, p: [number, number], m: number, l: number, r: number, n: number, s: number, e: number, c: number[], h: number, x: number, sg?: string }} SpawnGrant */

const intIn = (v, lo, hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
/**
 * @param {any} v
 * @returns {SpawnGrant|null}
 */
export function validGrant(v) {
  if (!v || typeof v !== 'object') return null;
  const law = typeof v.k === 'string' && Object.hasOwn(GRANT_KINDS, v.k) ? GRANT_KINDS[/** @type {keyof typeof GRANT_KINDS} */ (v.k)] : null;
  if (!law) return null;
  if (!intIn(v.g, 0, 0x7fffffff) || typeof v.o !== 'string' || !ID_RE.test(v.o)) return null;
  if (typeof v.q !== 'string' || roomOf(`/room/${v.q}`) !== v.q) return null;
  if (typeof v.a !== 'string' || (v.a !== '' && !ID_RE.test(v.a))) return null;
  if (!Array.isArray(v.p) || v.p.length !== 2 || !intIn(v.p[0], 0, 999) || !intIn(v.p[1], 0, 499)) return null;
  if (!intIn(v.m, 0, Number.MAX_SAFE_INTEGER) || !intIn(v.x, 1, Number.MAX_SAFE_INTEGER)) return null;
  if (!(v.l === 0 || characterLevelIssuable(v.l)) || !(v.r === 0 || renownIssuable(v.r))) return null;
  if (!intIn(v.n, 1, law.max) || !intIn(v.s, 0, 0xffffffff) || !intIn(v.e, 0, (1 << v.n) - 1)) return null;
  if (!Array.isArray(v.c) || v.c.length !== v.n) return null;
  for (let i = 0; i < v.n; i++) {
    if (!intIn(v.c[i], -1, GRANT_CHAMPION_TRAITS - 1)) return null;
    if (((v.e >>> i) & 1) && v.c[i] !== -1) return null;
  }
  if (!intIn(v.h, -1, v.n - 1)) return null;
  if (v.sg !== undefined && (typeof v.sg !== 'string' || !EG_CALL_SG_RE.test(v.sg))) return null;
  /** @type {SpawnGrant} */
  const g = { g: v.g, o: v.o, q: v.q, a: v.a, k: v.k, p: [v.p[0], v.p[1]], m: v.m, l: v.l, r: v.r, n: v.n, s: v.s, e: v.e, c: v.c.slice(), h: v.h, x: v.x };
  if (v.sg !== undefined) g.sg = v.sg;
  return g;
}

/** @param {SpawnGrant} g */
export function grantBytes(g) {
  return `${GRANT_SIG_V}\n${g.g}|${g.o}|${g.q}|${g.a}|${g.k}|${g.p[0]},${g.p[1]}|${g.m}|${g.l}|${g.r}|${g.n}|${g.s}|${g.e}|${g.c.join(',')}|${g.h}|${g.x}`;
}

const enc = new TextEncoder();
/**
 * @param {SpawnGrant} g
 * @param {CryptoKey|null} privateKey
 * @param {{ subtle: SubtleCrypto }} env
 */
export async function signGrant(g, privateKey, { subtle }) {
  if (!privateKey) return '';
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(grantBytes(g))));
  return _b64url.encode(sig);
}

/**
 * @param {any} g
 * @param {CryptoKey|null} publicKey
 * @param {{ subtle: SubtleCrypto }} env
 */
export async function verifyGrant(g, publicKey, { subtle }) {
  const v = validGrant(g);
  if (!publicKey || !v || typeof v.sg !== 'string') return false;
  const sig = _b64url.decode(v.sg);
  if (!sig || sig.length !== SIG_BYTES) return false;
  try { return await subtle.verify({ name: 'Ed25519' }, publicKey, sig, enc.encode(grantBytes(v))); } catch { return false; }
}

/**
 * @param {string} k
 * @param {number} n
 * @param {{ tokens: number, at: number }|undefined} bucket
 * @param {number} live
 * @param {number} nowMs
 * @returns {{ bucket: { tokens: number, at: number }|undefined, refusal: string|null }}
 */
export function grantMintGate(k, n, bucket, live, nowMs) {
  const law = Object.hasOwn(GRANT_KINDS, k) ? GRANT_KINDS[/** @type {keyof typeof GRANT_KINDS} */ (k)] : null;
  if (!law) return { bucket, refusal: 'kind' };
  if (!intIn(n, 1, law.max)) return { bucket, refusal: 'size' };
  if (law.hostile && live + n > GRANT_CELL_CEILING) return { bucket, refusal: 'ceiling' };
  const gate = tokenGate(bucket, nowMs, law.rate, law.cap);
  return { bucket: gate.bucket, refusal: gate.pass ? null : 'bucket' };
}

/**
 * @param {SpawnGrant} g
 * @param {{ from: string, cell: string, nowMs: number, i: number, cover?: string }} at
 */
export function grantRefusal(g, { from, cell, nowMs, i, cover = cell }) {
  if (g.o !== from) return 'sender';
  if (!coversCell(cover, g.q)) return 'cell';
  if (!(nowMs <= g.x + GRANT_SKEW_MS)) return 'expired';
  if (!Number.isInteger(i) || i < 0 || i >= g.n || (g.h >= 0 && i !== g.h)) return 'member';
  return null;
}

/**
 * @param {SpawnGrant} g
 * @param {number} i
 * @param {{ z?: any, cp?: any }} rec
 */
export const grantMarksAllow = (g, i, { z, cp }) => GRANT_MARKLESS.includes(g.k) || ((!z || ((g.e >>> i) & 1) === 1) && (cp == null || cp === g.c[i]));

// An older relay refuses a frame or word it does not know, so a client sends each only at or above its version.
export const GRANT_RELAY_MIN = 218;
export const relaySupportsGrant = (v) => Number(/^world(\d+)$/.exec(String(v ?? ''))?.[1]) >= GRANT_RELAY_MIN;
export const GRANT_STATS_RELAY_MIN = 223;
export const relaySupportsGrantStats = (v) => Number(/^world(\d+)$/.exec(String(v ?? ''))?.[1]) >= GRANT_STATS_RELAY_MIN;
export const STAR_GRANT_RELAY_MIN = 238;
export const relaySupportsStarGrant = (v) => Number(/^world(\d+)$/.exec(String(v ?? ''))?.[1]) >= STAR_GRANT_RELAY_MIN;

export const GRANT_MODES = Object.freeze(['off', 'measure', 'enforce']);
/** @param {unknown} v */
export const grantModeOf = (v) => (v === 'off' || v === 'enforce' ? v : 'measure');

export const GRANT_ASK_ID_MAX = 0x7fffffff;
export const GRANT_RENEW_MAX = 32;
export const GRANT_TALLY_ROWS_MAX = 32;
export const GRANT_TALLY_MS = 10 * 60 * 1000;
export const GRANT_TALLY_COUNT_MAX = 10_000;
export const GRANT_READER_REFUSALS = Object.freeze(['unsigned', 'sender', 'cell', 'expired', 'member', 'marks', 'dice', 'twice', 'ungranted', 'stats']);
export const GRANT_CASE_REASONS = Object.freeze(['unsigned', 'sender', 'member', 'marks', 'twice', 'stats']);
export const GRANT_STANDDOWN_REASONS = Object.freeze([...GRANT_CASE_REASONS, 'ungranted']);

const uniqInts = (a, max) => Array.isArray(a) && a.length >= 1 && a.length <= max && a.every((g) => intIn(g, 0, 0x7fffffff)) && new Set(a).size === a.length;
const signedGrant = (v) => { const g = validGrant(v); return g && typeof g.sg === 'string' ? g : null; };
/**
 * @param {any} m
 * @returns {any}
 */
export function validGrantAsk(m) {
  if (!m || typeof m !== 'object' || !intIn(m.id, 0, GRANT_ASK_ID_MAX)) return null;
  if (m.k === 'mint') {
    if (typeof m.kind !== 'string' || !Object.hasOwn(GRANT_KINDS, m.kind) || m.kind === 'encr') return null;
    if (!intIn(m.n, 1, GRANT_KINDS[/** @type {keyof typeof GRANT_KINDS} */ (m.kind)].max)) return null;
    return { k: 'mint', id: m.id, kind: m.kind, n: m.n };
  }
  if (m.k === 'free') return uniqInts(m.gs, GRANT_RENEW_MAX) ? { k: 'free', id: m.id, gs: m.gs.slice() } : null;
  if (m.k === 'renew' || m.k === 'carry') {
    if (!Array.isArray(m.grs) || !m.grs.length || m.grs.length > GRANT_RENEW_MAX) return null;
    const grs = m.grs.map(signedGrant);
    return grs.every(Boolean) ? { k: m.k, id: m.id, grs } : null;
  }
  if (m.k === 'heir') {
    if (!Array.isArray(m.hs) || !m.hs.length || m.hs.length > GRANT_RENEW_MAX) return null;
    const hs = m.hs.map((x) => {
      const gr = signedGrant(x?.gr);
      if (!gr || !intIn(x.i, 0, gr.n - 1) || (gr.h >= 0 && gr.h !== x.i) || typeof x.to !== 'string' || !ID_RE.test(x.to)) return null;
      return { gr, i: x.i, to: x.to };
    });
    return hs.every(Boolean) ? { k: 'heir', id: m.id, hs } : null;
  }
  if (m.k === 'tally') {
    if (!Array.isArray(m.rows) || !m.rows.length || m.rows.length > GRANT_TALLY_ROWS_MAX) return null;
    const ok = m.rows.every((r) => r && typeof r.o === 'string' && ID_RE.test(r.o) && GRANT_READER_REFUSALS.includes(r.r) && intIn(r.n, 1, GRANT_TALLY_COUNT_MAX));
    return ok ? { k: 'tally', id: m.id, rows: m.rows.map((r) => ({ o: r.o, r: r.r, n: r.n })) } : null;
  }
  return null;
}

/** @param {any} m */
export function validGrantOut(m) {
  if (!m || typeof m !== 'object' || !intIn(m.id, 0, GRANT_ASK_ID_MAX)) return null;
  if (m.k === 'off') return { k: 'off', id: m.id };
  const gm = GRANT_MODES.includes(m.gm) ? { gm: m.gm } : {};
  if (m.k === 'no') return typeof m.r === 'string' && GRANT_REFUSALS.includes(m.r) ? { k: 'no', id: m.id, r: m.r, ...gm } : null;
  if (m.k === 'ok' || m.k === 'heir') {
    const gr = validGrant(m.gr);
    return gr ? { k: m.k, id: m.id, gr, ...(m.k === 'ok' ? gm : {}) } : null;
  }
  if (m.k === 'renew' || m.k === 'carry') {
    if (!Array.isArray(m.grs) || m.grs.length > GRANT_RENEW_MAX) return null;
    const grs = m.grs.map((g) => (g === null && m.k === 'carry' ? null : validGrant(g)));
    return grs.every((g, i) => g !== null || m.grs[i] === null) ? { k: m.k, id: m.id, grs } : null;
  }
  return null;
}

const unsigned = (g) => { const { sg, ...rest } = g; void sg; return rest; };
/**
 * @param {SpawnGrant} g
 * @param {number} nowMs
 */
export const grantRenewed = (g, nowMs) => ({ ...unsigned(g), c: g.c.slice(), p: [g.p[0], g.p[1]], x: nowMs + GRANT_TTL_MS });
/**
 * @param {SpawnGrant} g
 * @param {string} q
 * @param {number} n
 * @param {number} nowMs
 */
export const grantCarried = (g, q, n, nowMs) => ({ ...grantRenewed(g, nowMs), g: n, q });
/**
 * @param {SpawnGrant} g
 * @param {number} i
 * @param {string} to
 * @param {number} n
 * @param {number} nowMs
 */
export const grantHanded = (g, i, to, n, nowMs) => ({ ...grantRenewed(g, nowMs), g: n, o: to, h: i });
/**
 * @param {SpawnGrant} g
 * @param {CryptoKey|null} privateKey
 * @param {{ subtle: SubtleCrypto }} env
 */
export async function grantSignedHere(g, privateKey, env) {
  if (!privateKey || typeof g?.sg !== 'string') return false;
  try { return (await signGrant(unsigned(g), privateKey, env)) === g.sg; } catch { return false; }
}

/**
 * @param {string} k
 * @param {{ tokens: number, at: number }|undefined} b
 * @param {number} nowMs
 */
export function grantBucketIdle(k, b, nowMs) {
  const law = Object.hasOwn(GRANT_KINDS, k) ? GRANT_KINDS[/** @type {keyof typeof GRANT_KINDS} */ (k)] : null;
  if (!law || !b) return true;
  return b.tokens + ((nowMs - b.at) / 1000) * law.rate >= law.cap;
}

export const GRANT_HZ_MAX = 2;
export const GRANT_BURST_MAX = 8;
export const grantGate = (bucket, nowMs) => tokenGate(bucket, nowMs, GRANT_HZ_MAX, GRANT_BURST_MAX);
export const GRANT_CFG_TTL_MS = 5 * 60 * 1000;

export const GRANT_WAIT_MS = 1500;
export const GRANT_RENEW_LEAD_MS = 2 * 60 * 1000;
export const GRANT_FRAME_GRANTS_MAX = 32;
/** @param {any} g */
export const wireGrant = (g) => ({ g: g.g, o: g.o, q: g.q, a: g.a, k: g.k, p: [g.p[0], g.p[1]], m: g.m, l: g.l, r: g.r, n: g.n, s: g.s, e: g.e, c: g.c.slice(), h: g.h, x: g.x, ...(typeof g.sg === 'string' ? { sg: g.sg } : {}) });
export const grantElite = (g, i) => ((g.e >>> i) & 1) === 1;
