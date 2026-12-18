// @ts-check
// Hub link frames: social rooms, staff tools, shards, counts, searches, settings, and pose judging.
// OnlineSession._frame calls each through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { validStaffTeleportOut } from '../staffTeleport.js';
import { validFollowOut } from '../staffFollow.js';
import { validRelayCfgOut } from '../relayCfg.js';
import { hubHopOf, channelOf, HUB_FIND_MAX, HUB_GUILD_WHO_MAX } from '../hubShards.js';
import { CHAT_ROSTER_MAX, sanitizeName, readBadge, subOf, isChatRoom, validSocialFrame, socialInGate, noteInGate, SOCIAL_IN_HZ_MAX, NOTE_IN_HZ_MAX, QUEST_HUB_MIN_MS, isSocialRoom, validWhereFrame } from '../wire.js';

export function socialFrame(m, room, now) {
  // AUDIT SOC B3: GATED COMING IN, as a chat line is (CHAT-G) - a note or an error becomes a chat line (net/chat.js
  // keeps CHAT_KEEP of them, so an ungated stream is a player's history deleted) and the rest a repaint; the
  // rates are the wire's own, an honest hub at full tilt passes whole, and the console says a flood ONCE
  const line = m.k === 'note' || m.k === 'error';
  const g = line ? noteInGate(this._inNote.get(room), now) : socialInGate(this._inSocial.get(room), now);
  (line ? this._inNote : this._inSocial).set(room, g.bucket);
  if (!g.pass) {
    this.stats.socialsDropped++;
    if (!this._inSocialSaid) { this._inSocialSaid = true; console.warn(`[online] hub frames from ${room} are arriving faster than ${line ? NOTE_IN_HZ_MAX : SOCIAL_IN_HZ_MAX}/s - frames are being dropped. An honest hub does not do this.`); }
    return;
  }
  // SOC2: the hub's word on my friends and my party - through the wire's door (validSocialFrame: CHAT-G's law, the
  // relay is the player's choice and a frame it shapes is dropped whole), delivered contained like every handler
  const f = validSocialFrame(m);
  // AUDIT DISC28 QS-1: THE HUB'S 'busy' IS A "TRY AGAIN". A quest share the hub refuses for the room's budget
  // (QUEST_ROOM_HZ_MAX, or its bytes) is answered with this social error and nothing else - no id, no ack - after
  // the client counted it sent. One inside the hub's own cooldown of my last share (QUEST_HUB_MIN_MS; the next may
  // not leave for QUEST_SEND_MS) is taken as that share's, once, and the host puts a FINAL back to go again - a
  // social act's 'busy' so read costs one final more, which changes nothing and says nothing at a copy ending or
  // ended. Any other word ('no account', 'account taken') is no invitation to retry.
  if (f?.k === 'error' && f.m === 'busy' && this._questSent && now - this._questSent.at <= QUEST_HUB_MIN_MS) {
    const quest = this._questSent.quest;
    this._questSent = null;
    this._deliver('quest', () => this.onQuestBusy?.(quest));
  }
  if (f && (!['honor', 'honor-shop', 'honor-friends'].includes(f.k) || isSocialRoom(room))) this._deliver('social', () => this.onSocial?.(f));
}

export function stpFrame(m, room, now, primary) {
  if (!primary || !isSocialRoom(room)) return;
  const f = validStaffTeleportOut(m);
  if (f) this._deliver('staff teleport', () => this.onStaffTeleport?.(f));
}

export function folFrame(m, room, now, primary) {
  if (!primary || !isSocialRoom(room)) return;   // STAFF-PANEL5-FOLLOW: the hub alone says it
  const f = validFollowOut(m);
  if (f) this._deliver('staff follow', () => this.onFollow?.(f));
}

export function whFrame(m, room, now, primary) {
  if (!primary || !isSocialRoom(room)) return;   // players on the map: the hub alone says where the others are
  const f = validWhereFrame(m);
  if (f && f.id !== this.id) this._deliver('where', () => this.onWhere?.(f));
}

export function rfFrame(m, room, now, primary) {
  // SCALE5b: a cell's word that it judges the poses that reach it now (or no longer) - its socket's, for my halo there
  const ws = primary ? this._ws : this._halo.get(room)?.ws;
  if (ws && (m.on === 1 || m.on === 0)) this._rfOn.set(ws, m.on === 1);
}

export function hubFrame(m, room, now, primary) {
  // SCALE5c: the hub's word that this account's hub link belongs on another of its objects - its own shard (or, from a
  // shard, the bus): gone there at once, from the hub link alone
  const key = hubHopOf(m);
  if (primary && isChatRoom(room) && key && key !== this.room && channelOf(key) === channelOf(room)) this.join(key);   // part two: a region's link the same - never out of its own channel
}

export function nFrame(m, room, now, primary) {
  // SCALE5c: the hub's count, moved by the other shards' joins and leaves - kept as a join's `n` keeps it
  if (primary && isChatRoom(room) && Number.isSafeInteger(m.n) && m.n >= this._seatN) this.roomCount = m.n > (this._rooms.get(room)?.size ?? 0) + this._seatN ? m.n : null;   // HIDDEN-UNCOUNTED: a hidden link's count has no seat of mine - and may be nobody (AUDIT L2)
}

export function foundFrame(m, room, now, primary) {
  // SCALE5c (Mac's decision 2): the hub's answer to a search - each name through the wire's own readers
  if (!primary || !isChatRoom(room) || !Array.isArray(m.l) || (!isSocialRoom(room) && m.all !== 1)) return;   // part two: a region's channel answers everyone online alone
  const read = (n) => m.l.slice(0, n).filter((p) => p && typeof p.id === 'string').map((p) => ({ id: p.id, name: sanitizeName(p.name), sub: subOf(p), ...readBadge(p) }));
  if (m.g === 1) { this.guildOnline = new Map(read(HUB_GUILD_WHO_MAX).map((p) => [p.id, p])); return; }   // the Guild tab's list
  if (m.all === 1) { this.hubOnline = new Map(read(CHAT_ROSTER_MAX).map((p) => [p.id, p])); return; }   // the World tab's, while the hub is small
  if (typeof m.q !== 'string') return;
  const l = read(HUB_FIND_MAX);
  const box = this._boxAsks.delete(m.q);   // CHAT-FIND-HUB: the search box's ask - its answer is the box's, never a line
  if (m.busy !== 1) this.hubFound = { q: m.q, l, at: this._now() };   // a busy hub answered nothing: the box asks again
  if (!box) this._deliver('found', () => this.onFound?.({ q: m.q, l, busy: m.busy === 1 }));
}

export function ldoFrame(m, room, now, primary) {
  if (!primary || !isSocialRoom(room)) return;
  this.leaseDoor = m.on === 1;
  if (this.leaseDoor) this._leaseAskAt = -Infinity;   // the door just opened: the next tick asks
}

export function cfgFrame(m, room, now, primary) {
  // SCALE5b: the hub's answer to a relay setting - from the hub alone
  if (!primary || !isSocialRoom(room)) return;
  const f = validRelayCfgOut(m);
  if (f) this._deliver('relay setting', () => this.onRelayCfg?.(f));
}
