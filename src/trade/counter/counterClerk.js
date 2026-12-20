// @ts-check
// BUNNYFALL: the Merchants' League clerk on the client (docs/archive/superpowers/specs/2026-12-03-merchant-counter-phase-b-design.md).
// It reads and buys through /v1/counter/clerk (server-account/src/counterClerk.js): a house's shop upgrades and the
// account's flex pieces, paid from the character's purse. `act` is the world's realmGoldAct door; a purchase holds the
// purse through its `reserve`, as rent does (homes/homeRent.js). Each purchase carries a fresh txn; a send whose answer was
// lost keeps its txn, so asking again resends it and the service answers from its receipt, never paying twice. The last
// read is kept: the clerk window shows it, the decorator offers the flex pieces it unlocks, and the sale and transfer
// prompts read a house's shop from it.
import { counterRuns } from '../../net/counterLaw.js';
import {
  COUNTER_UPGRADES, COUNTER_FLEX, COUNTER_SIGN_MODEL, counterUpgradeOf, counterUpgradeRefusal, counterFlexOf, counterFlexRefusal,
} from '../../net/counterShopLaw.js';
import { walletReserve } from '../../net/realmGoldLaw.js';
import { accountRefusalText } from '../../net/accountClient.js';
import { t } from '../../ui/textManager.js';
import { counterRefusalText, counterShopLine, counterTitleName } from './counterWords.js';

// A read this young answers the decorator and the sale prompt without asking again.
const READ_FRESH_S = 300;
// The decorator asks for the books on its own at most this often: a service that is down or refuses is never asked once a
// frame (each ask is a realm checkpoint).
const READ_RETRY_S = 30;
const goldText = (/** @type {number} */ n) => t('counter.clerk.gold', '{gold} gold', { gold: Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('en-US') });

/** @typedef {{ map: number, building: number, name?: string, level: number, xp: number, next: { level: number, xp: number } | null, upgrades: string[] }} ClerkHouse */
/** @typedef {{ ok: true, member: boolean, ledger: number, titles: string[], houses: ClerkHouse[], flex: string[] }} ClerkRead */

/** Why an upgrade is not for sale yet, in words. @param {string} why @param {string} id */
function upgradeNeed(why, id) {
  const u = counterUpgradeOf(id);
  if (why === 'counter-level') return t('counter.clerk.needLevel', 'Needs shop level {n}', { n: u?.level ?? 0 });
  if (why === 'counter-requires') return t('counter.clerk.needFirst', 'Needs {name}', { name: counterUpgradeOf(u?.requires ?? '')?.name ?? '' });
  return counterRefusalText(why);
}

/**
 * What the clerk window shows of a read: each house with its shop line and every upgrade (owned, to buy, or locked with
 * its need), and every flex piece. Prices and gates come from the law's tables alone.
 * @param {ClerkRead | null} read @param {{ houseName?: (h: ClerkHouse) => string }} [o]
 */
export function counterClerkView(read, { houseName } = {}) {
  if (!read) return null;
  const titles = Array.isArray(read.titles) ? read.titles : [];
  const owned = Array.isArray(read.flex) ? read.flex : [];
  const houses = (Array.isArray(read.houses) ? read.houses : []).map((h) => {
    const have = Array.isArray(h.upgrades) ? h.upgrades : [];
    return {
      map: h.map, building: h.building, name: houseName?.(h) || h.name || t('counter.clerk.house', 'Your house'), level: h.level, line: counterShopLine(h),
      upgrades: COUNTER_UPGRADES.map((u) => {
        const why = counterUpgradeRefusal({ level: h.level, owned: have }, u.id);
        return { id: u.id, name: u.name, gold: u.gold, state: why === 'counter-owned' ? 'owned' : why ? 'locked' : 'buy', need: why && why !== 'counter-owned' ? upgradeNeed(why, u.id) : null };
      }),
    };
  });
  const flex = COUNTER_FLEX.map((f) => {
    const why = counterFlexRefusal({ titles, owned }, f.id);
    return {
      id: f.id, name: f.name, gold: f.gold, state: why === 'counter-owned' ? 'owned' : why ? 'locked' : 'buy',
      need: why === 'counter-title' ? t('counter.clerk.needTitle', 'Needs the title {title}', { title: counterTitleName(f.title) }) : why && why !== 'counter-owned' ? counterRefusalText(why) : null,
    };
  });
  return { member: read.member === true, ledger: Number(read.ledger) || 0, houses, flex };
}

