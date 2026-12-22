// @ts-check
/* global atob, btoa */

import { validStaffEvent, STAFF_EVENT_ID_RE } from './staffEvent/staffEventLaw.js';
import { sanitizeName, NAME_MAX, streamsFoes } from './wire.js';
import { GUILD_ID_RE, GUILD_TAG_RE, GUILD_MEMBER_RE } from './guildLaw.js';
import { ribbonClaimOk } from './heraldryLaw.js';
import { worksOf } from './siegeRef.js';
import { houseClaimOk } from './houseLaw.js';
import { RESTART_SUBJECT } from './restartLaw.js';
import { homeMapIdOk, homeBuildingKeyOk, HOME_ORDER_KEYS_MAX } from './homeLaw.js';
import { venueHostClaimOk } from './venueLaw.js';

// Token: v1.<base64url claims>.<base64url 64-byte Ed25519 signature>. The version names the algorithm, read first.
export const TOKEN_V = 'v1';

export const PUBKEY_BYTES = 32;
export const SIG_BYTES = 64;

// The verifier bounds a token's whole lifetime, so a minter that raised its own limit is refused.
export const MAX_TTL_S = 300;

export const SKEW_S = 30;

export const ACCOUNT_KINDS = Object.freeze(['guest', 'linked']);

export const TITLES = Object.freeze(['founder', 'developer', 'dungeonmaster', 'disciple', 'apostle', 'hierophant', 'shadowfang', 'penitent', 'gatebreaker', 'herald', 'warden', 'protector', 'crowned', 'keeper', 'champion', 'grandchampion', 'arenachampion', 'aegis', 'primarch', 'crystalfist', 'hourbreaker', 'hoursfirst', 'iliacchampion', 'chaptermaster', 'chapterofficer', 'formermaster', 'highmaster', 'seasonmaster', 'ilovelamp', 'grandmaster', 'coilbreaker', 'spirewalker', 'beaconlighter', 'kynbane', 'unfallen', 'lonebeacon', 'battlemage', 'wellheadwalker', 'mastergallery', 'mastercairn', 'mastershade', 'masterwellhead', 'spirechampion', 'spirefirst', 'wikimaid', 'doorwarden', 'covenbane', 'weirwalker', 'hourwitness', 'satakalwitness', 'starwarden', 'witchwarden', 'hearthkeeper', 'skyfarer', 'nirnrootsage', 'bloodhound', 'beastbane', 'grandhuntsman', 'huntlegend', 'mastermining', 'masterlogging', 'masterherbalism', 'masterhunting', 'masterfishing', 'mastersmithing', 'masterbuilding', 'masteroutfitting', 'masterprovisioning', 'masterenchanting', 'serpenthunter', 'deepbane', 'cromwarksurvivor', 'heartwarden', 'barmaster', 'legendarybartender', 'furrowhand', 'harvestwarden', 'sheafsovereign', 'peddler', 'shopkeeper', 'tradesmerchant', 'merchantprince', 'coinsovereign', 'prospector', 'delver', 'deepwarden', 'masteroftheseam', 'dreamwalker', 'hoppingfantastic', 'bannerbearer', 'lakewarden', 'unsealed', 'lastverse', 'starbreaker', 'shorer', 'wabbajack', 'relief', 'spellsworn', 'veilbreaker', 'mourner', 'legendofthebay', 'lampwarden', 'trailbreaker', 'nightwatcher']);

export const SEAT_TITLES = Object.freeze(['warden', 'protector', 'crowned', 'keeper', 'champion']);
export const seatTitleClaimOk = (ts) => Array.isArray(ts) && ts.length === 2 && Number.isSafeInteger(ts[0]) && ts[0] >= 0 && ts[0] <= 0xffffffff
  && Number.isSafeInteger(ts[1]) && ts[1] >= 0 && ts[1] <= 9999;
export const CHAPTER_TITLES = Object.freeze(['chaptermaster', 'chapterofficer', 'formermaster', 'highmaster', 'seasonmaster']);
export const titleClaimed = (t) => SEAT_TITLES.includes(t) || CHAPTER_TITLES.includes(t);

export const AURAS = Object.freeze(['dagonfire', 'oblivionward', 'radiance', 'shadowcloak', 'seraphwings', 'resonance', 'turninghour', 'firsthour', 'maelstrom', 'beaconlight', 'burningstair', 'firstlight', 'lilacwarren', 'witchfire', 'sagesmoke', 'nyxveil', 'islandhero', 'sentinelbanner', 'hearthfire', 'gildedledger', 'goldenscales', 'orreryturning']);

export const GLYPHS = Object.freeze(['sprout', 'dev', 'mod', 'dm', 'disciple', 'apostle', 'hierophant', 'shadowfang', 'penitent', 'herald', 'tower', 'crownDF', 'crownWR', 'crownSN', 'laurel', 'aegis', 'primarch', 'crystalfist', 'wikimaid', 'nirnrootsage']);

