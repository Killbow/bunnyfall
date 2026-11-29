// @ts-check
// Realm characters, client side: a join mints a lease, and the session writes the save at the next sequence only.
// The save is the snapshot JSON that a local slot holds under its data key.

import { storedSession, serviceBase, forgetSession, accountRefusalText, forgetD1Bookmark, sessionPassFor, noteSessionPass, forgetSessionPass, passKeptThrough } from '../net/accountClient.js';
import { realmTradeRefusalText, LOCKED_SAID_MAX } from '../net/realmTradeLaw.js';
import { REALM_DOOR_WORD } from '../net/wire.js';
import { SESSION_PASS_HEADER } from '../net/sessionPassLaw.js';
import { gzipText, gunzipText, saveTextOf, canGzip, canGunzip } from '../net/realmSaveCodec.js';
import { houseLine } from '../net/houseLaw.js';
import { t } from '../ui/textManager.js';

/** @param {{ fetch: (url: string, init: object) => Promise<any>, storage: any }} io */
export function realmIo({ fetch, storage }) {
  const session = storedSession(storage);
  if (!session) return null;
  return { fetch, base: serviceBase(storage), secret: session.secret, storage, player: typeof session.id === 'string' ? session.id : null };
}

/**
 * @param {any} io
 * @param {string} path
 * @param {{ method?: string, json?: any, raw?: string | Uint8Array | null, headers?: Record<string, string>, keepalive?: boolean, waitMs?: number }} [opts]
 * @returns {Promise<any>}
 */
async function realmAsk(io, path, { method = 'GET', json = null, raw = null, headers: extra = {}, keepalive = false, waitMs = 0 } = {}) {
  if (!io) return { ok: false, error: 'signed-out' };
  /** @type {Record<string, string>} */
  const headers = { accept: 'application/json', authorization: `Bearer ${io.secret}`, ...extra };
  const pass = sessionPassFor(io.secret);
  if (pass) headers[SESSION_PASS_HEADER] = pass;
  if (json) headers['content-type'] = 'application/json';
  if (raw != null) headers['content-type'] = 'application/octet-stream';
  const writes = method !== 'GET';
  if (writes) forgetD1Bookmark();
  const gate = waitMs > 0 && typeof globalThis.AbortController === 'function' ? new globalThis.AbortController() : null;
  const timer = gate ? setTimeout(() => gate.abort(), waitMs) : null;
  let res;
  try {
    res = await io.fetch(`${io.base}${path}`, {
      method, headers, body: json ? JSON.stringify(json) : (raw ?? undefined), ...(keepalive ? { keepalive: true } : {}),
      ...(gate ? { signal: gate.signal } : {}),
    });
  } catch (e) {
    if (writes) forgetD1Bookmark();
    if (!passKeptThrough(e)) forgetSessionPass();
    return { ok: false, error: 'offline' };
  } finally {
    if (timer) clearTimeout(timer);
  }
  if (writes) forgetD1Bookmark();
  noteSessionPass(io.secret, res);
  const type = res.headers?.get?.('content-type') ?? '';
  if (!res.ok) {
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    const error = typeof data?.error === 'string' ? data.error : 'server';
    if (error === 'auth') forgetSession(io.storage);
    return { ok: false, error, status: res.status, ...(Number.isSafeInteger(data?.seq) ? { seq: data.seq } : {}), ...(error === 'lineage-stale' && data ? { data } : {}) };
  }
  if (type.includes('json')) {
    try { return { ok: true, data: await res.json() }; } catch { return { ok: false, error: 'server' }; }
  }
  const seq = Number(res.headers?.get?.('x-realm-seq') ?? NaN);
  let bytes;
  try { bytes = new Uint8Array(await res.arrayBuffer()); } catch { return { ok: false, error: 'offline' }; }
  return { ok: true, bytes, ...(Number.isSafeInteger(seq) ? { seq } : {}) };
}

const realmSavePath = (/** @type {string} */ id) => `/v1/realm/${encodeURIComponent(id)}/data`;
export const REALM_BOOT_WAIT_MS = 30_000;

export const realmList = async (/** @type {any} */ io, { waitMs = 0 } = {}) => {
  const r = await realmAsk(io, '/v1/realm', { waitMs });
  return r.ok ? { ok: true, characters: Array.isArray(r.data?.characters) ? r.data.characters : [], max: r.data?.max ?? 0 } : r;
};
export const realmCreate = (/** @type {any} */ io, /** @type {string} */ name, /** @type {any} */ summary = null, /** @type {{ lineage: string, person: number } | null} */ born = null) =>
  realmAsk(io, '/v1/realm/create', { method: 'POST', json: born ? { name, summary, lineage: born.lineage, person: born.person } : { name, summary } });
export const realmLineages = async (/** @type {any} */ io, { waitMs = 0 } = {}) => {
  const r = await realmAsk(io, '/v1/realm/lineages', { method: 'POST', json: {}, waitMs });
  return r.ok ? { ok: true, lineages: Array.isArray(r.data?.lineages) ? r.data.lineages : [] } : r;
};
export const realmLineagePut = (/** @type {any} */ io, /** @type {string} */ id, /** @type {any} */ record, /** @type {number|null} */ base = null) =>
  realmAsk(io, '/v1/realm/lineage', { method: 'POST', json: base == null ? { id, record } : { id, record, base } });
export const realmDie = (/** @type {any} */ io, /** @type {string} */ id, /** @type {string} */ lease, /** @type {'fell'|'retired'} */ why = 'fell', { keepalive = false, hold = false } = {}) =>
  realmAsk(io, '/v1/realm/die', { method: 'POST', json: why === 'retired' ? { id, lease, why } : hold ? { id, lease, hold: true } : { id, lease }, keepalive });
export const realmRaise = (/** @type {any} */ io, /** @type {string} */ id, /** @type {string} */ lease, /** @type {number} */ diedAt) =>
  realmAsk(io, '/v1/realm/raise', { method: 'POST', json: { id, lease, diedAt } });
