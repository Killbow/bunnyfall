// @ts-check
// BUNNYFALL: a quest conversation held by a party. The member who opens it is its host. Every other party member
// within CONVERSATION_JOIN_M who holds the quest at that stage joins, each with their own conversation on their own
// copy, in one shared window. Each member picks a reply. A step moves on when every joined member has picked, or after
// CONVERSATION_WAIT_S, when a member who has not picked takes the node's neutral reply (the last reply that is not a
// party reply). A `party` reply is taken only when every joined member agrees on it, and then every copy records it;
// until then the window shows the split. The host's clock decides the step (`next`, carrying the reply the host
// took), and the line follows the host's path. A member who leaves or disconnects is dropped from the wait; a host who
// does is waited for a little longer, and then each member goes on alone.
// The model here is pure; groupTalkLink below ties it to the party link (src/quests/partyWire.js) and the talk door.

import { CONVERSATION_WAIT_S } from './questLaw.js';

/** A member waits this much past the wait for the host's step before going on alone. */
export const HOST_GRACE_S = 10;

/** @typedef {{ i: number, party: boolean }} Pick */
/**
 * @typedef {{ me: string, host: string, conv: any, q: string, s: string, w: string, say: (f: any) => void,
 *   now: () => number, nameOf?: (acct: string) => string, waitS?: number }} GroupOpts
 */

export class GroupTalk {
  /** @param {GroupOpts} o */
  constructor(o) {
    this.me = o.me;
    this.host = o.host;
    this.conv = o.conv;
    this.q = o.q; this.s = o.s; this.w = o.w;
    this.say = o.say;
    this.now = o.now;
    this.nameOf = o.nameOf ?? ((/** @type {string} */ a) => a);
    this.waitS = o.waitS ?? CONVERSATION_WAIT_S;
    /** @type {string[]} */
    this.members = [o.host];
    if (o.me !== o.host) this.members.push(o.me);
    /** @type {Map<string, Pick>} */
    this.picks = new Map();
    this.startedAt = this.now();
    /** true once this member goes on alone (the host left, or this member's own path ended) */
    this.alone = false;
    /** @type {Array<() => void>} */
    this._watchers = [];
  }

  get isHost() { return this.me === this.host; }
  get node() { return this.conv.node; }
  _word(/** @type {string} */ op, /** @type {Record<string, any>} */ more = {}) {
    return { k: 'cv', q: this.q, s: this.s, w: this.w, n: this.node, op, ...(op === 'open' && this.isHost ? {} : { h: this.host }), ...more };
  }
  _changed() { for (const fn of this._watchers) { try { fn(); } catch (e) { console.warn('[quests] group window', e); } } }
  /** @param {() => void} fn */
  onChange(fn) { this._watchers.push(fn); }

  /** The host opens it; a joiner says that it joins. */
  open() { this.say(this._word('open')); }

  /** @param {string} acct */
  join(acct) {
    if (this.alone || this.members.includes(acct)) return;
    this.members.push(acct);
    this._changed();
  }

  /** A member who left the window, the party or the link. @param {string} acct */
  drop(acct) {
    if (acct === this.host && !this.isHost) { this._goAlone(); return; }
    const at = this.members.indexOf(acct);
    if (at < 0 || acct === this.me) return;
    this.members.splice(at, 1);
    this.picks.delete(acct);
    this._changed();
  }

  _goAlone() {
    if (this.alone) return;
    this.alone = true;
    this.picks.clear();
    this._changed();
  }

  /** This member's pick. @param {number} i */
  pick(i) {
    if (this.alone) { this.conv.pick(i); this._changed(); return; }
    const r = this.conv.raw(i);
    if (!r) return;
    const party = !!r.party;
    this.picks.set(this.me, { i, party });
    this.say(this._word(party ? 'agree' : 'pick', { i }));
    this._changed();
    if (this.isHost) this.tick();
  }

  /**
   * A word from another member about this conversation.
   * @param {string} acct
   * @param {{ op: string, n: string, i?: number, h?: string }} f
   */
  hear(acct, f) {
    if (this.alone) return;
    if (f.op === 'open') { if (f.h === this.host) this.join(acct); return; }
    if (f.op === 'close') { this.drop(acct); return; }
    if (f.n !== this.node) return;
    if (f.op === 'pick' || f.op === 'agree') {
      if (!this.members.includes(acct)) this.members.push(acct);
      this.picks.set(acct, { i: /** @type {number} */ (f.i), party: f.op === 'agree' });
      this._changed();
      if (this.isHost) this.tick();
      return;
    }
    if (f.op === 'next' && acct === this.host && !this.isHost) this._step(/** @type {number} */ (f.i));
  }

  /** Seconds left before the silent take the neutral reply. */
  waitLeft() { return Math.max(0, this.waitS - (this.now() - this.startedAt) / 1000); }

  allPicked() { return this.members.every((a) => this.picks.has(a)); }

  /** The party reply every member agrees on, or null. */
  agreed() {
    const first = this.picks.get(this.members[0]);
    if (!first?.party) return null;
    return this.members.every((a) => { const p = this.picks.get(a); return p?.party && p.i === first.i; }) ? first.i : null;
  }

