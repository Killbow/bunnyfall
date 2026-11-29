// @ts-check
// Frames for loot on an enemy body that a peer owns. The owner sends a digest (bw), readers fetch piece records
// with a peek (bp, br), and claims (bq) are answered by verdicts (bv). The owner judges a claim first come and
// sends the verdict after the digest. A claim names the generation (g) of its body, and a new claim is judged
// only against the current body.
import { validLootList, LOOT_STACK_MAX } from '../items/loot.js';
import { neverPeerHanded, peerHanded } from './peerWord.js';
import { ROOM_BASE_MAX, ROOM_CLAIMS_MAX, validRoomId, claimOf } from '../items/roomLoot.js';
import { FOE_SEQ_MAX } from './wire.js';

// Stays under MAX_FRAME_BYTES in src/net/wire.js with room for the envelope.
export const GRANT_FRAME_MAX = 12 * 1024;
export const RECORD_BYTES_MAX = GRANT_FRAME_MAX - 1024;
export const BODY_PEEK_REACH = 12;
export const PEEK_RETRY_MS = 1500;
export const PEEK_PLACES_MAX = 64;
export const BODY_ASKS_PER_S = 4;
export const VERDICT_KEEP_MS = 600_000;
export const VERDICTS_MAX = 256;
export const TAKES_PER_S = 3;
export const TAKE_WINDOW_MS = 3000;
export const GRANT_BACK_MS = 2 * TAKE_WINDOW_MS;
export const DIGEST_HEX_MAX = Math.ceil(ROOM_BASE_MAX / 4);
// A pool starts its generation counter at a random base below this: a reloaded owner reuses its peer id and
// numbers its bodies from one again.
export const GENERATION_SPACE = 2 ** 30;

export const BODY_KEYS = Object.freeze(['bw', 'bp', 'br', 'bq', 'bv']);

/** @typedef {{ g: number, l: number, x: bigint, c: Map<number, number> }} Digest */
/** @typedef {{ g: number, l: number, x: string, c?: [number, number][] }} DigestWord */

const HEX_RE = /^[0-9a-f]*$/;

export function hexOfPlaces(/** @type {Iterable<number>} */ places) {
  let x = 0n;
  for (const p of places) if (Number.isInteger(p) && p >= 0 && p < ROOM_BASE_MAX) x |= 1n << BigInt(p);
  return x.toString(16);
}
export const placeGone = (/** @type {Digest} */ d, /** @type {number} */ p) => ((d.x >> BigInt(p)) & 1n) === 1n;

export function digestWord(/** @type {number} */ generation, /** @type {number} */ length, /** @type {Set<number>} */ taken, /** @type {Map<number, number>} */ counts) {
  /** @type {[number, number][]} */
  const c = [...counts].filter(([p]) => !taken.has(p)).sort((a, b) => a[0] - b[0]);
  return { g: generation, l: length, x: hexOfPlaces(taken), ...(c.length ? { c } : {}) };
}
export const digestEntry = (/** @type {number} */ i, /** @type {DigestWord} */ d) => (d.c ? [i, d.g, d.l, d.x, d.c] : [i, d.g, d.l, d.x]);
export const digestKey = (/** @type {DigestWord} */ d) => `${d.g}.${d.l}.${d.x}${d.c ? `.${d.c.map(([p, n]) => `${p}:${n}`).join(',')}` : ''}`;

