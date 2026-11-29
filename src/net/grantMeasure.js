// @ts-check
import { _b64url, SIG_BYTES, ID_RE } from './identityToken.js';
import { GRANT_KINDS, GRANT_READER_REFUSALS } from './grantLaw.js';

export const GRANT_MEASURE_V = 'grant-measure1';
export const GRANT_MEASURE_SIG_HEADER = 'x-relay-grant-sig';
export const GRANT_MEASURE_MS = 10 * 60 * 1000;
export const GRANT_MEASURE_ROWS = 128;
export const GRANT_MEASURE_MAX_BYTES = 24 * 1024;
export const GRANT_MEASURE_AGE_MAX_MS = 10 * 60_000;
export const GRANT_MEASURE_COUNT_MAX = 1_000_000;
export const GRANT_MEASURE_POST_MS = 8_000;
const ID_HEX_RE = /^[0-9a-f]{16}$/;
const ROOM_RE = /^[A-Za-z0-9_.,:+-]{1,80}$/;

/** @typedef {{ a: string, k: string, asks: number, members: number, bucket: number, ceiling: number }} GrantMeasureRow */
/** @typedef {{ a: string, b: string, r: string, n: number, e?: { t: number, k: number, mx: number } }} GrantTallyRow */
export const GRANT_RELAY_READER = '~relay';
/** @typedef {{ from: number, live: number, rows: Map<string, GrantMeasureRow>, tallies: Map<string, GrantTallyRow> }} GrantMeasure */

/**
 * @param {number} nowMs
 * @returns {GrantMeasure}
 */
export const newGrantMeasure = (nowMs) => ({ from: nowMs, live: 0, rows: new Map(), tallies: new Map() });
const full = (w) => w.rows.size + w.tallies.size >= GRANT_MEASURE_ROWS;

const capped = (n) => Math.min(GRANT_MEASURE_COUNT_MAX, n);
/**
 * @param {GrantMeasure} w
 * @param {string} a
 * @param {string} k
 * @param {number} n
 * @param {string|null} refusal
 * @param {number} live
 */
export function foldGrantAsk(w, a, k, n, refusal, live) {
  const key = `${a}|${k}`;
  let row = w.rows.get(key);
  if (!row) { row = { a, k, asks: 0, members: 0, bucket: 0, ceiling: 0 }; w.rows.set(key, row); }
  row.asks = capped(row.asks + 1);
  row.members = capped(row.members + n);
  if (refusal === 'bucket') row.bucket = capped(row.bucket + 1);
  if (refusal === 'ceiling') row.ceiling = capped(row.ceiling + 1);
  w.live = Math.max(w.live, capped(live));
  return full(w);
}
/**
 * @param {GrantMeasure} w
 * @param {string} a
 * @param {string} b
 * @param {string} r
 * @param {number} n
 * @param {{ t: number, k: number, mx: number }|null} [e]
 */
export function foldGrantTally(w, a, b, r, n, e = null) {
  const key = `${a}|${b}|${r}`;
  const row = w.tallies.get(key);
  if (row) row.n = capped(row.n + n);
  else w.tallies.set(key, { a, b, r, n: capped(n) });
  const kept = w.tallies.get(key);
  if (e && (!kept.e || e.k - e.mx > kept.e.k - kept.e.mx)) kept.e = { t: e.t, k: e.k, mx: e.mx };
  return full(w);
}

