// @ts-check
import { call, forgetSession } from './accountClient.js';
import { postHead, postWhole, unclaimedOf, claimableOf, POST_POLL_MS, POST_BOX_MAX } from './postLaw.js';
import { validLootItem } from '../items/loot.js';
import { ReportDesk } from './privateReport.js';
import { t } from '../ui/textManager.js';

export const postBoxCall = (io) => call(io, '/v1/post/box');
export const postReadCall = (io, id) => call(io, '/v1/post/read', { id });
export const postClaimCall = (io, { id, character, realm }) => call(io, '/v1/post/claim', { id, character, realm });
export const postDeleteCall = (io, id) => call(io, '/v1/post/delete', { id });

export function postNoticeText(event) {
  const where = 'Open the mailbox beside the hourglass in the pause menu, or type /mail.';
  const ps = Array.isArray(event?.post) ? event.post : [];
  const one = (p) => `Post from ${p.from}: "${p.subject}"${claimableOf(p) && !p.claimed ? `, with ${p.item ? p.item.name : `${p.gold} gold`} to claim` : ''}. ${where}`;
  if (event?.kind === 'new') return ps.length === 1 ? one(ps[0]) : `${ps.length} new messages in your mailbox. ${where}`;
  if (event?.kind === 'reports') return t('report.notice', '{n, plural, one {# private report is waiting to be read.} other {# private reports are waiting to be read.}} Type /mail, or open the mailbox beside the hourglass, then click Private reports.', { n: event.unread });
  const n = event?.count ?? 0;
  if (n === 1 && ps.length === 1) return one(ps[0]);
  return `You have ${n} message${n === 1 ? '' : 's'} waiting in your mailbox. ${where}`;
}

export class PostBox {
  /** @param {object} o
   * @param {() => ({ fetch: any, base?: string, secret: string, storage?: any } | null)} o.ioOf
   * @param {() => number} [o.now]
   * @param {((event: any) => void) | null} [o.onPost]
   * @param {() => (string|null)} [o.character]
   * @param {{ act: (o: any) => Promise<any>, abandon?: (why: string) => void } | null} [o.realm]
   * @param {{ add: (rec: any) => void, gold?: (n: number) => void, changed: () => void } | null} [o.pack] */
  constructor({ ioOf, now = () => Date.now(), onPost = null, character = () => null, realm = null, pack = null }) {
    this.ioOf = ioOf;
    this.now = now;
    this.onPost = onPost;
    this.character = character;
    this.realm = realm;
    this.pack = pack;
    this.state = 'unknown';
    /** @type {string|null} */ this.error = null;
    /** @type {any[]} */ this.post = [];
    this.unread = 0;
    this.unclaimed = 0;
    this.max = POST_BOX_MAX;
    /** @type {Map<string, any>} */ this.opened = new Map();
    this.version = 0;
    this.at = 0;
    this.busy = false;
    this.claimingAll = false;
    /** @type {Set<string>|null} */ this._known = null;
    /** @type {Promise<any>|null} */ this._looking = null;
    this._acts = 0;
    this._lookActs = 0;
    this.desk = new ReportDesk({ ioOf: () => this.ioOf?.() ?? null, onCounts: (c) => this._deskCounts(c) });
    /** @type {string|null} */ this._secret = null;
    /** @type {{ unread: number, open: number } | null} */ this.reports = null;
  }

  get waiting() { return this.post.filter((p) => !p.read || (claimableOf(p) && !p.claimed)).length + (this.reports?.unread ?? 0); }

  _changed() { this.version++; }

  _io() {
    const io = this.ioOf?.() ?? null;
    if (!io?.secret) {
      this._secret = null;
      if (this.state !== 'signed-out') { this.state = 'signed-out'; this.post = []; this.unread = 0; this.unclaimed = 0; this.reports = null; this.opened.clear(); this._known = null; this.desk.reset(); this._changed(); }
      return null;
    }
    if (this._secret !== null && io.secret !== this._secret) {
      this.state = 'unknown'; this.post = []; this.unread = 0; this.unclaimed = 0; this.reports = null; this.opened.clear(); this._known = null;
      this.error = null; this.at = 0; this.desk.reset(); this._changed();
    }
    this._secret = io.secret;
    return io;
  }

  _deskCounts(/** @type {{ unread: number, open: number }} */ c) {
    if (!this.reports) return;
    if (this.reports.unread === c.unread && this.reports.open === c.open) return;
    this.reports = { unread: c.unread, open: c.open };
    this._changed();
  }

