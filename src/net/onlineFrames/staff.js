// @ts-check
// Server and staff frames: messages, restarts, events, homes, freezes, mutes, bans, and leases.
// OnlineSession._frame calls each through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { dmColourOf } from '../dmLaw.js';
import { LEASE_MS, LEASE_FRAME_MIN_MS } from '../roomLease.js';
import { LEASE_WIRE_MAX, restartFrameIn, sanitizeChat, mutedUntilOf, chatInGate, validLiveEvent, isSocialRoom, validHomeFrame, homeInGate } from '../wire.js';
import { LEASE_ASK_SLACK_MS } from './shared.js';

export function redFrame(m, room, now) {
  // RED1: THE SERVER SPEAKING, and the client knows it by the FRAME
  // TYPE rather than by anything on the frame. net/chat.js's own
  // note is the reason: a notice recognised by a name would be one
  // rename away from a player faking one, so this line carries no
  // id and no name at all and there is nothing on it to forge.
  //
  // GATED COMING IN like a chat line, on the SAME bucket, because
  // the relay a client talks to is the player's own choice
  // (`?server=`, the Relay field) - "the relay already gated it" is
  // a sentence about an honest relay only, and this is the one line
  // type a dishonest one would most want to flood.
  const text = typeof m.text === 'string' ? sanitizeChat(m.text) : '';
  if (!text) return;
  if (!this._lineIn(room, null, now)) return;
  this._deliver('chat', () => this.onRed?.({ text, at: Number.isFinite(m.at) ? m.at : now }));
}

export function smsgFrame(m, room, now, primary) {
  // STAFF-PANEL5-MESSAGE: A STAFF MESSAGE WAITS, by the hub alone, and known by the FRAME TYPE, which only the account
  // service's signed order makes and no player can send. It names the message, never its words: the words come off
  // the account service with this player's own session (net/staffMessages.js), so a relay that lies can only make the
  // game ask again (and the ask is paced there).
  if (!primary || !isSocialRoom(room) || typeof m.mi !== 'string' || m.mi.length > 64) return;
  this._deliver('smsg', () => this.onStaffMessage?.(m.mi));
}

export function restartFrame(m, room, now, primary) {
  // BUNNYFALL: a server restart warning, from the hub alone (net/restartLaw.js) - milliseconds left, 0 for none
  if (!primary || !isSocialRoom(room)) return;
  const ms = restartFrameIn(m);
  if (ms !== null) this._deliver('restart', () => this.onRestart?.(ms));
}

export function eventFrame(m, room, now, primary) {
  // EVENT1: THE LIVE EVENT STAGED OR ENDED, by the hub alone - known by the frame type, as the server's line is. A
  // word this build does not know is no event (LIVE_EVENTS: a new one is safe against an old build).
  if (!primary || !isSocialRoom(room)) return;
  if (m.kind === '') { this._setEvent(null, true); return; }
  const ev = { kind: m.kind, at: m.at };
  if (validLiveEvent(ev)) this._setEvent(ev, m.w !== 1);   // SCALE5c: `w` - the bus saying a shard's joiner the event as a welcome would (not a fresh staging)
}

export function homeFrame(m, room, now, primary) {
  // QUEST-HOME: A HOME THAT MOVED, by the hub alone - its fan of a home order the service signed, or its held words on
  // a welcome. Known by the frame type; gated coming in as a chat line is, the relay being the player's own choice
  if (!primary || !isSocialRoom(room)) return;
  const words = validHomeFrame(m);
  if (!words) return;
  const g = homeInGate(this._hmIn, now);
  this._hmIn = g.bucket;
  if (!g.pass) return;
  this._deliver('home', () => this.onHome?.(words));
}

