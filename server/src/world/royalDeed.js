// @ts-check
// ROYAL CARAVAN (phase D): the relay asks the account service, once per account while this room lives, whether the
// account's online saves hold a Royal Caravan. Until the answer comes, live frames pass as they are; once it is no,
// that account's royal kind is stripped from its live team record and never stored in a park record. Without a
// ROYAL_DEED_URL or a signing key, the royal kind passes as it always did, and the room says so once in its log.
import { sealRoyalDeed, ROYAL_DEED_V, ROYAL_DEED_SIG_HEADER, ROYAL_DEED_POST_MS, ROYAL_WK } from '../../../src/net/royalWagon/royalDeed.js';
import { ID_RE } from '../../../src/net/identityToken.js';
import { royalRuns } from '../../../src/net/royalWagon/royalWagonLaw.js';
import { ONLINE_CHECKPOINT_MS } from '../../../src/saves/onlineCheckpoint.js';

// A failed ask (no answer, a refusal) is asked again after this long, so a service that is down costs one post a minute.
export const ROYAL_DEED_RETRY_MS = 60_000;
// A no is asked again after this long: a royal just bought reaches the service at the next online checkpoint.
// While it is asked again, the old no stands.
export const ROYAL_DEED_NO_MS = ONLINE_CHECKPOINT_MS;
// The accounts a room remembers; the oldest is forgotten first.
export const ROYAL_DEEDS_MAX = 512;

/** The switch (src/mods/contentOff.js royalWagon); a test may stand in for it with `room._royalRuns`. @param {any} room */
export const royalRelayRuns = (room) => !!(room?._royalRuns ?? royalRuns)();

/** @param {any} env */
export const royalDeedOn = (env) => typeof env?.ROYAL_DEED_URL === 'string' && env.ROYAL_DEED_URL.startsWith('https://') && !!env.GATE_SIGNING_KEY;

/** @param {any} room */
function sleeping(room) {
  if (royalDeedOn(room.env)) return false;
  if (!room._royalDeedSaid) { room._royalDeedSaid = true; console.warn('[royal] no ROYAL_DEED_URL or signing key: the royal kind passes unchecked'); }
  return true;
}

/** @param {any} room @param {string} sub @returns {Promise<boolean|null>} */
async function askDeed(room, sub) {
  try {
    const id = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const sealed = await sealRoyalDeed({ v: ROYAL_DEED_V, id, at: Date.now(), s: sub }, await room._receiptKeyOf(), { subtle: crypto.subtle });
    if (!sealed) return null;
    const url = room.env.ROYAL_DEED_URL;
    const init = { method: 'POST', headers: { 'content-type': 'application/json', [ROYAL_DEED_SIG_HEADER]: sealed.sig }, body: sealed.body, signal: AbortSignal.timeout(ROYAL_DEED_POST_MS) };
    const svc = room.env?.ACCOUNTS;
    const res = typeof svc?.fetch === 'function' ? await svc.fetch(new Request(url, init)) : await fetch(url, init);
    if (!res.ok) { console.warn('[royal] the service said', res.status); return null; }
    const owns = (await res.json())?.owns;
    return typeof owns === 'boolean' ? owns : null;
  } catch (e) { console.warn('[royal] deed post failed', /** @type {any} */ (e)?.message ?? e); return null; }
}

/** @param {any} room @param {unknown} sub @param {number} [now] */
function deedOf(room, sub, now = Date.now()) {
  if (typeof sub !== 'string' || !ID_RE.test(sub)) return null;
  /** @type {Map<string, { owns: boolean|null, p: Promise<boolean|null>|null, retryAt: number }>} */
  const deeds = (room._royalDeeds ??= new Map());
  const had = deeds.get(sub);
  if (had && (had.owns === true || had.p || now < had.retryAt)) return had;
  const e = had ?? { owns: null, p: null, retryAt: 0 };
  e.p = askDeed(room, sub).then((owns) => {
    e.p = null;
    if (owns === null) { e.retryAt = Date.now() + ROYAL_DEED_RETRY_MS; return e.owns; }
    e.owns = owns;
    if (owns === false) e.retryAt = Date.now() + ROYAL_DEED_NO_MS;
    return owns;
  });
  deeds.delete(sub);
  deeds.set(sub, e);
  while (deeds.size > ROYAL_DEEDS_MAX) deeds.delete(/** @type {string} */ (deeds.keys().next().value));
  return e;
}

/** @param {any} rec */
const withoutKind = (rec) => { const out = { ...rec }; delete out.wk; return out; };

/** True or false once the service answered, null while the answer is pending (or the account has no subject).
 *  @param {any} room @param {unknown} sub @returns {boolean|null} */
export function royalOwns(room, sub) {
  if (typeof sub !== 'string' || !ID_RE.test(sub)) return false;
  return deedOf(room, sub)?.owns ?? null;
}

/** A live team record (`hv` in a cell's foes frame) loses its royal kind once its sender is known not to own one.
 *  Every other frame comes back as the very same `data` and `message`.
 *  @param {any} room @param {any} a @param {any} data @param {string} message @param {boolean} runs */
export function royalHv(room, a, data, message, runs) {
  if (!runs || data?.hv?.wk !== ROYAL_WK || sleeping(room) || royalOwns(room, a?.sub) !== false) return { data, message };
  const out = { ...data, hv: withoutKind(data.hv) };
  let frame;
  try { frame = JSON.parse(message); } catch { return { data: out, message }; }
  return { data: out, message: JSON.stringify({ ...frame, data: out }) };
}

/** A park record keeps its royal kind only for an account known to own one: it waits for the answer, at most
 *  `waitMs`, and without one stores the record without `wk`.
 *  @param {any} room @param {any} a @param {any} r @param {boolean} runs @param {number} [waitMs] */
export async function royalParkRecord(room, a, r, runs, waitMs = ROYAL_DEED_POST_MS) {
  if (!runs || r?.wk !== ROYAL_WK || sleeping(room)) return r;
  const plain = withoutKind(r);
  if (typeof a?.sub !== 'string' || !ID_RE.test(a.sub)) return plain;
  const e = deedOf(room, a.sub);
  let owns = e?.owns ?? null;
  if (owns !== true && e?.p) {
    let timer;
    owns = await Promise.race([e.p, new Promise((done) => { timer = setTimeout(() => done(null), waitMs); })]);
    clearTimeout(timer);
  }
  return owns === true ? r : plain;
}