export const realmWedHalf = (/** @type {any} */ io, /** @type {string} */ id, /** @type {string} */ lease, /** @type {string} */ sid, /** @type {string} */ partner,
  /** @type {string} */ partnerChar, { withdraw = false } = {}) =>
  realmAsk(io, '/v1/realm/wed', { method: 'POST', json: { id, lease, sid, partner, partnerChar, ...(withdraw ? { withdraw: true } : {}) } });
export const realmUnions = async (/** @type {any} */ io) => {
  const r = await realmAsk(io, '/v1/realm/unions', { method: 'POST', json: {} });
  return r.ok ? { ok: true, unions: Array.isArray(r.data?.unions) ? r.data.unions : [] } : r;
};
export const realmCustoms = (/** @type {any} */ io, /** @type {string} */ origin, /** @type {string} */ name, /** @type {any} */ summary = null) => realmAsk(io, '/v1/realm/customs', { method: 'POST', json: { origin, name, summary } });
export const realmJoin = (/** @type {any} */ io, /** @type {string} */ id, { waitMs = 0 } = {}) => realmAsk(io, '/v1/realm/join', { method: 'POST', json: { id }, waitMs });
export const realmLeave = (/** @type {any} */ io, /** @type {string} */ id, /** @type {string} */ lease, { keepalive = false } = {}) => realmAsk(io, '/v1/realm/leave', { method: 'POST', json: { id, lease }, keepalive });
export const realmDelete = async (/** @type {any} */ io, /** @type {string} */ id) => {
  const r = await realmAsk(io, '/v1/realm/delete', { method: 'POST', json: { id } });
  if (r.ok) dropUnsent(io?.storage, id);
  return r;
};
export const realmUndo = (/** @type {any} */ io, /** @type {string} */ id) => realmAsk(io, '/v1/realm/undo', { method: 'POST', json: { id } });
export const realmFetch = async (/** @type {any} */ io, /** @type {string} */ id, { waitMs = 0 } = {}) => {
  const r = await realmAsk(io, `${realmSavePath(id)}${canGunzip() ? '?enc=gzip' : ''}`, { waitMs });
  if (!r.ok) return r;
  const text = await saveTextOf(r.bytes, Infinity);
  return text == null ? { ok: false, error: 'no-data' } : { ok: true, text, ...(r.seq != null ? { seq: r.seq } : {}) };
};
// A header carries bytes, and a character past U+00FF makes fetch throw, so it rides as a JSON escape.
const headerJson = (/** @type {any} */ v) => JSON.stringify(v).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
async function realmBodyOf(/** @type {string} */ text, /** @type {boolean} */ gzip) {
  if (!gzip || !canGzip()) return text;
  try { return await gzipText(text); } catch { return text; }
}
export const realmPut = async (/** @type {any} */ io, /** @type {string} */ id, /** @type {{ lease: string, seq: number, summary?: any }} */ { lease, seq, summary = null }, /** @type {string} */ text, { gzip = false } = {}) =>
  realmAsk(io, realmSavePath(id), {
    method: 'PUT', raw: await realmBodyOf(text, gzip),
    headers: { 'x-realm-lease': lease, 'x-realm-seq': String(seq), ...(summary ? { 'x-realm-summary': headerJson(summary) } : {}) },
  });

export const realmTradeCall = (/** @type {any} */ io, /** @type {any} */ half) => realmAsk(io, '/v1/realm/trade', { method: 'POST', json: half });

// These answers end a session: the character is no longer this tab's to write.
export const REALM_LOST = Object.freeze(['lease', 'no-realm-character', 'auth', 'signed-out']);
// Sixteen hex digits, the same shape ledgerKeyOf in items/itemIds.js makes.
export const LEDGER_KEY_RE = /^[0-9a-f]{16}$/;
export const REALM_LOCKED_PREFIX = 'dagger.realm.locked.';
const lockedTold = (/** @type {any} */ storage, /** @type {string} */ id) => {
  try {
    const v = JSON.parse(storage?.getItem?.(`${REALM_LOCKED_PREFIX}${id}`) ?? '[]');
    return Array.isArray(v) ? v.filter((k) => typeof k === 'string' && LEDGER_KEY_RE.test(k)).slice(0, LOCKED_SAID_MAX) : [];
  } catch { return []; }
};
const keepLockedTold = (/** @type {any} */ storage, /** @type {string} */ id, /** @type {string[]} */ keys) => {
  try {
    if (keys.length) storage?.setItem?.(`${REALM_LOCKED_PREFIX}${id}`, JSON.stringify(keys));
    else storage?.removeItem?.(`${REALM_LOCKED_PREFIX}${id}`);
  } catch { }
};

// The copy's record (.at) is written last and removed first, so a text never sits under an older sequence.
export const REALM_UNSENT_PREFIX = 'dagger.realm.unsent.';
const unsentKey = (/** @type {string} */ id) => `${REALM_UNSENT_PREFIX}${id}`;
const unsentAtKey = (/** @type {string} */ id) => `${REALM_UNSENT_PREFIX}${id}.at`;
const unsentOwnerKey = (/** @type {string} */ id) => `${REALM_UNSENT_PREFIX}${id}.lease`;
// The record may still hold where the copy follows after these losses; any other loss drops the copy.
const UNSENT_KEPT_ON = Object.freeze(['lease', 'auth', 'signed-out']);
export const REALM_UNSENT_GRACE_MS = 1_500;
export const REALM_IDLE_CHECKPOINT_MS = 10 * 60 * 1000;
// The clock and camera pose change every checkpoint of a player who is still, so the key leaves them out.
export function idleKeyOf(text, summary = null) {
  let s;
  try { s = JSON.parse(text); } catch { return null; }
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const { classicMinutes, worldMinutes, ...rest } = s;
  if (rest.pose && typeof rest.pose === 'object') { const { yaw, pitch, camera, ...pose } = rest.pose; rest.pose = pose; }
  return JSON.stringify([rest, summary]);
}

