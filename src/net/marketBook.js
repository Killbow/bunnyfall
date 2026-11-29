// @ts-check
import { MARKET_RID_RE } from './marketLaw.js';
import { ASK_AGAIN_NOW, jittered } from './backoff.js';
import { walletReserve } from './realmGoldLaw.js';

export const MARKET_KEPT_KEY = 'prof5.kept';
export const MARKET_CACHE_MS = 60_000;
export const MARKET_CACHE_KEPT = 256;
export const MARKET_TRIES = 3;
export const MARKET_RETRY_MS = Object.freeze([400, 1500]);
export const MARKET_ID_MS = 10 * 60_000;
export const MARKET_CLOSED_RECHECK_MS = 300_000;
const RETRY = Object.freeze(['offline', 'server', 'rate']);
const WAIT = Object.freeze(['no-session', 'auth']);
const SHUT = Object.freeze(['market-closed', 'prof-need-account']);
export const MARKET_MOVED = Object.freeze(['market-gone', 'market-short', 'market-price-moved', 'auction-low', 'auction-leading', 'auction-bid-standing',
  'auction-moved']);
const MOVED = MARKET_MOVED;
export const PIECE_GONE = Object.freeze(['market-listed', 'market-uncollected', 'market-standing']);
export const PIECE_KEPT_ERROR = 'piece-kept';

/**
 * @param {{ act: (o: any) => Promise<any> }} realm
 * @param {{ item: any, where: string, take: () => boolean, putBack: (item: any, where: string) => void }} piece
 * @param {(at: any) => Promise<any>} send
 */
export async function realmPieceAct(realm, piece, send) {
  let taken = false, asked = false, gone = false;
  return realm.act({
    reserve: () => () => {
      if (!taken || gone) return;
      taken = false;
      try { piece.putBack(piece.item, piece.where); } catch (e) { console.warn('[market] put back', e); }
    },
    call: (/** @type {any} */ at) => {
      if (!asked) { asked = true; taken = !!piece?.take?.(); }
      if (!taken) return Promise.resolve({ ok: false, error: 'piece-held', status: 409 });
      return Promise.resolve(send(at)).then((a) => { if (PIECE_GONE.includes(a?.error)) gone = true; return a; });
    },
  });
}
export const MARKET_KEPT_TEXT = 'The counting-house has your order and will settle it when it answers.';

const wait = (ms) => new Promise((res) => setTimeout(res, ms));
export function mintMarketRid() {
  const b = new Uint8Array(15);
  globalThis.crypto.getRandomValues(b);
  let s = 'k';
  for (const x of b) s += (x % 36).toString(36);
  return s;
}

