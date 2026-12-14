// @ts-check
import { honorAvailable } from '../homes/honorShopLaw.js';
import { NOTE_CODES, INVITE_TTL_MS, PARTY_MAX, PENDING_MAX } from './wire.js';
import { keptToken } from './online.js';
import { appStorage } from '../platform/appStorage.js';

// An account id is durable: it is null when the storage will not keep it, so the hello carries no account.
const kept = (storage, key, re, mint) => {
  const v = keptToken(storage, key, re, mint);
  let back = null;
  try { back = storage?.getItem?.(key) ?? null; } catch { back = null; }
  return back === v ? v : null;
};
// socialPick.js peerRelationText compares against this text, so reword both together.
export const WHY_IN_PARTY = 'in your party';
export const accountId = (storage = appStorage()) => kept(storage, 'dagger.online.account', /^[A-Za-z0-9_-]{4,40}$/,
  () => 'a' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4));

export const accountSecret = (storage = appStorage()) => kept(storage, 'dagger.online.accountSecret', /^[A-Za-z0-9_-]{8,64}$/,
  () => Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join(''));

export const PARTY_GREEN = Object.freeze([0.45, 1, 0.45, 1]);
export const PARTY_GREEN_CSS = '#73ff73';
export const FRIEND_CSS = '#8fd0ff';

/** @typedef {{ acct: string, name: string, online: boolean, seen: number|null, peers: string[] }} SocialRow
 * @typedef {SocialRow & { at: number }} PendingRow
 * @typedef {SocialRow & { p: PartyPose|null }} MemberRow
 * @typedef {{ px: number, py: number, in: number, loc: string, h: number, hm: number, f: number, fm: number, m: number, mm: number, race: string, gender: string, face: number }} PartyPose
 * @typedef {{ id: string, leader: string, members: MemberRow[] }} PartyView
 * @typedef {{ party: string, from: { acct: string, name: string }, members: { acct: string, name: string }[], at: number, expires: number, got?: number }} Invite
 * @typedef {{ code: string, acct: string|null, name: string|null }} Note */

export class SocialState {
  constructor({ now = () => Date.now(), acct = null } = {}) {
    /** @type {string|null} */
    this.acct = null;
    /** @type {string[]} */
    this.peers = [];
    this._colors = null;
    this.expect = acct;
    this.honor = 0;
    this.honorShop = null;
    this.buyHonor = null;
    this.honorFriends = [];
    this.honorFriendsAt = 0;
    this.askHonorFriends = null;
    this.honorStatus = null;
    /** @type {string|null} */
    this.name = null;
    /** @type {Map<string, SocialRow>} */
    this.friends = new Map();
    /** @type {PendingRow[]} */
    this.in = [];
    /** @type {PendingRow[]} */
    this.out = [];
    /** @type {PartyView|null} */
    this.party = null;
    /** @type {Map<string, Invite>} */
    this.invites = new Map();
    this.version = 0;
    this.poseVersion = 0;
    /** @type {((note: Note, text: string) => void)|null} */
    this.onNote = null;
    /** @type {((text: string) => void)|null} */
    this.onError = null;
    /** @type {((invite: Invite) => void)|null} */
    this.onInvite = null;
    /** @type {((kind: string) => void)|null} */
    this.onChange = null;
    this.lastError = null;
    this.hears = null;
    /** RP2: (kind, sub, name, opt) => 'yes'|'blocked'|'declined'|'held' (net/reachHost.js); null lets everything in. */
    this.reach = null;
    this._now = now;
    this._offset = 0;
  }

  get honorBalance() { return honorAvailable(this.honor, this.honorShop); }

  setClockOffset(ms) { this._offset = Number.isFinite(ms) ? ms : 0; }
  now() { return this._now() + this._offset; }

  _changed(kind) { this.version++; this._colors = null; this.onChange?.(kind); }

