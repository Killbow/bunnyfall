// @ts-check
// The chat frame: a staff nudge or a chat line.
// OnlineSession._frame calls each through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { STAMP_RE } from '../safety/chatStamp.js';
import { CHAT_MAX, sanitizeName, sanitizeChat, subOf, CHAT_LINE_CHANNELS, isSocialRoom } from '../wire.js';
import { isTalkGroup, talkChatOf, talkOn } from '../talk/talkLaw.js';

export function chatTypingFrame(m, room) {
  if (!talkOn() || !isSocialRoom(room) || !isTalkGroup(m.ch) || typeof m.on !== 'boolean') return;
  const id = subOf({ sub: m.id }), group = subOf({ sub: m.group });
  if (!id || id === this.id || !group || !Number.isSafeInteger(m.at) || m.at <= 0) return;
  this.onChatTyping?.({ id, group, ch: m.ch, on: m.on, at: m.at, name: sanitizeName(m.name), sub: subOf(m) });
}

export function chatFrame(m, room, now) {
  if (m.ch === 'staff') {
    // STAFF-PANEL5-FREEZE (net/staffChat.js): A STAFF THREAD'S NUDGE - a line's id (`sl`) the account service stored, never
    // its words; the hub's alone, on the relay's word's own bucket. Heard, this hub routes the staff channel (`staffOk`).
    if (!isSocialRoom(room) || !Number.isSafeInteger(m.sl) || m.sl <= 0 || !this._lawIn(room, now)) return;
    this.staffOk = true;
    const sl = m.sl;
    this._deliver('chat', () => this.onStaffNudge?.({ sl }));
  } else {
    // CHAT1: checked by the relay's own law (B7) - the id's shape, the name's, the line's; `mine` is the sender's own line back
    const text = typeof m.text === 'string' ? sanitizeChat(m.text) : '';
    if (typeof m.id !== 'string' || !text) return;
    // CHAT-G: ...and COUNTED, which for a year nothing did. The relay a
    // client talks to is the player's choice (`?server=`, the menu's
    // Relay field), so "the relay already gated this" is a sentence
    // about an honest relay only - and net/chat.js keeps CHAT_KEEP
    // lines, so an ungated stream is a player's history deleted. The
    // rate is the relay's OWN per-room spend, so an honest room at full
    // tilt passes whole and the first frame refused is one no honest
    // relay would have sent.
    const ch = CHAT_LINE_CHANNELS.includes(m.ch) ? m.ch : null;
    if (!this._lineIn(room, ch, now)) return;
    // ACC1d: the line carries the relay's verdict on the NAME beside it,
    // because a chat log is where a name is read and an impersonation
    // is worth doing. A hard boolean for the same reason `_peer` keeps
    // one: never a "maybe".
    // CHAT-CHAN: `ch` is the channel the relay says the line was said in (a party's, on the hub link) - a word the
    // relay composed from its own routing, one of the wire's own, or none
    // EMOTE1: `me` - the relay says the line is an ACTION, and only `true` is one
    // SAFE2: and `sg`, the relay's stamp on the line - carried, never read here: a report hands it to the account service
    // AUDIT SAFE CLIENT-6 (2026-10-17): and on a stamped line, `raw` - the words EXACTLY as the relay signed them. They are
    // sanitizeChat's already (the relay runs it, wire.js parseClient), and it is not idempotent: "n fuck-i-g" is signed
    // "n ****-i-g" and a second pass here reads "* ****-*-*", so the report carried words the stamp never covered and
    // the service refused it whole (report-unwitnessed). The log draws `text`; a report carries `raw` (net/chat.js) - never
    // longer than a line the relay could have signed (CHAT_MAX: the relay is the player's choice, and the log keeps it)
    // CHAT-POST: `items` (or legacy `item`) - the panel projects through validLootItem before a card
    const list = Array.isArray(m.items) && m.items.length ? m.items : (m.item && typeof m.item === 'object' && !Array.isArray(m.item) ? [m.item] : null);
    const linked = list ? { items: list, item: list[0] } : {};
    this._deliver('chat', () => this.onChat?.({ id: m.id, name: sanitizeName(m.name), text, at: Number.isFinite(m.at) ? m.at : now, mine: m.id === this.id, sub: subOf(m), ch, ...(ch === 'whisper' && typeof m.to === 'string' ? { to: sanitizeName(m.to) } : {}), ...(ch === 'whisper' && (m.miss === 'none' || m.miss === 'many') ? { miss: m.miss } : {}), ...(m.vol === 'shout' || m.vol === 'low' ? { vol: m.vol } : {}), ...(m.me === true ? { me: true } : {}), ...talkChatOf(m, ch), ...linked, ...(typeof m.sg === 'string' && STAMP_RE.test(m.sg) ? { sg: m.sg, ...(m.text.length <= CHAT_MAX ? { raw: m.text } : {}) } : {}) }));
  }
}
