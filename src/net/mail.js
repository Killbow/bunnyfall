// @ts-check
import { call, forgetSession, handleShapeOk } from './accountClient.js';
import { letterWords, LETTER_ID_RE, LETTER_SUBJECT_MAX, LETTER_BODY_MAX, LETTERS_INBOX_MAX } from './letterLaw.js';
import { GLYPHS_MAX, ID_RE } from './identityToken.js';
import { agoLadder } from './social.js';

export const MAIL_POLL_MS = 3 * 60 * 1000;

export const inboxCall = (io) => call(io, '/v1/mail/inbox');
export const sendCall = (io, { to, toAccount, subject, body }) => call(io, '/v1/mail/send', toAccount ? { to, toAccount, subject, body } : { to, subject, body });
export const readCall = (io, id) => call(io, '/v1/mail/read', { id });
export const deleteCall = (io, id) => call(io, '/v1/mail/delete', { id });

/** @typedef {{ id: string, from: string, title: string|null, glyphs: string[], subject: string, sentAt: number, read: boolean }} LetterHead */
/** @typedef {LetterHead & { body: string }} Letter */

const text = (v, max) => (typeof v === 'string' && v.length <= max ? v : null);
const when = (v) => (Number.isSafeInteger(v) && v > 0 ? v : null);
const glyphList = (v) => (Array.isArray(v) ? v.filter((g) => typeof g === 'string').slice(0, GLYPHS_MAX) : []);

/** @returns {LetterHead|null} */
export function letterHead(l) {
  if (!l || typeof l !== 'object' || typeof l.id !== 'string' || !LETTER_ID_RE.test(l.id)) return null;
  const from = text(l.from, 64), subject = text(l.subject, LETTER_SUBJECT_MAX), sentAt = when(l.sentAt);
  if (!from || !subject || !sentAt) return null;
  return { id: l.id, from, title: text(l.title, 64), glyphs: glyphList(l.glyphs), subject, sentAt, read: l.read === true };
}

/** @returns {Letter|null} */
export function letterWhole(l) {
  const head = letterHead(l);
  const body = text(l?.body, LETTER_BODY_MAX);
  return head && body ? { ...head, body, read: true } : null;
}

export function letterAgeText(sentAtS, nowMs) {
  return agoLadder(nowMs - sentAtS * 1000);
}

export function replySubject(subject) {
  const s = `Re: ${String(subject ?? '').replace(/^(re:\s*)+/i, '')}`;
  return s.length <= LETTER_SUBJECT_MAX ? s : s.slice(0, LETTER_SUBJECT_MAX);
}

export function mailNoticeText(event) {
  if (event?.kind === 'new') {
    const ls = Array.isArray(event.letters) ? event.letters : [];
    if (ls.length === 1) return `A letter from ${ls[0].from}: "${ls[0].subject}". Open Social, then Letters.`;
    return `${ls.length} new letters. Open Social, then Letters.`;
  }
  const n = event?.count ?? 0;
  return `You have ${n} unread letter${n === 1 ? '' : 's'}. Open Social, then Letters.`;
}

export class MailBox {
  /**
   * @param {object} opts
   * @param {() => ({ fetch: any, base?: string, secret: string, storage?: any } | null)} opts.ioOf
   * @param {() => number} [opts.now]
   * @param {(event: { kind: 'new', letters: object[] } | { kind: 'waiting', count: number }) => void} [opts.onLetter]
   */
  constructor({ ioOf, now = () => Date.now(), onLetter = null }) {
    this.ioOf = ioOf;
    this.now = now;
    this.onLetter = onLetter;
    this.state = 'unknown';
    /** @type {string|null} */ this.error = null;
    /** @type {LetterHead[]} */ this.letters = [];
    this.unread = 0;
    this.max = LETTERS_INBOX_MAX;
    /** @type {Map<string, Letter>} */
    this.opened = new Map();
    this.version = 0;
    this.at = 0;
    /** @type {Set<string>|null} */
    this._known = null;
    /** @type {Promise<any>|null} */ this._looking = null;
  }

  _changed() { this.version++; }

  _io() {
    const io = this.ioOf?.() ?? null;
    if (!io?.secret) { if (this.state !== 'signed-out') { this.state = 'signed-out'; this.letters = []; this.unread = 0; this.opened.clear(); this._known = null; this._changed(); } return null; }
    return io;
  }

  _boxRefusal(io, error) {
    if (error === 'auth') { forgetSession(io?.storage); this.state = 'signed-out'; this.letters = []; this.unread = 0; this.opened.clear(); this._known = null; this.error = error; this._changed(); return true; }
    if (error === 'mail-needs-account') { this.state = 'guest'; this.letters = []; this.unread = 0; this.error = error; this._changed(); return true; }
    return false;
  }

  due(nowMs = this.now()) { return !this._looking && (this.at === 0 || nowMs - this.at >= MAIL_POLL_MS); }