  apply(f) {
    if (!f || f.t !== 'social') return null;
    switch (f.k) {
      case 'state': {
        if (this.expect && !(Array.isArray(this.expect) ? this.expect.includes(f.acct) : f.acct === this.expect)) return null;
        const got = this.now();
        if (this.acct !== f.acct) this.honorFriends = [];
        if (this.acct !== f.acct || this.party?.id !== f.party?.id) this.honorStatus = null;
        this.honor = this.acct === f.acct ? Math.max(this.honor, f.honor ?? 0) : (f.honor ?? 0);
        this.honorShop = f.honorShop ? { ...(this.acct === f.acct ? this.honorShop : null), ...f.honorShop } : null;
        this.acct = f.acct; this.name = f.name; this.peers = Array.isArray(f.peers) ? f.peers.slice() : [];
        this.friends = new Map(f.friends.map((r) => [r.acct, r]));
        this.in = f.in.filter((r) => this._lets('friend', r)); this.out = f.out.slice();
        this.party = f.party;
        this.invites = new Map(f.invites.filter((i) => this._lets('party', i.from)).slice(0, PENDING_MAX).map((i) => [i.party, { ...i, got }]));
        this.lastError = null;
        this._changed('state');
        return 'state';
      }
      case 'honor-friends':
        this.honorFriendsAt = Date.now();
        this.honorFriends = f.dots.filter((dot) => this.friends.has(dot.acct) && this._hears(dot.acct));
        return 'honor-friends';
      case 'honor-shop':
        this.honor = Math.max(this.honor, f.honor);
        this.honorShop = { ...this.honorShop, ...f.unlocks };
        this._changed('honor-shop');
        return 'honor-shop';
      case 'honor': {
        if (!this.party || this.party.id !== f.party) return null;
        this.honorStatus = { ...f, at: this._now() };
        if (f.honor <= this.honor) return null;
        this.honor = f.honor;
        this._changed('honor');
        return 'honor';
      }
      case 'presence': {
        const { t, k, ...row } = f;
        if (!this.friends.has(row.acct)) return null;
        this.friends.set(row.acct, row);
        if (this.party) for (const m of this.party.members) if (m.acct === row.acct) { m.online = row.online; m.seen = row.seen; m.peers = row.peers; m.name = row.name; }
        this._changed('presence');
        return 'presence';
      }
      case 'party': {
        // Poses already held ride over a new party view, unless the hub says the seat is offline.
        if (f.party && this.party && f.party.id === this.party.id) {
          for (const m of f.party.members) { const was = this.party.members.find((x) => x.acct === m.acct); if (was?.p && !m.p && m.online !== false) m.p = was.p; }
        }
        if (this.party?.id !== f.party?.id) this.honorStatus = null;
        const same = JSON.stringify(f.party) === JSON.stringify(this.party);
        this.party = f.party;
        const spent = !!f.party && this.invites.delete(f.party.id);
        if (same && !spent) return null;
        this._changed('party');
        return 'party';
      }
      case 'invite': {
        const { t, k, ...invite } = f;
        if (this.party && this.party.id === invite.party) return null;
        if (!this._hears(invite.from?.acct)) return null;
        // RP2: an invite the player's choices refuse is dropped; one held while Busy or AFK waits in the list unannounced
        const v = this._reach('party', invite.from?.acct, invite.from?.name);
        if (v === 'blocked' || v === 'declined') return null;
        // Each invite is stamped on arrival with this clock; the relay's at and expires are not trusted.
        invite.got = this.now();
        if (!this.invites.has(invite.party) && this.invites.size >= PENDING_MAX) {
          /** @type {[string, Invite]|null} */ let oldest = null;
          for (const [id, inv] of this.invites) if (!oldest || inv.got < oldest[1].got) oldest = [id, inv];
          if (oldest) this.invites.delete(oldest[0]);
        }
        this.invites.set(invite.party, invite);
        this._changed('invite');
        if (v === 'yes') this.onInvite?.(invite);
        return 'invite';
      }
      case 'note': {
        const note = { code: f.code, acct: f.acct, name: f.name };
        let swept = false;
        if (f.code === 'party.lapsed') for (const [id, inv] of [...this.invites]) if (inv.from.acct === f.acct) { this.invites.delete(id); swept = true; }
        if (swept) this._changed('note');
        if (!this._hears(f.acct)) return 'note';
        if (f.code === 'friend.requested' && this._reach('friend', f.acct, f.name) !== 'yes') return 'note';
        this.onNote?.(note, noteText(note, this.acct));
        return 'note';
      }
      case 'error': {
        this.lastError = f.m;
        this._changed('error');
        this.onError?.(f.m);
        return 'error';
      }
      default: return null;
    }
  }

  _hears(acct) { return typeof acct !== 'string' || !acct || !this.hears || this.hears(acct); }
  /** RP2: the reach answer for a request from `acct` ('yes' with no gate). @param {string} kind @param {any} acct @param {any} name @param {{ quiet?: boolean }} [opt] */
  _reach(kind, acct, name, opt = {}) { return this.reach ? this.reach(kind, typeof acct === 'string' ? acct : null, String(name ?? ''), opt) : 'yes'; }
  /** Whether a listed request stays in its list: not blocked and not refused by a choice (held ones stay). @param {string} kind @param {any} row */
  _lets(kind, row) {
    if (!this._hears(row?.acct)) return false;
    const v = this._reach(kind, row?.acct, row?.name, { quiet: true });
    return v !== 'blocked' && v !== 'declined';
  }

  refilter() {
    const inBefore = this.in.length, invitesBefore = this.invites.size;
    this.in = this.in.filter((r) => this._lets('friend', r));
    for (const [id, inv] of [...this.invites]) if (!this._lets('party', inv.from)) this.invites.delete(id);
    const gone = inBefore - this.in.length + invitesBefore - this.invites.size;
    if (gone) this._changed('block');
    return gone;
  }

  applyParty(acct, p) {
    if (!this.party || !p) return false;
    const m = this.party.members.find((x) => x.acct === acct);
    if (!m) return false;
    const first = !m.p;
    m.p = p;
    // A pose that replaces one does not bump version: the panels read the row in place.
    if (first) this._changed('pose');
    else { this.poseVersion++; this.onChange?.('pose'); }
    return true;
  }