  _boxRefusal(io, error) {
    if (error === 'auth') { forgetSession(io?.storage); this.state = 'signed-out'; this.post = []; this.unread = 0; this.unclaimed = 0; this.reports = null; this.opened.clear(); this._known = null; this.desk.reset(); this.error = error; this._changed(); return true; }
    if (error === 'post-needs-account') { this.state = 'guest'; this.post = []; this.unread = 0; this.unclaimed = 0; this.reports = null; this.desk.reset(); this.error = error; this._changed(); return true; }
    return false;
  }

  refresh() {
    if (this._looking) return this._looking;
    this._looking = this._refresh().finally(() => { this._looking = null; });
    return this._looking;
  }

  async _refresh() {
    this.at = this.now();
    const io = this._io();
    if (!io) return { ok: false, error: 'signed-out' };
    this._lookActs = this._acts;
    return this._take(await postBoxCall(io), io, true, io.secret);
  }

  _take(r, io = this.ioOf?.() ?? null, restamp = true, secret = this._secret) {
    if (restamp) this.at = this.now();
    // An answer for a session that has ended is never taken or acted on: its auth would forget the new session.
    if (secret !== (this.ioOf?.()?.secret ?? null)) { this.at = 0; return { ok: false, error: 'stale' }; }
    // A look that set out before a change in this sitting is not taken, and is looked at again.
    if (r?.ok && this._lookActs !== this._acts) { this.at = 0; return { ok: true, stale: true }; }
    if (!r?.ok) {
      if (!this._boxRefusal(io, r?.error)) { this.state = 'error'; this.error = r?.error ?? 'server'; this._changed(); }
      return { ok: false, error: r?.error };
    }
    const post = (Array.isArray(r.data?.post) ? r.data.post : []).map(postHead).filter((p) => p !== null);
    const first = this._known === null;
    const fresh = first ? [] : post.filter((p) => !p.read && !this._known.has(p.id));
    const waits = post.filter((p) => !p.read || (claimableOf(p) && !p.claimed));
    this._known = new Set(post.map((p) => p.id));
    const was = JSON.stringify([this.state, this.post, this.error, this.reports]);
    const rr = r.data?.reports;
    const reports = rr && Number.isSafeInteger(rr.unread) && Number.isSafeInteger(rr.open) && rr.unread >= 0 && rr.open >= 0 ? { unread: rr.unread, open: rr.open } : null;
    const reportsRose = reports && reports.unread > 0 && (first ? true : reports.unread > (this.reports?.unread ?? 0));
    this.reports = reports;
    if (reports) this.desk.counts = { ...reports };
    this.post = post;
    this.unread = post.filter((p) => !p.read).length;
    this.unclaimed = unclaimedOf(post);
    this.max = Number.isSafeInteger(r.data?.max) ? r.data.max : POST_BOX_MAX;
    this.state = 'ready';
    this.error = null;
    for (const id of [...this.opened.keys()]) if (!this._known.has(id)) this.opened.delete(id);
    if (JSON.stringify([this.state, this.post, this.error, this.reports]) !== was) this._changed();
    if (fresh.length) this.onPost?.({ kind: 'new', post: fresh });
    else if (first && waits.length) this.onPost?.({ kind: 'waiting', count: waits.length, post: waits });
    if (reportsRose) this.onPost?.({ kind: 'reports', unread: reports.unread });
    return { ok: true, fresh };
  }

  /** @returns {import('./heartbeat.js').HeartbeatPart} */
  heartbeatPart() {
    const ready = (/** @type {number} */ nowMs, /** @type {number} */ early) => !this._looking && (this.at === 0 || nowMs - this.at >= POST_POLL_MS - early);
    /** @type {((v: any) => void)|null} */
    let settle = null;
    return {
      due: (nowMs) => ready(nowMs, 0),
      soon: (nowMs, early) => ready(nowMs, early),
      every: POST_POLL_MS,
      body: () => {
        this.at = this.now();
        if (!this._io()) return undefined;
        this._lookActs = this._acts;
        this._lookSecret = this._secret;
        this._looking = new Promise((r) => { settle = r; });
        return true;
      },
      take: (r) => {
        const done = settle;
        settle = null;
        this._looking = null;
        const out = this._take(r, undefined, false, this._lookSecret);
        done?.(out);
      },
    };
  }