  /** The host steps when all have picked or the wait ran out; a member gives up on a silent host. */
  tick() {
    if (this.alone || this.conv.done) return;
    const late = (this.now() - this.startedAt) / 1000;
    if (!this.isHost) { if (late > this.waitS + HOST_GRACE_S) this._goAlone(); return; }
    const agreed = this.agreed();
    // A party reply someone picked but not all agree on keeps the wait open: members may change their pick.
    const split = agreed == null && [...this.picks.values()].some((p) => p.party);
    if ((!this.allPicked() || split) && late < this.waitS) return;
    const own = this.picks.get(this.me);
    const hostI = agreed ?? (own && !own.party ? own.i : this.conv.neutral());
    if (hostI == null) { this.say(this._word('close')); this.conv.close(); this._changed(); return; }
    this.say(this._word('next', { i: hostI }));
    this._step(hostI);
  }

  /** Takes one step: this copy's own reply, then the host's path. @param {number} hostI */
  _step(hostI) {
    const hostR = this.conv.raw(hostI);
    const own = this.picks.get(this.me);
    const mine = hostR?.party ? hostI : (own && !own.party ? own.i : this.conv.neutral());
    if (mine == null) this.conv.close(); else this.conv.pick(mine);
    if (!this.conv.done) {
      const leaves = (hostR?.do ?? []).some((/** @type {any} */ e) => 'stage' in e);
      if (hostR?.to && !leaves) this.conv.goTo(hostR.to); else this.conv.close();
    } else if (hostR?.to && !this.isHost) {
      // My own reply ended my side while the others go on: I leave the group.
      this.say(this._word('close'));
    }
    this.picks.clear();
    this.startedAt = this.now();
    this._changed();
  }

  /** What the window shows of the members. */
  view() {
    return this.members.map((a) => {
      const p = this.picks.get(a);
      return { acct: a, name: this.nameOf(a), picked: !!p, reply: p?.i ?? null };
    });
  }

  /** The window's side of it (src/ui/conversation/conversationWindow.js GroupView). */
  windowView() {
    return {
      picks: () => (this.alone ? [] : this.view()),
      waitLeft: () => (this.alone ? null : this.waitLeft()),
      pick: (/** @type {number} */ i) => this.pick(i),
      onChange: (/** @type {() => void} */ fn) => this.onChange(fn),
    };
  }

  /** This member closes the window. */
  leave() {
    if (!this.alone) this.say(this._word('close'));
    this.alone = true;
  }
}

// ---- the link: one group at a time per client ----

/**
 * @typedef {{ me: () => string|null, say: (f: any) => boolean, inParty: (acct: string) => boolean,
 *   near: (acct: string) => boolean, nameOf: (acct: string) => string, now: () => number, quests: () => Iterable<any>,
 *   openConv: (quest: any, speaker: string) => any, show: (o: { conv: any, quest: any, speaker: string, group: GroupTalk }) => void }} GroupLink
 */

/** @type {GroupLink|null} */
let _link = null;
/** @type {GroupTalk|null} */
let _current = null;
/** @type {ReturnType<typeof setInterval>|null} */
let _timer = null;

/** @param {GroupLink|null} link */
export function setGroupLink(link) { _link = link; }
export const currentGroup = () => _current;

function track(/** @type {GroupTalk} */ g) {
  _current = g;
  if (_timer == null && typeof setInterval === 'function') {
    _timer = setInterval(() => {
      const c = _current;
      if (!c || c.conv.done || c.alone) { _current = null; if (_timer != null) clearInterval(_timer); _timer = null; return; }
      for (const a of [...c.members]) if (a !== c.me && !_link?.inParty(a)) c.drop(a);
      c.tick();
      c._changed();
    }, 1000);
  }
}

/**
 * The opener's side: a conversation just opened becomes a group one when this player is in a party and the link knows
 * the frame. Null otherwise (the window opens alone).
 * @param {{ conv: any, quest: any, speaker: string }} o
 */
export function hostGroupFor(o) {
  const me = _link?.me();
  if (!_link || !me || !o?.quest?.qs?.stage) return null;
  const g = new GroupTalk({ me, host: me, conv: o.conv, q: String(o.quest.questName), s: o.quest.qs.stage, w: o.speaker,
    say: (f) => { _link?.say(f); }, now: _link.now, nameOf: _link.nameOf });
  if (!_link.say(g._word('open'))) return null;
  track(g);
  return g;
}

/**
 * A party member's conversation word.
 * @param {string} acct
 * @param {any} f
 */
export function hearGroupWord(acct, f) {
  if (!_link) return;
  if (_current && !_current.conv.done && !_current.alone) {
    if (f.q === _current.q && f.s === _current.s && f.w === _current.w) {
      if (f.op === 'open' && !f.h) return;   // another opener on the same speaker: theirs is their own
      if (f.h === _current.host || acct === _current.host) _current.hear(acct, f);
    }
    return;
  }
  // Not in a conversation: an opener's `open` nearby on a quest I hold at that stage, I join.
  if (f.op !== 'open' || f.h || !_link.near(acct)) return;
  const me = _link.me();
  if (!me) return;
  for (const quest of _link.quests()) {
    if (quest?.questName !== f.q || quest.qs?.stage !== f.s || quest.questComplete) continue;
    const conv = _link.openConv(quest, f.w);
    if (!conv) return;
    const g = new GroupTalk({ me, host: acct, conv, q: f.q, s: f.s, w: f.w, say: (w) => { _link?.say(w); }, now: _link.now, nameOf: _link.nameOf });
    if (g.node !== f.n) conv.goTo(f.n);
    g.open();
    track(g);
    _link.show({ conv, quest, speaker: f.w, group: g });
    return;
  }
}