export const REALM_UNSENT_PACK_OVER = 512 * 1024;
// No JSON text begins with this prefix, so it marks a packed copy.
export const REALM_UNSENT_PACKED = 'gzip64:';
const B64_CHUNK = 0x8000;
export async function packUnsent(/** @type {string} */ text) {
  if (!canGzip()) return null;
  try {
    const bytes = await gzipText(text);
    let bin = '';
    for (let i = 0; i < bytes.byteLength; i += B64_CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + B64_CHUNK));
    return REALM_UNSENT_PACKED + globalThis.btoa(bin);
  } catch { return null; }
}
export async function unpackUnsent(/** @type {unknown} */ kept) {
  if (typeof kept !== 'string' || !kept.startsWith(REALM_UNSENT_PACKED) || !canGunzip()) return null;
  try {
    const bin = globalThis.atob(kept.slice(REALM_UNSENT_PACKED.length));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return await gunzipText(bytes);
  } catch { return null; }
}

export const REALM_HELD_FIELD = 'realmHeld';
const REALM_HELD_MAX = 64;
const heldList = (/** @type {unknown} */ v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x && x.length <= 128).slice(-REALM_HELD_MAX) : []);

export function keepUnsent(/** @type {any} */ storage, /** @type {string} */ id, /** @type {number} */ seq, /** @type {string} */ text, { lease = /** @type {string | null} */ (null), missed = false, player = /** @type {string | null} */ (null) } = {}) {
  if (!storage || !Number.isSafeInteger(seq) || seq < 1 || typeof text !== 'string' || !text) return false;
  let prev = null;
  try {
    const owner = storage.getItem(unsentOwnerKey(id));
    if (lease && owner && owner !== lease) return false;
    // The record goes before the text is replaced and returns if that write fails, so it never labels a newer text.
    prev = storage.getItem(unsentAtKey(id));
    storage.removeItem(unsentAtKey(id));
    storage.setItem(unsentKey(id), text);
  } catch {
    try { if (prev != null) storage.setItem(unsentAtKey(id), prev); else forgetUnsent(storage, id); } catch { forgetUnsent(storage, id); }
    return false;
  }
  try {
    storage.setItem(unsentAtKey(id), JSON.stringify({ seq, at: Date.now(), ...(lease ? { lease } : {}), ...(missed ? { missed: true } : {}), ...(player ? { player } : {}) }));
    return true;
  } catch {
    forgetUnsent(storage, id);
    return false;
  }
}
export function readUnsent(/** @type {any} */ storage, /** @type {string} */ id) {
  try {
    const at = JSON.parse(storage?.getItem?.(unsentAtKey(id)) ?? 'null');
    const text = storage?.getItem?.(unsentKey(id)) ?? null;
    if (!Number.isSafeInteger(at?.seq) || typeof text !== 'string' || !text) return null;
    const packed = text.startsWith(REALM_UNSENT_PACKED);
    return { seq: at.seq, text: packed ? null : text, at: Number.isFinite(at.at) ? at.at : null, missed: at.missed === true, ...(packed ? { packed: text } : {}) };
  } catch { return null; }
}
function reviseUnsent(/** @type {any} */ storage, /** @type {string} */ id, /** @type {{ seq?: number, missed?: boolean }} */ patch) {
  try {
    const at = JSON.parse(storage?.getItem?.(unsentAtKey(id)) ?? 'null');
    if (!Number.isSafeInteger(at?.seq)) return;
    const { missed: _was, ...rest } = at;
    const missed = patch.missed ?? _was === true;
    storage.setItem(unsentAtKey(id), JSON.stringify({ ...rest, ...(patch.seq != null ? { seq: patch.seq } : {}), ...(missed ? { missed: true } : {}) }));
  } catch { forgetUnsent(storage, id); }
}
export function forgetUnsent(/** @type {any} */ storage, /** @type {string} */ id) {
  try { storage?.removeItem?.(unsentAtKey(id)); storage?.removeItem?.(unsentKey(id)); } catch { }
}
// If this lease cannot be written, the older join's lease is removed so it cannot vouch for this join.
export function claimUnsent(/** @type {any} */ storage, /** @type {string} */ id, /** @type {unknown} */ lease) {
  if (typeof lease !== 'string' || !lease) return;
  try { storage?.setItem?.(unsentOwnerKey(id), lease); } catch {
    try { storage?.removeItem?.(unsentOwnerKey(id)); } catch { }
  }
}
// A tab the character was taken from may not change the copy; no recorded join counts as owned.
export function ownsUnsent(/** @type {any} */ storage, /** @type {string} */ id, /** @type {unknown} */ lease) {
  try {
    const owner = storage?.getItem?.(unsentOwnerKey(id));
    return !owner || owner === lease;
  } catch { return false; }
}
function dropUnsent(/** @type {any} */ storage, /** @type {string} */ id) {
  forgetUnsent(storage, id);
  forgetStranded(storage, id);
  try { storage?.removeItem?.(unsentOwnerKey(id)); } catch { }
}

export const REALM_STRANDED_PREFIX = 'dagger.realm.stranded.';
const strandedKey = (/** @type {string} */ id) => `${REALM_STRANDED_PREFIX}${id}`;
const strandedAtKey = (/** @type {string} */ id) => `${REALM_STRANDED_PREFIX}${id}.at`;

/**
 * @typedef {object} StrandedCopy
 * @property {number} seq
 * @property {number} recordSeq
 * @property {number | null} at
 * @property {number} strandedAt
 * @property {string | null} text
 * @property {string} [packed]
 */

