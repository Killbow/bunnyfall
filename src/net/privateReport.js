// @ts-check
import { call, forgetSession } from './accountClient.js';
import { t } from '../ui/textManager.js';
import { BUILD_TAG, UPDATE } from '../buildTag.js';
import { reportWordsOf, reportContextOf, reportHead, reportInboxHead, reportWhole, REPORT_INBOX_MAX } from './reportLaw.js';

export const reportSendCall = (io, o) => call(io, '/v1/report/send', o);
export const reportMineCall = (io) => call(io, '/v1/report/mine', {});
export const reportInboxCall = (io, which, page = 0) => call(io, '/v1/report/inbox', { which, page });
export const reportReadCall = (io, id) => call(io, '/v1/report/read', { id });
export const reportCloseCall = (io, id, state) => call(io, '/v1/report/close', { id, state });

export function mintReportRid(rand = (b) => globalThis.crypto.getRandomValues(b)) {
  const b = new Uint8Array(15);
  rand(b);
  return `r${[...b].map((x) => (x % 36).toString(36)).join('')}`;
}

export function reportContext({ update = UPDATE, build = BUILD_TAG, desktop = !!(/** @type {any} */ (globalThis).daggerShell) } = {}) {
  return reportContextOf({ update, build, app: desktop ? 'desktop' : 'browser' });
}

const STATE_WORDS = Object.freeze({
  open: () => t('report.state.open', 'Open'),
  fixed: () => t('report.state.fixed', 'Fixed'),
  wontfix: () => t('report.state.wontfix', 'Won\'t fix'),
  duplicate: () => t('report.state.duplicate', 'Duplicate'),
});
export const reportStateText = (/** @type {string} */ state) => STATE_WORDS[state]?.() ?? String(state);
const KIND_WORDS = Object.freeze({
  exploit: () => t('report.kindWord.exploit', 'Exploit'),
  bug: () => t('report.kindWord.bug', 'Bug'),
  security: () => t('report.kindWord.security', 'Security'),
});
export const reportKindText = (/** @type {string} */ kind) => KIND_WORDS[kind]?.() ?? String(kind);

const emptyDraft = () => ({ kind: /** @type {string|null} */ (null), subject: '', body: '' });
const countsOf = (/** @type {any} */ d) => (Number.isSafeInteger(d?.unread) && Number.isSafeInteger(d?.open) && d.unread >= 0 && d.open >= 0 ? { unread: d.unread, open: d.open } : null);

// The desk belongs to one account: it is cleared when the session changes or the box resets.
export class ReportDesk {
  /**
   * @param {object} o
   * @param {() => ({ fetch: any, base?: string, secret: string, storage?: any } | null)} o.ioOf
   * @param {() => string} [o.rid]
   * @param {() => any} [o.context]
   * @param {((counts: { unread: number, open: number }) => void) | null} [o.onCounts]
   */
  constructor({ ioOf, rid = () => mintReportRid(), context = () => reportContext(), onCounts = null }) {
    this.ioOf = ioOf;
    this.rid = rid;
    this.context = context;
    this.onCounts = onCounts;
    this.version = 0;
    /** @type {string|null} */ this._secret = null;
    this.sending = false;
    this.reset();
  }

  reset() {
    this.draft = emptyDraft();
    /** @type {any[]|null} */ this.mine = null;
    /** @type {string|null} */ this.mineError = null;
    /** @type {{ open: any[]|null, closed: any[]|null }} */ this.inbox = { open: null, closed: null };
    this.inboxMore = { open: false, closed: false };
    /** @type {string|null} */ this.inboxError = null;
    this.counts = { unread: 0, open: 0 };
    /** @type {Map<string, any>} */ this.opened = new Map();
    /** @type {any} */ this.lastSend = null;
    /** @type {string|null} */ this._rid = null;
    /** @type {string|null} */ this._ridKey = null;
    /** @type {Promise<any>|null} */ this._mineLook = null;
    this._mineAgain = false;
    this._inboxSeq = { open: 0, closed: 0 };
    this._epoch = (this._epoch ?? 0) + 1;
    /** @type {Set<string>} */ this.closing = new Set();
    this._changed();
  }

  _changed() { this.version++; }
  _stale(/** @type {any} */ io, /** @type {number} */ epoch) { return epoch !== this._epoch || (this.ioOf?.()?.secret ?? null) !== io?.secret; }

  _io() {
    const io = this.ioOf?.() ?? null;
    const secret = io?.secret || null;
    if (secret !== this._secret) {
      const had = this._secret;
      this._secret = secret;
      if (had !== null) this.reset();
    }
    return secret ? io : null;
  }
  _refused(io, error) {
    if (error === 'auth') { forgetSession(io?.storage); this.reset(); this._secret = null; return; }
    if (error === 'not-report-reader') {
      this.inbox = { open: null, closed: null }; this.inboxMore = { open: false, closed: false }; this.opened.clear();
      this.counts = { unread: 0, open: 0 };
      this._changed();
    }
  }
  _takeCounts(/** @type {{ unread: number, open: number }} */ c) {
    this.counts = { ...c };
    this.onCounts?.({ ...c });
  }

  setDraft(/** @type {{ kind?: string|null, subject?: string, body?: string }} */ patch) {
    this.draft = { ...this.draft, ...patch };
  }