  async open(id) {
    const kept = this.opened.get(id);
    if (kept) return { ok: true, post: kept };
    const io = this._io();
    if (!io) return { ok: false, error: 'signed-out' };
    const r = await postReadCall(io, id);
    if (!r.ok) {
      if (this._boxRefusal(io, r.error)) return { ok: false, error: r.error };
      if (r.error === 'no-post') this._drop(id);
      return { ok: false, error: r.error };
    }
    const whole = postWhole(r.data?.post);
    if (!whole || whole.id !== id) return { ok: false, error: 'server' };
    this.opened.set(id, whole);
    const head = this.post.find((p) => p.id === id);
    if (head && !head.read) { head.read = true; this.unread = Math.max(0, this.unread - 1); this._acts++; }
    this._changed();
    return { ok: true, post: whole };
  }

  /** @param {string} id */
  async claim(id) {
    const head = this.post.find((p) => p.id === id);
    if (!head || !claimableOf(head)) return { ok: false, error: 'post-no-item' };
    if (head.claimed) return { ok: false, error: 'post-claimed' };
    const character = this.character?.() ?? null;
    if (!this.realm || !this.pack || !character) return { ok: false, error: 'realm-only' };
    const io = this._io();
    if (!io) return { ok: false, error: 'signed-out' };
    if (this.busy) return { ok: false, error: 'busy' };
    this.busy = true; this._changed();
    /** @type {any} */
    let landed = null;
    let goldIn = 0;
    try {
      const r = await this.realm.act({
        needsAnswer: true,
        apply: (/** @type {any} */ a) => {
          const rec = a?.data?.item == null ? null : validLootItem(a.data.item);
          const gold = Number.isSafeInteger(a?.data?.gold) && a.data.gold > 0 ? a.data.gold : 0;
          // The record took both, so the character must too, or the save on record and the one in play differ.
          let held = !!(rec || gold) && (a?.data?.item == null || !!rec) && (!gold || !!this.pack?.gold);
          if (held) {
            try {
              if (rec) this.pack?.add(rec);
              if (gold) this.pack?.gold?.(gold);
              this.pack?.changed();
              landed = rec; goldIn = gold;
            } catch (e) { held = false; console.warn('[post] a claimed letter would not go in the pack', /** @type {any} */ (e)?.message ?? e); }
          }
          if (!held) this.realm?.abandon?.('unknown');
        },
        call: (/** @type {any} */ at) => postClaimCall(io, { id, character, realm: at }),
      });
      if (r?.unknown) return { ok: false, error: 'unknown' };
      if (r?.ok) {
        this._acts++;
        head.claimed = true; head.read = true;
        const kept = this.opened.get(id);
        if (kept) { kept.claimed = true; }
        this.unclaimed = unclaimedOf(this.post);
        this.unread = this.post.filter((p) => !p.read).length;
        return landed || goldIn ? { ok: true, item: landed, gold: goldIn } : { ok: false, error: 'unknown' };
      }
      if (this._boxRefusal(io, r?.error)) return { ok: false, error: r.error };
      if (r?.error === 'post-claimed') { head.claimed = true; this.unclaimed = unclaimedOf(this.post); }
      if (r?.error === 'no-post') this._drop(id);
      return { ok: false, error: r?.error ?? 'server' };
    } finally {
      this.busy = false;
      this._changed();
    }
  }

  async claimAll() {
    if (this.busy || this.claimingAll) return { ok: false, error: 'busy', items: [], gold: 0 };
    this.claimingAll = true; this._changed();
    /** @type {any[]} */
    const items = [];
    let gold = 0;
    try {
      for (const id of this.post.filter((p) => claimableOf(p) && !p.claimed).map((p) => p.id)) {
        const r = await this.claim(id);
        if (r.ok) { if (r.item) items.push(r.item); gold += r.gold ?? 0; continue; }
        if (r.error === 'post-claimed' || r.error === 'no-post') continue;
        return { ok: false, error: r.error, items, gold };
      }
      return { ok: true, items, gold };
    } finally {
      this.claimingAll = false;
      this._changed();
    }
  }

  async remove(id) {
    const head = this.post.find((p) => p.id === id);
    if (head && claimableOf(head) && !head.claimed) return { ok: false, error: 'post-unclaimed' };
    const io = this._io();
    if (!io) return { ok: false, error: 'signed-out' };
    const r = await postDeleteCall(io, id);
    if (!r.ok && this._boxRefusal(io, r.error)) return { ok: false, error: r.error };
    if (r.ok || r.error === 'no-post') { this._drop(id); return { ok: true }; }
    return { ok: false, error: r.error };
  }

  _drop(id) {
    this._acts++;
    const at = this.post.findIndex((p) => p.id === id);
    if (at >= 0) this.post.splice(at, 1);
    this.unread = this.post.filter((p) => !p.read).length;
    this.unclaimed = unclaimedOf(this.post);
    this.opened.delete(id);
    this._known?.delete(id);
    this._changed();
  }
}