export const GLYPHS_MAX = GLYPHS.length;

export const ICONS = Object.freeze(['tallowskull', 'twinmoons', 'wyrdcauldron', 'soulcake']);

export const RENOWN_MAX = 50;

export const renownIssuable = (lv) => Number.isSafeInteger(lv) && lv >= 1 && lv <= RENOWN_MAX;

const enc = new TextEncoder();
const dec = new TextDecoder();

const b64urlFromBytes = (bytes) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const bytesFromB64url = (s) => {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]+$/.test(s)) return null;
  let t = s.replace(/-/g, '+').replace(/_/g, '/');
  while (t.length % 4) t += '=';
  try {
    const bin = atob(t);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch { return null; }
};

/** @param {unknown} name */
export function nameIsIssuable(name) {
  return typeof name === 'string' && name.length > 0 && name.length <= NAME_MAX
    && sanitizeName(name) === name;
}

// Equal to ARENA_ELO_MIN, ARENA_ELO_MAX, ARENA_CL_MIN, and ARENA_CL_MAX in arenaLaw.js, which is not imported here.
/** @typedef {{s: string, n: string, k: 'guest'|'linked', i: number, e: number, t?: string, g?: string[], mu?: number, fz?: number, lv?: number, gi?: string, gt?: string, gm?: string, rc?: 0|1, ci?: string, au?: string, ar?: number, cl?: number, wa?: [number, 0|1], mk?: number, hn?: string, hc?: string, hb?: 1, hg?: number, hd?: 1, sy?: number, fo?: string}} Claims */
export const ARENA_RATING_MIN = 100;
export const ARENA_RATING_MAX = 4000;
export const CHARACTER_LEVEL_MIN = 1;
export const CHARACTER_LEVEL_MAX = 1000;
export const characterLevelIssuable = (cl) => Number.isSafeInteger(cl) && cl >= CHARACTER_LEVEL_MIN && cl <= CHARACTER_LEVEL_MAX;
// Equal to ARMS_TOP_MAX in siegeRef.js.
export const TOKEN_ARMS_TOP_MAX = 32;
export const armsIssuable = (wa) => Array.isArray(wa) && wa.length === 2 && Number.isSafeInteger(wa[0]) && wa[0] >= 0 && wa[0] <= TOKEN_ARMS_TOP_MAX && (wa[1] === 0 || wa[1] === 1);

export const ID_RE = /^[A-Za-z0-9_-]{4,40}$/;
export const REALM_CHARACTER_RE = /^r[0-9a-f]{20}$/;

export function guildClaimsValid(c) {
  if (c?.gi === undefined && c?.gt === undefined && c?.gm === undefined) return true;
  return typeof c.gi === 'string' && GUILD_ID_RE.test(c.gi)
    && typeof c.gt === 'string' && GUILD_TAG_RE.test(c.gt)
    && typeof c.gm === 'string' && GUILD_MEMBER_RE.test(c.gm);
}

export function claimsValid(c, { maxTtlS = MAX_TTL_S } = {}) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  if (!nameIsIssuable(c.n)) return false;
  if (!ACCOUNT_KINDS.includes(c.k)) return false;
  if (c.t !== undefined && !TITLES.includes(c.t)) return false;
  if (titleClaimed(c.t) ? !seatTitleClaimOk(c.ts) : c.ts !== undefined) return false;
  if (c.pi !== undefined && !ICONS.includes(c.pi)) return false;
  if (c.au !== undefined && !AURAS.includes(c.au)) return false;
  if (c.rb !== undefined && !ribbonClaimOk(c.rb)) return false;
  if (c.g !== undefined) {
    if (!Array.isArray(c.g) || c.g.length > GLYPHS_MAX) return false;
    if (!c.g.every((g) => GLYPHS.includes(g))) return false;
    if (new Set(c.g).size !== c.g.length) return false;
  }
  if (c.gx !== undefined) {
    if (!Array.isArray(c.gx) || !c.gx.length || !Array.isArray(c.g)) return false;
    if (!c.gx.every((g) => c.g.includes(g)) || new Set(c.gx).size !== c.gx.length) return false;
  }
  if (c.mu !== undefined && (!Number.isSafeInteger(c.mu) || c.mu <= c.i)) return false;
  if (c.fz !== undefined && (!Number.isSafeInteger(c.fz) || c.fz <= c.i)) return false;
  if (c.lv !== undefined && !renownIssuable(c.lv)) return false;
  if (!guildClaimsValid(c)) return false;
  if (c.rc !== undefined && c.rc !== 0 && c.rc !== 1) return false;
  if (c.ci !== undefined && !(c.rc === 1 && typeof c.ci === 'string' && REALM_CHARACTER_RE.test(c.ci))) return false;
  if (c.ar !== undefined && !(Number.isSafeInteger(c.ar) && c.ar >= ARENA_RATING_MIN && c.ar <= ARENA_RATING_MAX)) return false;
  if (c.cl !== undefined && !characterLevelIssuable(c.cl)) return false;
  if (c.wa !== undefined && !(c.rc === 1 && armsIssuable(c.wa))) return false;
  // BUNNYFALL (2026-12-04, kit ladder): the Mining Society's rung a realm character holds, 1..4 (absent: none)
  if (c.mk !== undefined && !(c.rc === 1 && Number.isSafeInteger(c.mk) && c.mk >= 1 && c.mk <= 4)) return false;
  if (!houseClaimOk(c)) return false;
  if (c.hd !== undefined && c.hd !== 1) return false;
  if (c.vn !== undefined && c.vn !== 1) return false;
  if (c.sy !== undefined && !(Number.isSafeInteger(c.sy) && c.sy > c.i)) return false;   // BUNNYFALL RP: a storyteller's grant, until (net/storytellerLaw.js)
  if (c.vh !== undefined && !venueHostClaimOk(c.vh)) return false;   // BUNNYFALL RP: venues the account hosts in (net/venueLaw.js, D-13)
  if (c.fo !== undefined && !(c.hd === 1 && typeof c.fo === 'string' && ID_RE.test(c.fo) && c.fo !== c.s)) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i) return false;
  if (c.e - c.i > maxTtlS) return false;
  return true;
}

