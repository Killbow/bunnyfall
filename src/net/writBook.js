// @ts-check
import { WRIT_RID_RE } from './writLaw.js';
import { PIECE_GONE, PIECE_KEPT_ERROR, realmPieceAct } from './marketBook.js';
import { ASK_AGAIN_NOW, jittered } from './backoff.js';

export const WRIT_KEPT_KEY = 'prof6.kept';
export const WRIT_TRIES = 3;
export const WRIT_RETRY_MS = Object.freeze([400, 1500]);
export const WRIT_ID_MS = 10 * 60_000;
const RETRY = Object.freeze(['offline', 'server', 'rate']);
const WAIT = Object.freeze(['no-session', 'auth']);
export const WRIT_MOVED = Object.freeze(['writ-gone', 'writ-short', 'writ-moved', 'no-writ']);
const MOVES_MARKS = Object.freeze(['supply', 'commission', 'cancel', 'decline', 'fulfil']);
export const WRIT_KEPT_TEXT = 'The counting-house has your piece and will settle the commission when it answers.';

const wait = (ms) => new Promise((res) => setTimeout(res, ms));
export function mintWritRid() {
  const b = new Uint8Array(15);
  globalThis.crypto.getRandomValues(b);
  let s = 'w';
  for (const x of b) s += (x % 36).toString(36);
  return s;
}

