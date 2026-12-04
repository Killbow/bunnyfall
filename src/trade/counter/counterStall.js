// @ts-check
// BUNNYFALL: the market stall on the client (Merchant's Counter, Phase C; docs/superpowers/specs/2026-12-03-merchant-counter-phase-c-design.md).
// It talks to /v1/counter/stall (server-account/src/counterStall.js): renting at a town's Wagon Yard (a ten-minute hold,
// nothing paid), setting the stall down (the band's fee from the purse), renewing, packing up and repricing, and the
// standing stalls near the player. The acts that checkpoint go through `act` (the world's realmGoldAct door, as the League
// clerk's do, counterClerk.js): a paying act holds the purse through its `reserve` and carries a txn that a send whose
// answer was lost keeps, so asking again lands it once. `near` and `read` are plain reads (`api`), loaded the way camps
// are (homes/homeYards.js readCamps): when the player's map pixel changes and every 60 s while outdoors, never again
// before a failed read has waited.
import { counterRuns } from '../../net/counterLaw.js';
import { STALL_HOLD_S, stallFeeOf, stallOf, stallSpotOf } from '../../net/counterStallLaw.js';
import { walletReserve } from '../../net/realmGoldLaw.js';
import { accountRefusalText } from '../../net/accountClient.js';
import {
  counterRefusalText, stallYardLine, stallSetDownRow, stallRentedLine, stallPlacedLine, stallRenewedLine, stallPackedLine,
  stallRepricedLine, stallLapsedLine, stallRetryLine,
} from './counterWords.js';

/** How long a near read stands while the player keeps to one pixel. */
export const STALL_NEAR_S = 60;
/** A read that failed is not asked again for this long, whatever the pixel. */
export const STALL_READ_RETRY_S = 30;

/** @typedef {NonNullable<ReturnType<typeof stallOf>>} StallView */
/** @typedef {{ map: number, region: number, band: string, until: number }} StallHold */

/**
 * @param {{
 *   api: { counterStall: (body: any) => Promise<any> } | null,
 *   act: ((body: any, o?: { reserve?: (() => (() => void)) | null }) => Promise<any>) | null,
 *   character: () => string | null, say: (line: string) => void, bandOf: (mapId: number) => string | null,
 *   wallet?: ((region: number) => { gold: number, pay: (n: number) => any, credit?: (n: number) => void }) | null,
 *   pixel?: () => ({ px: number, py: number } | null), outside?: () => boolean,
 *   onHold?: ((held: StallHold) => void) | null, onLapse?: (() => void) | null, onStallUse?: ((stall: StallView) => void) | null,
 *   runs?: () => boolean, now?: () => number,
 * }} deps
 * `api.counterStall` posts a body as is (near, read, pack); `act` adds the character and the realm checkpoint (rent, place,
 * renew, reprice). `bandOf(map)` is the town's prosperity band today (trade/townEcon.js), null where it keeps none.
 * `onHold` opens the placement ghost (stallPlace.js) when a hold is given; `onLapse` closes it.
 */