export const TOKEN_MAX_CHARS = 1024;
// Equal to the body bound in TOKEN_RE of wire.js.
export const TOKEN_BODY_MAX = 864;
export const tokenBodyOf = (/** @type {string} */ token) => String(token ?? '').split('.')[1] ?? '';

/**
 * @param {{s:string, n:string, k:'guest'|'linked', t?:string, ts?:number[], g?:string[], mu?:number, fz?:number, lv?:number, gi?:string, gt?:string, gm?:string, rc?:0|1, ci?:string, au?:string, pi?:string, rb?:number[], gx?:string[], ar?:number, cl?:number, wa?:[number, 0|1], mk?:number, hn?:string, hc?:string, hb?:1, hg?:number, hd?:1, vn?:1, sy?:number, fo?:string, vh?:number[][]}} who
 * @param {CryptoKey} privateKey
 * @param {{subtle: SubtleCrypto, nowS: number, ttlS?: number}} env
 * @returns {Promise<string>}
 */
export async function mintToken(who, privateKey, { subtle, nowS, ttlS = MAX_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintToken needs an integer epoch-seconds clock');
  // Optional claims are written only when set, so a token without them has the bytes it always had.
  const claims = { s: who?.s, n: who?.n, k: who?.k, i: nowS, e: nowS + ttlS };
  if (who?.t !== undefined) claims.t = who.t;
  if (who?.ts !== undefined) claims.ts = who.ts;
  if (who?.g !== undefined && who.g.length) claims.g = who.g;
  if (who?.mu !== undefined) claims.mu = who.mu;
  if (who?.fz !== undefined) claims.fz = who.fz;
  if (who?.lv !== undefined) claims.lv = who.lv;
  if (who?.gi !== undefined || who?.gt !== undefined || who?.gm !== undefined) Object.assign(claims, { gi: who.gi, gt: who.gt, gm: who.gm });
  if (who?.rc !== undefined) claims.rc = who.rc;
  if (who?.ci !== undefined) claims.ci = who.ci;
  if (who?.au !== undefined) claims.au = who.au;
  if (who?.pi !== undefined) claims.pi = who.pi;
  if (who?.rb !== undefined) claims.rb = who.rb;
  if (who?.gx !== undefined && who.gx.length) claims.gx = who.gx;
  if (who?.ar !== undefined) claims.ar = who.ar;
  if (who?.cl !== undefined) claims.cl = who.cl;
  if (who?.wa !== undefined) claims.wa = who.wa;
  if (who?.mk !== undefined) claims.mk = who.mk;   // BUNNYFALL (2026-12-04, kit ladder)
  if (who?.hn !== undefined) { claims.hn = who.hn; for (const k of /** @type {const} */ (['hc', 'hb', 'hg'])) if (who[k] !== undefined) claims[k] = who[k]; }
  if (who?.hd !== undefined) claims.hd = who.hd;
  if (who?.vn !== undefined) claims.vn = who.vn;
  if (who?.sy !== undefined) claims.sy = who.sy;
  if (who?.vh !== undefined) claims.vh = who.vh;   // BUNNYFALL RP: venues hosted (venueLaw.js, D-13)
  if (who?.fo !== undefined) claims.fo = who.fo;
  if (!claimsValid(claims)) throw new TypeError('mintToken refused a claim set it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

async function sealClaims(claims, privateKey, subtle) {
  const body = b64urlFromBytes(enc.encode(JSON.stringify(claims)));
  const signed = enc.encode(`${TOKEN_V}.${body}`);
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, signed));
  return `${TOKEN_V}.${body}.${b64urlFromBytes(sig)}`;
}

/**
 * @param {unknown} token
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, maxTtlS?: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: Claims} | {ok: false, why: string}>}
 */
export async function verifyToken(token, publicKey, { subtle, nowS, maxTtlS = MAX_TTL_S, skewS = SKEW_S }) {
  return openSealed(token, publicKey, { subtle, nowS, skewS, valid: (c) => claimsValid(c, { maxTtlS }) });
}

// Version first, then signature, then claims: nothing is read from the payload before the signature passes.
/**
 * @param {unknown} token
 * @param {CryptoKey} publicKey
 * @param {{subtle: SubtleCrypto, nowS: number, skewS: number, valid: (c: any) => boolean}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
async function openSealed(token, publicKey, { subtle, nowS, skewS, valid }) {
  if (typeof token !== 'string' || token.length > TOKEN_MAX_CHARS) return { ok: false, why: 'shape' };
  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== TOKEN_V) return { ok: false, why: 'version' };

  const sig = bytesFromB64url(sig64);
  if (!sig || sig.length !== SIG_BYTES) return { ok: false, why: 'sig-shape' };
  const raw = bytesFromB64url(body);
  if (!raw) return { ok: false, why: 'body-shape' };

  let good = false;
  try {
    good = await subtle.verify({ name: 'Ed25519' }, publicKey, sig, enc.encode(`${v}.${body}`));
  } catch { return { ok: false, why: 'verify-threw' }; }
  if (!good) return { ok: false, why: 'signature' };

  let claims;
  try { claims = JSON.parse(dec.decode(raw)); } catch { return { ok: false, why: 'json' }; }
  if (!valid(claims)) return { ok: false, why: 'claims' };

  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}

export const ORDER_KINDS = Object.freeze(['mute', 'renown', 'guild', 'guildout', 'siege', 'stake', 'deck', 'remains', 'home', 'egopen', 'egadmit', 'ban', 'smsg', 'staffcut', 'hide', 'freeze', 'staffline', 'sevent', 'restart']);
export const ORDER_TTL_S = 60;
const HIDE_ORDER_KEYS = Object.freeze(['o', 's', 'hd', 'i', 'e']);

// An order has `o` and never `n` or `k`, and each kind carries only its own fields, so it is never an identity.
export function orderValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  if (!ORDER_KINDS.includes(c.o)) return false;
  if (c.n !== undefined || c.k !== undefined) return false;
  if (typeof c.s !== 'string' || !ID_RE.test(c.s)) return false;
  const noGuild = c.gi === undefined && c.gt === undefined && c.gm === undefined;
  if (c.o === 'mute' && (!Number.isSafeInteger(c.mu) || c.mu < 0 || c.lv !== undefined || !noGuild)) return false;
  if (c.o === 'renown' && (!renownIssuable(c.lv) || c.mu !== undefined || !noGuild)) return false;
  if (c.o === 'guild' && (!guildClaimsValid(c) || c.mu !== undefined || c.lv !== undefined)) return false;
  if (c.o === 'guildout' && (typeof c.gi !== 'string' || !GUILD_ID_RE.test(c.gi) || c.gt !== undefined
    || (c.gm !== undefined && (typeof c.gm !== 'string' || !GUILD_MEMBER_RE.test(c.gm))) || c.mu !== undefined || c.lv !== undefined)) return false;
  const noSiege = SIEGE_PASS_FIELDS.every((f) => c[f] === undefined);
  if (c.o !== 'siege' && !noSiege) return false;
  if (c.o === 'siege' && (!siegePassValid(c) || c.mu !== undefined || c.lv !== undefined || !noGuild)) return false;
  const noStake = STAKE_FIELDS.every((f) => c[f] === undefined);
  if (c.o !== 'stake' && !noStake) return false;
  if (c.o === 'stake' && (!stakeOrderValid(c) || c.mu !== undefined || c.lv !== undefined || !noGuild || !noSiege)) return false;
  if (c.o !== 'deck' && c.dh !== undefined) return false;
  if (c.o === 'deck' && (typeof c.dh !== 'string' || !DECK_DIGEST_RE.test(c.dh) || c.mu !== undefined || c.lv !== undefined || !noGuild || !noSiege || !noStake)) return false;
  const noRemains = REMAINS_FIELDS.every((f) => c[f] === undefined);
  if (c.o !== 'remains' && !noRemains) return false;
  if (c.o === 'remains' && (!remainsOrderValid(c) || c.mu !== undefined || c.lv !== undefined || c.dh !== undefined || !noGuild || !noSiege || !noStake)) return false;
  const noHome = HOME_ORDER_FIELDS.every((f) => c[f] === undefined);
  if (c.o !== 'home' && !noHome) return false;
  if (c.o === 'home' && (!homeOrderValid(c) || c.mu !== undefined || c.lv !== undefined || c.dh !== undefined || !noGuild || !noSiege || !noStake || !noRemains)) return false;
  const noEg = EG_ORDER_FIELDS.every((f) => c[f] === undefined);
  const isEg = c.o === 'egopen' || c.o === 'egadmit';
  if (!isEg && !noEg) return false;
  if (isEg && (!egOrderValid(c) || c.mu !== undefined || c.lv !== undefined || c.dh !== undefined || !noGuild || !noSiege || !noStake || !noRemains)) return false;
  if (c.o !== 'ban' && c.bn !== undefined) return false;
  if (c.o === 'ban' && (!Number.isSafeInteger(c.bn) || c.bn < 0 || c.mu !== undefined || c.lv !== undefined || c.dh !== undefined || !noGuild || !noSiege || !noStake || !noRemains || !noHome || !noEg)) return false;
  if (c.o !== 'smsg' && c.mi !== undefined) return false;
  if (c.o === 'smsg' && (typeof c.mi !== 'string' || !ID_RE.test(c.mi) || c.mu !== undefined || c.lv !== undefined || c.dh !== undefined || c.bn !== undefined || !noGuild || !noSiege || !noStake || !noRemains || !noHome || !noEg)) return false;
  if (c.o === 'staffcut' && (c.mu !== undefined || c.lv !== undefined || c.dh !== undefined || !noGuild || !noSiege || !noStake || !noRemains || !noHome || !noEg)) return false;
  if (c.o !== 'hide' && c.hd !== undefined) return false;
  if (c.o === 'hide' && (c.hd !== 0 || Object.keys(c).some((k) => !HIDE_ORDER_KEYS.includes(k)))) return false;
  const staffField = STAFF_ORDER_FIELDS[/** @type {'freeze'|'staffline'} */ (c.o)];
  if (staffField) {
    if (!Object.keys(c).every((k) => k === 'o' || k === 's' || k === 'i' || k === 'e' || k === staffField)) return false;
    if (!Number.isSafeInteger(c[staffField]) || c[staffField] < (c.o === 'freeze' ? 0 : 1)) return false;
  } else if (c.fz !== undefined || c.sl !== undefined) return false;
  if (c.o !== 'sevent' && (c.op !== undefined || c.ev !== undefined || c.ei !== undefined)) return false;
  if (c.o === 'sevent' && !staffEventOrderValid(c)) return false;
  if (c.o !== 'restart' && c.ra !== undefined) return false;
  if (c.o === 'restart' && !restartOrderValid(c)) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > ORDER_TTL_S) return false;
  return true;
}
const RESTART_ORDER_KEYS = Object.freeze(['o', 's', 'ra', 'i', 'e']);
function restartOrderValid(c) {
  if (Object.keys(c).some((k) => !RESTART_ORDER_KEYS.includes(k))) return false;
  return c.s === RESTART_SUBJECT && Number.isSafeInteger(c.ra) && c.ra >= 0;
}
export async function mintRestartOrder({ ra }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintRestartOrder needs an integer epoch-seconds clock');
  const claims = { o: 'restart', s: RESTART_SUBJECT, ra, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintRestartOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}
const SEVENT_ORDER_KEYS = Object.freeze(['o', 's', 'op', 'ev', 'ei', 'i', 'e']);
function staffEventOrderValid(c) {
  if (Object.keys(c).some((k) => !SEVENT_ORDER_KEYS.includes(k))) return false;
  if (c.op === 'start') return c.ei === undefined && validStaffEvent(c.ev) !== null;
  if (c.op === 'end' || c.op === 'boss') return c.ev === undefined && typeof c.ei === 'string' && STAFF_EVENT_ID_RE.test(c.ei);
  return c.op === 'look' && c.ev === undefined && c.ei === undefined;
}

// Home order: `bm` is the town's map id, `bu` the buildings that gained a home, `bd` those that lost one.
export const HOME_ORDER_FIELDS = Object.freeze(['bm', 'bu', 'bd']);
export function homeOrderValid(c) {
  if (!homeMapIdOk(c.bm)) return false;
  const on = c.bu ?? [], off = c.bd ?? [];
  if (!Array.isArray(on) || !Array.isArray(off) || (c.bu !== undefined && !on.length) || (c.bd !== undefined && !off.length)) return false;
  const all = [...on, ...off];
  return all.length > 0 && all.length <= HOME_ORDER_KEYS_MAX && all.every(homeBuildingKeyOk) && new Set(all).size === all.length;
}
export async function mintHomeOrder({ s, bm, bu = [], bd = [] }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintHomeOrder needs an integer epoch-seconds clock');
  const claims = { o: 'home', s, bm, ...(bu.length ? { bu: [...bu] } : {}), ...(bd.length ? { bd: [...bd] } : {}), i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintHomeOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

// Stake order: account `s` holds `ca` gold as stake `cj` for table `ct` of room `cr` at big blind `cb`.
export const STAKE_FIELDS = Object.freeze(['cj', 'cr', 'ct', 'ca', 'cb']);
export const STAKE_ID_RE = /^[a-z0-9]{16,32}$/;
export const STAKE_ROOM_RE = /^interior:[A-Za-z0-9._:-]{1,80}$/;
export const STAKE_GOLD_MAX = 1_000_000;
export function stakeOrderValid(c) {
  if (typeof c.cj !== 'string' || !STAKE_ID_RE.test(c.cj) || typeof c.cr !== 'string' || !STAKE_ROOM_RE.test(c.cr)) return false;
  if (!Number.isInteger(c.ct) || c.ct < 0 || c.ct > 15) return false;
  if (!Number.isSafeInteger(c.ca) || c.ca < 1 || c.ca > STAKE_GOLD_MAX || !Number.isSafeInteger(c.cb) || c.cb < 1) return false;
  return true;
}

export async function mintStakeOrder({ s, cj, cr, ct, ca, cb }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintStakeOrder needs an integer epoch-seconds clock');
  const claims = { o: 'stake', s, cj, cr, ct, ca, cb, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintStakeOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

// Verifies against the order's own issue time, so an order past its minute can still be voided by the room.
export async function verifyStakeOrderAnyAge(token, publicKey, { subtle }) {
  if (!(typeof token === 'string' && token.length <= TOKEN_MAX_CHARS)) return { ok: false, why: 'shape' };
  const raw = bytesFromB64url(token.split('.')[1] ?? '');
  let i = null;
  try { i = raw ? JSON.parse(dec.decode(raw))?.i : null; } catch { i = null; }
  if (!Number.isSafeInteger(i)) return { ok: false, why: 'shape' };
  return openSealed(token, publicKey, { subtle, nowS: i, skewS: 0, valid: (c) => orderValid(c) && c.o === 'stake' });
}

// Remains order: `wr` id, `wn` record count, `wh` digest of the records, `wm` the one room it may be laid in.
export const REMAINS_FIELDS = Object.freeze(['wr', 'wh', 'wn', 'wm', 'wk', 'wi', 'wg', 'we']);
export const REMAINS_ID_RE = /^[0-9a-f]{12}$/;
// Equal to WILD_REMAINS_ITEMS_MAX in src/net/wire.js.
export const REMAINS_RECORDS_MAX = 96;
export function remainsOrderValid(c) {
  if (typeof c.wr !== 'string' || !REMAINS_ID_RE.test(c.wr) || typeof c.wh !== 'string' || !DECK_DIGEST_RE.test(c.wh)) return false;
  if (!Number.isSafeInteger(c.wn) || c.wn < 0 || c.wn > REMAINS_RECORDS_MAX) return false;
  if (typeof c.wm !== 'string' || c.wm.length > 64 || !streamsFoes(c.wm)) return false;
  if (c.wg !== undefined && !(typeof c.wg === 'string' && GUILD_ID_RE.test(c.wg))) return false;
  if (c.wk === undefined && c.wi === undefined) return c.we === undefined;
  if (c.we !== undefined && c.we !== 1) return false;
  return typeof c.wk === 'string' && ID_RE.test(c.wk) && c.wk !== c.s && Number.isSafeInteger(c.wi) && c.wi >= 0 && c.wi < c.wn;
}
export async function mintRemainsOrder({ s, wr, wh, wn, wm, wk = undefined, wi = undefined, wg = undefined, we = undefined }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintRemainsOrder needs an integer epoch-seconds clock');
  const claims = { o: 'remains', s, wr, wh, wn, wm, ...(wk !== undefined ? { wk, wi } : {}), ...(wg !== undefined ? { wg } : {}), ...(we !== undefined ? { we } : {}), i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintRemainsOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}
export async function remainsDigest(/** @type {any[]} */ records, { subtle }) {
  const d = new Uint8Array(await subtle.digest('SHA-256', enc.encode(JSON.stringify(records))));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Breach order: `eb` breach id, `ez` order id, `ew` start Redoubt, `rh` 1 for a Rehearsal, `ewg` the Wager.
// The Wager rides `ewg`, because `wg` is the remains order's guild field.
export const EG_ORDER_FIELDS = Object.freeze(['eb', 'ez', 'ew', 'rh', 'ewg']);
export const EG_ORDER_BREACH_RE = /^[0-9a-f]{16}$/;
export const EG_ORDER_ZID_RE = /^[a-z0-9]{16,32}$/;
export const EG_ORDER_START_MAX = 999;
// Equal to EG_WAGER_MAX in src/net/eliteGates/egStartLaw.js.
export const EG_ORDER_WAGER_MAX = 3;
export function egOrderValid(c) {
  if (typeof c.eb !== 'string' || !EG_ORDER_BREACH_RE.test(c.eb) || typeof c.ez !== 'string' || !EG_ORDER_ZID_RE.test(c.ez)) return false;
  if (!Number.isSafeInteger(c.ew) || c.ew < 0 || c.ew > EG_ORDER_START_MAX) return false;
  if (c.rh !== undefined && !(c.o === 'egopen' && c.rh === 1)) return false;
  if (c.ewg !== undefined && !(c.o === 'egopen' && c.rh === undefined && Array.isArray(c.ewg) && c.ewg.length >= 1 && c.ewg.length <= EG_ORDER_WAGER_MAX
    && c.ewg.every((d) => Number.isSafeInteger(d) && d >= 0 && d <= 31) && new Set(c.ewg).size === c.ewg.length)) return false;
  return true;
}
export async function verifyEgOpenAnyAge(token, publicKey, { subtle }) {
  if (!(typeof token === 'string' && token.length <= TOKEN_MAX_CHARS)) return { ok: false, why: 'shape' };
  const raw = bytesFromB64url(token.split('.')[1] ?? '');
  let i = null;
  try { i = raw ? JSON.parse(dec.decode(raw))?.i : null; } catch { i = null; }
  if (!Number.isSafeInteger(i)) return { ok: false, why: 'shape' };
  return openSealed(token, publicKey, { subtle, nowS: i, skewS: 0, valid: (c) => orderValid(c) && c.o === 'egopen' });
}
export async function mintEgOrder({ o, s, eb, ez, ew = 0, rh = undefined, ewg = undefined }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintEgOrder needs an integer epoch-seconds clock');
  const claims = { o, s, eb, ez, ew, ...(rh === 1 ? { rh } : {}), ...(Array.isArray(ewg) && ewg.length ? { ewg: [...ewg] } : {}), i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintEgOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export const DECK_DIGEST_RE = /^[0-9a-f]{64}$/;
// A deck's digest is SHA-256 of its card ids sorted and comma-joined, so card order does not matter.
export const deckDigestText = (/** @type {string[]} */ ids) => [...ids].map(String).sort().join(',');
export async function deckDigest(/** @type {string[]} */ ids, { subtle }) {
  const d = new Uint8Array(await subtle.digest('SHA-256', enc.encode(deckDigestText(ids))));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function mintDeckOrder({ s, dh }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintDeckOrder needs an integer epoch-seconds clock');
  const claims = { o: 'deck', s, dh, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintDeckOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

// Siege pass: `sk` seat, `sw` week, `sd` side, `sn` kind, `st` seat type, `sb`/`se` window, `sf` field, `sx` works.
export const SIEGE_PASS_FIELDS = Object.freeze(['sk', 'sw', 'sd', 'st', 'sn', 'sb', 'se', 'sf', 'sx']);
export const SIEGE_PASS_SIDES = Object.freeze(['attack', 'defend', 'watch', 'duel']);
export const siegePassPoints = (tier, kind = 'siege') => (kind === 'royal' ? 1 : tier === 'crown' ? 7 : 6);
export const SIEGE_PASS_COORD_MAX = 1e9;
export const SIEGE_PASS_SPAN_S = 2 * 3600;
export const ROYAL_PASS_SPAN_S = 7 * 24 * 3600;
const coordOk = (v) => Number.isSafeInteger(v) && Math.abs(v) <= SIEGE_PASS_COORD_MAX;
export function siegePassValid(c) {
  if (!Number.isSafeInteger(c.sk) || c.sk < 0 || c.sk > 0xffffffff || !Number.isSafeInteger(c.sw) || c.sw < 0) return false;
  const royal = c.sn === 'royal';
  if (!SIEGE_PASS_SIDES.includes(c.sd) || (c.st !== 'palace' && c.st !== 'crown') || (c.sn !== 'siege' && c.sn !== 'tourney' && c.sn !== 'revolt' && !royal)) return false;
  if (royal ? c.st !== 'crown' || (c.sd !== 'duel' && c.sd !== 'watch') : c.sd === 'duel') return false;
  if (c.sn === 'revolt' && c.sd === 'attack') return false;
  if (!Number.isSafeInteger(c.sb) || c.sb <= 0 || !Number.isSafeInteger(c.se) || c.se <= c.sb || c.se - c.sb > (royal ? ROYAL_PASS_SPAN_S : SIEGE_PASS_SPAN_S)) return false;
  if (c.sx !== undefined && (c.sn !== 'siege' || !worksOf(c.sx, c.st, c.sn))) return false;
  return siegeFieldValid(c.sf, c.st, c.sn);
}
export function siegeFieldValid(sf, tier, kind = 'siege') {
  if (!Array.isArray(sf) || sf.length !== siegePassPoints(tier, kind)) return false;
  return sf.every((p) => Array.isArray(p) && p.length === 2 && coordOk(p[0]) && coordOk(p[1]));
}

export async function mintSiegeOrder({ s, sk, sw, sd, st, sn, sb, se, sf, sx }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintSiegeOrder needs an integer epoch-seconds clock');
  const claims = { o: 'siege', s, sk, sw, sd, st, sn, sb, se, sf, ...(sx === undefined || sx === null ? {} : { sx }), i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintSiegeOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export async function mintOrder({ s, mu }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintOrder needs an integer epoch-seconds clock');
  const claims = { o: 'mute', s, mu, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export async function mintBanOrder({ s, bn }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintBanOrder needs an integer epoch-seconds clock');
  const claims = { o: 'ban', s, bn, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintBanOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export async function mintStaffMessageOrder({ s, mi }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintStaffMessageOrder needs an integer epoch-seconds clock');
  const claims = { o: 'smsg', s, mi, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintStaffMessageOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export async function mintStaffEventOrder({ s, op, ev, ei }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintStaffEventOrder needs an integer epoch-seconds clock');
  const claims = { o: 'sevent', s, op, ...(ev !== undefined ? { ev } : {}), ...(ei !== undefined ? { ei } : {}), i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintStaffEventOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export async function mintStaffCutOrder({ s }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintStaffCutOrder needs an integer epoch-seconds clock');
  const claims = { o: 'staffcut', s, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintStaffCutOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export const STAFF_ORDER_FIELDS = Object.freeze({ freeze: 'fz', staffline: 'sl' });
export async function mintFreezeOrder({ s, fz }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintFreezeOrder needs an integer epoch-seconds clock');
  const claims = { o: 'freeze', s, fz, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintFreezeOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}
export async function mintStaffLineOrder({ s, sl }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintStaffLineOrder needs an integer epoch-seconds clock');
  const claims = { o: 'staffline', s, sl, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintStaffLineOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export async function mintRenownOrder({ s, lv }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintRenownOrder needs an integer epoch-seconds clock');
  const claims = { o: 'renown', s, lv, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintRenownOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export async function mintGuildOrder({ s, gi, gt, gm }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintGuildOrder needs an integer epoch-seconds clock');
  const claims = { o: 'guild', s, i: nowS, e: nowS + ttlS };
  if (gi !== undefined || gt !== undefined || gm !== undefined) Object.assign(claims, { gi, gt, gm });
  if (!orderValid(claims)) throw new TypeError('mintGuildOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export async function mintGuildOutOrder({ s, gi, gm }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintGuildOutOrder needs an integer epoch-seconds clock');
  const claims = { o: 'guildout', s, gi, i: nowS, e: nowS + ttlS };
  if (gm !== undefined) claims.gm = gm;
  if (!orderValid(claims)) throw new TypeError('mintGuildOutOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

export async function mintHideOrder({ s }, privateKey, { subtle, nowS, ttlS = ORDER_TTL_S }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintHideOrder needs an integer epoch-seconds clock');
  const claims = { o: 'hide', s, hd: 0, i: nowS, e: nowS + ttlS };
  if (!orderValid(claims)) throw new TypeError('mintHideOrder refused an order it could not verify');
  return sealClaims(claims, privateKey, subtle);
}

// The caller names the kind, so an order carried to another kind's door is refused.
export async function verifyOrder(token, publicKey, { subtle, nowS, skewS = SKEW_S, kind }) {
  if (!ORDER_KINDS.includes(kind)) return { ok: false, why: 'kind' };
  return openSealed(token, publicKey, { subtle, nowS, skewS, valid: (c) => orderValid(c) && c.o === kind });
}

/**
 * @param {Uint8Array|ArrayBuffer} raw
 * @param {{subtle: SubtleCrypto}} env
 */
export async function importPublicKey(raw, { subtle }) {
  if (!raw) return null;
  const bytes = new Uint8Array(raw instanceof Uint8Array ? raw : new Uint8Array(raw));
  if (bytes.length !== PUBKEY_BYTES) return null;
  try {
    return await subtle.importKey('raw', bytes, { name: 'Ed25519' }, false, ['verify']);
  } catch { return null; }
}

export async function importPublicKeyB64(s, { subtle }) {
  const bytes = bytesFromB64url(String(s ?? ''));
  return bytes ? importPublicKey(bytes, { subtle }) : null;
}

export const _b64url = { encode: b64urlFromBytes, decode: bytesFromB64url };