// A missed copy the record moved past is set aside under its own keys, never played or swept.
function strandUnsent(/** @type {any} */ storage, /** @type {string} */ id, /** @type {number} */ recordSeq) {
  let kept = false;
  try {
    const record = JSON.parse(storage.getItem(unsentAtKey(id)) ?? 'null');
    const text = storage.getItem(unsentKey(id));
    if (Number.isSafeInteger(record?.seq) && typeof text === 'string' && text) {
      forgetStranded(storage, id);
      storage.setItem(strandedKey(id), text);
      const at = Number.isFinite(record.at) ? record.at : null;
      const player = typeof record.player === 'string' ? record.player : null;
      storage.setItem(strandedAtKey(id), JSON.stringify({ seq: record.seq, recordSeq, at, strandedAt: Date.now(), player }));
      kept = true;
    }
  } catch {
    forgetStranded(storage, id);
  }
  forgetUnsent(storage, id);
  return kept;
}
export function readStranded(/** @type {any} */ storage, /** @type {string} */ id) {
  try {
    const record = JSON.parse(storage?.getItem?.(strandedAtKey(id)) ?? 'null');
    const text = storage?.getItem?.(strandedKey(id)) ?? null;
    if (!Number.isSafeInteger(record?.seq) || typeof text !== 'string' || !text) return null;
    const isPacked = text.startsWith(REALM_UNSENT_PACKED);
    /** @type {StrandedCopy} */
    const copy = { seq: record.seq, recordSeq: record.recordSeq, at: record.at ?? null, strandedAt: record.strandedAt, text: isPacked ? null : text };
    if (isPacked) copy.packed = text;
    return copy;
  } catch { return null; }
}
export function forgetStranded(/** @type {any} */ storage, /** @type {string} */ id) {
  try { storage?.removeItem?.(strandedAtKey(id)); storage?.removeItem?.(strandedKey(id)); } catch { }
}
async function settleMovedCopy(/** @type {any} */ storage, /** @type {string} */ id, /** @type {{ missed: boolean, text: string | null, packed?: string }} */ kept, /** @type {string} */ serviceText, /** @type {number} */ recordSeq) {
  const text = kept.packed ? await unpackUnsent(kept.packed) : kept.text;
  const realmHoldsIt = text === serviceText;
  if (!kept.missed || text == null || realmHoldsIt) {
    forgetUnsent(storage, id);
    return false;
  }
  return strandUnsent(storage, id, recordSeq);
}
export function sweepUnsent(/** @type {any} */ storage, /** @type {any[]} */ rows, /** @type {string | null} */ player = null) {
  let n = 0;
  const listed = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (typeof row?.id !== 'string' || !REALM_ID_SHAPE.test(row.id) || !Number.isSafeInteger(row.seq)) continue;
    listed.add(row.id);
    if (row.playing) continue;
    const kept = readUnsent(storage, row.id);
    if (kept && kept.seq !== row.seq && !kept.missed) { forgetUnsent(storage, row.id); n++; }
  }
  if (!player) return n;
  const orphans = [];
  try {
    for (let i = 0; i < (storage?.length ?? 0); i++) {
      const k = storage.key(i);
      if (typeof k !== 'string' || !k.startsWith(REALM_UNSENT_PREFIX) || !k.endsWith('.at')) continue;
      const cid = k.slice(REALM_UNSENT_PREFIX.length, -'.at'.length);
      if (!REALM_ID_SHAPE.test(cid) || listed.has(cid)) continue;
      let at = null;
      try { at = JSON.parse(storage.getItem(k) ?? 'null'); } catch { at = null; }
      if (at?.player === player) orphans.push(cid);
    }
  } catch { }
  for (const cid of orphans) { dropUnsent(storage, cid); n++; }
  return n;
}
export const realmSaveWithHeld = (/** @type {any} */ snap, /** @type {unknown} */ held) => {
  const ids = heldList(held);
  return JSON.stringify(ids.length ? { ...snap, [REALM_HELD_FIELD]: ids } : snap);
};
// Only no answer, a service error, or the request rate may clear on a resend.
const putMayClear = (/** @type {any} */ r) => REALM_ACT_TRANSIENT.includes(r.error) || r.status >= 500;

