// @ts-check
// A trade fails toward loss, never duplication: nothing leaves a pack before both sides confirm.
// A reserved lot is restored only if its commit never left the socket; the peer's commit applies after mine left.
import { canon } from './canon.js';
import { mintTradeSid, TRADE_FRAME_MAX, TRADE_DATA_MAX, TRADE_REV_MAX } from './wire.js';

export const OUTBOX_TTL_MS = 6000;
export const OFFER_TOO_BIG_TEXT = 'That is too much for one trade. Offer fewer items.';
export const tradeFrameBytes = (data) => JSON.stringify({ t: 'trade', data }).length;
export const tradeCommitBytes = ({ items, g, to, s, r }) => JSON.stringify({ to, k: 'commit', s, r, o: TRADE_REV_MAX, items, g }).length;
export const ASK_TTL_MS = 30_000;
export const COMMIT_WAIT_MS = 20_000;
export const OUTBOX_MAX = 32;
// Realm trade revisions start here, so a peer settling hand to hand holds other revisions and nothing confirms.
export const REALM_TRADE_REV_BASE = TRADE_REV_MAX / 2;
export const OLDER_BUILD_TRADE_TEXT = 'They are playing an older version. Both of you must reload to trade.';

// Range is in scene meters, never a map pixel or relay room; each side enforces it for itself.
export const TRADE_RANGE_M = 5;

// Accepts typed arrays too: the player's own position is a Float32Array.
/** @param {any} v */
const isPos = (v) => (Array.isArray(v) || ArrayBuffer.isView(v)) && /** @type {ArrayLike<number>} */ (v).length >= 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);