export function validDigest(/** @type {any} */ w) {
  if (!w || typeof w !== 'object' || Array.isArray(w)) return null;
  const { g, l, x, c } = w;
  if (!Number.isSafeInteger(g) || g < 0 || !Number.isInteger(l) || l < 0 || l > ROOM_BASE_MAX) return null;
  if (typeof x !== 'string' || !HEX_RE.test(x) || x.length > Math.max(1, Math.ceil(l / 4))) return null;
  /** @type {Map<number, number>} */
  const counts = new Map();
  if (c !== undefined) {
    if (!Array.isArray(c) || c.length > ROOM_BASE_MAX) return null;
    for (const pair of c) {
      if (!Array.isArray(pair) || pair.length !== 2) return null;
      const [p, n] = pair;
      if (!Number.isInteger(p) || p < 0 || p >= l || !Number.isInteger(n) || n < 1 || n > LOOT_STACK_MAX) return null;
      counts.set(p, n);
    }
  }
  return /** @type {Digest} */ ({ g, l, x: x === '' ? 0n : BigInt(`0x${x}`), c: counts });
}
export function validDigestEntry(/** @type {any} */ e) {
  if (!Array.isArray(e) || (e.length !== 4 && e.length !== 5)) return null;
  const [i, g, l, x, c] = e;
  if (!Number.isInteger(i) || i < 0 || i > FOE_SEQ_MAX) return null;
  const digest = validDigest({ g, l, x, ...(c !== undefined ? { c } : {}) });
  return digest ? { i, digest } : null;
}
// The merge is monotone: the larger l, the union of gone places, and the smaller stack counts, so two words land
// the same in either order.
export function mergeDigest(/** @type {Digest} */ into, /** @type {Digest} */ d) {
  let changed = false;
  if (d.l > into.l) { into.l = d.l; changed = true; }
  const x = into.x | d.x;
  if (x !== into.x) { into.x = x; changed = true; }
  for (const [p, n] of d.c) { const was = into.c.get(p); if (was === undefined || n < was) { into.c.set(p, n); changed = true; } }
  return changed;
}

export const BAD = Symbol('bad');
export const HIDDEN = Symbol('hidden');
export function shareableRecord(/** @type {any} */ piece) {
  if (!piece || neverPeerHanded(piece)) return null;
  const list = validLootList([piece]);
  if (!list || list.length !== 1) return null;
  if (JSON.stringify(list[0]).length > RECORD_BYTES_MAX) return null;
  return Object.freeze(list[0]);
}
export function readRecord(/** @type {any} */ rec) {
  const list = validLootList([rec]);
  if (!list) return BAD;
  const kept = peerHanded(list);
  return kept && kept.length === 1 ? kept[0] : HIDDEN;
}
export function bodyStateOf(/** @type {Digest | null} */ digest, /** @type {any[]} */ items) {
  if (!digest) return 'legacy';
  let missing = false;
  for (let p = 0; p < digest.l; p++) {
    if (placeGone(digest, p)) continue;
    const it = items[p];
    if (it === BAD) return 'unreadable';
    if (it === undefined) missing = true;
  }
  return missing ? 'unborn' : 'born';
}
export function placesLacking(/** @type {Digest} */ digest, /** @type {any[]} */ items, max = PEEK_PLACES_MAX) {
  /** @type {number[]} */
  const out = [];
  for (let p = 0; p < digest.l && out.length < max; p++) if (!placeGone(digest, p) && items[p] === undefined) out.push(p);
  return out;
}