/** @param {{ io: any, id: string, lease: string, seq: number, gzip?: boolean, onLost?: (error: string) => void, later?: (fn: () => void, ms: number) => (() => void), hidden?: () => boolean, watchHidden?: (fn: () => void) => void, pack?: (text: string) => Promise<string | null>, now?: () => number }} at */
export function createRealmSession({
  io, id, lease, seq, gzip = false, onLost = () => {},
  later = (fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); },
  hidden = () => globalThis.document?.visibilityState === 'hidden',
  watchHidden = (fn) => whenPageHides(globalThis.document, fn),
  pack = packUnsent,
  now = () => Date.now(),
}) {
  const storage = io?.storage ?? null;
  let current = seq;
  /** @type {{ text: string, summary: any, waiters: Array<(r: any) => void> } | null} */
  let pending = null;
  /** @type {string | null} */
  let unkept = null;
  /** @type {(() => void) | null} */
  let unkeptTimer = null;
  let missed = false;
  /** @type {number | null} */
  let missedSince = null;
  const markMissed = () => {
    missed = true;
    missedSince ??= now();
  };
  const toldAnswered = () => {
    try { session.onCheckpointAnswered?.(); } catch (e) { console.warn('[realm] the answer handler failed', e); }
  };
  let landedKey = null, landedAt = -Infinity;
  let idleOk = false;
  /** @type {string | null} */
  let latest = null;
  const player = io?.player ?? null;
  let copyGen = 0;
  const keepNow = () => {
    if (unkeptTimer) { unkeptTimer(); unkeptTimer = null; }
    if (unkept == null) return;
    const text = unkept, at = current, gen = ++copyGen, how = { lease, missed, player };
    unkept = null;
    const packLater = () => {
      pack(text).then((packed) => { if (packed && gen === copyGen) keepUnsent(storage, id, at, packed, how); }).catch(() => {});
    };
    if (text.length <= REALM_UNSENT_PACK_OVER) { keepUnsent(storage, id, at, text, how); return; }
    if (hidden() && keepUnsent(storage, id, at, text, how)) return;
    packLater();
  };
  // Only the tab that wrote the copy may delete it.
  const dropCopy = () => {
    if (unkeptTimer) { unkeptTimer(); unkeptTimer = null; }
    unkept = null;
    copyGen++;
    if (ownsUnsent(storage, id, lease)) forgetUnsent(storage, id);
  };
  const revise = (/** @type {{ seq?: number, missed?: boolean }} */ patch) => { if (ownsUnsent(storage, id, lease)) reviseUnsent(storage, id, patch); };
  // The copy may predate the landed save, so it is deleted and rewritten, never relabeled at the new sequence.
  const rebaseCopy = () => {
    if (unkeptTimer) { unkeptTimer(); unkeptTimer = null; }
    if (ownsUnsent(storage, id, lease)) forgetUnsent(storage, id);
    unkept = latest;
    keepNow();
  };
  watchHidden(() => { keepNow(); });
  /** @type {Promise<any> | null} */
  let running = null;
  /** @type {string | null} */
  let lost = null;
  let holding = false;
  let rezHeld = false;
  // Set only by a put with no answer; any other move of the record is not ours, and writing over it destroys it.
  let unsure = false;
  const lose = (/** @type {string} */ error) => {
    if (lost) return;
    lost = error;
    try { onLost(error); } catch (e) { console.warn('[realm] the lost handler failed', e); }
  };
  /** @type {string | null | undefined} */
  let tradeHeld;
  /** @type {{ code: string, t: number | null, until?: number } | null} */
  let tradeHeldWhy = null;
  const heard = (/** @type {unknown} */ v, /** @type {unknown} */ why = null) => {
    if (v === undefined) return;
    const now = typeof v === 'string' ? v : null;
    const w = /** @type {any} */ (why);
    const until = w && typeof w === 'object' && w.code === 'until' && Number.isSafeInteger(w.until) ? /** @type {number} */ (w.until) : null;
    const what = w && typeof w === 'object' && (Number.isInteger(w.t) || until != null) ? { code: String(w.code ?? ''), t: Number.isInteger(w.t) ? w.t : null, ...(until != null ? { until } : {}) } : null;
    const moved = now !== tradeHeld || (what?.until ?? null) !== (tradeHeldWhy?.until ?? null);
    const wasTimed = tradeHeldWhy?.until != null;
    tradeHeldWhy = what;
    if (!moved) return;
    const prev = tradeHeld;
    tradeHeld = now;
    const ranOut = prev === 'law' && now === 'law' && wasTimed && until == null;
    try { session.onTradeHeld?.(ranOut ? null : prev ?? null, now, what); } catch (e) { console.warn('[realm] the hold handler failed', e); }
  };
  let lockedKeys = lockedTold(storage, id);
  const heardLocked = (/** @type {unknown} */ v) => {
    if (v === undefined) return;
    const keys = Array.isArray(v) ? [...new Set(v)].filter((k) => typeof k === 'string' && LEDGER_KEY_RE.test(k)).slice(0, LOCKED_SAID_MAX) : [];
    const fresh = keys.filter((k) => !lockedKeys.includes(k));
    lockedKeys = keys;
    keepLockedTold(storage, id, keys);
    try { session.onLockedKeys?.(keys); } catch (e) { console.warn('[realm] the locked handler failed', e); }
    if (!fresh.length) return;
    try { session.onPiecesLocked?.(fresh); } catch (e) { console.warn('[realm] the locked handler failed', e); }
  };
  /** @type {string | null} */
  let landedText = null;
  const answer = (/** @type {{ waiters: Array<(r: any) => void> }} */ job, /** @type {any} */ r) => { for (const settle of job.waiters.splice(0)) settle(r); };
  async function drain() {
    /** @type {any} */
    let last = { ok: true, seq: current };
    try {
      while (pending && !lost) {
        const job = pending;
        pending = null;
        let r = await realmPut(io, id, { lease, seq: current + 1, summary: job.summary }, job.text, { gzip });
        // A seq one ahead after an unanswered put is our own checkpoint, landed: adopt it and resend.
        if (!r.ok && r.error === 'seq' && r.seq === current + 1 && unsure) {
          current = r.seq;
          unsure = false;
          rebaseCopy();
          r = await realmPut(io, id, { lease, seq: current + 1, summary: job.summary }, job.text, { gzip });
        }
        if (r.ok) {
          unsure = false; current = r.data?.seq ?? current + 1; last = { ok: true, seq: current }; answer(job, last);
          heard(r.data?.tradeHeld, r.data?.tradeHeldWhy);
          heardLocked(r.data?.locked);
          landedText = job.text;
          landedKey = idleKeyOf(job.text, job.summary); landedAt = now();
          missed = false;
          missedSince = null;
          if (pending) rebaseCopy(); else dropCopy();
          continue;
        }
        if (REALM_LOST.includes(r.error) || r.error === 'seq' || !putMayClear(r)) {
          if (UNSENT_KEPT_ON.includes(r.error)) { markMissed(); keepNow(); revise({ missed: true }); } else dropCopy();
          lose(r.error); last = { ok: false, error: r.error }; answer(job, last); break;
        }
        if (r.error === 'offline' || r.error === 'server') unsure = true;
        markMissed();
        keepNow();
        revise({ missed: true });
        if (!pending) pending = job;
        last = { ok: false, error: r.error };
        answer(job, last);
        break;
      }
    } finally {
      if (pending) answer(pending, lost ? { ok: false, error: lost } : last);
      running = null;
    }
    if (!lost) toldAnswered();
    return last;
  }
  const session = {
    id,
    get seq() { return current; },
    get missedSince() { return missedSince; },
    /** @type {(() => void) | null} */
    onCheckpointAnswered: null,
    get tradeHeld() { return tradeHeld; },
    get tradeHeldWhy() { return tradeHeldWhy; },
    get lockedKeys() { return lockedKeys; },
    get landedText() { return landedText; },
    /** @type {((prev: string | null, now: string | null, why: { code: string, t: number | null, until?: number } | null) => void) | null} */
    onTradeHeld: null,
    /** @type {((keys: string[]) => void) | null} */
    onPiecesLocked: null,
    /** @type {((keys: string[]) => void) | null} */
    onLockedKeys: null,
    get lost() { return lost; },
    get waiting() { return !!pending; },
    get lease() { return lost ? null : lease; },
    // An idle checkpoint that says nothing new is answered without a put, never while the page is hidden.
    checkpoint(/** @type {string} */ text, /** @type {any} */ summary = null) {
      if (lost) return Promise.resolve({ ok: false, error: lost });
      if (holding) return Promise.resolve({ ok: false, error: 'held' });
      if (idleOk && landedKey != null && !pending && !running && !missed && !hidden() && now() - landedAt < REALM_IDLE_CHECKPOINT_MS && idleKeyOf(text, summary) === landedKey) return Promise.resolve({ ok: true, seq: current, idle: true });
      unkept = text;
      latest = text;
      if (hidden()) keepNow(); else if (!unkeptTimer) unkeptTimer = later(keepNow, REALM_UNSENT_GRACE_MS);
      return new Promise((settle) => {
        pending = { text, summary, waiters: [...(pending?.waiters ?? []), settle] };
        if (!running) running = drain();
      });
    },
    idle(/** @type {() => any} */ fn) { idleOk = true; try { return fn(); } finally { idleOk = false; } },
    async transact(call) {
      if (lost) return { ok: false, error: lost };
      if (holding) return { ok: false, error: 'busy', why: 'busy' };
      // No checkpoint goes while a transaction runs, so the service's move is adopted before any later write.
      holding = true;
      landedKey = null;
      try {
        if (running) await running;
        if (lost) return { ok: false, error: lost };
        if (pending) return { ok: false, error: 'offline', why: 'offline' };
        const r = await call({ io, id, lease, seq: current });
        if (r?.ok && Number.isSafeInteger(r.seq) && r.seq > current) current = r.seq;
        if (r?.unknown) lose('unknown');
        else if (REALM_LOST.includes(r?.error)) lose(r.error);
        return r;
      } finally {
        holding = false;
      }
    },
    abandon(/** @type {string} */ error = 'unknown') { lose(error); },
    async die(/** @type {'fell'|'retired'} */ why = 'fell', { keepalive = false, hold = false } = {}) {
      if (lost && lost !== 'dead') return false;
      if (lost === 'dead' && !(rezHeld && !hold)) return true;
      const closing = lost === 'dead';
      if (keepalive) { lost = 'dead'; rezHeld = false; pending = null; dropUnsent(storage, id); return realmDie(io, id, lease, why, { keepalive: true }).then((r) => !!r.ok, () => false); }
      if (running && !closing) { try { await running; } catch { } }
      const r = await realmDie(io, id, lease, why, { hold: hold && !closing });
      if (!r.ok) return false;
      lost = 'dead';
      rezHeld = hold && !closing && why === 'fell';
      pending = null;
      dropUnsent(storage, id);
      return true;
    },
    async raise(/** @type {number} */ diedAt) {
      if (lost && lost !== 'dead') return { ok: false, error: lost };
      const r = await realmRaise(io, id, lease, diedAt);
      if (!r.ok) return { ok: false, error: r.error };
      if (lost === 'dead') { lost = null; rezHeld = false; }
      return { ok: true, held: r.data?.held === true };
    },
    async wed(/** @type {string} */ sid, /** @type {string} */ partner, /** @type {string} */ partnerChar, /** @type {{ withdraw?: boolean }} */ opts = {}) {
      if (lost) return { ok: false, error: lost };
      const r = await realmWedHalf(io, id, lease, sid, partner, partnerChar, opts);
      return r.ok ? { ok: true, wed: r.data?.wed === true, union: r.data?.union ?? null } : { ok: false, error: r.error };
    },
    async leave({ keepalive = false } = {}) {
      if (lost) return { ok: false, error: lost };
      if (!keepalive) { if (running) await running; if (pending) await session.checkpoint(pending.text, pending.summary); }
      // A going page sends its newest waiting save with keepalive before the lease is given up.
      if (keepalive && !running && pending) await session.checkpoint(pending.text, pending.summary);
      keepNow();
      lost = 'left';
      return realmLeave(io, id, lease, { keepalive });
    },
    async rejoin() {
      if (lost !== 'left') return { ok: false, error: lost ?? 'joined' };
      const j = await realmJoin(io, id);
      const at = j.ok ? j.data?.seq : null;
      lost = null;
      if (!j.ok || !(at === current || (unsure && at === current + 1))) { lose(j.ok ? 'seq' : j.error); return { ok: false, error: lost }; }
      const moved = at !== current;
      lease = j.data.lease;
      gzip = j.data.gzip === true;
      current = at;
      unsure = false;
      claimUnsent(storage, id, lease);
      if (moved) rebaseCopy();
      return { ok: true, seq: current };
    },
  };
  return session;
}

