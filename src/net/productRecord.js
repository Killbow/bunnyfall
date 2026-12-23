// @ts-check
// Record format: `p1.<base64url claims>.<base64url Ed25519 signature>`, with an empty signature when unsigned.
// The version is read before the body, and claims that carry another signed shape's letters are refused.
import { CRAFTWORK_SWING, MOD_KINDS } from './craft/craftLaw.js';
import { _b64url, SIG_BYTES, ID_RE } from './identityToken.js';
import { PROVENANCE_RE, MAKER_MAX, recipeById, MASTERWORK, rollsQuality, dyeOk, HAND_CHEF, HAND_PROVISIONER, dishOf, jewelHandOk } from './recipeLaw.js';
import { masterRecordLinesValid } from './masterLaw.js';

export const PRODUCT_RECORD_V = 'p1';
// A record's longest signed form is 649 characters; a reader older than this bound refuses one past 512.
export const PRODUCT_RECORD_MAX = 704;
// A record below a mint version mints its piece as it did before that version;
// see mintPiece in src/professions/smithItems.js.
export const MINT_V_LAST_PASS = 1;
export const MINT_V_LINES = 2;
export const MINT_V_ARMOR_LEAN = 3;
export const MINT_V_JEWEL_KIN = 4;
export const MINT_VERSION = MINT_V_JEWEL_KIN;
// A client that names no version, or one below MINT_V_JEWEL_KIN, is stamped MINT_V_LINES; none gets MINT_VERSION.
/** @param {unknown} asked */
export const craftMintVersion = (asked) => (typeof asked === 'number' && Number.isSafeInteger(asked) && asked >= MINT_V_JEWEL_KIN ? Math.min(asked, MINT_VERSION) : MINT_V_LINES);
export const MINT_V_MASTER = 5;
// A Runecaster's Masterwork (Enchanting 100) carries `z`: RUNE_PENDING until its maker picks one of RUNE_PICKS
// properties, then the pick. A pending piece mints as pick 0, the piece a plain Masterwork would be.
export const RUNE_PICKS = 3;
export const RUNE_PENDING = -1;
export const RUNE_KINDS = Object.freeze(['weapon', 'staff', 'bow', 'plate', 'shield', 'chain', 'leather', 'garment', 'jewel']);
/** @param {any} r @param {unknown} q */
export const runeRecipe = (r, q) => q === MASTERWORK && RUNE_KINDS.includes(r?.kind) && rollsQuality(r);
/** The seed a pick rolls its property from: pick 0 (and a pending piece) rolls the record's own seed.
 * @param {number} seed @param {unknown} z */
export const runeSeed = (seed, z) => (Number.isInteger(z) && /** @type {number} */ (z) > 0 ? (seed ^ Math.imul(0x9e3779b1, /** @type {number} */ (z))) >>> 0 : seed >>> 0);
/** @param {unknown} z */
export const runeOk = (z) => Number.isInteger(z) && /** @type {number} */ (z) >= RUNE_PENDING && /** @type {number} */ (z) < RUNE_PICKS;
const CHAR_RE = /^[A-Za-z0-9_-]{4,64}$/;

const enc = new TextEncoder();
const dec = new TextDecoder();

// Claims: p provenance id, s account, h character, r recipe, q quality, m maker, c seed, i issued seconds.
// Optional: a maker mark, u dye, f cook or jeweller hand, v mint version, l master lines, x look, g effects, z rune.
/** @param {any} c */
export function productRecordValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const k of ['n', 'k', 't', 'o', 'd', 'b', 'w', 'y', 'e']) if (c[k] !== undefined) return false;
  if (typeof c.p !== 'string' || !PROVENANCE_RE.test(c.p)) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (typeof c.h !== 'string' || !CHAR_RE.test(c.h)) return false;
  const r = recipeById(c.r);
  if (!r) return false;
  if (!Number.isInteger(c.q) || (!rollsQuality(r) ? c.q !== -1 : (c.q < 0 || c.q > MASTERWORK) && !(r.kind === 'kit' && c.q === -1))) return false;
  if (c.m !== null && (typeof c.m !== 'string' || !c.m.length || c.m.length > MAKER_MAX)) return false;
  if (!Number.isSafeInteger(c.c) || c.c < 0 || c.c > 0xffffffff) return false;
  if (!Number.isSafeInteger(c.i) || c.i < 0) return false;
  if (c.a !== undefined && (c.a !== 1 || c.m === null || !(c.q === MASTERWORK || r.family === 'furniture'))) return false;
  if (c.u !== undefined && (c.u === null || !dyeOk(r, c.u))) return false;
  if (c.f !== undefined && !handOk(r, c.f)) return false;
  if (c.v !== undefined && !(Number.isSafeInteger(c.v) && c.v >= MINT_V_LAST_PASS)) return false;
  if (c.x !== undefined && !lookOk(r, c.x)) return false;
  if (c.g !== undefined && !modsOk(r, c.g)) return false;
  if (c.l !== undefined && !(c.q === MASTERWORK && c.v >= MINT_V_MASTER && masterRecordLinesValid(c.l))) return false;
  if (c.z !== undefined && !(runeOk(c.z) && c.l === undefined && runeRecipe(r, c.q))) return false;
  return true;
}
export const LOOK_KINDS = Object.freeze(['garment', 'plate', 'chain', 'leather']);
export const modsOk = (/** @type {any} */ r, /** @type {unknown} */ g) => Array.isArray(g) && g.length === 4 && g.every((v) => Number.isInteger(v) && Math.abs(v) <= CRAFTWORK_SWING)
/** @param {unknown} rec */
export function modsOf(rec) { const c = readProductRecord(rec); return Array.isArray(c?.g) && c.g.length === 4 ? { h: c.g[0], t: c.g[1], l: c.g[2], a: c.g[3] } : null; }
export const lookOk = (/** @type {any} */ r, /** @type {unknown} */ x) => Number.isInteger(x) && /** @type {number} */ (x) >= 0 && /** @type {number} */ (x) < 16 && LOOK_KINDS.includes(r?.kind);
/** @param {unknown} rec */
export function lookOf(rec) { const c = readProductRecord(rec); return Number.isInteger(c?.x) ? c.x : null; }