export function validPeek(/** @type {any} */ bp) {
  if (!Array.isArray(bp)) return null;
  /** @type {number[]} */
  const out = [];
  for (const p of bp.slice(0, PEEK_PLACES_MAX)) if (Number.isInteger(p) && p >= 0 && p < ROOM_BASE_MAX && !out.includes(p)) out.push(p);
  return out;
}
export function validClaims(/** @type {any} */ bq, /** @type {string} */ from) {
  if (!Array.isArray(bq)) return null;
  /** @type {{ id: string, p: number, n: number }[]} */
  const out = [];
  for (const c of bq.slice(0, ROOM_CLAIMS_MAX)) {
    if (!c || typeof c !== 'object' || !validRoomId(c.id) || !claimOf(c.id, from)) continue;
    if (!Number.isInteger(c.p) || c.p < 0 || c.p >= ROOM_BASE_MAX || !Number.isInteger(c.n) || c.n < 1 || c.n > LOOT_STACK_MAX) continue;
    if (out.some((o) => o.id === c.id)) continue;
    out.push({ id: c.id, p: c.p, n: c.n });
  }
  return out;
}
export function validVerdicts(/** @type {any} */ bv) {
  if (!Array.isArray(bv)) return null;
  /** @type {{ id: string, g: number, withdrawn: boolean }[]} */
  const out = [];
  for (const v of bv.slice(0, ROOM_CLAIMS_MAX * 2)) {
    if (!Array.isArray(v) || (v.length !== 2 && v.length !== 3) || !validRoomId(v[0]) || !Number.isInteger(v[1]) || v[1] < 0 || v[1] > LOOT_STACK_MAX) continue;
    out.push({ id: v[0], g: v[1], withdrawn: v[2] === 1 });
  }
  return out;
}
export function validRecords(/** @type {any} */ br) {
  if (!Array.isArray(br)) return null;
  /** @type {[number, any][]} */
  const out = [];
  for (const e of br.slice(0, PEEK_PLACES_MAX)) if (Array.isArray(e) && e.length === 2 && Number.isInteger(e[0]) && e[0] >= 0 && e[0] < ROOM_BASE_MAX && e[1] && typeof e[1] === 'object') out.push([e[0], e[1]]);
  return out;
}
export function pageOfRecords(/** @type {number[]} */ places, /** @type {readonly any[]} */ records, /** @type {number} */ room = GRANT_FRAME_MAX - 1024) {
  /** @type {[number, any][]} */
  const out = [];
  let bytes = 2;
  for (const p of places) {
    const rec = records[p];
    if (!rec) continue;
    const n = JSON.stringify(rec).length + String(p).length + 4;
    if (out.length && bytes + n > room) break;
    out.push([p, rec]);
    bytes += n;
  }
  return out;
}
export const peekFrame = (/** @type {string} */ to, /** @type {string | null} */ k, /** @type {number} */ i, /** @type {number[]} */ places) => ({ to, k, i, bp: places });
export const claimsFrame = (/** @type {string} */ to, /** @type {string | null} */ k, /** @type {number} */ i, /** @type {number} */ g, /** @type {{ id: string, p: number, n: number }[]} */ claims) => ({ to, k, i, g, bq: claims.map(({ id, p, n }) => ({ id, p, n })) });
export const answerFrame = (/** @type {string} */ to, /** @type {string | null} */ k, /** @type {number} */ i, /** @type {DigestWord} */ digest, /** @type {[number, any][]} */ records) => ({ to, k, i, bw: digest, br: records });
export const verdictFrame = (/** @type {string} */ to, /** @type {string | null} */ k, /** @type {number} */ i, /** @type {DigestWord | null} */ digest, /** @type {[string, number][]} */ verdicts) => ({ to, k, i, ...(digest ? { bw: digest } : {}), bv: verdicts });

/** @param {{ keepMs?: number, max?: number }} [o] */
export function makeVerdictLedger({ keepMs = VERDICT_KEEP_MS, max = VERDICTS_MAX } = {}) {
  /** @type {Map<string, { to: string, i: number, bg: number, p: number, g: number, at: number, inFlight: number, flightAt: number }>} */
  const byId = new Map();
  function get(/** @type {string} */ id, /** @type {number} */ now) {
    const e = byId.get(id);
    if (!e) return null;
    if (now - e.at > keepMs) { byId.delete(id); return null; }
    return e;
  }
  function set(/** @type {string} */ id, /** @type {{ to: string, i: number, bg: number, p: number, g: number }} */ v, /** @type {number} */ now) {
    byId.delete(id);
    const e = { ...v, at: now, inFlight: 0, flightAt: 0 };
    byId.set(id, e);
    while (byId.size > max) byId.delete(/** @type {string} */ (byId.keys().next().value));
    return e;
  }
  return { get, set, clear: () => byId.clear(), get size() { return byId.size; } };
}
