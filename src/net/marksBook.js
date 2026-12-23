// @ts-check
import { t } from '../ui/textManager.js';
import { MARKS_MAX, MARKS_MOVE_MAX, marksAmountOk, marksText, exchangeGold, FIND_KINDS, utcDay, MARKS_RID_RE } from './marksLaw.js';
import { accountRefusalText } from './accountClient.js';
import { jittered } from './backoff.js';

// A sale whose answer was lost is saved and asked again with the same request id, so gold is never paid twice.
// It is released only on a refusal the service gives after looking for the sale's line.
export const MARKS_PENDING_KEY = 'marks1.pendingSale';
export const FIND_DROPS = Object.freeze(['marks-young', 'progress-seat', 'trade-held']);
export const MARKS_FINAL = Object.freeze(['bad-marks', 'marks-short', 'marks-bank-cap', 'marks-rate', 'marks-rid', 'marks-closed']);
export const MARKS_TRIES = 3;
export const MARKS_RETRY_MS = Object.freeze([400, 1500]);
const RETRY = Object.freeze(['offline', 'server']);
export const FIND_WORDS = Object.freeze({ corpse: 'on the body', pile: 'among the treasure', search: 'tucked in with the find', gather: 'while gathering' });
export const FINDS_OWED_MAX = 20;
export const MARKS_OWED_KEY = 'marks1.owedFinds';
const FIND_KEPT = Object.freeze(['offline', 'server', 'no-session', 'auth']);
const owedFind = (/** @type {any} */ f) => !!f && typeof f === 'object' && typeof f.rid === 'string' && MARKS_RID_RE.test(f.rid)
  && FIND_KINDS.includes(f.kind) && typeof f.account === 'string' && f.account.length > 0;

export const MARKS_TEXT = Object.freeze({
  struck: (n, balance) => `${marksText(n)} added to your account. You now hold ${marksText(balance)}.`,
  deed: (n, guild) => `A deed for ${guild?.name ?? 'your guild'}: three of its members fought together. ${marksText(n)} added to its treasury.`,
  contract: (pay, guild) => `${guild?.name ?? 'A guild'} pays you ${marksText(pay)} under its contract.`,
  sold: (marks, gold) => `The Bank buys ${marksText(marks)} for ${gold.toLocaleString('en-US')} gold, paid into your account here.`,
  kept: 'The Bank has your Imperial Argents and will pay when the counting-house answers.',
  settled: (marks, gold) => `The Bank has finished counting: ${marksText(marks)} bought for ${gold.toLocaleString('en-US')} gold, paid into your account.`,
  movedIn: (marks) => `${marksText(marks)} put in.`,
  movedOut: (marks) => `${marksText(marks)} taken out.`,
  found: (n, balance, kind) => `You find ${marksText(n)} ${FIND_WORDS[kind] ?? FIND_WORDS.pile}.${Number.isSafeInteger(balance) ? ` You hold ${marksText(balance)}.` : ''}`,
});

export function mintMarksRid(rand = (b) => globalThis.crypto.getRandomValues(b)) {
  const b = new Uint8Array(15);
  rand(b);
  return `m${[...b].map((x) => (x % 36).toString(36)).join('')}`;
}

