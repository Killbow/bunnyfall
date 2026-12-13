// @ts-check
// BUNNYFALL: the Merchant's Counter on the client. It drives a shop shift at the player's own home trader against the
// account service (/v1/counter/shift, server-account/src/counterShift.js): opens the shop, calls each customer in once
// the walk-in gap has passed, carries the player's asks and applies what an answer gives the character (skill uses,
// League reputation). Budgets never reach the client; it only ever holds counterView. Requests and their retries
// mirror scenes/tavernServiceHost.js: a fresh txn per request, an unanswered request keeps its txn until it is answered.
import { counterRuns, counterGold, counterPriceCap, COUNTER_KINDS, COUNTER_NEXT_MIN_S, COUNTER_LEAGUE_FACTION } from '../../net/counterLaw.js';
import { COUNTER_REOPEN_S } from '../../net/counterShopLaw.js';
import { PATRON_OPEN_H } from '../../systems/livingWorld/patrons.js';
import { sameVendor } from '../../net/vendorLaw.js';
import { isStallId } from '../../net/counterStallLaw.js';
import { tallySkill, SKILLS } from '../../characters/skills.js';
import { changeReputation } from '../../guilds/factionRep.js';
import { t } from '../../ui/textManager.js';
import {
  counterGreeting, counterCounterLine, counterSaleLine, counterWalkLine, counterGoneLine, counterSummaryLine, counterTitleLine, counterRefusalText,
  counterElsewhereLine, counterShopLine, counterWaitLine, counterBusyLine, counterStallElsewhereLine, counterStallCloseRow, stallShopLine,
} from './counterWords.js';

// After a refused or lost `next`, the host asks again this many seconds later.
// Another character's shift, as last heard, keeps the row shut this long; then the service is asked again on open.
const BUSY_HELD_S = 60;
const TOO_SOON_RETRY_S = 3;
const LOST_RETRY_S = 5;

/**
 * @param {{
 *   entity: () => any, hour: () => number, act: ((body: any, apply?: (reply: any) => void) => Promise<any>) | null,
 *   vendor: () => ({ map: number, id: string }) | null, say: (line: string) => void,
 *   showWindow: (props: any) => void, closeWindow: () => void, nameOfWant: (listingId: string) => string,
 *   customers: { arrive(res: number, kind: string): void, leave(happy: boolean): void, clear(): void } | null,
 *   now?: () => number, itemOfWant?: (listingId: string) => any, standsHere?: (vendor: { map: number, id: string }) => boolean,
 *   runs?: () => boolean, stall?: boolean, houseName?: ((house: { map: number, building: number }) => string) | null,
 * }} deps
 * `standsHere(vendor)`: whether that trader stands in the home the player is in (default: it is `vendor()`).
 * `runs()`: whether the counter is switched on (default: counterRuns). Switched off, the host reads and sends nothing.
 * `stall`: the host keeps shop at a market stall (Phase C): its vendor is the stall, its refusals speak of the stall, and
 * the window says which home shop the stall counts as (`houseName(house)` names it). A shift whose vendor is a stall
 * speaks of the stall wherever it is seen from.
 */