const count = (n) => Number.isSafeInteger(n) && n >= 0 && n <= GRANT_MEASURE_COUNT_MAX;
const evidenceOk = (e) => e === undefined || (!!e && typeof e === 'object' && Number.isInteger(e.t) && e.t >= 0 && e.t <= 255 && Number.isFinite(e.k) && e.k >= 0 && e.k <= GRANT_MEASURE_COUNT_MAX && Number.isFinite(e.mx) && e.mx >= 0 && e.mx <= GRANT_MEASURE_COUNT_MAX * 1000);
/** @param {any} b */
export function grantMeasureValid(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b) || b.v !== GRANT_MEASURE_V) return false;
  if (typeof b.id !== 'string' || !ID_HEX_RE.test(b.id) || !Number.isSafeInteger(b.at) || b.at <= 0) return false;
  if (!Number.isSafeInteger(b.from) || b.from <= 0 || b.from > b.at || typeof b.q !== 'string' || !ROOM_RE.test(b.q) || !count(b.live)) return false;
  if (!Array.isArray(b.rows) || !Array.isArray(b.tl) || !(b.rows.length + b.tl.length) || b.rows.length + b.tl.length > GRANT_MEASURE_ROWS) return false;
  const tallyOk = b.tl.every((t) => t && typeof t === 'object' && typeof t.a === 'string' && (ID_RE.test(t.a) || t.a === GRANT_RELAY_READER) && typeof t.b === 'string' && ID_RE.test(t.b)
    && t.a !== t.b && GRANT_READER_REFUSALS.includes(t.r) && count(t.n) && t.n >= 1 && evidenceOk(t.e));
  return tallyOk && b.rows.every((r) => r && typeof r === 'object' && typeof r.a === 'string' && ID_RE.test(r.a)
    && typeof r.k === 'string' && Object.hasOwn(GRANT_KINDS, r.k)
    && count(r.asks) && r.asks >= 1 && count(r.members) && r.members <= r.asks * GRANT_KINDS[/** @type {keyof typeof GRANT_KINDS} */ (r.k)].max
    && count(r.bucket) && count(r.ceiling) && r.bucket + r.ceiling <= r.asks);
}

/**
 * @param {GrantMeasure} w
 * @param {string} id
 * @param {string} q
 * @param {number} nowMs
 */
export function grantMeasureBatch(w, id, q, nowMs) {
  if (!w.rows.size && !w.tallies.size) return null;
  return { v: GRANT_MEASURE_V, id, at: nowMs, q, from: w.from, live: w.live, rows: [...w.rows.values()].map((r) => ({ ...r })), tl: [...w.tallies.values()].map((t) => ({ ...t })) };
}

const enc = new TextEncoder();
// The signature covers GRANT_MEASURE_V, a newline, and the body bytes, so no other signed shape verifies here.
/** @param {Uint8Array} body */
const signedBytes = (body) => {
  const head = enc.encode(`${GRANT_MEASURE_V}\n`);
  const out = new Uint8Array(head.length + body.length);
  out.set(head, 0);
  out.set(body, head.length);
  return out;
};

/**
 * @param {any} batch
 * @param {CryptoKey|null} privateKey
 * @param {{ subtle: SubtleCrypto }} env
 */
export async function sealGrantMeasure(batch, privateKey, { subtle }) {
  if (!privateKey || !grantMeasureValid(batch)) return null;
  const body = enc.encode(JSON.stringify(batch));
  if (body.length > GRANT_MEASURE_MAX_BYTES) return null;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, signedBytes(body)));
  return { body, sig: _b64url.encode(sig) };
}

/**
 * @param {Uint8Array} body
 * @param {unknown} sig64
 * @param {CryptoKey|null} publicKey
 * @param {{ subtle: SubtleCrypto, nowMs: number }} env
 */
export async function openGrantMeasure(body, sig64, publicKey, { subtle, nowMs }) {
  if (!publicKey) return { error: 'grant-closed' };
  if (!(body instanceof Uint8Array) || !body.length || body.length > GRANT_MEASURE_MAX_BYTES) return { error: 'grant-shape' };
  const sig = typeof sig64 === 'string' ? _b64url.decode(sig64) : null;
  if (!sig || sig.length !== SIG_BYTES) return { error: 'grant-signature' };
  let good = false;
  try { good = await subtle.verify({ name: 'Ed25519' }, publicKey, sig, signedBytes(body)); } catch { good = false; }
  if (!good) return { error: 'grant-signature' };
  let batch;
  try { batch = JSON.parse(new TextDecoder().decode(body)); } catch { return { error: 'grant-shape' }; }
  if (!grantMeasureValid(batch)) return { error: 'grant-shape' };
  if (Math.abs(nowMs - batch.at) > GRANT_MEASURE_AGE_MAX_MS) return { error: 'grant-stale' };
  return { ok: true, batch };
}