// Equals REALM_ID_RE in server-account/src/realm.js.
export const REALM_ID_SHAPE = /^r[0-9a-f]{20}$/;

/** @param {any} entity */
export function realmSummaryOf(entity) {
  return {
    level: Number.isSafeInteger(entity?.level) ? entity.level : null,
    className: typeof entity?.career?.name === 'string' ? entity.career.name : null,
    race: typeof entity?.race === 'string' ? entity.race : null,
    gender: entity?.gender === 'female' ? 'female' : 'male',
    face: Number.isSafeInteger(entity?.faceIndex) ? entity.faceIndex : null,
  };
}

/**
 * @param {any} row
 * @param {{ dateText?: (sec: number) => string | null }} [at]
 */
export function realmRowAsSave(row, { dateText = () => null } = {}) {
  const s = row?.summary ?? {};
  return {
    realmId: row?.id ?? null,
    name: row?.name || 'Unnamed',
    race: typeof s.race === 'string' ? s.race : null,
    gender: s.gender === 'female' ? 'female' : 'male',
    faceIndex: Number.isInteger(s.face) ? s.face : 0,
    career: typeof s.className === 'string' ? s.className : null,
    level: Number.isInteger(s.level) ? s.level : null,
    when: row?.playing ? 'Playing now' : (Number.isFinite(row?.updatedAt) ? dateText(row.updatedAt) : null),
    hour: null,
    saveName: row?.customs ? 'Brought in' : 'Online',
    unfinished: !(row?.bytes > 0),
    house: houseLine(row?.house) ?? null,
  };
}