export function dmFrame(m, room, now) {
  // TITLE-N: THE DUNGEON MASTER SPEAKING - the red arm's law: known by the FRAME TYPE, no id and no name on it to
  // forge, and gated coming in on the chat line's own bucket, because the relay is the player's own choice.
  const text = typeof m.text === 'string' ? sanitizeChat(m.text) : '';
  if (!text) return;
  const g = chatInGate(this._inChat.get(room), now);
  this._inChat.set(room, g.bucket);
  if (!g.pass) { this.stats.chatsDropped++; return; }
  const c = dmColourOf(m.c);   // BUNNYFALL /dm: its colour, or none - the banner's own orange
  this._deliver('chat', () => this.onDm?.({ text, at: Number.isFinite(m.at) ? m.at : now, ...(c ? { c } : {}) }));
}

export function frozenFrame(m, room, now) {
  // STAFF-PANEL5-FREEZE (net/staffChat.js): STAFF FROZE MY ACCOUNT until then (epoch seconds), or 0: lifted. The screen
  // is mine alone - the relay and the service hold me to it whatever it shows. On the relay's word's own bucket; my hub's
  // next lease asked at once, so every room I hold learns it from my hand as soon as theirs.
  if (!Number.isSafeInteger(m.until) || m.until < 0 || !this._lawIn(room, now)) return;
  // STAFF-FREEZE-ASK (mob, 2026-10-23: "froze a player he still moves"): asked as soon as the hub's meter takes it - the
  // hub hears one lease frame a socket in LEASE_FRAME_MIN_MS, so an ask sooner after the last was dropped, and every
  // other room heard the freeze only at the next ask, LEASE_MS on (the player walked on for them until then)
  if (isSocialRoom(room)) { this.staffOk = true; this._leaseOnce = true; this._leaseAskAt = Math.max(now, this._leaseAskAt + LEASE_FRAME_MIN_MS + LEASE_ASK_SLACK_MS) - LEASE_MS; }
  const until = m.until;
  this._deliver('chat', () => this.onFrozen?.({ until }));
}

export function mutedFrame(m, room, now) {
  // MOD1: THE RELAY SAYS I AM MUTED (or no longer). On the chat line's
  // own inbound bucket, for CHAT-G's reason: it becomes a line in the
  // log, and the relay is the player's own choice.
  const until = mutedUntilOf(m);
  if (until === null) return;
  if (!this._lawIn(room, now)) return;   // AUDIT SAFE RELAY-2: on the relay's word's own bucket, never a busy channel's
  if (isSocialRoom(room)) { this._leaseOnce = true; this._leaseAskAt = Math.max(now, this._leaseAskAt + LEASE_FRAME_MIN_MS + LEASE_ASK_SLACK_MS) - LEASE_MS; }   // HIBERNATE: a mute rides the lease too - asked once, door on or off
  this._deliver('chat', () => this.onMuted?.({ until }));
}

export function lawFrame(m, room, now) {
  // SAFE4 + SAFE6: THE RELAY'S WORD ON MY OWN CHAT - an order the service pushed, handed to me to carry to my other
  // rooms (`law`); a ban (`banned`, epoch seconds - 0 lifted); a new voice's line refused for its pace (`slowed`, ms).
  // Each a line in the log at most - AUDIT SAFE RELAY-2: on a bucket of their own (LAW_IN_HZ_MAX), never the chat lines':
  // a channel at its budget dropped the order and the ban with the lines
  if (!this._lawIn(room, now)) return;
  if (m.t === 'law' && typeof m.order === 'string' && m.order.length > 0 && m.order.length <= 1024) this._deliver('chat', () => this.onLaw?.({ order: m.order }));
  else if (m.t === 'banned' && Number.isSafeInteger(m.until) && m.until >= 0) this._deliver('chat', () => this.onBanned?.({ until: m.until }));
  else if (m.t === 'slowed' && Number.isSafeInteger(m.ms) && m.ms > 0 && m.ms <= 60_000) this._deliver('chat', () => this.onSlowed?.({ ms: m.ms }));
}

export function leaseFrame(m, room, now) {
  // LEASE1: MY HUB'S LEASE, to hand on to every lease room I hold - the hub's alone, on the relay's word's own bucket
  if (!isSocialRoom(room) || typeof m.l !== 'string' || !m.l || m.l.length > LEASE_WIRE_MAX || !this._lawIn(room, now)) return;
  const l = m.l;
  this._deliver('chat', () => this.onLease?.(l));
}