export function tradeDistance(a, b) {
  if (!isPos(a) || !isPos(b)) return Infinity;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function inTradeRange(a, b, max = TRADE_RANGE_M) { return tradeDistance(a, b) <= max; }

export function tradeWhyText(why, name = 'They') {
  switch (why) {
    case 'declined': return `${name} declined the trade`;
    case 'left': return `${name} left. The trade is off`;
    case 'busy': return `${name} is already trading`;
    case 'timeout': return 'The trade timed out';
    case 'range': return `You are more than ${TRADE_RANGE_M} m apart. The trade is off`;
    case 'refused': return `${name}'s offer was not valid. The trade is off`;
    default: return `${name} canceled the trade`;
  }
}

export const tradeRefusedText = (name = 'They') => `${name}'s game refused the trade. Nothing changed hands`;
export const tradeUnreadableText = (name = 'They') => `${name}'s offer has an item your game does not recognize. Reload for the newest version. The trade is off`;

export { canon };

export class TradeSession {
  /**
   * @param {object} o
   * @param {string} o.sid
   * @param {string|null} o.me
   * @param {string} o.peer
   * @param {string} [o.peerName]
   * @param {boolean} [o.initiator]
   * @param {any} o.pack
   * @param {(data: any) => boolean} o.send
   * @param {() => number} [o.now]
   * @param {(text: string) => void} [o.say]
   * @param {() => void} [o.onChange]
   * @param {(s: TradeSession) => void} [o.onEnd]
   * @param {() => boolean|null} [o.near]
   * @param {{ hold: () => ({ settle: (half: any) => Promise<any>, release?: () => void, abandon?: () => void } | null) } | null} [o.escrow]
   */
  constructor({ sid, me, peer, peerName = 'Someone', initiator = false, pack, send, now = () => Date.now(), say = () => {}, onChange = () => {}, onEnd = () => {}, near = () => true, escrow = null }) {
    this.sid = sid; this.me = me; this.peer = peer; this.peerName = peerName; this.initiator = initiator;
    this.pack = pack; this._send = send; this._now = now; this._say = say; this._changed = onChange; this._ended = onEnd;
    this._near = near;
    this.phase = 'open';
    this._escrow = escrow;
    this.mine = { entries: [], gold: 0 }; this._mineWire = [];
    this.rev = escrow ? REALM_TRADE_REV_BASE : 0;
    this.theirs = { items: [], gold: 0 }; this._theirRaw = []; this.theirRev = escrow ? REALM_TRADE_REV_BASE : 0;
    this._settling = false;
    this._ticket = null;
    this.myLock = false; this.theirLock = false; this.myConfirm = false; this.theirConfirm = false;
    this._outbox = [];
    this._handle = null;
    this._sentCommit = false;
    this._pendingIn = null;
    this._applied = false;
    this._committedAt = 0;
    this._waitSaid = false;
    this._withdrawn = null;
    this.lastMessage = '';
  }

  get bothLocked() { return this.myLock && this.theirLock; }
  get isOpen() { return this.phase === 'open'; }
  get isOver() { return this.phase === 'done' || this.phase === 'cancelled'; }
  get withdrawing() { return !!this._withdrawn && this.phase === 'open'; }
  get hasContent() { return this.mine.entries.length > 0 || this.mine.gold > 0 || this.theirs.items.length > 0 || this.theirs.gold > 0; }
  stagedItems() { return this.mine.entries.map((e) => e.item); }

  setOffer(entries, gold = 0) {
    if (this.phase !== 'open') return { ok: false, why: 'The trade is over.' };
    // Confirm freezes my offer: a change after it would let the peer commit on a revision I no longer hold.
    if (this.myConfirm) return { ok: false, why: 'You have confirmed. Cancel the trade to change your offer.' };
    const list = Array.isArray(entries) ? entries : [];
    const g = Math.floor(Number(gold));
    if (!Number.isFinite(g) || g < 0) return { ok: false, why: 'That is not an amount of gold.' };
    if (g > this.pack.gold()) return { ok: false, why: 'You do not have that much gold.' };
    const seen = new Set(), clean = [];
    for (const e of list) {
      const item = e?.item;
      const count = Math.floor(Number(e?.count ?? 1));
      if (!item || seen.has(item)) return { ok: false, why: 'That item is already offered.' };
      const no = this.pack.offerable(item);
      if (no) return { ok: false, why: no };
      const have = Math.max(1, item.stackCount ?? 1);
      if (!(count >= 1) || count > have) return { ok: false, why: 'You do not have that many.' };
      seen.add(item); clean.push({ item, count });
    }
    let wired;
    if (clean.length) {
      wired = this.pack.wire(clean);
      if (!wired) return { ok: false, why: 'That cannot be traded.' };
    } else wired = [];
    // The offer frame and its longer commit are both measured against the wire caps before anything moves.
    if (tradeFrameBytes({ k: 'offer', r: this.rev + 1, items: wired, g, to: this.peer, s: this.sid }) > TRADE_FRAME_MAX
      || tradeCommitBytes({ items: wired, g, to: this.peer, s: this.sid, r: this.rev + 1 }) > TRADE_DATA_MAX) {
      return { ok: false, why: OFFER_TOO_BIG_TEXT };
    }
    this.mine = { entries: clean, gold: g }; this._mineWire = wired;
    this.rev++;
    this._unlockBoth();
    this._outbox = this._outbox.filter((f) => f.sent || !['offer', 'lock', 'confirm'].includes(f.data.k));
    this._enqueue({ k: 'offer', r: this.rev, items: wired, g });
    this._changed();
    return { ok: true };
  }

  lock() {
    if (this.phase !== 'open' || this.myLock) return { ok: false };
    if (!this.hasContent) return { ok: false, why: 'Nothing is being traded.' };
    if (!this._near()) return { ok: false, why: `You must stay within ${TRADE_RANGE_M} m of ${this.peerName} to trade.` };
    if (!this.pack.fits(this.theirs.items, this.theirs.gold, this.mine.entries, this.mine.gold)) return { ok: false, why: 'You cannot carry that much.' };
    this.myLock = true;
    this._enqueue({ k: 'lock', r: this.rev, o: this.theirRev, l: 1 });
    this._changed();
    return { ok: true };
  }

  unlock() {
    if (this.phase !== 'open' || !this.myLock || this.myConfirm) return { ok: false };
    this.myLock = false; this.theirConfirm = false;
    this._enqueue({ k: 'lock', r: this.rev, o: this.theirRev, l: 0 });
    this._changed();
    return { ok: true };
  }

  confirm() {
    if (this.phase !== 'open' || !this.bothLocked || this.myConfirm) return { ok: false };
    if (!this._near()) return { ok: false, why: `You must stay within ${TRADE_RANGE_M} m of ${this.peerName} to trade.` };
    this.myConfirm = true;
    this._enqueue({ k: 'confirm', r: this.rev, o: this.theirRev });
    this._maybeCommit();
    this._changed();
    return { ok: true };
  }

  // Once my confirm has left, a cancel is asked and the peer's answer decides, since it may already have committed.
  cancel(why = 'cancelled') {
    if (this.phase !== 'open') return { ok: false, why: this.phase === 'committing' ? 'The goods are already changing hands.' : undefined };
    if (this.myConfirm && !this._outbox.some((f) => f.data.k === 'confirm')) {
      if (!this._withdrawn) { this._withdrawn = { why, at: this._now() }; this._enqueue({ k: 'cancel', why }); this._changed(); }
      return { ok: true, pending: true };
    }
    this._end(why);
    return { ok: true };
  }

  _end(why, tell = true, text = null) {
    if (tell) this._trySendOnce({ k: 'cancel', why });
    this._finish('cancelled', text ?? (why === 'cancelled' ? 'You canceled the trade.' : tradeWhyText(why, this.peerName)), { silent: why === 'cancelled' });
  }

  peerGone(why = 'left') {
    if (this.phase === 'open') this._finish('cancelled', tradeWhyText(why, this.peerName));
  }

  receive(d) {
    if (this.isOver || d.s !== this.sid) return;
    if (this._escrow && this.phase === 'open' && ['offer', 'lock', 'confirm'].includes(d.k) && !(d.r >= REALM_TRADE_REV_BASE)) {
      this._trySendOnce({ k: 'cancel', why: 'refused' });
      this._finish('cancelled', OLDER_BUILD_TRADE_TEXT);
      return;
    }
    switch (d.k) {
      case 'offer': return this._onOffer(d);
      case 'lock': return this._onLock(d);
      case 'confirm': return this._onConfirm(d);
      case 'commit': return this._onCommit(d);
      case 'cancel':
        if (this.phase !== 'open') return;
        if (this._withdrawn) { this._end(this._withdrawn.why, false); return; }
        this._trySendOnce({ k: 'cancel', why: d.why ?? 'cancelled' });
        this._finish('cancelled', d.why === 'refused' ? tradeRefusedText(this.peerName) : tradeWhyText(d.why ?? 'cancelled', this.peerName));
        return;
      default: return;
    }
  }

  _onOffer(d) {
    if (this.phase !== 'open' || d.r <= this.theirRev) return;
    const items = d.items.length ? this.pack.unwire(d.items) : [];
    if (!items) { this._end('refused', true, tradeUnreadableText(this.peerName)); return; }
    this.theirs = { items, gold: d.g }; this._theirRaw = d.items; this.theirRev = d.r;
    this._unlockBoth();
    this._changed();
  }

  _onLock(d) {
    if (this.phase !== 'open' || d.r !== this.theirRev || d.o !== this.rev) return;
    this.theirLock = d.l === 1;
    if (!this.theirLock) { this.theirConfirm = false; this.myConfirm = false; }
    this._changed();
  }

  _onConfirm(d) {
    if (this.phase !== 'open' || !this.bothLocked || d.r !== this.theirRev || d.o !== this.rev) return;
    this.theirConfirm = true;
    this._maybeCommit();
    this._changed();
  }

  _onCommit(d) {
    if (this._escrow) return;
    if (this.phase === 'open' && !(this.myConfirm && this.theirConfirm)) { this._end('refused'); return; }
    if (this._pendingIn || this._applied) return;
    if (d.r !== this.theirRev || d.o !== this.rev || d.g !== this.theirs.gold || canon(d.items) !== canon(this._theirRaw)) {
      if (this.phase === 'open') { this._end('refused'); return; }
      this._say(`${this.peerName}'s goods did not match the offer and were refused.`);
      this._finish('done', null); return;
    }
    this._pendingIn = d;
    this._maybeApply();
  }

  _maybeCommit() {
    if (this.phase !== 'open' || !(this.myConfirm && this.theirConfirm && this.bothLocked)) return;
    // No range check here on purpose: the peer may already have committed, so a refusal would strand their goods.
    if (this._escrow) { this._settle(); return; }
    const handle = this.pack.take(this.mine.entries, this.mine.gold);
    if (!handle) { this._end('refused'); this._say('Your goods changed. The trade is off.'); return; }
    this._handle = handle;
    this.phase = 'committing';
    this._committedAt = this._now();
    this._enqueue({ k: 'commit', r: this.rev, o: this.theirRev, items: this._mineWire, g: this.mine.gold }, {
      sent: () => { this._sentCommit = true; this._maybeApply(); this._changed(); },
      dropped: () => {
        if (this._sentCommit || !this._handle) return;
        this.pack.restore(this._handle); this._handle = null;
        this._finish('cancelled', 'The connection failed before the goods were sent. Nothing changed hands.');
      },
    });
  }

  _settle() {
    const ticket = this._escrow.hold();
    if (!ticket) { this._end('refused'); this._say('The realm cannot take a trade right now. Nothing changed hands.'); return; }
    this._ticket = ticket;
    const pick = this.pack.picks?.(this.mine.entries) ?? null;
    const handle = this.pack.take(this.mine.entries, this.mine.gold);
    if (!handle) { ticket.release?.(); this._end('refused'); this._say('Your goods changed. The trade is off.'); return; }
    this._handle = handle;
    this.phase = 'committing';
    this._committedAt = this._now();
    this._settling = true;
    const half = { sid: this.sid, give: { items: this._mineWire, gold: this.mine.gold }, get: { items: this._theirRaw, gold: this.theirs.gold }, pick };
    Promise.resolve()
      .then(() => ticket.settle(half))
      .catch(() => ({ ok: false, unknown: true }))
      .then((r) => this._settled(r));
  }

  _settled(r) {
    if (this.isOver) return;
    const handle = this._handle;
    this._handle = null;
    if (r?.ok) {
      const items = r.items?.length ? this.pack.unwire(r.items) : [];
      if (!items) {
        this._ticket?.abandon?.();
        this._finish('done', `The realm has ${this.peerName}'s goods, but your game could not receive them. Rejoin to load the trade from the realm.`);
        return;
      }
      this._applied = true;
      this.pack.give(items, r.gold ?? 0);
      this._finish('done', `Trade with ${this.peerName} complete.`);
      return;
    }
    if (r?.unknown) { this._finish('done', 'The realm did not answer. Your trade stands as the realm recorded it.'); return; }
    if (handle) this.pack.restore(handle);
    this._finish('cancelled', r?.text || 'The realm refused the trade. Nothing changed hands.');
  }

  _maybeApply() {
    if (this.phase !== 'committing' || !this._sentCommit || !this._pendingIn || this._applied) return;
    const d = this._pendingIn; this._pendingIn = null;
    const items = d.items.length ? this.pack.unwire(d.items) : [];
    if (!items) { this._say(`${this.peerName}'s goods were not valid and were refused.`); this._finish('done', null); return; }
    this._applied = true;
    this.pack.give(items, d.g);
    this._finish('done', `Trade with ${this.peerName} complete.`);
  }

  _enqueue(data, fate = null) {
    if (this._outbox.length >= OUTBOX_MAX) { this._outbox.shift(); }
    this._outbox.push({ data: { ...data, to: this.peer, s: this.sid }, at: this._now(), fate, sent: false });
    this._flush();
  }

  _trySendOnce(data) { try { this._send({ ...data, to: this.peer, s: this.sid }); } catch { } }

  _flush() {
    const now = this._now();
    while (this._outbox.length) {
      const f = this._outbox[0];
      if (now - f.at > OUTBOX_TTL_MS) {
        for (const g of this._outbox.splice(0)) { g.fate?.dropped?.(); }
        if (this.phase === 'open') this._finish('cancelled', tradeWhyText('timeout'));
        return;
      }
      let ok = false;
      try { ok = this._send(f.data) === true; } catch { ok = false; }
      if (!ok) return;
      this._outbox.shift(); f.sent = true; f.fate?.sent?.();
    }
  }

  tick() {
    if (this.isOver) return;
    this._flush();
    if (this.phase === 'open' && this._withdrawn && this._now() - this._withdrawn.at > COMMIT_WAIT_MS) this._end(this._withdrawn.why, false);
    if (this.phase === 'committing' && this._sentCommit && !this._applied) {
      const waited = this._now() - this._committedAt;
      if (waited > COMMIT_WAIT_MS && !this._waitSaid) { this._waitSaid = true; this._say(`Still waiting for ${this.peerName}'s goods...`); }
      if (waited > COMMIT_WAIT_MS * 3) this._finish('done', `${this.peerName}'s goods never arrived. The trade may not have been completed.`);
    }
  }

  _unlockBoth() { this.myLock = this.theirLock = this.myConfirm = this.theirConfirm = false; }

  _finish(phase, text, { silent = false } = {}) {
    if (this.isOver) return;
    this.phase = phase;
    if (this._handle && !this._sentCommit && !this._settling) { this.pack.restore(this._handle); this._handle = null; }
    this._outbox = this._outbox.filter((f) => f.data.k === 'cancel');
    if (text && !silent) this._say(text);
    if (text) this.lastMessage = text;
    this._changed();
    this._ended(this);
  }
}

/**
 * @param {object} o
 * @param {(data: any) => boolean} o.send
 * @param {any} o.pack
 * @param {() => number} [o.now]
 * @param {(text: string) => void} [o.say]
 * @param {(id: string) => string|null} [o.peerName]
 * @param {(s: TradeSession) => void} [o.open]
 * @param {(s: TradeSession) => void} [o.close]
 * @param {(() => string)|undefined} [o.mintSid]
 * @param {() => number} [o.rand]
 * @param {() => string} [o.selfId]
 * @param {(peer: string) => boolean|null} [o.near]
 * @param {any} [o.escrow]
 */
export function createTradeManager({ send, pack, now = () => Date.now(), say = () => {}, peerName = () => null, open = () => {}, close = () => {}, mintSid, rand = Math.random, selfId = () => '', near = () => true, escrow = null }) {
  let session = null;
  let outgoing = null;
  const incoming = new Map();
  const nameOf = (id) => peerName(id) ?? 'Someone';
  const FAR_TEXT = `too far away (max ${TRADE_RANGE_M} m)`;
  const mint = mintSid ?? (() => mintTradeSid(rand));

  const begin = (peer, sid, initiator) => {
    session = new TradeSession({
      sid, me: null, peer, peerName: nameOf(peer), initiator, pack, send, now, say, near: () => near(peer) === true, escrow,
      onChange: () => mgr.onChange?.(session),
      onEnd: (s) => { if (session === s) { mgr.onChange?.(s); close(s); } },
    });
    open(session);
    return session;
  };

  const mgr = {
    onChange: null,
    get session() { return session && !session.isOver ? session : null; },
    stateFor(peer) {
      if (session && !session.isOver) return session.peer === peer ? 'active' : 'busy';
      if (incoming.has(peer)) return 'incoming';
      if (outgoing?.peer === peer) return 'outgoing';
      return outgoing ? 'busy' : 'none';
    },
    request(peer) {
      const st = mgr.stateFor(peer);
      if (st === 'incoming') return mgr.accept(peer);
      if (st !== 'none') return { ok: false, why: st === 'outgoing' ? 'request sent' : st === 'active' ? 'already trading' : 'you are trading' };
      if (near(peer) !== true) return { ok: false, why: FAR_TEXT };
      const s = mint();
      if (!send({ k: 'ask', to: peer, s })) return { ok: false, why: 'try again' };
      outgoing = { peer, s, at: now() };
      say(`You offered to trade with ${nameOf(peer)}.`);
      return { ok: true };
    },
    accept(peer) {
      const a = incoming.get(peer);
      if (!a || (session && !session.isOver)) return { ok: false, why: 'gone' };
      if (near(peer) !== true) return { ok: false, why: FAR_TEXT };
      if (!send({ k: 'yes', to: peer, s: a.s })) return { ok: false, why: 'try again' };
      if (outgoing) send({ k: 'cancel', to: outgoing.peer, s: outgoing.s });
      incoming.delete(peer); outgoing = null;
      begin(peer, a.s, false);
      return { ok: true };
    },
    decline(peer) {
      const a = incoming.get(peer);
      if (!a) return { ok: false };
      incoming.delete(peer);
      send({ k: 'no', to: peer, s: a.s });
      return { ok: true };
    },
    onFrame(from, d) {
      const live = session && !session.isOver ? session : null;
      switch (d.k) {
        case 'ask': {
          if (live) { send({ k: 'no', to: from, s: d.s }); return; }
          if (near(from) !== true) { send({ k: 'cancel', to: from, s: d.s, why: 'range' }); return; }
          if (outgoing?.peer === from) {
            if (from < selfId()) { outgoing = null; incoming.set(from, { s: d.s, at: now() }); mgr.accept(from); }
            return;
          }
          if (incoming.size >= 4 && !incoming.has(from)) return;
          const fresh = !incoming.has(from);
          incoming.set(from, { s: d.s, at: now() });
          if (fresh) say(`${nameOf(from)} wants to trade. Press F on them to accept.`);
          mgr.onChange?.(null);
          return;
        }
        case 'yes':
          if (outgoing && outgoing.peer === from && outgoing.s === d.s && !live) { const s = outgoing.s; outgoing = null; begin(from, s, true); return; }
          if (live && live.peer === from && live.sid === d.s) return;
          send({ k: 'cancel', to: from, s: d.s, why: live ? 'busy' : 'timeout' });
          return;
        case 'no':
          if (outgoing && outgoing.peer === from && outgoing.s === d.s) { outgoing = null; say(tradeWhyText('declined', nameOf(from))); }
          return;
        case 'cancel':
          if (live && from === live.peer) { live.receive(d); return; }
          if (outgoing && outgoing.peer === from && outgoing.s === d.s) { outgoing = null; say(tradeWhyText(d.why ?? 'cancelled', nameOf(from))); }
          else if (incoming.get(from)?.s === d.s) { incoming.delete(from); if (d.why === 'timeout') say(`${nameOf(from)}'s trade offer expired.`); mgr.onChange?.(null); }
          return;
        default:
          if (live && from === live.peer) live.receive(d);
      }
    },
    tick() {
      const t = now();
      if (outgoing && t - outgoing.at > ASK_TTL_MS) {
        const o = outgoing; outgoing = null;
        send({ k: 'cancel', to: o.peer, s: o.s, why: 'timeout' });
        say(`${nameOf(o.peer)} did not accept within ${ASK_TTL_MS / 1000} seconds. The trade offer is withdrawn.`);
        mgr.onChange?.(null);
      }
      for (const [p, a] of incoming) if (t - a.at > ASK_TTL_MS) { incoming.delete(p); say(`${nameOf(p)}'s trade offer expired.`); mgr.onChange?.(null); }
      if (session && session.phase === 'open' && near(session.peer) !== true) session.cancel('range');
      session?.tick();
    },
    peerGone(peer, why = 'left') {
      incoming.delete(peer);
      if (outgoing?.peer === peer) outgoing = null;
      if (session && !session.isOver && session.peer === peer) session.peerGone(why);
    },
    reset() { if (session && !session.isOver) session.cancel('cancelled'); incoming.clear(); outgoing = null; },
  };
  return mgr;
}