function handOk(r, f) {
  if (r.kind === 'jewel') return jewelHandOk(r, f);
  if (r.kind !== 'dish') return false;
  return f === HAND_PROVISIONER || (f === HAND_CHEF && dishOf(r.id)?.effect.party === true);
}

/**
 * @param {{p: string, s: string, h: string, r: string, q: number, m: string|null, c: number, a?: boolean, u?: number|null, f?: number|null, v?: number|null, l?: (string|number)[][]|null, x?: number|null, g?: number[]|null, z?: number|null}} what
 * @param {CryptoKey|null} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number}} env
 * @returns {Promise<string>}
 */
export async function mintProductRecord({ p, s, h, r, q, m, c, a = false, u = null, f = null, v = null, l = null, x = null, g = null, z = null }, privateKey, { subtle, nowS }) {
  const claims = { p, s, h, r, q, m, c, i: nowS, ...(a ? { a: 1 } : {}), ...(u == null ? {} : { u }), ...(f == null ? {} : { f }), ...(v == null ? {} : { v }), ...(l == null ? {} : { l }), ...(x == null ? {} : { x }), ...(g == null ? {} : { g }), ...(z == null ? {} : { z }) };
  if (!productRecordValid(claims)) throw new TypeError('mintProductRecord refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${PRODUCT_RECORD_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${PRODUCT_RECORD_V}.${body}`)));
  const rec = `${PRODUCT_RECORD_V}.${body}.${_b64url.encode(sig)}`;
  if (rec.length > PRODUCT_RECORD_MAX) throw new RangeError('mintProductRecord made a record past its own bound');
  return rec;
}

/** @param {unknown} rec */
export function readProductRecord(rec) {
  if (typeof rec !== 'string' || rec.length > PRODUCT_RECORD_MAX) return null;
  const parts = rec.split('.');
  if (parts.length !== 3 || parts[0] !== PRODUCT_RECORD_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return productRecordValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}
/** @param {unknown} rec */
export const mintVersionOf = (rec) => readProductRecord(rec)?.v ?? 0;
/** @param {unknown} rec */
export const masterLinesOf = (rec) => readProductRecord(rec)?.l ?? null;
/** @param {unknown} rec */
export const runeOf = (rec) => { const z = readProductRecord(rec)?.z; return Number.isInteger(z) ? z : null; };

/**
 * @param {unknown} rec
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyProductRecord(rec, publicKey, { subtle }) {
  if (typeof rec !== 'string' || rec.length > PRODUCT_RECORD_MAX) return { ok: false, why: 'shape' };
  const parts = rec.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== PRODUCT_RECORD_V) return { ok: false, why: 'version' };
  if (!sig64) return { ok: false, why: 'unsigned' };
  const sig = _b64url.decode(sig64);
  if (!sig || sig.length !== SIG_BYTES) return { ok: false, why: 'sig-shape' };
  const raw = _b64url.decode(body);
  if (!raw) return { ok: false, why: 'body-shape' };
  let good = false;
  try { good = await subtle.verify({ name: 'Ed25519' }, publicKey, sig, enc.encode(`${v}.${body}`)); } catch { return { ok: false, why: 'verify-threw' }; }
  if (!good) return { ok: false, why: 'signature' };
  let claims;
  try { claims = JSON.parse(dec.decode(raw)); } catch { return { ok: false, why: 'json' }; }
  if (!productRecordValid(claims)) return { ok: false, why: 'claims' };
  return { ok: true, claims };
}