export function createCounterHost(deps) {
  const now = deps.now ?? (() => Date.now() / 1000);
  const runs = deps.runs ?? counterRuns;
  const txnId = () => globalThis.crypto?.randomUUID?.() ?? `ct${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  /** @type {any} */ let view = null;
  /** @type {number | null} */ let version = null;
  /** @type {{ map: number, id: string } | null} */ let shopVendor = null;
  /** @type {any} */ let pending = null;
  let busy = false, waiting = false, waitNext = false, nextAt = 0, retryAt = 0, lastArrive = 0;
  /** @type {string | null} */ let settled = null;
  // What keeps the account from opening a shop, as the service last said it (a read's `busy` and `until`, a refused open)
  // or as this host saw a shift end: another character's live shift (heard at `busy`), or the reopen cooldown until `until`.
  let gate = { busy: 0, until: 0 };
  // The customer an ask was made to, kept beside the request rather than sent.
  const askedOf = new WeakMap();

  const live = () => !!view && (view.phase === 'idle' || view.phase === 'haggle');
  // The trader the shift is kept at (the service names it in every view), and whether it stands where the player is:
  // a live shift walks its customers in and shows its window only in its own shop.
  const shiftAt = () => view?.vendor ?? shopVendor ?? null;
  const atShop = () => {
    const v = shiftAt();
    if (!v) return !!deps.vendor();
    return deps.standsHere ? !!deps.standsHere(v) : sameVendor(v, deps.vendor());
  };
  const elsewhere = () => live() && !atShop();
  // A shift kept at a market stall, or a host that keeps shop at one: the service's words for a home become the stall's.
  const atStall = () => deps.stall === true || isStallId(shiftAt()?.id);
  const refusal = (/** @type {string} */ error, /** @type {{ left?: number }} */ o = {}) => counterRefusalText(error, { ...o, stall: atStall() });
  const elsewhereLine = () => (isStallId(shiftAt()?.id) ? counterStallElsewhereLine() : counterElsewhereLine());
  // Which home shop a stall's shift counts as, from the view the service sends ('' for a home's shift).
  const placeLine = () => {
    if (view?.stall !== true) return '';
    const house = view.house ? (deps.houseName?.(view.house) || t('counter.clerk.house', 'Your house')) : null;
    return stallShopLine(house, view.shop?.level);
  };
  const inHours = () => { const h = Number(deps.hour()); return h >= PATRON_OPEN_H[0] && h < PATRON_OPEN_H[1]; };
  const closedHours = () => t('counter.closedHours', 'Customers only come by between 9 and 17.');
  // The cooldown never runs longer than its ten minutes, whatever the clocks say.
  const waitLeft = () => Math.min(COUNTER_REOPEN_S, gate.until - now());
  const gateLine = () => (gate.busy && now() - gate.busy < BUSY_HELD_S ? counterBusyLine() : waitLeft() > 0 ? counterWaitLine(waitLeft()) : null);
  const kindOf = (/** @type {string} */ id) => COUNTER_KINDS.find((k) => k.id === id) ?? null;
  // What a sale at `pct` pays, as the service rules it: a counter-bought piece is capped at what was paid for it. The
  // cap never travels in counterView, so it is worked out from the listing's item where the client has it.
  const goldAt = (/** @type {any} */ c, /** @type {number} */ pct) => {
    const worth = Number(c?.worth) || 0;
    let item = null;
    try { item = c ? deps.itemOfWant?.(c.want) ?? null : null; } catch { item = null; }
    return (item ? counterGold(counterPriceCap(item, worth), worth, pct) : Math.round(worth * pct / 100)) || 0;
  };

  // The window opens only in the shift's own shop: a late answer that lands after the player has left shows nothing.
  function present() {
    const c = view?.phase === 'haggle' ? view.customer : null;
    if (!c || !atShop()) return;
    // An ask whose answer was lost is sent again as it was: the window shows its percentage, not the dial's last spot.
    const retryPct = pending?.op === 'ask' ? pending.pct : null;
    deps.showWindow({ view, worthGold: c.worth, goldFor: (/** @type {number} */ pct) => goldAt(c, pct), wantName: deps.nameOfWant(c.want), waiting, retryPct,
      shopLine: counterShopLine(view.shop), placeLine: placeLine(),
      onAsk: (/** @type {number} */ pct) => { void ask(pct); }, onRefuse: () => { void refuse(); }, onClose: () => { void close(); } });
  }
  // The customer who has walked in, so a re-read of the same haggle only refreshes the window.
  /** @type {string | null} */ let arrived = null;
  const keyOf = (/** @type {any} */ c) => `${c.index}:${c.res}`;
  function arrive() {
    const c = view.customer;
    waitNext = false;
    // Walked in only where the shop is: coming back reads the shift again and the customer walks in then.
    if (!atShop()) return;
    if (arrived === keyOf(c)) { present(); return; }
    arrived = keyOf(c); lastArrive = now();
    deps.customers?.arrive(c.res, c.kind);
    deps.say(counterGreeting(c.kind, deps.nameOfWant(c.want), goldAt(c, c.offer), c.read));
    present();
  }
  function finish(summary = true) {
    if (summary && view) deps.say(counterSummaryLine(view));
    // A shift that ran and ended starts the account's reopen cooldown now.
    if (summary) gate = { busy: 0, until: now() + COUNTER_REOPEN_S };
    deps.closeWindow(); deps.customers?.clear(); arrived = null;
    if (view) view = { ...view, phase: 'done', customer: null };
    waitNext = false; shopVendor = null;
  }
  // A customer has left: the next walks in once the gap since the last walk-in has passed, unless the shift is over.
  function afterLeave(/** @type {any} */ data) {
    deps.closeWindow(); arrived = null;
    if (data.ended === 'cap') { deps.say(refusal('counter-cap')); finish(); return; }
    if (view?.phase !== 'idle') { finish(); return; }
    waitNext = true; nextAt = lastArrive + COUNTER_NEXT_MIN_S;
  }

  // What an ask's answer gives the character, once per request: run inside `apply`, so it lands before the checkpoint.
  function record(/** @type {any} */ request, /** @type {any} */ data) {
    if (request.op !== 'ask' || !data?.outcome || settled === request.txn) return;
    settled = request.txn;
    const e = deps.entity(), kind = kindOf(askedOf.get(request));
    if (!e) return;
    tallySkill(e, SKILLS.Mercantile, 1);
    if (kind?.skill != null) tallySkill(e, kind.skill, 1);
    if (data.outcome === 'sale') tallySkill(e, SKILLS.Mercantile, 1);
    if (data.rep > 0 && e.factionRep) changeReputation(e.factionRep, COUNTER_LEAGUE_FACTION, data.rep);
  }

  /** @returns {string | null} a follow-up op to send once this one has settled */
  function handle(/** @type {any} */ request, /** @type {any} */ data) {
    if (Number.isFinite(data.version)) version = data.version;
    if (data.view !== undefined) view = data.view;
    const op = request.op;
    if (op === 'open') {
      if (data.ended === 'cap') { deps.say(refusal('counter-cap')); finish(false); return null; }
      shopVendor = request.vendor;
      if (view?.phase === 'haggle' && view.customer) { arrive(); return null; }
      return view?.phase === 'idle' ? 'next' : null;
    }
    if (op === 'next') {
      if (data.ended) {
        deps.say(refusal(data.ended === 'cap' ? 'counter-cap' : 'counter-empty'));
        finish(); return null;
      }
      if (view?.phase === 'haggle' && view.customer) arrive();
      else if (view?.phase !== 'idle') finish();
      return null;
    }
    if (op === 'ask') {
      const kind = askedOf.get(request) ?? view?.customer?.kind;
      if (data.outcome === 'counter') {
        deps.say(counterCounterLine(kind, goldAt(view?.customer, data.offer)));
        present(); return null;
      }
      if (data.outcome === 'sale') {
        deps.say(counterSaleLine(kind, data.gold ?? 0));
        if (data.rep > 0) deps.say(t('counter.rep', "+{rep} Merchants' League reputation.", { rep: data.rep }));
        if (data.title) deps.say(counterTitleLine(data.title));
      } else deps.say(data.outcome === 'walk' ? counterWalkLine(kind) : counterGoneLine());
      deps.customers?.leave(data.outcome === 'sale');
      afterLeave(data); return null;
    }
    if (op === 'refuse') { deps.customers?.leave(false); afterLeave(data); return null; }
    if (op === 'close') finish();
    return null;
  }

  function refused(/** @type {any} */ request, /** @type {string} */ error, /** @type {any} */ reply) {
    if (request.op === 'next' && error === 'counter-too-soon') { retryAt = now() + TOO_SOON_RETRY_S; return; }
    if (error === 'counter-cooldown' && Number(reply?.until) > 0) gate = { busy: 0, until: Number(reply.until) };
    if (error === 'counter-account-busy') gate = { ...gate, busy: now() };
    deps.say(refusal(error, { left: waitLeft() }));
    if (error === 'counter-expired') { view = null; finish(false); return; }
    if (error === 'counter-version') { version = null; return; }
    // The shift stays on the service; opening the shop again picks it back up.
    if (request.op === 'next') waitNext = false;
  }

  /** One request to the service. A request still unanswered is sent again first, with its own txn. @returns {Promise<boolean>} answered */
  async function run(/** @type {string} */ op, extra = {}) {
    if (busy || !deps.act) return false;
    // A close is sent to the trader the shift is kept at, wherever the player is: the service does not ask where they
    // stand to close, and a stall that was packed or ran out under its shift can be closed from anywhere.
    const vendor = op === 'close' ? shiftAt() ?? deps.vendor() : shopVendor ?? deps.vendor();
    if (!pending && !vendor) return false;
    busy = true;
    const request = pending ?? { op, ...extra, txn: txnId(), version: version ?? 0, vendor };
    if (!pending && op === 'ask') askedOf.set(request, view?.customer?.kind);
    pending = request;
    let follow = null, resync = false, answered = false;
    try {
      const reply = await deps.act(request, (r) => record(request, r?.data));
      waiting = false;
      if (reply?.unknown) {
        retryAt = now() + LOST_RETRY_S;
        if (request.op !== 'next') deps.say(refusal(reply.error ?? 'offline'));
      } else if (!reply?.ok) {
        pending = null; refused(request, reply?.error, reply); resync = reply?.error === 'counter-version';
      } else {
        pending = null; answered = true;
        record(request, reply.data);
        follow = handle(request, reply.data ?? {});
      }
    } catch {
      waiting = false; retryAt = now() + LOST_RETRY_S;
      if (request.op !== 'next') deps.say(t('counter.retry', 'That could not be confirmed. Try it again.'));
    } finally {
      busy = false;
    }
    if (resync) await sync();
    else if (follow) await run(follow);
    return answered;
  }

  /** Entering the home: the customers there start empty, so a customer at the counter walks in again. */
  async function read() {
    if (busy || !deps.act || !runs()) return;
    arrived = null;
    await sync();
  }
  /** Reads the shift. The customer already at the counter is only shown again, never walked in twice. */
  async function sync() {
    if (busy || !deps.act) return;
    if (pending) { await run(pending.op); return; }
    busy = true;
    /** @type {any} */ let data = null;
    try {
      const reply = await deps.act({ op: 'read', txn: txnId() });
      if (reply?.ok) data = reply.data;
    } catch { data = null; } finally { busy = false; }
    if (!data || pending) return;
    gate = { busy: data.busy === true ? now() : 0, until: Number(data.until) || 0 };
    if (Number.isFinite(data.version)) version = data.version;
    view = data.view ?? null;
    if (!live()) return;
    // A shift kept at another trader stays there: nothing walks in here and no next customer is called.
    if (!atShop()) { waitNext = false; return; }
    shopVendor ??= view.vendor ?? deps.vendor();
    if (view.phase === 'haggle' && view.customer) arrive();
    // A shift waiting on its next customer carries on; the service says when the gap has not yet passed.
    else { waitNext = true; nextAt = now(); }
  }

  async function open() {
    if (!deps.act) { deps.say(t('counter.cold', 'The trader only deals with travelers online.')); return; }
    if (!runs()) { deps.say(refusal('counter-off')); return; }
    if (!deps.vendor()) { deps.say(refusal('counter-place')); return; }
    if (busy) return;
    if (elsewhere()) { deps.say(elsewhereLine()); return; }
    if (view?.phase === 'haggle' && !pending) { present(); return; }
    if (!live() && !inHours()) { deps.say(closedHours()); return; }
    if (version === null && !pending) {
      await sync();
      if (elsewhere()) { deps.say(elsewhereLine()); return; }
      if (view?.phase === 'haggle' || waitNext) return;
    }
    const why = live() ? null : gateLine();
    if (why) { deps.say(why); return; }
    shopVendor = null;
    await run('open');
  }

  async function ask(/** @type {number} */ pct) {
    if (busy || (!pending && view?.phase !== 'haggle')) return;
    waiting = true; present();
    let answered = false;
    try { answered = await run('ask', { pct }); } finally { waiting = false; }
    // An ask that was not answered leaves the customer waiting at the counter: lift the weighing.
    if (!answered && view?.phase === 'haggle') present();
  }
  async function refuse() { if (!busy && (pending || view?.phase === 'haggle')) await run('refuse'); }
  async function close() {
    if (busy) return;
    if (!pending && !live()) { deps.closeWindow(); return; }
    await run('close');
  }

  function offerRow() {
    if (!deps.act || !runs() || !deps.vendor()) return null;
    // A shift kept at a market stall may outlive the stall (packed, or its rental run out): it can be closed from here.
    if (elsewhere() && isStallId(shiftAt()?.id)) return { label: counterStallCloseRow(), action: () => { void close(); } };
    if (elsewhere()) return { label: elsewhereLine(), action: () => deps.say(elsewhereLine()), disabled: true };
    if (view?.phase === 'haggle') return { label: t('counter.back', 'O: back to the counter'), action: () => { void open(); } };
    if (live() && waitNext) return { label: t('counter.close', 'O: close the shop'), action: () => { void close(); } };
    const why = live() ? null : gateLine();
    if (why) return { label: why, action: () => deps.say(why), disabled: true };
    if (!live() && !inHours()) return { label: closedHours(), action: () => deps.say(closedHours()), disabled: true };
    return { label: t('counter.open', 'O: open the shop'), action: () => { void open(); } };
  }

  function frame(/** @type {number} */ _dt) {
    if (busy || !deps.act) return;
    const at = now();
    if (pending) { if (pending.op === 'next' && at >= retryAt && atShop()) void run('next'); return; }
    if (waitNext && at >= nextAt && at >= retryAt && atShop()) void run('next');
  }

  /** The trader a live shift is kept at, or null. */
  const shop = () => (live() ? shiftAt() : null);
  /** The level of the shop the last shift was kept in, while the player stands in it; '' otherwise. */
  const shopLine = () => (view?.shop && atShop() ? counterShopLine(view.shop) : '');

  return { offerRow, open, read, frame, live, close, ask, refuse, shop, shopLine };
}