/** The sale and transfer prompts' warning for a house whose shop has grown, else null. @param {ClerkHouse | null | undefined} h */
export function counterShopNote(h) {
  if (!h || !(Number(h.level) > 1 || (h.upgrades?.length ?? 0) > 0)) return null;
  return t('counter.clerk.goesWith', "This house's shop (level {n} and its upgrades) goes with it.", { n: h.level });
}

/**
 * @param {{
 *   act: ((body: any, o?: { reserve?: (() => (() => void)) | null }) => Promise<any>) | null, say: (line: string) => void,
 *   wallet?: ((region: number) => { gold: number, pay: (n: number) => any, credit?: (n: number) => void }) | null,
 *   region?: () => number, homes?: (() => Promise<Array<{ mapId: number, buildingKey: number, title?: string, town?: string, region?: number }>>) | null,
 *   runs?: () => boolean, now?: () => number,
 * }} deps `wallet(region)`: the purse and the region's account, as the service pays from them; `region()` where the
 * character stands (a flex piece is paid there); `homes()` the account's homes (homes/mine), read beside the clerk's
 * books for each house's name, town and region (its upgrades are paid in its own region).
 */
export function createCounterClerk(deps) {
  const runs = deps.runs ?? counterRuns;
  const now = deps.now ?? (() => Date.now() / 1000);
  const txnId = () => globalThis.crypto?.randomUUID?.() ?? `cc${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  /** @type {ClerkRead | null} */ let last = null;
  let readAt = -Infinity, askedAt = -Infinity, busy = false;
  /** @type {Promise<any> | null} */ let reading = null;
  /** @type {Map<string, { title?: string, town?: string, region?: number }>} the account's homes, by `map:building` */
  let homes = new Map();
  // Purchases whose answer was lost, by what they buy: the txn to resend, and the purse their first send holds.
  /** @type {Map<string, { txn: string, back: (() => void) | null }>} */
  const unanswered = new Map();
  const usable = () => !!deps.act && runs();

  /** Reads the clerk's books; the answer is kept. @returns {Promise<ClerkRead | null>} */
  function read() {
    if (!usable()) return Promise.resolve(null);
    reading ??= (async () => {
      askedAt = now();
      try {
        const [r, mine] = await Promise.all([deps.act?.({ op: 'read' }), deps.homes ? deps.homes().catch(() => null) : null]);
        if (Array.isArray(mine)) homes = new Map(mine.map((h) => [`${h.mapId}:${h.buildingKey}`, h]));
        if (r?.ok && r.data?.ok) { last = r.data; readAt = now(); }
        else if (r?.error === 'counter-off' || r?.error === 'realm-only') { last = null; readAt = now(); }
      } catch { /* the window says it could not be read; the decorator offers what it had */ } finally { reading = null; }
      return last;
    })();
    return reading;
  }
  const fresh = () => !!last && now() - readAt < READ_FRESH_S;
  const isHouse = (/** @type {any} */ h, /** @type {number} */ map, /** @type {number} */ building) => Number(h?.map) === Number(map) && Number(h?.building) === Number(building);
  const houseIn = (/** @type {ClerkRead | null} */ r, /** @type {number} */ map, /** @type {number} */ building) => r?.houses?.find((h) => isHouse(h, map, building)) ?? null;

  /** One purchase. @param {'upgrade' | 'flex'} op @param {string} key @param {any} body @param {number} gold @param {number} region
   *  @param {(data: any) => string} done the line said once it lands */
  async function buy(op, key, body, gold, region, done) {
    if (!usable()) { const text = counterRefusalText('counter-off'); deps.say(text); return { ok: false, error: 'counter-off', text }; }
    if (busy) return { ok: false, busy: true };
    const was = unanswered.get(key) ?? null;
    const wallet = deps.wallet?.(region) ?? null;
    if (!was && wallet && !(wallet.gold >= gold)) { const text = accountRefusalText('realm-gold'); deps.say(text); return { ok: false, error: 'realm-gold', text }; }
    // A resend holds nothing more: the first send's hold stands until its answer is known.
    const held = !was && wallet ? walletReserve(wallet, gold) : null;
    const sent = { txn: was?.txn ?? txnId(), back: was?.back ?? held?.back ?? null };
    unanswered.set(key, sent);
    busy = true;
    /** @type {any} */ let r;
    try { r = await deps.act?.({ op, txn: sent.txn, ...body }, { reserve: held?.reserve ?? null }); } catch { r = { ok: false, error: 'offline', unknown: true }; } finally { busy = false; }
    if (r?.ok && r.data?.ok) {
      unanswered.delete(key);
      const got = r.data.house;
      if (last && op === 'upgrade' && got) last = { ...last, houses: last.houses.map((h) => (isHouse(h, got.map, got.building) ? got : h)) };
      if (last && op === 'flex' && Array.isArray(r.data.flex)) last = { ...last, flex: r.data.flex };
      const text = done(r.data);
      deps.say(text);
      return { ok: true, data: r.data, text };
    }
    if (r?.unknown || (r?.ok && !r.data?.ok)) {
      const text = t('counter.clerk.retry', 'The League clerk did not answer. Ask again to finish it without paying twice.');
      deps.say(text);
      return { ok: false, unknown: true, text };
    }
    unanswered.delete(key);
    const error = r?.error ?? 'server';
    // Switched off with an answer lost, whether the first send landed is unknown: the purse stays held, the books are read again.
    if (error === 'counter-off') { const text = counterRefusalText(error); deps.say(text); await read(); return { ok: false, error, text }; }
    sent.back?.();
    const text = error === 'realm-gold' ? accountRefusalText(error) : counterRefusalText(error);
    deps.say(text);
    // The books moved under the window (another character bought it, the house changed hands): read them again.
    if (error === 'counter-owned' || error === 'counter-not-owner' || error === 'counter-level' || error === 'counter-requires') await read();
    return { ok: false, error, text };
  }

  /** Buys upgrade `id` for the house (map, building). */
  function upgrade(/** @type {number} */ map, /** @type {number} */ building, /** @type {string} */ id) {
    const u = counterUpgradeOf(id);
    if (!u) { deps.say(counterRefusalText('counter-no-upgrade')); return Promise.resolve({ ok: false, error: 'counter-no-upgrade' }); }
    const kept = homes.get(`${map}:${building}`)?.region;
    const region = Number.isSafeInteger(kept) ? /** @type {number} */ (kept) : deps.region?.() ?? 0;
    return buy('upgrade', `upgrade:${map}:${building}:${id}`, { map, building, id }, u.gold, region,
      (d) => t('counter.clerk.upgraded', 'The League clerk writes {name} into your shop\'s books. {gold} paid.', { name: u.name, gold: goldText(d.gold ?? u.gold) }));
  }
  /** Unlocks flex piece `id` for the account. */
  function flex(/** @type {string} */ id) {
    const f = counterFlexOf(id);
    if (!f) { deps.say(counterRefusalText('counter-no-flex')); return Promise.resolve({ ok: false, error: 'counter-no-flex' }); }
    return buy('flex', `flex:${id}`, { id }, f.gold, deps.region?.() ?? 0,
      (d) => t('counter.clerk.unlocked', '{name} is yours to place in any of your homes. {gold} paid.', { name: f.name, gold: goldText(d.gold ?? f.gold) }));
  }

  /**
   * What the decorator may offer in the house (map, building): the account's flex pieces and, where the house has the
   * Shop sign upgrade, the sign; null switched off or before a read has answered. It asks for one itself, one at a time
   * and at most every READ_RETRY_S, so a read that failed is not sent again on the next frame.
   * @returns {{ pieces: ReadonlyArray<import('../../net/counterShopLaw.js').CounterFlex>, sign: { id: 'sign', name: string, model: number } | null } | null}
   */
  function flexHere(/** @type {number} */ map, /** @type {number} */ building) {
    if (!usable()) return null;
    if (!last) { if (!reading && now() - askedAt >= READ_RETRY_S) void read(); return null; }
    const owned = last.flex ?? [];
    const sign = houseIn(last, map, building)?.upgrades?.includes('sign') ? { id: /** @type {'sign'} */ ('sign'), name: t('counter.clerk.sign', 'Shop sign'), model: COUNTER_SIGN_MODEL } : null;
    return { pieces: COUNTER_FLEX.filter((f) => owned.includes(f.id)), sign };
  }

  /** The sale and transfer prompts' warning for the house, from a fresh read. @returns {Promise<string | null>} */
  async function shopNote(/** @type {number} */ map, /** @type {number} */ building) {
    if (!usable()) return null;
    const r = fresh() ? last : await read();
    return counterShopNote(houseIn(r, map, building));
  }

  /** A house's name for the clerk window: its own title, else "Your house", and its town. @param {ClerkHouse} h */
  function houseName(h) {
    const kept = homes.get(`${h.map}:${h.building}`);
    const name = h.name || kept?.title || t('counter.clerk.house', 'Your house');
    return kept?.town ? t('counter.clerk.houseIn', '{name}, {town}', { name, town: kept.town }) : name;
  }

  return { read, upgrade, flex, flexHere, shopNote, houseName, last: () => last, get busy() { return busy; } };
}