  // One send id is minted per cleaned draft and saved until the service accepts it,
  // so a retried send returns the same report.
  async send() {
    if (this.sending) return { ok: false, error: 'busy' };
    const ended = (/** @type {any} */ out) => { this.lastSend = out; this._changed(); return out; };
    const words = reportWordsOf(this.draft);
    if ('error' in words) return ended({ ok: false, error: words.error });
    const io = this._io();
    if (!io) return ended({ ok: false, error: 'signed-out' });
    const key = JSON.stringify(words);
    if (this._ridKey !== key) { this._rid = this.rid(); this._ridKey = key; }
    const epoch = this._epoch;
    this.sending = true; this.lastSend = null; this._changed();
    let out;
    try {
      const r = await reportSendCall(io, { ...words, context: this.context(), rid: this._rid });
      if (this._stale(io, epoch)) return { ok: false, error: 'signed-out' };
      if (!r.ok) { this._refused(io, r.error); out = { ok: false, error: r.error ?? 'server' }; return out; }
      this._rid = null; this._ridKey = null;
      if (JSON.stringify(reportWordsOf(this.draft)) === key) this.draft = emptyDraft();
      this.loadMine().catch(() => {});
      out = { ok: true, id: r.data?.id, repeat: r.data?.repeat === true };
      return out;
    } finally {
      this.sending = false;
      if (out && epoch === this._epoch) this.lastSend = out;
      this._changed();
    }
  }

  // A look asked while another is out runs one more look afterward, and every caller waits on both.
  loadMine() {
    if (this._mineLook) { this._mineAgain = true; return this._mineLook; }
    this._mineLook = (async () => {
      let r;
      do { this._mineAgain = false; r = await this._loadMine(); } while (this._mineAgain);
      return r;
    })().finally(() => { this._mineLook = null; });
    return this._mineLook;
  }
  async _loadMine() {
    const io = this._io();
    if (!io) { this.mine = null; this.mineError = 'signed-out'; this._changed(); return { ok: false, error: 'signed-out' }; }
    const epoch = this._epoch;
    const r = await reportMineCall(io);
    if (this._stale(io, epoch)) return { ok: false, error: 'signed-out' };
    if (!r.ok) { this._refused(io, r.error); this.mineError = r.error ?? 'server'; this._changed(); return { ok: false, error: this.mineError }; }
    this.mine = (Array.isArray(r.data?.reports) ? r.data.reports : []).map(reportHead).filter((h) => h !== null);
    this.mineError = null;
    this._changed();
    return { ok: true };
  }

  async loadInbox(which = 'open', { more = false } = {}) {
    const w = which === 'closed' ? 'closed' : 'open';
    const io = this._io();
    if (!io) { this.inboxError = 'signed-out'; this._changed(); return { ok: false, error: 'signed-out' }; }
    const held = more ? (this.inbox[w] ?? []) : null;
    const page = more ? Math.ceil((held?.length ?? 0) / REPORT_INBOX_MAX) : 0;
    const seq = ++this._inboxSeq[w];
    const epoch = this._epoch;
    const r = await reportInboxCall(io, w, page);
    if (this._stale(io, epoch) || seq !== this._inboxSeq[w]) return { ok: false, error: 'stale' };
    if (!r.ok) { this._refused(io, r.error); this.inboxError = r.error ?? 'server'; this._changed(); return { ok: false, error: this.inboxError }; }
    const list = (Array.isArray(r.data?.reports) ? r.data.reports : []).map(reportInboxHead).filter((h) => h !== null);
    if (held) { const seen = new Set(held.map((p) => p.id)); this.inbox[w] = [...held, ...list.filter((p) => !seen.has(p.id))]; }
    else this.inbox[w] = list;
    this.inboxMore[w] = r.data?.more === true;
    const c = countsOf(r.data);
    if (c) this._takeCounts(c);
    this.inboxError = null;
    this._changed();
    return { ok: true };
  }

  async open(/** @type {string} */ id) {
    const kept = this.opened.get(id);
    if (kept) return { ok: true, report: kept };
    const io = this._io();
    if (!io) return { ok: false, error: 'signed-out' };
    const epoch = this._epoch;
    const r = await reportReadCall(io, id);
    if (this._stale(io, epoch)) return { ok: false, error: 'signed-out' };
    if (!r.ok) { this._refused(io, r.error); return { ok: false, error: r.error ?? 'server' }; }
    const whole = reportWhole(r.data?.report);
    if (!whole || whole.id !== id) return { ok: false, error: 'server' };
    this.opened.set(id, whole);
    const head = this.inbox.open?.find((p) => p.id === id);
    if (head && !head.read) { head.read = true; this._takeCounts({ ...this.counts, unread: Math.max(0, this.counts.unread - 1) }); }
    this._changed();
    return { ok: true, report: whole };
  }

  async close(/** @type {string} */ id, /** @type {string} */ state) {
    if (this.closing.has(id)) return { ok: false, error: 'busy' };
    const io = this._io();
    if (!io) return { ok: false, error: 'signed-out' };
    const epoch = this._epoch;
    this.closing.add(id); this._changed();
    try {
      const r = await reportCloseCall(io, id, state);
      if (this._stale(io, epoch)) return { ok: false, error: 'signed-out' };
      if (!r.ok) { this._refused(io, r.error); return { ok: false, error: r.error ?? 'server' }; }
      const kept = this.opened.get(id);
      if (kept) this.opened.set(id, { ...kept, state });
      this._changed();
      await Promise.all([this.loadInbox('open'), this.inbox.closed ? this.loadInbox('closed') : null]);
      return { ok: true, state };
    } finally {
      this.closing.delete(id); this._changed();
    }
  }
}