/** @param {{ door: any, storage?: Storage|null, character: () => (string|null), now?: () => number, marks?: { set?: (n: number) => void } | null, stores?: { apply?: (s: any) => void } | null, market?: { told?: (n: number) => void, forget?: () => void } | null, holds?: ((provenance: string) => boolean) | null, sleep?: (ms: number) => Promise<void>, realm?: { act: (o: any) => Promise<any> } | null, wallet?: ((region: number) => { pay: (n: number) => (() => void) }) | null }} o */
export function createWritBook({ door, storage = null, character, now = () => Date.now(), marks = null, stores = null, market = null, holds = null, sleep = wait, realm = null, wallet = null }) {
  const state = {
    guildStores: /** @type {any} */ (null),
    writBudget: /** @type {any} */ (null),
    workDrafts: /** @type {any} */ (null),
  };
  const account = () => { try { return door.account?.() ?? null; } catch { return null; } };
  const slot = () => `${account() ?? ''}|${character() ?? ''}`;

  let _memory = null;
  const table = () => {
    if (_memory) return _memory;
    try {
      const v = JSON.parse(storage?.getItem?.(WRIT_KEPT_KEY) ?? 'null');
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch { return {}; }
  };
  const writeTable = (t) => { try { storage?.setItem?.(WRIT_KEPT_KEY, JSON.stringify(t)); _memory = null; } catch { _memory = t; } };
  const keptOf = (key = slot()) => { const k = table()[key]; return Array.isArray(k?.fulfils) ? k.fulfils : []; };
  const writeKept = (list, key = slot()) => {
    const t = { ...table() };
    if (list.length) t[key] = { fulfils: list }; else delete t[key];
    writeTable(t);
  };
  const letGo = (rid, key = slot()) => { const had = keptOf(key).some((x) => x.rid === rid); writeKept(keptOf(key).filter((x) => x.rid !== rid), key); return had; };
  const keptPieces = () => new Set(keptOf().map((f) => f.body?.provenance).filter(Boolean));

  async function ask(fn) {
    let r = null;
    for (let i = 0; i < WRIT_TRIES; i++) {
      if (i > 0) await sleep(jittered(WRIT_RETRY_MS[Math.min(i - 1, WRIT_RETRY_MS.length - 1)]));
      try { r = await fn(); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok || !ASK_AGAIN_NOW.includes(r?.error)) return r;
    }
    return r;
  }
  function heard(r) {
    const d = r?.ok ? r.data : null;
    if (!d) return r;
    if (Number.isSafeInteger(d.balance)) {
      try { marks?.set?.(d.balance); } catch { }
      try { market?.told?.(d.balance); } catch { }
    }
    if (d.store && typeof d.store.material === 'string') { try { stores?.apply?.(d.store); } catch { } }
    if (Array.isArray(d.rows)) state.guildStores = { rows: d.rows, moves: d.moves ?? [], mayWithdraw: !!d.mayWithdraw };
    const b = d.writBudget ?? (d.guild && Number.isSafeInteger(d.guild.budget) ? d.guild : null);
    if (b && Number.isSafeInteger(b.budget)) state.writBudget = { budget: b.budget, spent: b.spent | 0, left: b.left | 0 };
    return r;
  }
  const kept = (r) => RETRY.includes(r?.error) || WAIT.includes(r?.error);

  let _busy = null, _busyKey = null;
  const once = (key, fn) => {
    if (_busy) return _busyKey === key ? _busy : Promise.resolve({ ok: false, error: 'writ-busy' });
    _busyKey = key;
    return (_busy = (async () => { try { return await fn(); } finally { _busy = null; _busyKey = null; } })());
  };
  const ids = new Map();
  const idFor = (key) => {
    let v = ids.get(key);
    if (v && now() - v.at > WRIT_ID_MS) v = null;
    if (!v) ids.set(key, v = { id: mintWritRid(), at: now() });
    return v.id;
  };
  const idAct = (key, send) => once(key, async () => {
    const k = `${slot()}|${key}`;
    const r = heard(await ask(() => send(idFor(k))));
    if (!kept(r)) ids.delete(k);
    if (r?.ok && MOVES_MARKS.includes(key.split('|')[0])) { try { market?.forget?.(); } catch { } }
    return r;
  });

  const book = {
    state,
    get busy() { return !!_busy; },
    get pending() { return keptOf().length; },

    post: (req) => idAct(`post|${JSON.stringify(req)}`, (rid) => door.post({ character: character(), ...req, rid })),
    supply: (req) => idAct(`supply|${JSON.stringify(req)}`, (rid) => door.supply({ character: character(), ...req, rid })),
    withdraw: (writ) => idAct(`withdraw|${writ}`, (rid) => door.withdraw({ character: character(), writ, rid })),
    contract: (req) => idAct(`contract|${JSON.stringify(req)}`, (rid) => door.contract({ character: character(), ...req, rid })),
    withdrawContract: (contract) => idAct(`cwithdraw|${contract}`, (rid) => door.withdrawContract({ character: character(), contract, rid })),
    budget: (marks) => once(`budget|${marks}`, async () => heard(await ask(() => door.budget({ character: character(), marks })))),
    commission: (req) => idAct(`commission|${JSON.stringify(req)}`, (rid) => door.commission({ character: character(), ...req, rid })),
    cancel: (id) => idAct(`cancel|${id}`, (rid) => door.cancel(id, rid)),
    decline: (id) => idAct(`decline|${id}`, (rid) => door.decline(id, rid)),
    /**
     * @param {any} req
     * @param {{ item: any, where: string, take: () => boolean, putBack: (item: any, where: string) => void }|null} piece
     */
    fulfil(req, piece) {
      return once(`fulfil|${JSON.stringify(req)}`, async () => {
        if (!account()) return { ok: false, error: 'no-session' };
        if (req?.provenance && (keptPieces().has(req.provenance) || holds?.(req.provenance))) return { ok: false, error: PIECE_KEPT_ERROR };
        if (!realm) return { ok: false, error: 'realm-needed' };
        if (!piece) return { ok: false, error: 'piece-held' };
        const body = { character: character(), ...req, rid: mintWritRid() };
        // realmPieceAct takes the piece out of the save inside the hold and puts it back on a refusal.
        const r = heard(await realmPieceAct(realm, piece, (at) => door.fulfil({ ...body, realm: at })));
        if (r?.ok) { try { market?.forget?.(); } catch { } }
        return r ?? { ok: false, error: 'server' };
      });
    },
    // RP16: a commission paid in gold. The pay is reserved from the purse while the service takes it from the record,
    // refunded on a refusal, and asked again with the same request id when an answer is lost.
    goldCommission(/** @type {any} */ req) {
      return once(`gold|${JSON.stringify(req)}`, async () => {
        if (!account()) return { ok: false, error: 'no-session' };
        if (!realm || !wallet) return { ok: false, error: 'realm-needed' };
        const rid = idFor(`${slot()}|gold|${JSON.stringify(req)}`);
        const r = await realm.act({ reserve: () => wallet(req.region).pay(req.pay), call: (/** @type {any} */ at) => door.goldPost({ character: character(), ...req, rid, realm: at }) });
        if (r?.ok) ids.delete(`${slot()}|gold|${JSON.stringify(req)}`);
        return r ?? { ok: false, error: 'server' };
      });
    },
    /** @param {any} req @param {{ item: any, where: string, take: () => boolean, putBack: (item: any, where: string) => void }|null} piece */
    goldFulfil(req, piece) {
      return once(`goldfill|${JSON.stringify(req)}`, async () => {
        if (!account()) return { ok: false, error: 'no-session' };
        if (req?.provenance && holds?.(req.provenance)) return { ok: false, error: PIECE_KEPT_ERROR };
        if (!realm) return { ok: false, error: 'realm-needed' };
        if (!piece) return { ok: false, error: 'piece-held' };
        const body = { character: character(), ...req, rid: mintWritRid() };
        const r = await realmPieceAct(realm, piece, (at) => door.goldFill({ ...body, realm: at }));
        if (r?.ok) { try { market?.forget?.(); } catch { } }
        return r ?? { ok: false, error: 'server' };
      });
    },
    goldCancel: (/** @type {string} */ id) => once(`goldcancel|${id}`, async () => (await ask(() => door.goldWithdraw(id))) ?? { ok: false, error: 'server' }),
    goldDecline: (/** @type {string} */ id) => once(`golddecline|${id}`, async () => (await ask(() => door.goldDecline(id))) ?? { ok: false, error: 'server' }),
    guildStores: () => once('guild-stores', async () => heard(await ask(() => door.stores(character())))),
    deposit: (material, units) => idAct(`deposit|${material}|${units}`, (rid) => door.deposit({ character: character(), material, units, rid })),
    withdrawStores: (material, units) => idAct(`gwithdraw|${material}|${units}`, (rid) => door.withdrawStores({ character: character(), material, units, rid })),

    /**
     * @param {(item: any, where: string) => void} putBack
     * @param {((item: any, where: string) => void)|null} [drop]
     */
    settle(putBack, drop = null) {
      const go = () => once('settle', async () => {
        const key = slot();
        let settled = 0;
        for (const f of keptOf(key)) {
          const r = heard(await ask(() => door.fulfil(f.body)));
          if (slot() !== key) break;
          if (r?.ok) { letGo(f.rid, key); try { drop?.(f.item, f.where); } catch (e) { console.warn('[writs] drop', e); } settled++; }
          else if (!kept(r)) {
            letGo(f.rid, key);
            if (PIECE_GONE.includes(r?.error)) { try { drop?.(f.item, f.where); } catch (e) { console.warn('[writs] drop', e); } }
            else { try { putBack(f.item, f.where); } catch (e) { console.warn('[writs] put back', e); } }
            settled++;
          }
        }
        if (settled) { try { market?.forget?.(); } catch { } }
        return { ok: true, settled };
      });
      return _busy && _busyKey !== 'settle' ? _busy.then(go, go) : go();
    },
    holdsPiece: (provenance) => keptPieces().has(provenance),
    _kept: () => keptOf(),
    ridOk: (r) => WRIT_RID_RE.test(r),
  };
  return book;
}