/** @param {{ io: any, id: string }} at */
export async function openRealmBoot(/** @type {{ io: any, id: string }} */ at) { return heldOut(await joinRealmBoot(at)); }
function heldOut(/** @type {any} */ r) {
  if (!r?.ok || !r.snap) return r;
  const held = heldList(r.snap[REALM_HELD_FIELD]);
  delete r.snap[REALM_HELD_FIELD];
  return { ...r, held };
}
async function joinRealmBoot(/** @type {{ io: any, id: string }} */ { io, id }) {
  if (!io) return { ok: false, error: 'signed-out' };
  if (typeof id !== 'string' || !REALM_ID_SHAPE.test(id)) return { ok: false, error: 'no-realm-character' };
  const early = realmFetch(io, id, { waitMs: REALM_BOOT_WAIT_MS });
  early.catch(() => {});
  const joined = await realmJoin(io, id, { waitMs: REALM_BOOT_WAIT_MS });
  if (!joined.ok) {
    if (joined.error === 'no-realm-character') dropUnsent(io.storage, id);
    return { ok: false, error: joined.error };
  }
  const { lease, seq, bytes, origin = null } = joined.data ?? {};
  if (!(bytes > 0)) return { ok: false, error: 'no-data' };
  claimUnsent(io.storage, id, lease);
  // The device's copy plays only when the record still sits at its sequence; past it, the copy is never played.
  const kept = readUnsent(io.storage, id);
  if (kept && kept.seq === seq) {
    const snap = parseSave(kept.packed ? await unpackUnsent(kept.packed) : kept.text);
    if (snap) { snap.characterId = id; return { ok: true, snap, lease, seq, origin: typeof origin === 'string' ? origin : null, restored: true, missed: kept.missed, gzip: joined.data?.gzip === true }; }
    forgetUnsent(io.storage, id);
  }
  let got = await early;
  if (!(got.ok && got.seq === seq) && got.error !== 'offline') got = await realmFetch(io, id, { waitMs: REALM_BOOT_WAIT_MS });
  if (!got.ok) return { ok: false, error: got.error };
  // A copy at another sequence than the record is set aside when a put of it failed and the realm does not hold
  // it, else dropped.
  const stranded = kept && kept.seq !== seq ? await settleMovedCopy(io.storage, id, kept, got.text, got.seq ?? seq) : false;
  const snap = parseSave(got.text);
  if (!snap) return { ok: false, error: 'no-data' };
  snap.characterId = id;
  return { ok: true, snap, lease, seq: got.seq ?? seq, origin: typeof origin === 'string' ? origin : null, gzip: joined.data?.gzip === true, ...(stranded ? { stranded: true } : {}) };
}
export function placeRestored(/** @type {any} */ snap) {
  if (!snap || typeof snap !== 'object') return;
  snap.locationKey = 'restored';
  snap.interior = null;
  snap.dungeon = null;
}
function parseSave(/** @type {string | null} */ text) {
  let snap = null;
  try { snap = typeof text === 'string' ? JSON.parse(text) : null; } catch { snap = null; }
  return snap && typeof snap === 'object' && !Array.isArray(snap) ? snap : null;
}

export const REALM_NOTICE_KEY = 'dagger.realm.notice';
export function setRealmNotice(/** @type {any} */ storage, /** @type {string} */ text) {
  try { storage?.setItem?.(REALM_NOTICE_KEY, String(text)); return true; } catch { return false; }
}
export function takeRealmNotice(/** @type {any} */ storage) {
  try {
    const t = storage?.getItem?.(REALM_NOTICE_KEY) ?? null;
    if (t != null) storage.removeItem(REALM_NOTICE_KEY);
    return t;
  } catch { return null; }
}

/**
 * @param {string} search
 * @param {string} id
 * @param {readonly string[]} doorKeys
 */
export function realmBootSearch(search, id, doorKeys) {
  const p = new URLSearchParams(search);
  for (const k of doorKeys) p.delete(k);
  p.set('online', '1');
  p.set('load', '1');
  p.set('realm', id);
  p.set('classic', '1');
  p.set('world', '1');
  return `?${p.toString()}`;
}

export const REALM_SAVED_TEXT = 'Saved to the realm.';
export const REALM_NOT_SAVED_TEXT = 'Not saved to the realm.';
export const realmSaveText = (/** @type {any} */ r) => (r?.ok ? REALM_SAVED_TEXT : `${REALM_NOT_SAVED_TEXT} ${realmRefusalText(r?.error ?? 'server')}`);
export function sayRealmSave(/** @type {any} */ outcome, /** @type {(text: string) => void} */ say) {
  return Promise.resolve(outcome).catch(() => null).then((r) => { try { say(realmSaveText(r)); } catch { } });
}

export function realmRefusalText(/** @type {string} */ error) {
  if (error === 'signed-out') return 'Sign in, or continue as a guest, to play online.';
  if (error === 'no-data') return 'That online character was never saved. If you brought it in, press Bring online on it again or undo it. If you made it online, delete it and make it again.';
  if (error === 'left') return 'You left the realm.';
  if (error === 'held') return 'A trade or purchase is being settled. The save will follow.';
  if (error === 'too-large') return 'This character\'s save is too big for the realm. The realm keeps the last save it accepted.';
  if (error === 'customs-load-once') return 'Load this character once offline, then it can be brought online.';
  if (error === 'test-room') return 'A Test Room character plays offline only.';
  if (error === 'no-room') return 'This device has no room for another save. Delete one, then copy again.';
  if (error === 'unknown') return 'The realm did not answer about a trade in progress. Join again to see how it ended.';
  return accountRefusalText(error);
}
export const REALM_RESTORED_TEXT = 'Your last save had not reached the realm when you left. This device kept it, and you continue from it.';
export const realmStrandedText = () => t('realm.stranded', 'This device has a save of this character that did not reach the realm, and the character was played elsewhere since. That save may hold progress you no longer have. It is set aside on this device and not loaded.');
export const REALM_OFFLINE_TEXT = 'Online characters live in the realm now, so this one plays offline. Use the Online door to bring it in. You can do this once.';