/** @param {{ door: ReturnType<typeof import('./accountClient.js').accountMarks>, store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null, character?: () => (string|null), rid?: () => string, sleep?: (ms: number) => Promise<void>, nowMs?: () => number, }} deps */
export function createMarksBook({ door, store = null, character = () => null, rid = () => mintMarksRid(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), nowMs = () => Date.now() }) {
  const state = { balance: /** @type {number|null} */ (null), today: /** @type {any} */ (null), open: /** @type {boolean|null} */ (null) };
  const account = () => { try { return door.account?.() ?? null; } catch { return null; } };
  let _memory = null;
  const table = () => {
    if (_memory) return _memory;
    let v = null;
    try { v = store?.get(MARKS_PENDING_KEY) ?? null; } catch { v = null; }
    if (!v || typeof v !== 'object') return {};
    if (typeof v.rid === 'string') return { [`${v.account ?? ''}|${v.character ?? ''}`]: v };
    return v;
  };
  const writeTable = (t) => {
    _peekAt = -Infinity;
    const out = Object.keys(t).length ? t : null;
    try { store?.set(MARKS_PENDING_KEY, out); _memory = null; } catch { _memory = { ...t }; }
  };
  const slot = () => `${account() ?? ''}|${character() ?? ''}`;
  const kept = () => table()[slot()] ?? null;
  let _peek = null, _peekAt = -Infinity;
  const keptSoon = () => {
    const now = Date.now();
    if (now - _peekAt >= 1000) { _peek = kept(); _peekAt = now; }
    return _peek;
  };
  const keep = (sale, key = slot()) => { const t = { ...table() }; if (sale) t[key] = sale; else delete t[key]; writeTable(t); };
  let busy = null;
  const once = (fn) => { if (busy) return null; busy = Promise.resolve().then(fn).finally(() => { busy = null; }); return busy; };

  const noteAnswer = (data) => {
    if (Number.isSafeInteger(data?.balance)) state.balance = data.balance;
    if (Number.isSafeInteger(data?.exchangedToday)) state.today = { ...(state.today ?? {}), exchanged: data.exchangedToday };
  };
  const moving = new Map();
  const owed = (() => {
    let v = null;
    try { v = store?.get(MARKS_OWED_KEY) ?? null; } catch { v = null; }
    return Array.isArray(v) ? v.filter(owedFind).slice(-FINDS_OWED_MAX).map(({ rid: r, kind, account: a }) => ({ rid: r, kind, account: a })) : [];
  })();
  const keepOwed = () => {
    if (!store) return;
    try { store.set(MARKS_OWED_KEY, owed.length ? owed.map(({ rid: r, kind, account: a }) => ({ rid: r, kind, account: a })) : null); } catch { }
  };
  let findsMet = /** @type {{ account: string, day: number }|null} */ (null);

  async function ask(fn) {
    let r = null;
    for (let i = 0; i < MARKS_TRIES; i++) {
      if (i > 0) await sleep(jittered(MARKS_RETRY_MS[Math.min(i - 1, MARKS_RETRY_MS.length - 1)]));
      try { r = await fn(); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok || !RETRY.includes(r?.error)) return r;
    }
    return r;
  }

  return {
    state,
    async gearUpgrade(service, tier, requestId, character = null) {
      const origin = account();
      if (!origin) return { ok: false, error: 'no-session' };
      const result = await ask(() => door.gearUpgrade(service, tier, requestId, origin, character));
      if (origin !== account()) return { ok: false, error: 'no-session' };
      if (result?.ok) noteAnswer(result.data);
      return result;
    },
    async refresh() {
      const r = await ask(() => door.balance());
      if (r?.ok) { state.open = true; state.balance = r.data.balance; state.today = r.data.today ?? null; }
      else if (r?.error === 'marks-closed' || r?.error === 'marks-need-account') { state.open = false; state.balance = null; }
      return r;
    },
    set(balance) { if (Number.isSafeInteger(balance)) { state.balance = balance; state.open = true; } },
    strikeLine(marks, kind = 'gate') {
      if (!marks || typeof marks !== 'object') return null;
      if (Number.isSafeInteger(marks.balance)) this.set(marks.balance);
      if (Number.isSafeInteger(marks.combat?.earned)) state.today = { ...(state.today ?? {}), combat: marks.combat.earned };
      if (marks.struck > 0) return MARKS_TEXT.struck(marks.struck, marks.balance);
      return null;
    },
    claimLines(data, kind = 'gate') {
      if (!data || typeof data !== 'object') return [];
      const out = [];
      const strike = this.strikeLine(data.marks, kind);
      if (strike) out.push(strike);
      if (data.deed && Number.isSafeInteger(data.deed.struck) && data.deed.struck > 0) out.push(MARKS_TEXT.deed(data.deed.struck, data.deed.guild));
      for (const c of Array.isArray(data.contracts) ? data.contracts : []) {
        if (c && Number.isSafeInteger(c.pay) && c.pay > 0) out.push(MARKS_TEXT.contract(c.pay, c.guild));
      }
      return out;
    },
    findLine(found, kind = 'gather') {
      if (!found || typeof found !== 'object') return null;
      if (Number.isSafeInteger(found.balance)) this.set(found.balance);
      const day = found.today;
      if (Number.isSafeInteger(day?.found)) {
        state.today = { ...(state.today ?? {}), ...(kind === 'gather' ? { gathered: day.found } : { found: day.found }) };
      }
      return Number.isSafeInteger(found.struck) && found.struck > 0 ? MARKS_TEXT.found(found.struck, found.balance, kind) : null;
    },
    /**
     * @param {string} kind
     * @returns {Promise<Array<{ kind: string, found: any, line: string|null }>>}
     */
    async find(kind) {
      const me = account();
      if (!me || !FIND_KINDS.includes(kind) || state.open === false) return [];
      const day = utcDay(Math.floor(nowMs() / 1000));
      if (findsMet?.account === me && findsMet.day === day) return [];
      const asks = [];
      for (let i = owed.length - 1; i >= 0; i--) if (owed[i].account === me) asks.unshift(...owed.splice(i, 1));
      asks.push({ rid: rid(), kind, account: me });
      const out = [];
      let held = null;
      const owe = (/** @type {any} */ f) => { if (owed.length < FINDS_OWED_MAX) owed.push(f); };
      for (const f of asks) {
        if (held) { if (!FIND_DROPS.includes(held)) owe(f); continue; }
        const r = await ask(() => door.find(f.kind, f.rid, f.account));
        const error = r?.ok ? null : (r?.error ?? 'offline');
        if (!error) {
          const found = r.data ?? {};
          out.push({ kind: f.kind, found, line: this.findLine(found, f.kind) });
        } else if (FIND_DROPS.includes(error)) {
          findsMet = { account: me, day };
          held = error;
        } else if (error === 'marks-need-account' || error === 'marks-closed') {
          state.open = false; state.balance = null;
          owe(f); held = error;
        } else if (FIND_KEPT.includes(error)) {
          owe(f); held = error;
        } else if (error === 'marks-rate' || error === 'progress-play') {
          held = error;
        }
      }
      keepOwed();
      return out;
    },

    /** @returns {Promise<{ ok: boolean, text: string, gold?: number }>} */
    async sell(marks, credit, where = null) {
      if (!marksAmountOk(marks, MARKS_MAX)) return { ok: false, text: accountRefusalText('bad-marks') };
      if (!account()) return { ok: false, text: accountRefusalText('no-session') };
      const run = once(async () => {
        if (kept()) return { ok: false, text: MARKS_TEXT.kept };
        const key = slot();
        const sale = { rid: rid(), marks, account: account(), character: character(), where };
        keep(sale, key);
        const r = await ask(() => door.exchange(marks, sale.rid));
        if (r?.ok) {
          keep(null, key);
          noteAnswer(r.data);
          const gold = Number.isSafeInteger(r.data?.gold) ? r.data.gold : exchangeGold(marks);
          credit(gold, where);
          return { ok: true, gold, text: MARKS_TEXT.sold(marks, gold) };
        }
        if (!MARKS_FINAL.includes(r?.error)) return { ok: false, text: MARKS_TEXT.kept };
        keep(null, key);
        return { ok: false, text: accountRefusalText(r?.error) };
      });
      return run ?? { ok: false, text: MARKS_TEXT.kept };
    },
    async settle(credit) {
      const run = once(async () => {
        const key = slot();
        const sale = kept();
        if (!sale) return null;
        if (typeof sale.rid !== 'string' || !Number.isSafeInteger(sale.marks)) { keep(null, key); return null; }
        const r = await ask(() => door.exchange(sale.marks, sale.rid));
        if (r?.ok) {
          keep(null, key);
          noteAnswer(r.data);
          const gold = Number.isSafeInteger(r.data?.gold) ? r.data.gold : exchangeGold(sale.marks);
          credit(gold, sale.where ?? null);
          return MARKS_TEXT.settled(sale.marks, gold);
        }
        if (MARKS_FINAL.includes(r?.error)) keep(null, key);
        return null;
      });
      return run ?? null;
    },
    get pending() { return !!busy || !!keptSoon(); },

    async moveGuild(characterId, marks, out = false) {
      if (!marksAmountOk(marks, MARKS_MOVE_MAX)) return { ok: false, text: accountRefusalText('bad-marks') };
      const key = `${account() ?? ''}|${characterId}|${out ? 'out' : 'in'}|${marks}`;
      let m = moving.get(key);
      if (m?.promise) return m.promise;
      if (!m) moving.set(key, m = { id: rid(), promise: null });
      const id = m.id;
      m.promise = (async () => {
        const r = await ask(() => (out ? door.guildWithdraw(characterId, marks, id) : door.guildDeposit(characterId, marks, id)));
        m.promise = null;
        if (!RETRY.includes(r?.error)) moving.delete(key);
        if (r?.ok) { noteAnswer(r.data); return { ok: true, guildMarks: r.data.guildMarks, text: out ? MARKS_TEXT.movedOut(marks) : MARKS_TEXT.movedIn(marks) }; }
        return { ok: false, error: r?.error ?? 'server', text: accountRefusalText(r?.error) };
      })();
      return m.promise;
    },
  };
}
