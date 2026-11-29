// @ts-check
// Keeps a realm character's card stakes and cash-out receipts on the device until they are settled. A stake
// request is stored before it is asked, so a lost answer is asked again by the same request id.
import { readCardReceipt, CARD_RECEIPT_TTL_S } from './cardReceipt.js';
import { ORDER_TTL_S } from './identityToken.js';
import { t } from '../ui/textManager.js';

export const cardBankedText = (/** @type {number} */ gold) => t('cards.cashout.banked', 'The card table paid {gold, number} gold into your account at the Bank of the Empire.', { gold });

export const CARD_STAKES_KEY = 'cards6.stakes';
export const CARD_RECEIPTS_KEY = 'cards6.receipts';
export const CARD_KEPT_MAX = 64;
export const CARD_STAKE_KEEP_MS = CARD_RECEIPT_TTL_S * 1000;
export const CARD_VOID_AFTER_MS = (ORDER_TTL_S + 10) * 1000;
export const CARD_CLAIM_DONE = Object.freeze(['cards-not-yours', 'cards-no-stake']);
// Only refusals about what a receipt is are final. A bad signature, a clock error, or service trouble is retried.
export const CARD_RECEIPT_DEAD = Object.freeze(['shape', 'version', 'unsigned', 'sig-shape', 'body-shape', 'json', 'claims']);
export const stakeNeverAsked = (r) => !r?.unknown && (r?.error === 'busy' || (r?.error === 'offline' && r?.why === 'offline'));
export const cardStakeRefused = (e) => typeof e === 'string' && (e.startsWith('cards-') || e.startsWith('bad-') || e === 'realm-gold');

export const mintCardRid = (rand = Math.random) => `card-${Array.from({ length: 20 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(rand() * 36)]).join('')}`;

/**
 * @param {{
 *   door: { stake: (req: any) => Promise<any>, cashout: (req: any) => Promise<any> },
 *   realm: { act: (o: any) => Promise<any> } | null,
 *   wallet: ((region: number) => { gold: () => number, pay: (n: number) => (() => void), bank: (n: number) => void }) | null,
 *   character: () => (string|null), region: () => number,
 *   storage?: { get: (k: string) => any, set: (k: string, v: any) => void } | null,
 *   now?: () => number, rand?: () => number,
 * }} deps
 */