/** @param {{ door: any, storage?: Storage|null, character: () => (string|null), now?: () => number, marks?: { set?: (n: number) => void } | null, stores?: { apply?: (s: any) => void } | null, holds?: ((provenance: string) => boolean) | null, sleep?: (ms: number) => Promise<void>, realm?: { act: (o: any) => Promise<any>, abandon?: (why: string) => void } | null, wallet?: ((region: number) => { gold: () => number, pay: (n: number) => ((() => void) | void), credit: (n: number) => void, bank: (n: number) => void }) | null, goods?: { receive: (item: any, why?: string | null) => boolean } | null }} o */
export function createMarketBook({ door, storage = null, character, now = () => Date.now(), marks = null, stores = null, holds = null, sleep = wait, realm = null, wallet = null, goods = null }) {
  let _shut = /** @type {number|null} */ (null);
  const state = {
    _open: /** @type {boolean|null} */ (null),
    get open() { return this._open === false && _shut != null && now() - _shut >= MARKET_CLOSED_RECHECK_MS ? null : this._open; },
    set open(v) { this._open = v; _shut = v === false ? now() : null; },
    balance: /** @type {number|null} */ (null),
    road: /** @type {any[]} */ ([]),
    counts: { listings: 0, orders: 0, bids: 0 },
    listingsMax: /** @type {number|null} */ (null),
    held: 0,
    goldHeld: 0,
  };
  const account = () => { try { return door.account?.() ?? null; } catch { return null; } };
  const slot = () => `${account() ?? ''}|${character() ?? ''}`;

  let _memory = null;
  const table = () => {
    if (_memory) return _memory;
    try {
      const v = JSON.parse(storage?.getItem?.(MARKET_KEPT_KEY) ?? 'null');
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch { return {}; }
  };
  const writeTable = (t) => { try { storage?.setItem?.(MARKET_KEPT_KEY, JSON.stringify(t)); _memory = null; } catch { _memory = t; } };
  const KINDS = ['lists', 'buys', 'cancels', 'collects'];
  const keptOf = (key = slot()) => {
    const k = table()[key];
    return Object.fromEntries(KINDS.map((n) => [n, Array.isArray(k?.[n]) ? k[n] : []]));
  };
  const writeKept = (kept, key = slot()) => {
    const t = { ...table() };
    if (KINDS.some((n) => kept[n].length)) t[key] = kept; else delete t[key];
    writeTable(t);
  };
  const keep = (kind, entry, key = slot()) => { const k = keptOf(key); k[kind] = [...k[kind].filter((x) => x.rid !== entry.rid), entry]; writeKept(k, key); };
  const letGo = (kind, rid, key = slot()) => {
    const k = keptOf(key);
    const had = k[kind].some((x) => x.rid === rid);
    k[kind] = k[kind].filter((x) => x.rid !== rid);
    writeKept(k, key);
    return had;
  };
  const keptPieces = () => new Set(keptOf().lists.map((l) => l.body?.provenance).filter(Boolean));
  const signedIn = () => !!account();

  async function ask(fn) {
    let r = null;
    for (let i = 0; i < MARKET_TRIES; i++) {
      if (i > 0) await sleep(jittered(MARKET_RETRY_MS[Math.min(i - 1, MARKET_RETRY_MS.length - 1)]));
      try { r = await fn(); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok || !ASK_AGAIN_NOW.includes(r?.error)) return r;
    }
    return r;
  }
  function heard(r) {
    if (SHUT.includes(r?.error)) state.open = false;
    if (MOVED.includes(r?.error)) forget();
    const d = r?.ok ? r.data : null;
    if (!d) return r;
    state.open = true;
    if (Number.isSafeInteger(d.balance)) { state.balance = d.balance; try { marks?.set?.(d.balance); } catch { } }
    if (Array.isArray(d.road)) state.road = d.road;
    if (d.counts) state.counts = { listings: d.counts.listings | 0, orders: d.counts.orders | 0, bids: d.counts.bids | 0 };
    if (Number.isSafeInteger(d.listingsMax) && d.listingsMax > 0) state.listingsMax = d.listingsMax;
    if (Number.isSafeInteger(d.held)) state.held = d.held;
    if (Number.isSafeInteger(d.goldHeld)) state.goldHeld = d.goldHeld;
    for (const st of [d.store, ...(Array.isArray(d.stores) ? d.stores : [])]) {
      if (st && typeof st.material === 'string') { try { stores?.apply?.(st); } catch { } }
    }
    return r;
  }
  const kept = (r) => RETRY.includes(r?.error) || WAIT.includes(r?.error);

  const cache = new Map();
  const touch = (key) => { const e = cache.get(key); if (e) { cache.delete(key); cache.set(key, e); } return e; };
  const keyOf = (view, q) => [slot(), view, q.region, q.family ?? '', q.tier ?? '', q.material ?? '', (q.materials ?? []).join(','), q.currency ?? 'marks', (q.pieces ?? []).join(','), (q.board ?? []).join(','),
    q.page ?? 0, q.sort ?? '', q.recipes ? `r:${q.recipes.join(',')}` : '', q.quality ?? 0].join('|');
  const pending = new Map();
  let gen = 0;
  async function read(view, q, { force = false } = {}) {
    const key = keyOf(view, q);
    const hit = touch(key);
    if (!force && hit && now() - hit.at < MARKET_CACHE_MS) {
      if (Number.isSafeInteger(hit.data?.listingsMax) && hit.data.listingsMax > 0) state.listingsMax = hit.data.listingsMax;
      return { ok: !hit.error, data: hit.data, error: hit.error, stale: hit.stale };
    }
    const g = gen;
    const pk = `${g}|${key}`;
    if (pending.has(pk)) return pending.get(pk).then((out) => out ?? read(view, q, { force: true }));
    const p = (async () => {
      const a = await ask(() => door.read({ character: character(), view, ...q }));
      if (g !== gen) return null;
      const r = heard(a);
      const e = { at: now(), data: r?.ok ? r.data : hit?.data ?? null, error: r?.ok ? null : (r?.error ?? 'server'), stale: !r?.ok && !!hit?.data };
      cache.delete(key); cache.set(key, e);
      if (cache.size > MARKET_CACHE_KEPT) cache.delete(cache.keys().next().value);
      return { ok: !!r?.ok, data: e.data, error: e.error, stale: e.stale };
    })();
    pending.set(pk, p);
    let out;
    try { out = await p; } finally { pending.delete(pk); }
    return out ?? read(view, q, { force: true });
  }
  function forget() { cache.clear(); gen++; }

  let _busy = null, _busyKey = null;
  const once = (key, fn) => {
    if (_busy) return _busyKey === key ? _busy : Promise.resolve({ ok: false, error: 'market-busy' });
    _busyKey = key;
    return (_busy = (async () => { try { return await fn(); } finally { _busy = null; _busyKey = null; } })());
  };
  const ids = new Map();
  const idFor = (key) => {
    const k = `${slot()}|${key}`;
    let v = ids.get(k);
    if (v && now() - v.at > MARKET_ID_MS) v = null;
    if (!v) ids.set(k, v = { id: mintMarketRid(), at: now() });
    return v.id;
  };
  const done = (key) => ids.delete(`${slot()}|${key}`);
  const answered = (r) => { if (r?.ok) forget(); return r; };

  // A saved act is released on the answer before its piece is minted, so a mint that throws never mints twice.
  // The slot is read once at the press, never after an await, so a quick-load cannot move a saved act.
  async function keptAct(kind, entry, send, mint, key = slot()) {
    const r = heard(await ask(send));
    if (slot() !== key) return { ok: false, kept: true, error: 'other-character', text: MARKET_KEPT_TEXT };
    if (r?.ok) {
      const had = letGo(kind, entry.rid, key);
      forget();
      if (had && r.data?.piece) { try { mint?.(r.data.piece, kind); } catch (e) { console.warn('[market] mint', e); } }
      return { ok: true, data: r.data };
    }
    if (kept(r)) return { ok: false, kept: true, error: r?.error, text: MARKET_KEPT_TEXT };
    letGo(kind, entry.rid, key);
    return { ok: false, error: r?.error ?? 'server' };
  }

  async function goldBuy(entry, mint, key, first) {
    if (!realm || !wallet) return { ok: false, error: 'market-gold-realm' };
    const w = wallet(entry.body.region);
    const cost = entry.body.max;
    const r = heard(await realm.act({
      needsAnswer: true,
      ...(first ? { reserve: walletReserve(w, cost).reserve } : { apply: (/** @type {any} */ a) => { if (!a?.data?.repeat || a?.data?.realm) w.pay(cost); } }),
      call: (/** @type {any} */ at) => door.buy({ ...entry.body, realm: at, landed: true }),
    }));
    if (slot() !== key) return { ok: false, kept: true, error: 'other-character', text: MARKET_KEPT_TEXT };
    if (r?.ok) {
      const had = letGo('buys', entry.rid, key);
      forget();
      if (had && r.data?.piece) { try { mint?.(r.data.piece, 'buys'); } catch (e) { console.warn('[market] mint', e); } }
      return { ok: true, data: r.data };
    }
    if (r?.unknown || kept(r) || !Number.isSafeInteger(r?.status)) return { ok: false, kept: true, error: r?.error ?? 'offline', text: MARKET_KEPT_TEXT };
    letGo('buys', entry.rid, key);
    return { ok: false, error: r?.error ?? 'server' };
  }

  async function postPiece(route, body, piece) {
    if (!signedIn()) return { ok: false, error: 'no-session' };
    if (body.provenance && (keptPieces().has(body.provenance) || holds?.(body.provenance))) return { ok: false, error: PIECE_KEPT_ERROR };
    if (!realm) return { ok: false, error: 'realm-needed' };
    if (!piece) return { ok: false, error: 'piece-held' };
    const r = heard(await realmPieceAct(realm, piece, (at) => door[route]({ ...body, realm: at })));
    if (r?.ok) forget();
    return r ?? { ok: false, error: 'server' };
  }

  async function postGood(body, good) {
    if (!signedIn()) return { ok: false, error: 'no-session' };
    if (!realm) return { ok: false, error: 'market-gold-realm' };
    let undo = null, asked = false;
    const r = heard(await realm.act({
      reserve: () => () => { const u = undo; undo = null; u?.(); },
      call: (/** @type {any} */ at) => {
        if (!asked) { asked = true; undo = good?.take?.() ?? null; }
        if (!undo) return Promise.resolve({ ok: false, error: 'piece-held', status: 409 });
        return door.list({ ...body, realm: at });
      },
    }));
    if (r?.ok) forget();
    return r ?? { ok: false, error: 'server' };
  }
  async function collectGood(delivery, why = null) {
    if (!realm || !goods) return { ok: false, error: 'market-gold-realm' };
    const me = character(), rid = mintMarketRid();
    const r = heard(await realm.act({
      needsAnswer: true,
      apply: (/** @type {any} */ a) => {
        const mine = !a?.data?.repeat || Number.isSafeInteger(a?.data?.realm?.seq);
        let held = false;
        try { held = mine && goods.receive(a?.data?.item ?? null, why) === true; } catch (e) { console.warn('[market] receive', e); }
        if (!held) realm.abandon?.('unknown');
      },
      call: (/** @type {any} */ at) => door.collect(me, delivery, rid, at, { landed: true }),
    }));
    if (r?.ok) { forget(); offRoad(delivery); }
    return r ?? { ok: false, error: 'server' };
  }
  function offRoad(delivery) { state.road = state.road.filter((x) => x.id !== delivery); }

  const book = {
    state,
    read,
    cached: (view, q) => touch(keyOf(view, q))?.data ?? null,
    fresh: (view, q) => { const hit = cache.get(keyOf(view, q)); return !!hit && now() - hit.at < MARKET_CACHE_MS; },
    forget,
    get busy() { return !!_busy; },
    told(balance) { if (Number.isSafeInteger(balance)) state.balance = balance; },
    get pending() { const k = keptOf(); return KINDS.reduce((n, kind) => n + k[kind].length, 0); },

    /**
     * @param {any} req
     * @param {{ item: any, where: string, take: () => boolean, putBack: (item: any, where: string) => void }|null} [piece]
     * @param {{ take: () => ((() => void) | null) }|null} [good]
     */
    list(req, piece = null, good = null) {
      return once(`list|${JSON.stringify(req)}`, async () => {
        const rid = mintMarketRid();
        const body = { character: character(), ...req, rid };
        if (req.kind === 'piece') return postPiece('list', body, piece);
        if (req.kind === 'item') return postGood(body, good);
        const k = `list|${JSON.stringify(req)}`;
        const r = answered(heard(await ask(() => door.list({ ...body, rid: idFor(k) }))));
        if (r?.ok || !kept(r)) done(k);
        return r;
      });
    },
    buy(req, mint) {
      return once(`buy|${req?.listing}|${req?.units}`, async () => {
        if (!signedIn()) return { ok: false, error: 'no-session' };
        const { currency = 'marks', ...ask } = req ?? {};
        const gold = currency === 'gold';
        if (gold && !(realm && wallet)) return { ok: false, error: 'market-gold-realm' };
        if (gold && wallet(ask.region).gold() < ask.max) return { ok: false, error: 'realm-gold' };
        const key = slot();
        const was = keptOf(key).buys.find((b) => b.body?.listing === ask.listing);
        if (was) return was.gold ? goldBuy(was, mint, key, false) : keptAct('buys', was, () => door.buy(was.body), mint, key);
        const rid = mintMarketRid();
        const body = { character: character(), ...ask, rid };
        keep('buys', { rid, body, ...(gold ? { gold: true } : {}) }, key);
        return gold ? goldBuy({ rid, body }, mint, key, true) : keptAct('buys', { rid }, () => door.buy(body), mint, key);
      });
    },
    async vendorStock(vendor) { return heard(await ask(() => door.vendor(vendor))) ?? { ok: false, error: 'server' }; },
    async vendors(region) { return heard(await ask(() => door.vendors(region, character()))) ?? { ok: false, error: 'server' }; },
    collectGood(delivery) { return once(`good|${delivery}`, () => collectGood(delivery)); },
    async road() {
      if (!signedIn() || typeof door.road !== 'function') return { ok: false, error: 'no-session' };
      return heard(await ask(() => door.road(character()))) ?? { ok: false, error: 'server' };
    },
    async myVendors() { return heard(await ask(() => door.myVendors(character()))) ?? { ok: false, error: 'server' }; },
    me: () => character(),
    get goldOk() { return !!(realm && wallet); },
    realm,
    purse(region) { try { return realm && wallet ? wallet(region).gold() : null; } catch { return null; } },
    collectGold(region) {
      return once(`gold|${region}`, async () => {
        if (!signedIn()) return { ok: false, error: 'no-session' };
        if (!realm || !wallet) return { ok: false, error: 'market-gold-realm' };
        const me = character();
        const r = heard(await realm.act({
          needsAnswer: true,
          apply: (/** @type {any} */ a) => { if (Number.isSafeInteger(a?.data?.gold) && a.data.gold > 0) wallet(region).bank(a.data.gold); },
          call: (/** @type {any} */ at) => door.gold({ character: me, realm: at, region }),
        }));
        if (r?.ok) { state.goldHeld = 0; forget(); }
        return r;
      });
    },
    cancel(listing, mint) {
      return once(`cancel|${listing}`, async () => {
        if (!signedIn()) return { ok: false, error: 'no-session' };
        const rid = mintMarketRid();
        const key = slot(), me = character();
        keep('cancels', { rid, listing }, key);
        return keptAct('cancels', { rid }, () => door.cancel(me, listing, rid), mint, key);
      });
    },
    collect(delivery, mint) {
      return once(`collect|${delivery}`, async () => {
        if (!signedIn()) return { ok: false, error: 'no-session' };
        const rid = mintMarketRid();
        const key = slot(), me = character();
        keep('collects', { rid, delivery }, key);
        return keptAct('collects', { rid }, () => door.collect(me, delivery, rid), mint, key);
      });
    },
    auction(req, piece) {
      return once(`auction|${JSON.stringify(req)}`, async () => postPiece('auction', { character: character(), ...req, rid: mintMarketRid() }, piece));
    },
    bid(req) {
      const k = `bid|${JSON.stringify(req)}`;
      return once(k, async () => { const r = answered(heard(await ask(() => door.bid({ character: character(), ...req, rid: idFor(k) })))); if (!kept(r)) done(k); return r; });
    },
    order(req) {
      const k = `order|${JSON.stringify(req)}`;
      return once(k, async () => { const r = answered(heard(await ask(() => door.order({ character: character(), ...req, rid: idFor(k) })))); if (!kept(r)) done(k); return r; });
    },
    fill(req) {
      const k = `fill|${JSON.stringify(req)}`;
      return once(k, async () => { const r = answered(heard(await ask(() => door.fill({ character: character(), ...req, rid: idFor(k) })))); if (!kept(r)) done(k); return r; });
    },
    unorder(order) {
      const k = `unorder|${order}`;
      return once(k, async () => { const r = answered(heard(await ask(() => door.unorder(order, idFor(k))))); if (!kept(r)) done(k); return r; });
    },
    report: (listing) => once(`report|${listing}`, async () => answered(heard(await ask(() => door.report(listing))))),
    remove: (listing) => once(`remove|${listing}`, async () => answered(heard(await ask(() => door.remove(listing))))),

    /**
     * @param {(piece: any, why: string) => void} mint
     * @param {(item: any, where: string) => void} putBack
     * @param {((item: any, where: string) => void)|null} [drop]
     */
    settle(mint, putBack, drop = null) {
      const go = () => once('settle', async () => {
        const key = slot(), me = character();
        const here = () => slot() === key;
        const k = keptOf(key);
        let settled = 0;
        for (const l of k.lists) {
          const r = heard(await ask(() => (l.route === 'auction' ? door.auction(l.body) : door.list(l.body))));
          if (!here()) break;
          if (r?.ok) { letGo('lists', l.rid, key); try { drop?.(l.item, l.where); } catch (e) { console.warn('[market] drop', e); } settled++; }
          else if (!kept(r)) {
            letGo('lists', l.rid, key);
            if (PIECE_GONE.includes(r?.error)) { try { drop?.(l.item, l.where); } catch (e) { console.warn('[market] drop', e); } }
            else { try { putBack(l.item, l.where); } catch (e) { console.warn('[market] put back', e); } }
            settled++;
          }
        }
        const refused = [];
        for (const b of k.buys) {
          if (!here()) continue;
          const r = await (b.gold ? goldBuy(b, mint, key, false) : keptAct('buys', b, () => door.buy(b.body), mint, key));
          if (!r.ok) continue;
          settled++;
          const dn = r.data?.sale?.kind === 'item' && r.data.sale.here ? r.data.delivery?.id : null;
          if (!dn || !here()) continue;
          const c = await collectGood(dn, 'bought');
          if (c.ok) settled++; else refused.push(c.error);
        }
        for (const c of k.cancels) {
          if (!here()) continue;
          const r = await keptAct('cancels', c, () => door.cancel(me, c.listing, c.rid), mint, key);
          if (!r.ok) continue;
          settled++;
          const dn = r.data?.delivery?.id;
          if (!dn || !here()) continue;
          const g = await collectGood(dn, 'returned');
          if (g.ok) settled++; else if (g.error !== 'market-gone') refused.push(g.error);
        }
        for (const c of k.collects) if (here() && (await keptAct('collects', c, () => door.collect(me, c.delivery, c.rid), mint, key)).ok) settled++;
        for (const d of state.road.filter((x) => x.kind === 'piece' && x.ready && x.character === me)) {
          if (!here() || keptOf(key).collects.some((c) => c.delivery === d.id)) continue;
          const rid = mintMarketRid();
          keep('collects', { rid, delivery: d.id }, key);
          const r = await keptAct('collects', { rid }, () => door.collect(me, d.id, rid), mint, key);
          if (r.ok) { settled++; offRoad(d.id); } else if (!r.kept) refused.push(r.error);
        }
        for (const d of state.road.filter((x) => x.kind === 'item' && x.ready && x.character === me)) {
          if (!here()) break;
          const r = await collectGood(d.id, d.why === 'returned' ? 'returned' : 'bought');
          if (r.ok) settled++; else refused.push(r.error);
        }
        if (settled) forget();
        return { ok: true, settled, refused };
      });
      return _busy && _busyKey !== 'settle' ? _busy.then(go, go) : go();
    },
    holdsPiece: (provenance) => keptPieces().has(provenance),
    _kept: () => keptOf(),
    ridOk: (r) => MARKET_RID_RE.test(r),
  };
  return book;
}