export function createCounterStall(deps) {
  const runs = deps.runs ?? counterRuns;
  const now = deps.now ?? (() => Date.now() / 1000);
  const txnId = () => globalThis.crypto?.randomUUID?.() ?? `cs${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const usable = () => !!deps.act && runs();
  /** @type {StallView[]} */ let nearby = [];
  let nearKey = '', nearAt = -Infinity, failedAt = -Infinity, asking = false;
  /** @type {StallHold | null} */ let held = null;
  /** @type {StallView | null} */ let standing = null;
  let readAt = -Infinity, reading = false, busy = false, known = false;
  // Bumped by every answer that changes the hold or the stall here, so a read sent before one does not undo it.
  let changed = 0;
  // Bumped by every pack-up: a set-down or renewal sent before it that lands after it is not taken as the standing stall.
  let packs = 0;
  // Paying acts whose answer was lost, by what they pay for: the txn to resend, and the purse their first send holds.
  // The service answers a resent txn from its receipt before it checks the hold or the stall, so a resend settles a lost
  // answer either way: the act landed (paid once), or it is refused and the purse comes back.
  /** @type {Map<string, { txn: string, back: (() => void) | null, body: any, region: number }>} */
  const unanswered = new Map();
  /** @type {Map<string, Promise<any>>} */
  const settling = new Map();

  /** The hold, dropped (and the ghost closed) once its ten minutes have run. */
  function holdNow() {
    if (held && now() >= held.until) {
      held = null;
      deps.say(stallLapsedLine());
      deps.onLapse?.();
      // A set-down whose answer was lost still holds the purse: ask once more whether it landed.
      if (unanswered.has('place')) void settle('place');
    }
    return held;
  }
  const lapsed = (/** @type {StallView} */ s) => !(s.until > now());

  /** Asks for the stalls near the player when the pixel changed or the last answer is a minute old. */
  function load() {
    if (asking || !deps.api || !(deps.outside?.() ?? true)) return;
    const here = deps.pixel?.() ?? null;
    if (!here) return;
    const key = `${here.px},${here.py}`, t = now();
    if (t - failedAt < STALL_READ_RETRY_S) return;
    if (key === nearKey && t - nearAt < STALL_NEAR_S) return;
    asking = true;
    nearKey = key; nearAt = t;
    Promise.resolve(deps.api.counterStall({ op: 'near', px: here.px, py: here.py })).then((r) => {
      const list = r?.ok ? r.data?.stalls : null;
      if (!Array.isArray(list)) { failedAt = now(); return; }
      // A stall near marked `mine` is the account's, perhaps another character's: only this character's own read (or
      // its set-down and renewal) makes a stall the one it stands behind.
      nearby = list.map(stallOf).filter((s) => s !== null);
    }, () => { failedAt = now(); }).finally(() => { asking = false; });
    if (!known) void read();
  }

  /** The standing stalls near the player whose rental still runs; asks the service as camps do. @returns {StallView[]} */
  function near() {
    if (!runs()) return [];
    load();
    const out = nearby.filter((s) => !lapsed(s) && s.id !== standing?.id);
    if (standing && !lapsed(standing)) out.push(standing);
    return out;
  }

  /** The character's stall: the standing one, else the hold (`held: true`) while it runs, else null. */
  function mine() {
    if (standing && lapsed(standing)) { standing = null; if (unanswered.has('renew')) void settle('renew'); }
    if (standing) return standing;
    const h = holdNow();
    return h ? { held: /** @type {true} */ (true), ...h } : null;
  }

  /** Reads the character's own stall or hold from the service. A failed read waits before it is asked again. */
  async function read() {
    const character = deps.character();
    if (reading || !deps.api || !character || !runs()) return mine();
    if (now() - failedAt < STALL_READ_RETRY_S && readAt !== -Infinity) return mine();
    reading = true; readAt = now();
    const sentAt = changed;
    try {
      const r = await deps.api.counterStall({ op: 'read', character });
      if (!r?.ok || !r.data?.ok) { failedAt = now(); return mine(); }
      known = true;
      if (sentAt !== changed) return mine();
      standing = stallOf(r.data.stall);
      const h = r.data.held;
      if (h && Number.isSafeInteger(h.map) && held?.map !== h.map) {
        // The service's clock is not ours: a hold read back is given what is left of ten minutes at most.
        held = { map: h.map, region: held?.region ?? 0, band: held?.band ?? deps.bandOf(h.map) ?? '', until: now() + Math.min(STALL_HOLD_S, Math.max(0, Number(h.until) - now())) };
      } else if (!h) held = null;
    } catch { failedAt = now(); } finally { reading = false; }
    return mine();
  }

  /** The Wagon Yard keeper's row for the town `map`: renting with today's fee, or setting down a stall already held
   *  there; null when switched off, offline or where the town keeps no market. */
  function yardRow(/** @type {number} */ map) {
    if (!usable()) return null;
    const h = holdNow();
    if (h && h.map === map) return { id: 'stall', label: stallSetDownRow() };
    const band = deps.bandOf(map);
    const fee = band ? stallFeeOf(band) : null;
    return fee == null ? null : { id: 'stall', label: stallYardLine(fee) };
  }

  /** @param {string} error @returns {{ ok: false, error: string, text: string }} */
  function refused(error, quiet = false) {
    // This character's own standing stall can be packed here; a hold at another yard or the account's other character's cannot.
    const own = error === 'stall-have' ? mine() : null;
    const have = error !== 'stall-have' || (own && !('held' in own)) ? undefined : own ? 'hold' : 'other';
    const text = error === 'realm-gold' ? accountRefusalText(error) : counterRefusalText(error, { have });
    if (!quiet) deps.say(text);
    return { ok: false, error, text };
  }

  /** Rents a stall at the town `map`'s Wagon Yard (region `region`): a hold, nothing paid until it is set down. */
  async function rent(/** @type {number} */ map, region = 0) {
    if (!usable()) return refused('counter-off');
    const h = holdNow();
    if (h && h.map === map) { deps.onHold?.(h); return { ok: true, held: h, repeat: true }; }
    const band = deps.bandOf(map);
    if (!band || stallFeeOf(band) == null) return refused('stall-market');
    // The hold lapsing just now resends a lost set-down: its answer first.
    await settling.get('place');
    if (busy) return { ok: false, busy: true };
    busy = true;
    /** @type {any} */ let r;
    try { r = await deps.act?.({ op: 'rent', map, region, band }); } catch { r = { ok: false, error: 'offline' }; } finally { busy = false; }
    if (!(r?.ok && r.data?.ok)) return refused(r?.ok ? 'stall-bad' : r?.error ?? 'server');
    const left = Number(r.data.held?.until) - now();
    changed++;
    // A new hold proves a set-down still unanswered never landed: its purse comes back.
    unanswered.get('place')?.back?.();
    held = { map, region, band, until: now() + (r.data.repeat && left > 0 ? Math.min(STALL_HOLD_S, left) : STALL_HOLD_S) };
    unanswered.delete('place');
    deps.say(stallRentedLine(/** @type {number} */ (stallFeeOf(band))));
    deps.onHold?.(held);
    return { ok: true, held };
  }

  /**
   * One paying act. @param {'place' | 'renew'} op @param {any} body @param {number} gold @param {number} region
   * @param {(data: any) => string} done the line said once it lands
   * @param {boolean} [quiet] a resend nobody pressed for: only a landing is spoken
   * @param {boolean} [packed] a resend after a pack-up: a landing is paid for, but the stall it names is packed
   */
  async function pay(op, body, gold, region, done, quiet = false, packed = false) {
    if (busy) return { ok: false, busy: true };
    const epoch = packs;
    const was = unanswered.get(op) ?? null;
    const wallet = deps.wallet?.(region) ?? null;
    if (!was && wallet && !(wallet.gold >= gold)) return refused('realm-gold');
    // A resend holds nothing more: the first send's hold stands until its answer is known.
    const hold = !was && wallet ? walletReserve(wallet, gold) : null;
    const sent = { txn: was?.txn ?? txnId(), back: was?.back ?? hold?.back ?? null, body, region };
    unanswered.set(op, sent);
    busy = true;
    /** @type {any} */ let r;
    try { r = await deps.act?.({ op, txn: sent.txn, ...body }, { reserve: hold?.reserve ?? null }); } catch { r = { ok: false, error: 'offline', unknown: true }; } finally { busy = false; }
    if (r?.ok && r.data?.ok) {
      unanswered.delete(op);
      // Landed, but the stall was packed up since: its fee was paid and the purse stays spent, and the stall the
      // receipt names stands no more, so it is neither taken back nor said to stand.
      if (packed || epoch !== packs) return { ok: true, data: r.data, stall: null, text: '', packed: true };
      changed++;
      const s = stallOf(r.data.stall);
      if (s) { standing = s; nearby = [...nearby.filter((x) => x.id !== s.id), s]; }
      if (op === 'place') held = null;
      const text = done(r.data);
      deps.say(text);
      return { ok: true, data: r.data, stall: s, text };
    }
    if (r?.unknown || (r?.ok && !r.data?.ok)) { const text = stallRetryLine(); if (!quiet) deps.say(text); return { ok: false, unknown: true, text }; }
    unanswered.delete(op);
    const error = r?.error ?? 'server';
    // Switched off with an answer lost, whether the first send landed is unknown: the purse stays held and the stall is read.
    if (error === 'counter-off') { const out = refused(error, quiet); await read(); return out; }
    sent.back?.();
    if (error === 'stall-unrented' && held) { held = null; deps.onLapse?.(); }
    if (error === 'stall-gone') { standing = null; await read(); }
    return refused(error, quiet);
  }

  /** Resends the lost `op` as it was first sent, once at a time. @param {'place' | 'renew'} op @param {boolean} [packed] after a pack-up */
  function settle(op, packed = false) {
    const was = unanswered.get(op);
    if (!was) return Promise.resolve(null);
    let p = settling.get(op);
    if (!p) {
      const done = op === 'place' ? (/** @type {any} */ d) => stallPlacedLine(Number(d.gold) || 0) : (/** @type {any} */ d) => stallRenewedLine(Number(d.gold) || 0);
      p = pay(op, was.body, 0, was.region, done, true, packed).finally(() => settling.delete(op));
      settling.set(op, p);
    }
    return p;
  }

  /** Sets the held stall down at `spot` ({ px, py, at, yaw }, the camp frame) for the band's fee. */
  function place(/** @type {{ px: number, py: number, at: number[], yaw: number }} */ spot) {
    if (!usable()) return Promise.resolve(refused('counter-off'));
    const h = holdNow();
    if (!h && !unanswered.has('place')) return Promise.resolve(refused('stall-unrented'));
    const at = stallSpotOf(spot);
    if (!at) return Promise.resolve(refused('stall-bad'));
    const fee = stallFeeOf(h?.band ?? '') ?? 0;
    return pay('place', { spot: at }, fee, h?.region ?? 0, (d) => stallPlacedLine(Number(d.gold) || fee));
  }

  /** Three more hours for the standing stall, at the band's fee in its town today. */
  function renew() {
    if (!usable()) return Promise.resolve(refused('counter-off'));
    const s = mine();
    if (!s || 'held' in s) {
      // The stall is gone with a renewal unanswered: ask whether it landed, and say what the service says.
      if (unanswered.has('renew')) return settle('renew').then((r) => { if (r && !r.ok && r.text) deps.say(r.text); return r; });
      return Promise.resolve(refused('stall-gone'));
    }
    const band = deps.bandOf(s.map);
    const fee = band ? stallFeeOf(band) : null;
    if (!band || fee == null) return Promise.resolve(refused('stall-market'));
    return pay('renew', { band }, fee, s.region, (d) => stallRenewedLine(Number(d.gold) || fee));
  }

  /** Ends the stall (or gives the hold back) now; unsold goods go to the bank. Not position-gated. */
  async function pack() {
    const character = deps.character();
    if (!deps.api || !character) return refused('counter-off');
    /** @type {any} */ let r;
    try { r = await deps.api.counterStall({ op: 'pack', character }); } catch { r = { ok: false, error: 'offline' }; }
    if (!(r?.ok && r.data?.ok)) return refused(r?.error ?? 'server');
    const id = standing?.id ?? null;
    changed++; packs++;
    standing = null;
    if (held) { held = null; deps.onLapse?.(); }
    nearby = nearby.filter((s) => s.id !== id && s.id !== r.data.packed);
    const text = stallPackedLine();
    deps.say(text);
    // A set-down or renewal still unanswered: the service says now whether it landed before the stall was packed (its
    // purse comes back if not), and the record is read once that is known.
    const after = (/** @type {const} */ (['place', 'renew'])).filter((op) => unanswered.has(op)).map((op) => settle(op, true));
    if (after.length) { await Promise.all(after); await read(); }
    return { ok: true, text };
  }

  /** A new price on one of the stall's own listings, standing at the stall. */
  async function reprice(/** @type {string} */ listing, /** @type {number} */ price) {
    if (!usable()) return refused('counter-off');
    /** @type {any} */ let r;
    try { r = await deps.act?.({ op: 'reprice', listing, price }); } catch { r = { ok: false, error: 'offline' }; }
    if (!(r?.ok && r.data?.ok)) return refused(r?.ok ? 'stall-bad' : r?.error ?? 'server');
    const text = stallRepricedLine(Number(r.data.price) || price);
    deps.say(text);
    return { ok: true, data: r.data, text };
  }

  /** A stall was used (pressed) in the world: the owner's window or the visitor's trader page (Task 6 wires it). */
  const use = (/** @type {StallView} */ stall) => { deps.onStallUse?.(stall); };

  return {
    near, mine, read, yardRow, rent, place, renew, pack, reprice, use,
    /** The hold while it runs, else null. */
    held: () => holdNow(),
    /** Whether `stall` is this character's: the one its own read, set-down or renewal named. The service's `mine` is the
     *  account's, so another character of the account visits the stall rather than tending it. */
    isMine: (/** @type {StallView} */ stall) => !!stall && !!standing && stall.id === standing.id,
    get busy() { return busy; },
    dispose() { nearby = []; held = null; standing = null; unanswered.clear(); nearKey = ''; nearAt = -Infinity; known = false; },
  };
}