export function createCardStakes({ door, realm, wallet, character, region, storage = null, now = () => Date.now(), rand = Math.random }) {
  const read = (k) => { try { const v = storage?.get(k); return Array.isArray(v) ? v : []; } catch { return []; } };
  const fit = (k, v) => {
    if (v.length <= CARD_KEPT_MAX) return v;
    if (k === CARD_RECEIPTS_KEY) return v.slice(0, CARD_KEPT_MAX);
    const out = [...v];
    while (out.length > CARD_KEPT_MAX) { const i = out.findIndex((x) => x.sat); out.splice(i >= 0 ? i : 0, 1); }
    return out;
  };
  const write = (k, v) => { try { storage?.set(k, fit(k, v)); } catch { } };
  let claiming = null;
  const book = {
    goldOk: () => !!(realm && wallet && character()),
    purse() { try { return realm && wallet ? wallet(region()).gold() : null; } catch { return null; } },
    /** @param {{room: string, table: number, bb: number, amount: number, topup?: boolean, place?: string}} p */
    async stake({ room, table, bb, amount, topup = false, place = '' }) {
      if (!book.goldOk()) return { ok: false, error: 'cards-realm' };
      const c = character(), reg = region(), rid = mintCardRid(rand);
      book.prune();
      // A request the device cannot keep is never asked, since a lost answer would leave nothing to void it.
      if (read(CARD_STAKES_KEY).filter((x) => !x.sat).length >= CARD_KEPT_MAX) return { ok: false, error: 'cards-kept-full' };
      write(CARD_STAKES_KEY, [...read(CARD_STAKES_KEY), { rid, room, table, bb, amount, c, reg, at: now(), ...(topup ? { topup: true } : {}), ...(place ? { place: String(place).slice(0, 80) } : {}) }]);
      if (!read(CARD_STAKES_KEY).some((x) => x.rid === rid)) return { ok: false, error: 'cards-kept-full' };
      const r = await ask({ rid, room, table, bb, amount, c, reg, topup }, true);
      if (r?.ok) return { ok: true, stake: r.data.stake, id: r.data.id };
      // Only a refusal or a request that was never asked clears the stake. Any other answer may follow a landed
      // ask.
      if (cardStakeRefused(r?.error) || stakeNeverAsked(r)) write(CARD_STAKES_KEY, read(CARD_STAKES_KEY).filter((x) => x.rid !== rid));
      return { ok: false, error: r?.error ?? 'offline', unknown: !!r?.unknown };
    },
    seated(id) { write(CARD_STAKES_KEY, read(CARD_STAKES_KEY).map((x) => (x.id === id ? { ...x, sat: true } : x))); },
    owed() { return read(CARD_STAKES_KEY).filter((x) => x.sat && x.c === character()).map((x) => ({ room: x.room, amount: x.amount, at: x.at })); },
    elsewhere(room) { return read(CARD_STAKES_KEY).filter((x) => x.room !== room && x.c === character() && (x.sat || x.order)).map((x) => ({ room: x.room, place: x.place ?? '', amount: x.amount })); },
    prune() {
      const t = now(), kept = read(CARD_STAKES_KEY), left = kept.filter((x) => !(t - x.at > CARD_STAKE_KEEP_MS));
      if (left.length !== kept.length) write(CARD_STAKES_KEY, left);
    },
    voidable(room) {
      const t = now();
      return read(CARD_STAKES_KEY).filter((x) => x.room === room && x.order && !x.sat && t - x.at >= CARD_VOID_AFTER_MS && !(x.voided > t - 60_000)).map((x) => ({ table: x.table, order: x.order, id: x.id }));
    },
    voiding(id) { write(CARD_STAKES_KEY, read(CARD_STAKES_KEY).map((x) => (x.id === id ? { ...x, voided: now() } : x))); },
    // The same request id means the same stake, so a recovered ask never takes gold twice.
    async recover() {
      for (const x of read(CARD_STAKES_KEY).filter((y) => !y.order && y.c === character())) {
        const r = await ask(x, false);
        if (r && !r.ok && cardStakeRefused(r.error)) write(CARD_STAKES_KEY, read(CARD_STAKES_KEY).filter((y) => y.rid !== x.rid));
      }
    },
    /** @param {unknown} receipt */
    receive(receipt) {
      const c = readCardReceipt(receipt);
      if (!c) return null;
      const kept = read(CARD_RECEIPTS_KEY);
      const stake = read(CARD_STAKES_KEY).find((x) => x.id === c.j);
      if (!kept.some((x) => x.j === c.j)) write(CARD_RECEIPTS_KEY, [...kept, { j: c.j, receipt, c: stake?.c ?? null, reg: stake?.reg ?? region() }]);
      // The receipt is acked only after it is stored, so a refused storage write leaves the room owing it.
      if (!read(CARD_RECEIPTS_KEY).some((x) => x.j === c.j)) return null;
      if (stake) write(CARD_STAKES_KEY, read(CARD_STAKES_KEY).filter((x) => x.id !== c.j));
      return c.j;
    },
    claim(say = null) {
      // The latch is released in the promise's own finally, after it is set: a round with nothing to await would
      // otherwise finish before ??= assigns and leave a spent promise behind.
      claiming ??= (async () => {
        {
          const tried = new Set();
          for (let next; realm && wallet && (next = read(CARD_RECEIPTS_KEY).filter((x) => (x.c == null || x.c === character()) && !tried.has(x.j))).length;) {
            for (const k of next) {
              tried.add(k.j);
              const who = k.c ?? character();
              const r = await realm.act({
                needsAnswer: true,
                apply: (/** @type {any} */ a) => { const g = a?.data?.gold; if (!a?.data?.repeat && Number.isSafeInteger(g) && g > 0) { wallet(k.reg).bank(g); say?.(cardBankedText(g)); } },
                call: (/** @type {any} */ at) => door.cashout({ character: who, realm: at, receipt: k.receipt }),
              });
              if (r?.ok || CARD_CLAIM_DONE.includes(r?.error) || (r?.error === 'cards-receipt' && CARD_RECEIPT_DEAD.includes(r?.why))) write(CARD_RECEIPTS_KEY, read(CARD_RECEIPTS_KEY).filter((x) => x.j !== k.j));
            }
          }
        }
      })().finally(() => { claiming = null; });
      return claiming;
    },
    kept: () => ({ stakes: read(CARD_STAKES_KEY), receipts: read(CARD_RECEIPTS_KEY) }),
  };
  async function ask(x, first) {
    if (!realm || !wallet) return { ok: false, error: 'cards-realm' };
    const r = await realm.act({
      needsAnswer: true,
      // A first ask pays from the purse before the checkpoint of the act, which would otherwise write the gold on
      // record back over it. A repeat pays only when the service reports it had not already taken the stake.
      ...(first ? { reserve: () => wallet(x.reg).pay(x.amount) } : { apply: (/** @type {any} */ a) => { if (!a?.data?.repeat) wallet(x.reg).pay(x.amount); } }),
      call: (/** @type {any} */ at) => door.stake({ character: x.c, realm: at, region: x.reg, room: x.room, table: x.table, bb: x.bb, amount: x.amount, rid: x.rid, ...(x.topup ? { topup: true } : {}) }),
    });
    if (r?.ok && r.data?.stake) {
      const kept = read(CARD_STAKES_KEY), got = { order: r.data.stake, id: r.data.id, at: now() };
      // An answer for a request another tab let go is stored again, because the stake is held.
      write(CARD_STAKES_KEY, kept.some((y) => y.rid === x.rid) ? kept.map((y) => (y.rid === x.rid ? { ...y, ...got } : y)) : [...kept, { ...x, ...got }]);
    }
    return r;
  }
  return book;
}
