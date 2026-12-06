// @ts-check
// Party frames: members' poses, revealed map rows, and shared quests.
// OnlineSession._frame calls each through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { validPartyFrame, partyInGate, questInGate, validQuestFrame, PARTY_MAX, tokenGate, validAmapFrame, AMAP_HUB_MIN_MS, validQfFrame, QF_IN_ROOM_HZ, QF_BURST } from '../wire.js';
import { TRADE_IN_SENDERS_MAX, QUEST_IN_ROOM_HZ } from './shared.js';

export function partyFrame(m, room, now) {
  // AUDIT SOC B3: the other members' poses, at PARTY_IN_HZ_MAX (PARTY_MAX - 1 members at PARTY_HZ_MAX each) - per room
  const g = partyInGate(this._inParty.get(room), now);
  this._inParty.set(room, g.bucket);
  if (!g.pass) { this.stats.partiesDropped++; return; }
  // SOC2: a party member's pose - never my own account's back (a second tab of mine is not a member to draw; the
  // hub fans to the other members' sockets, and this is the belt for a relay that does not)
  const f = validPartyFrame(m);
  if (f && f.acct !== this.acct) this._deliver('party', () => this.onParty?.(f.acct, f.p));
}

export function amapFrame(m, room, now) {
  // PARTY-MAP: a party member's revealed automap rows - the quest arm's two gates (per room, then per sender at the
  // hub's own cooldown), never my own account's back
  const f = validAmapFrame(m);
  if (!f || f.acct === this.acct) return;
  const rg = tokenGate(this._inAmapRoom.get(room), now, ((PARTY_MAX - 1) * 1000) / AMAP_HUB_MIN_MS, PARTY_MAX - 1);
  this._inAmapRoom.set(room, rg.bucket);
  if (!rg.pass) { this.stats.amapDropped = (this.stats.amapDropped ?? 0) + 1; return; }
  if (this._inAmap.size > TRADE_IN_SENDERS_MAX) this._inAmap.clear();
  const ak = `${room}|${f.acct}`;
  const last = this._inAmap.get(ak);
  if (last != null && now - last < AMAP_HUB_MIN_MS) { this.stats.amapDropped = (this.stats.amapDropped ?? 0) + 1; return; }
  this._inAmap.set(ak, now);
  this._deliver('amap', () => this.onAmap?.(f.acct, f.name, f.k, f.r));
}

export function questFrame(m, room, now) {
  // QUEST1: a party member's shared quest, under questInGate's cooldown per SENDER (AUDIT DROPS C2; QUEST_HUB_MIN_MS,
  // the hub's own) - an honest hub, at most PARTY_MAX-1 senders each held to that cooldown, never trips it; a flood does.
  // never my own account's back, same reasoning as the party pose above
  const f = validQuestFrame(m);
  if (!f || f.acct === this.acct) return;
  // AUDIT 68 S14-quest-inbound-ungated: and PER ROOM first, AUDIT SOC B3's law for every hub arm - the sender's
  // account is the relay's word, so a made-up one per frame passed the per-sender cooldown every time
  const rg = tokenGate(this._inQuestRoom.get(room), now, QUEST_IN_ROOM_HZ, PARTY_MAX - 1);
  this._inQuestRoom.set(room, rg.bucket);
  if (!rg.pass) { this.stats.questSharesDropped = (this.stats.questSharesDropped ?? 0) + 1; return; }
  if (this._inQuest.size > TRADE_IN_SENDERS_MAX) this._inQuest.clear();   // bounded as the directed frames' maps are
  // AUDIT DROPS C2: the cooldown is the SENDER's (their account), so one member's share never costs another's
  const qk = `${room}|${f.acct}`;
  const g = questInGate(this._inQuest.get(qk), now);
  this._inQuest.set(qk, g.at);
  if (!g.pass) { this.stats.questSharesDropped = (this.stats.questSharesDropped ?? 0) + 1; return; }
  this._deliver('quest', () => this.onQuestShared?.(f.acct, f.name, f.quest));
}

export function qfFrame(m, room, now) {
  // QUEST-FILES: a party member's word on a quest file, under a per-room gate (an honest hub, every other member at
  // the hub's own rate, never trips it), never my own account's back
  const f = validQfFrame(m);
  if (!f || f.acct === this.acct) return;
  const rg = tokenGate(this._inQfRoom.get(room), now, QF_IN_ROOM_HZ, (PARTY_MAX - 1) * QF_BURST);
  this._inQfRoom.set(room, rg.bucket);
  if (!rg.pass) { this.stats.qfDropped = (this.stats.qfDropped ?? 0) + 1; return; }
  this._deliver('qf', () => this.onQf?.(f.acct, f.name, f.f));
}
