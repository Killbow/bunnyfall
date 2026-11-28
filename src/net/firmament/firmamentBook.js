// @ts-check
import { unpackTree, packTree, pointsLeft, EMPTY_TREE, FIRM_RESPEC_GOLD } from './firmamentLaw.js';
import { walletReserve } from '../realmGoldLaw.js';
import { noteAct } from '../../systems/questlines/qlActs.js';

export const FIRM_KEPT_KEY = 'firm1.kept';
export const FIRM_TAKEN_KEY = 'firm1.taken';
const UNHEARD = new Set(['offline', 'server', 'no-session', 'firm-rate', 'rate', 'maintenance']);
export const FIRM_READ_RETRY_MS = 15_000;
export const FIRM_READ_RETRY_MAX_MS = 120_000;

function laterOnTimer(fn, ms) {
  const timer = /** @type {any} */ (globalThis.setTimeout(fn, ms));
  timer?.unref?.();
}

export function mintFirmRid(rand = (b) => globalThis.crypto.getRandomValues(b)) {
  const b = new Uint8Array(15);
  rand(b);
  return `f${[...b].map((x) => (x % 36).toString(36)).join('')}`;
}

/** @param {{ door: { account?: () => string|null, state: (character: string) => Promise<any>, set: (character: string, tree: string, rid: string) => Promise<any>, respec?: (character: string, rid: string, realm?: any, region?: number|null, free?: boolean) => Promise<any> }, storage?: any, character?: () => string|null, rid?: () => string, realm?: { act: (o: any) => Promise<any> } | null, wallet?: (() => any) | null, later?: (fn: () => void, ms: number) => void }} o */
export function createFirmamentBook({ door, storage = null, character = () => null, rid = () => mintFirmRid(), realm = null, wallet = null, later = laterOnTimer }) {
  const state = {
    open: /** @type {boolean|null} */ (null),
    error: /** @type {string|null} */ (null),
    tree: /** @type {{ start: string|null, keys: string[] }} */ ({ start: null, keys: [] }),
    renown: 1, stars: 0, craft: 0,
    freeRespec: false,
    /** @type {Record<string, number>} */
    ranks: {},
    refund: { freeBelow: 10, perStar: 10 },
    status: /** @type {number|null} */ (null),
    sending: /** @type {{ start: string|null, keys: string[] }|null} */ (null),
    character: /** @type {string|null} */ (null),
  };
  const listeners = new Set();
  const tell = () => { for (const fn of listeners) { try { fn(state); } catch { } } };
  const slot = () => `${(() => { try { return door.account?.() ?? ''; } catch { return ''; } })()}|${character() ?? ''}`;
  const kept = () => { try { return JSON.parse(storage?.getItem?.(FIRM_KEPT_KEY) ?? '{}') ?? {}; } catch { return {}; } };
  const keep = (entry) => {
    const all = kept();
    if (entry) all[slot()] = entry; else delete all[slot()];
    try { storage?.setItem?.(FIRM_KEPT_KEY, JSON.stringify(all)); } catch { }
  };
  const takenMemo = new Map();
  const takenKnown = () => {
    if (takenMemo.has(slot())) return takenMemo.get(slot());
    let v = null;
    try { v = JSON.parse(storage?.getItem?.(FIRM_TAKEN_KEY) ?? '{}')?.[slot()]; } catch { v = null; }
    return Array.isArray(v) ? new Set(v.filter((k) => typeof k === 'string')) : null;
  };
  const held = (/** @type {string[]} */ keys, count = false) => {
    const known = takenKnown();
    const fresh = known ? keys.filter((k) => !known.has(k)) : [];
    if (known && !fresh.length) return;
    const all = new Set([...(known ?? []), ...keys]);
    takenMemo.set(slot(), all);
    try {
      const o = JSON.parse(storage?.getItem?.(FIRM_TAKEN_KEY) ?? '{}') ?? {};
      o[slot()] = [...all];
      storage?.setItem?.(FIRM_TAKEN_KEY, JSON.stringify(o));
    } catch { }
    if (count && fresh.length) noteAct('star-taken', fresh.length);
  };
  const apply = (data) => {
    state.tree = unpackTree(data?.tree ?? '');
    state.renown = Number.isSafeInteger(data?.renown) ? data.renown : state.renown;
    state.stars = Number.isSafeInteger(data?.stars) ? data.stars : state.stars;
    state.craft = Number.isSafeInteger(data?.craft) ? data.craft : state.craft;
    if (data?.ranks && typeof data.ranks === 'object') state.ranks = { ...data.ranks };
    state.freeRespec = data?.freeRespec === true;
    if (data?.refund) state.refund = { freeBelow: Number(data.refund.freeBelow) || 10, perStar: Number(data.refund.perStar) || 10 };
    state.open = true;
    state.error = null;
    state.status = null;
  };
  /** @type {{ start: string|null, keys: string[] }|null} */
  let queued = null;
  let respecking = false;

  let unanswered = false;
  let retryWaiting = false;
  let retryWaitMs = FIRM_READ_RETRY_MS;
  const retryLater = () => {
    unanswered = true;
    if (retryWaiting) return;
    retryWaiting = true;
    const waitMs = retryWaitMs;
    retryWaitMs = Math.min(retryWaitMs * 2, FIRM_READ_RETRY_MAX_MS);
    later(() => {
      retryWaiting = false;
      if (unanswered) book.read().catch(() => {});
    }, waitMs);
  };
  const answered = () => {
    unanswered = false;
    retryWaitMs = FIRM_READ_RETRY_MS;
  };

  async function send(tree) {
    const who = character();
    if (!who) return { ok: false, error: 'firm-character' };
    const left = kept()[slot()];
    // A saved change for the same tree is sent again under its saved request id.
    const id = left?.rid && left.tree === packTree(tree) ? left.rid : rid();
    keep({ rid: id, tree: packTree(tree) });
    state.sending = tree;
    tell();
    const r = await door.set(who, packTree(tree), id);
    state.sending = null;
    if (r?.ok) {
      keep(null);
      apply(r.data);
      held(state.tree.keys, true);
      tell();
      return { ok: true, silver: Number(r.data?.silver) || 0 };
    }
    const error = r?.error ?? 'server';
    state.error = error;
    if (!UNHEARD.has(error)) { keep(null); await book.read(); state.error = error; tell(); }
    else {
      retryLater();
      tell();
    }
    return { ok: false, error };
  }

  const book = {
    state,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async read() {
      const who = character();
      if (!who) return false;
      if (state.character !== who) { state.character = who; state.tree = { start: null, keys: [] }; }
      const left = kept()[slot()];
      let refused = null;
      if (left?.rid && !state.sending) {
        const r = await door.set(who, left.tree, left.rid);
        if (r?.ok || !UNHEARD.has(r?.error)) keep(null);
        if (r?.ok) held(unpackTree(left.tree).keys, true);
        if (!r?.ok && !UNHEARD.has(r?.error)) refused = r?.error ?? 'server';
      }
      const r = await door.state(who);
      if (r?.ok) held(unpackTree(r.data?.tree ?? '').keys);
      if (r?.ok) { answered(); apply(r.data); if (refused) state.error = refused; tell(); return true; }
      state.error = r?.error ?? 'server';
      if (UNHEARD.has(state.error)) retryLater();
      else answered();
      state.status = Number.isSafeInteger(r?.status) ? r.status : null;
      if (state.error === 'firm-closed' || state.error === 'no-session') state.open = false;
      if (state.error === 'firm-closed') state.tree = { start: null, keys: [] };
      tell();
      return false;
    },
    async commit(tree) {
      const t = { start: tree?.start ?? null, keys: [...(tree?.keys ?? [])] };
      if (respecking) return { ok: false, error: 'firm-busy' };
      if (state.sending) { queued = t; return { ok: true, queued: true }; }
      let r = await send(t);
      while (queued) { const next = queued; queued = null; r = await send(next); }
      return r;
    },
    canRespec() {
      const w = wallet?.();
      const paid = state.freeRespec || (!!w && w.gold() >= FIRM_RESPEC_GOLD);
      return !!state.tree?.start && !state.sending && !!realm && paid && typeof door.respec === 'function';
    },
    async respec() {
      const who = character();
      if (!who) return { ok: false, error: 'firm-character' };
      if (state.sending) return { ok: false, error: 'firm-busy' };
      if (!state.tree?.start) return { ok: false, error: 'firm-respec-empty' };
      const free = state.freeRespec;
      const w = wallet?.();
      if (!free && (!w || w.gold() < FIRM_RESPEC_GOLD)) return { ok: false, error: 'firm-gold' };
      if (typeof door.respec !== 'function') return { ok: false, error: 'server' };
      if (!realm) return { ok: false, error: 'realm-needed' };
      const id = rid();
      const region = Number.isSafeInteger(w?.region?.()) ? w?.region?.() : null;
      state.sending = { start: null, keys: [] };
      respecking = true;
      tell();
      let r;
      try {
        r = await realm.act({ reserve: free || !w ? null : walletReserve(w, FIRM_RESPEC_GOLD).reserve, call: (/** @type {any} */ at) => door.respec(who, id, at, region, free) });
      } finally { state.sending = null; respecking = false; }
      if (r?.ok) {
        keep(null);
        if (r.data?.tree !== undefined) apply(r.data); else await book.read();
        tell();
        return { ok: true };
      }
      state.error = r?.error ?? 'server';
      if (state.error === 'firm-respec-price') { await book.read(); state.error = 'firm-respec-price'; }
      tell();
      return { ok: false, error: state.error };
    },
    left(tree = state.tree) { return pointsLeft(tree.keys, state.stars, state.craft); },
    current() { return state.sending ?? state.tree ?? EMPTY_TREE; },
  };
  return book;
}

let _book = /** @type {ReturnType<typeof createFirmamentBook>|null} */ (null);
export function setFirmamentBook(book) { _book = book ?? null; }
export const firmamentBook = () => _book;