  liveInvites() {
    const now = this.now();
    for (const [id, inv] of this.invites) if (now >= inv.expires || now - (inv.got ?? now) >= INVITE_TTL_MS) this.invites.delete(id);
    return [...this.invites.values()];
  }

  pendingCount() { return this.in.length + this.liveInvites().length; }

  others() { return this.party ? this.party.members.filter((m) => m.acct !== this.acct) : []; }
  leads() { return !!this.party && this.party.leader === this.acct; }
  seatsFree() { return this.party ? Math.max(0, PARTY_MAX - this.party.members.length) : PARTY_MAX - 1; }

  partyPeers() {
    const out = new Set();
    for (const m of this.others()) for (const id of m.peers) out.add(id);
    return out;
  }
  isPartyPeer(id) { for (const m of this.others()) if (m.peers.includes(id)) return true; return false; }
  accountOfPeer(id) {
    if (!id) return null;
    if (this.acct && this.peers.includes(id)) return this.acct;
    if (this.party) for (const m of this.party.members) if (m.peers.includes(id)) return m.acct;
    for (const r of this.friends.values()) if (r.peers.includes(id)) return r.acct;
    for (const r of this.in) if (r.peers.includes(id)) return r.acct;
    for (const r of this.out) if (r.peers.includes(id)) return r.acct;
    return null;
  }
  isFriendPeer(id) { const a = this.accountOfPeer(id); return !!a && this.friends.has(a); }
  _colour(id, css) {
    const key = (css ? 'c' : 'w') + id;
    const kept = (this._colors ??= new Map());
    if (kept.has(key)) return kept.get(key);
    const v = css ? (this.isPartyPeer(id) ? PARTY_GREEN_CSS : this.isFriendPeer(id) ? FRIEND_CSS : null) : (this.isPartyPeer(id) ? PARTY_GREEN : null);
    kept.set(key, v);
    return v;
  }
  colorOf(id) { return this._colour(id, false); }
  cssColorOf(id) { return this._colour(id, true); }
  relation(acct) {
    if (!acct) return 'none';
    if (acct === this.acct) return 'me';
    if (this.friends.has(acct)) return 'friend';
    if (this.in.some((r) => r.acct === acct)) return 'in';
    if (this.out.some((r) => r.acct === acct)) return 'out';
    return 'none';
  }
  inMyParty(acct) { return !!this.party && this.party.members.some((m) => m.acct === acct); }

  /** @returns {{ acct: string|null, relation: string, canFriend: boolean, canInvite: boolean, whyNotFriend: string|null, whyNotInvite: string|null }} */
  actionsFor(peerId) {
    const acct = this.accountOfPeer(peerId);
    const relation = this.relation(acct);
    const seated = !!acct && this.inMyParty(acct);
    let whyNotFriend = null, whyNotInvite = null;
    if (relation === 'me') { whyNotFriend = 'that is you'; whyNotInvite = 'that is you'; }
    else if (relation === 'friend') whyNotFriend = 'already friends';
    else if (relation === 'out') whyNotFriend = 'request sent';
    if (!whyNotInvite) {
      if (seated) whyNotInvite = WHY_IN_PARTY;
      else if (this.party && this.seatsFree() === 0) whyNotInvite = 'the party is full';
    }
    return { acct, relation, canFriend: !whyNotFriend, canInvite: !whyNotInvite, whyNotFriend, whyNotInvite };
  }
}

export function lastOnlineText(online, seen, now) {
  if (online) return 'Online';
  if (!Number.isFinite(seen) || seen == null) return 'Never online';
  return `Last online ${agoLadder(now - seen)}`;
}

export function agoLadder(ms) {
  const ago = Math.max(0, ms);
  const min = 60_000, hour = 60 * min, day = 24 * hour, week = 7 * day;
  if (ago < min) return 'just now';
  if (ago < hour) return `${Math.floor(ago / min)} min ago`;
  if (ago < day) return `${Math.floor(ago / hour)} h ago`;
  if (ago < 2 * day) return 'yesterday';
  if (ago < week * 2) return `${Math.floor(ago / day)} days ago`;
  if (ago < 365 * day) return `${Math.floor(ago / week)} weeks ago`;
  return 'long ago';
}

export function noteText(note, me = null) {
  const who = note?.name ?? 'Someone';
  const mine = !!note?.acct && note.acct === me;
  switch (note?.code) {
    case 'friend.requested': return `${who} wants to be your friend`;
    case 'friend.accepted': return `${who} accepted your friend request`;
    case 'party.invited': return `Invited ${who} to your party`;
    case 'party.declined': return `${who} declined your party invitation`;
    case 'party.joined': return `${who} joined the party`;
    case 'party.left': return `${who} left the party`;
    case 'party.kicked': return mine ? 'You were removed from the party' : `${who} was removed from the party`;
    case 'party.leader': return mine ? 'You lead the party now' : `${who} leads the party now`;
    case 'party.lapsed': return `${who} dropped from the party`;
    default: return NOTE_CODES.includes(note?.code) ? String(note.code) : '';
  }
}