export const realmDoorShut = (/** @type {any} */ session) => !!session?.terminal && session.error === REALM_DOOR_WORD;

export const REALM_EXIT_WAIT_MS = 5_000;

export function whenPageHides(/** @type {any} */ doc, /** @type {() => void} */ fn) {
  doc?.addEventListener?.('visibilitychange', () => { if (doc.visibilityState === 'hidden') fn(); });
}
// Listens to pagehide, not beforeunload, which fires before the Leave site prompt is answered.
export function whenPageGoes(/** @type {any} */ win, /** @type {() => void} */ gone, /** @type {() => void} */ back) {
  win?.addEventListener?.('pagehide', () => { gone(); });
  win?.addEventListener?.('pageshow', (/** @type {any} */ e) => { if (e?.persisted) back(); });
}

// This runs past the service's 60 second trade window.
export const REALM_TRADE_WAIT_MS = 90_000;
export const REALM_TRADE_POLL_MS = 1_500;

/** @param {{ session: any, half: any, wait?: (ms: number) => Promise<void>, now?: () => number, heldSaid?: (() => string | null) | null }} at */
export async function settleRealmTradeHalf({ session, half, wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), now = () => Date.now(), heldSaid = null }) {
  const r = await session.transact(async (/** @type {any} */ at) => {
    const h = await half;
    if (!h) return { ok: false, why: 'abandoned' };
    const until = now() + REALM_TRADE_WAIT_MS;
    for (;;) {
      const a = await realmTradeCall(at.io, { id: at.id, lease: at.lease, seq: at.seq, sid: h.sid, give: h.give, get: h.get, pick: h.pick });
      if (a.ok && a.data?.state === 'done') return { ok: true, seq: a.data.seq, items: Array.isArray(a.data.items) ? a.data.items : [], gold: a.data.gold ?? 0 };
      if (a.ok && a.data?.state === 'refused') return { ok: false, why: a.data.why ?? 'refused', ...(a.data.held === 'mine' || a.data.held === 'theirs' ? { held: a.data.held } : {}) };
      if (!a.ok && REALM_LOST.includes(a.error)) return { ok: false, error: a.error, why: a.error };
      if (!a.ok && a.error === 'seq') return { ok: false, unknown: true };
      if (!a.ok && (a.error === 'trade-spent' || a.status === 400)) return { ok: false, why: 'refused' };
      if (now() >= until) return { ok: false, unknown: true };
      await wait(REALM_TRADE_POLL_MS);
    }
  });
  return r.ok || r.unknown ? r : { ...r, text: realmTradeRefusalText(r.why ?? r.error ?? 'refused', r.held ?? null, session.tradeHeld, heldSaid?.() ?? null) };
}

// hold() composes the save before the goods are reserved, and no checkpoint goes until the trade settles.
/** @param {{ session: any, checkpoint: () => any, wait?: (ms: number) => Promise<void>, now?: () => number, heldSaid?: (() => string | null) | null }} at */
export function realmTradeEscrow({ session, checkpoint, wait, now, heldSaid = null }) {
  return {
    hold() {
      if (checkpoint() === false) return null;
      /** @type {(half: any) => void} */
      let hand = () => {};
      const half = new Promise((resolve) => { hand = resolve; });
      const outcome = settleRealmTradeHalf({ session, half, wait, now, heldSaid });
      return {
        settle: (/** @type {any} */ h) => { hand(h); return outcome; },
        release: () => { hand(null); },
        abandon: () => { session.abandon('unknown'); },
      };
    },
  };
}

export const REALM_ACT_TRIES = 4;
export const REALM_ACT_RETRY_MS = 1_000;
export const REALM_ACT_TRANSIENT = Object.freeze(['offline', 'server', 'rate']);

/** @param {{ session: any, checkpoint: () => any, reserve?: (() => (() => void)) | null, apply?: ((answer: any) => void) | null, call: (at: { id: string, lease: string, seq: number }) => Promise<any>, wait?: (ms: number) => Promise<void>, needsAnswer?: boolean, read?: boolean }} at */
export async function realmGoldAct({ session, checkpoint, reserve = null, apply = null, call, wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), needsAnswer = false, read = false }) {
  // The current save is checkpointed first, because the service settles against it.
  checkpoint();
  const unanswered = read ? { ok: false, error: 'offline', why: 'offline' } : { ok: false, error: 'offline', unknown: true };
  const outcome = session.transact(async (/** @type {any} */ at) => {
    const where = { id: at.id, lease: at.lease, seq: at.seq };
    for (let i = 0; i < REALM_ACT_TRIES; i++) {
      const r = await call(where);
      if (r?.ok) return { ...r, seq: r.data?.realm?.seq ?? at.seq };
      // After a lost answer, a seq one ahead is this act landed; on the first asking it is not ours.
      if (r?.error === 'seq') return i > 0 && r.seq === at.seq + 1 && !needsAnswer && !read ? { ok: true, landed: true, seq: r.seq } : unanswered;
      if (!REALM_ACT_TRANSIENT.includes(r?.error)) return r;
      await wait(REALM_ACT_RETRY_MS * (i + 1));
    }
    return unanswered;
  });
  // The hold began in transact above, so no checkpoint goes while the purse is out.
  const undo = reserve ? reserve() : null;
  const r = await outcome;
  if (r?.ok) apply?.(r);
  else if (!r?.unknown) undo?.();
  if (!r?.unknown) checkpoint();
  return r;
}
