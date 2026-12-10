// @ts-check
import { parseChatLine } from '../chatCommands.js';
import { isTalkGroup, TALK_TYPING_MS } from './talkLaw.js';

const REFRESH_MS = 1250;
const EXPIRE_MS = 3500;
const MAX_TYPERS = 128;
const CHANNELS = ['party', 'guild'];

export function groupDraft(draft, tab) {
  if (!draft.trim()) return null;
  const line = parseChatLine(draft);
  if (line.kind === 'channel') return isTalkGroup(line.tab) ? line.tab : null;
  return isTalkGroup(tab) && (line.kind === 'say' || line.kind === 'rp' || line.kind === 'me') ? tab : null;
}

/** @param {{shared: any, link: () => any, now: () => number}} o */
export function createGroupTyping({ shared, link, now }) {
  const groupOf = (ch) => ch === 'party' ? shared.social?.party?.id : shared.guildBook?.guild?.id;
  const byChannel = { party: new Map(), guild: new Map() };
  let draft = '', tab = null, channel = null, editAt = -Infinity, sentAt = -Infinity, sent = null;
  const shows = (ch, row, at) => row.on && row.until > at && row.group === groupOf(ch)
    && (!row.sub || !shared.chatLog?.hears || shared.chatLog.hears(row.sub));

  return {
    tick() {
      const at = now();
      const panel = shared.chatPanel;
      const next = String(panel?.input?.value ?? '');
      const active = shared.chatLog?.active ?? null;
      if (next !== draft || active !== tab) {
        const ch = groupDraft(next, active);
        if (next !== draft) editAt = at;
        else if (ch !== channel) editAt = -Infinity;
        draft = next;
        tab = active;
        channel = ch;
      }
      if (!panel?.isDraftOpen() || !channel || !groupOf(channel)) editAt = -Infinity;
      const desired = at - editAt < TALK_TYPING_MS ? channel : null;
      if (sent && sent !== desired) {
        link()?.sendChatTyping(sent, false);
        sent = null;
        sentAt = -Infinity;
      }
      if (desired && at - sentAt >= REFRESH_MS && link()?.sendChatTyping(desired, true)) {
        sent = desired;
        sentAt = at;
      }
      for (const channel of CHANNELS) {
        for (const [id, row] of byChannel[channel]) if (row.until <= at || row.group !== groupOf(channel)) byChannel[channel].delete(id);
      }
    },
    receive(frame) {
      if (!isTalkGroup(frame.ch) || frame.group !== groupOf(frame.ch)) return;
      const rows = byChannel[frame.ch];
      if ((rows.get(frame.id)?.at ?? -Infinity) >= frame.at) return;
      rows.delete(frame.id);
      rows.set(frame.id, { ...frame, until: now() + EXPIRE_MS });
      if (rows.size > MAX_TYPERS) rows.delete(rows.keys().next().value);
    },
    typingOf(id) {
      const at = now();
      return CHANNELS.some((ch) => { const row = byChannel[ch].get(id); return row && shows(ch, row, at); });
    },
    names(ch) {
      if (!isTalkGroup(ch)) return [];
      const at = now();
      return [...byChannel[ch].values()].filter((row) => shows(ch, row, at)).map((row) => row.name);
    },
  };
}