  refresh() {
    if (this._looking) return this._looking;
    this._looking = this._refresh().finally(() => { this._looking = null; });
    return this._looking;
  }

  async _refresh() {
    // The look is stamped even with no session, or the host's frame would see it due again at once.
    this.at = this.now();
    const io = this._io();
    if (!io) return { ok: false, error: 'signed-out' };
    return this._take(await inboxCall(io), io);
  }

  _take(r, io = this.ioOf?.() ?? null, restamp = true) {
    if (restamp) this.at = this.now();
    if (!r.ok) {
      if (!this._boxRefusal(io, r.error)) { this.state = 'error'; this.error = r.error ?? 'server'; this._changed(); }
      return { ok: false, error: r.error };
    }
    const letters = (Array.isArray(r.data?.letters) ? r.data.letters : []).map(letterHead).filter((l) => l !== null);
    const first = this._known === null;
    const fresh = first ? [] : letters.filter((l) => !l.read && !this._known.has(l.id));
    this._known = new Set(letters.map((l) => l.id));
    const was = JSON.stringify([this.state, this.letters, this.error]);
    this.letters = letters;
    this.unread = letters.filter((l) => !l.read).length;
    this.max = Number.isSafeInteger(r.data?.max) ? r.data.max : LETTERS_INBOX_MAX;
    this.state = 'ready';
    this.error = null;
    for (const id of [...this.opened.keys()]) if (!this._known.has(id)) this.opened.delete(id);
    if (JSON.stringify([this.state, this.letters, this.error]) !== was) this._changed();
    if (fresh.length) this.onLetter?.({ kind: 'new', letters: fresh });
    else if (first && this.unread) this.onLetter?.({ kind: 'waiting', count: this.unread });
    return { ok: true, fresh };
  }

  poll(nowMs = this.now()) { if (this.due(nowMs)) this.refresh(); }

  /** @returns {import('./heartbeat.js').HeartbeatPart} */
  heartbeatPart() {
    const ready = (/** @type {number} */ nowMs, /** @type {number} */ early) => !this._looking && (this.at === 0 || nowMs - this.at >= MAIL_POLL_MS - early);
    /** @type {((v: any) => void)|null} */
    let settle = null;
    return {
      due: (nowMs) => ready(nowMs, 0),
      soon: (nowMs, early) => ready(nowMs, early),
      every: MAIL_POLL_MS,
      body: () => {
        this.at = this.now();
        if (!this._io()) return undefined;
        this._looking = new Promise((r) => { settle = r; });
        return true;
      },
      take: (r) => {
        const done = settle;
        settle = null;
        this._looking = null;
        const out = this._take(r, undefined, false);
        done?.(out);
      },
    };
  }

  async open(id) {
    const kept = this.opened.get(id);
    if (kept) return { ok: true, letter: kept };
    const io = this._io();
    if (!io) return { ok: false, error: 'signed-out' };
    const r = await readCall(io, id);
    if (!r.ok) {
      if (this._boxRefusal(io, r.error)) return { ok: false, error: r.error };
      if (r.error === 'no-letter') { this._drop(id); }
      return { ok: false, error: r.error };
    }
    const letter = letterWhole(r.data?.letter);
    if (!letter || letter.id !== id) return { ok: false, error: 'server' };
    this.opened.set(id, letter);
    const head = this.letters.find((l) => l.id === id);
    if (head && !head.read) { head.read = true; this.unread = Math.max(0, this.unread - 1); }
    this._changed();
    return { ok: true, letter };
  }

  async send({ to, account = null, subject, body }) {
    const toAccount = typeof account === 'string' && ID_RE.test(account) ? account : null;
    const handle = typeof to === 'string' ? to.trim() : '';
    if (!toAccount && !handleShapeOk(handle)) return { ok: false, error: 'no-reader' };
    const words = letterWords({ subject, body });
    if ('error' in words) return { ok: false, error: words.error };
    const io = this._io();
    if (!io) return { ok: false, error: 'signed-out' };
    const r = await sendCall(io, { to: handle, toAccount, subject: words.subject, body: words.body });
    if (!r.ok) { this._boxRefusal(io, r.error); return { ok: false, error: r.error }; }
    return { ok: true, to: typeof r.data?.to === 'string' ? r.data.to : handle };
  }

  async remove(id) {
    const io = this._io();
    if (!io) return { ok: false, error: 'signed-out' };
    const r = await deleteCall(io, id);
    if (!r.ok && this._boxRefusal(io, r.error)) return { ok: false, error: r.error };
    if (r.ok || r.error === 'no-letter') { this._drop(id); return { ok: true }; }
    return { ok: false, error: r.error };
  }

  _drop(id) {
    const at = this.letters.findIndex((l) => l.id === id);
    if (at >= 0) { if (!this.letters[at].read) this.unread = Math.max(0, this.unread - 1); this.letters.splice(at, 1); }
    this.opened.delete(id);
    this._known?.delete(id);
    this._changed();
  }
}
