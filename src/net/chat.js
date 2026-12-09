// @ts-check
import { CHAT_WORLD_ROOM, CHAT_TRADE_ROOM, CHAT_LFG_ROOM } from './wire.js';
import { validRoll, rollText } from './dice.js';
import { t } from '../ui/textManager.js';
import { REPORT_PICK_AGE_MS, REPORT_LINES_MAX } from './safety/safetyLaw.js';

/** @typedef {{ id: string, label: string, room: string|null, link: boolean, hint: string, hidden?: boolean, peekAll?: boolean }} ChatTabRow */
/** @type {ReadonlyArray<ChatTabRow>} */
export const CHAT_TABS = Object.freeze([
  Object.freeze({ id: 'world', label: 'World', room: CHAT_WORLD_ROOM, link: true, hint: 'Everyone online' }),
  Object.freeze({ id: 'region', label: 'Region', room: null, link: true, hint: 'Everyone in your region' }),
  Object.freeze({ id: 'lang', label: 'Lang', room: null, link: true, hint: 'Everyone in your language channel. /lang picks one.', hidden: true }),
  Object.freeze({ id: 'trade', label: 'Trade', room: null, link: true, get hint() { return t('net.chat.tradeHint', 'Everyone in the Trade channel: buying, selling, and swapping'); }, hidden: true }),
  Object.freeze({ id: 'lfg', label: 'LFG', room: null, link: true, get hint() { return t('net.chat.lfgHint', 'Everyone in the LFG channel: looking for a group or more players'); }, hidden: true }),
  Object.freeze({ id: 'party', label: 'Party', room: null, link: false, hint: 'Only your party', hidden: true, peekAll: true }),
  Object.freeze({ id: 'guild', label: 'Company', room: null, link: false, hint: 'Only your company', hidden: true, peekAll: true }),
  Object.freeze({ id: 'whisper', label: 'Whispers', room: null, link: false, hint: 'Private lines. Typing here answers the last person.', hidden: true, peekAll: true }),
  Object.freeze({ id: 'tavern', label: t('chat.tab.tavern', 'Tavern'), room: null, link: false, hidden: true,
    hint: t('chat.tavern.hint', 'Messages in this tab are also sent to Discord.') }),
  Object.freeze({ id: 'local', label: 'Local', room: null, link: false, hint: 'Players near enough to hear you. Speak in character here, and put out-of-character remarks in (( )).' }),
]);
export const copyText = () => t('net.chat.copy', 'Copy');
export const CHAT_REGION_HOLD_MS = 5000;
export function nextRegionRoom(hold, want, current, now, holdMs = CHAT_REGION_HOLD_MS) {
  if (!want || want === current) { hold.room = null; return null; }
  if (hold.room !== want) { hold.room = want; hold.since = now; }
  if (current && now - hold.since < holdMs) return null;
  hold.room = null;
  return want;
}
export const regionJoinedText = (place) => `Region channel: ${place}.`;
export const CHAN_OLD_RELAY_TEXT = 'This channel needs the server\'s next update.';
export const ROLL_OLD_RELAY_TEXT = 'Dice need the server\'s next update.';
export const EMOTE_OLD_RELAY_TEXT = 'Actions need the server\'s next update.';
export const LANG_OLD_RELAY_TEXT = 'Language channels need the server\'s next update.';
export const NO_LANG_TEXT = 'Choose a language channel: /lang de, /lang en ... (/lang lists them).';
export const langJoinedText = (name) => `Language channel: ${name}.`;
export const OPT_CHANNELS = Object.freeze({
  trade: Object.freeze({ name: 'Trade', pref: 'chatTrade', room: CHAT_TRADE_ROOM }),
  lfg: Object.freeze({ name: 'LFG', pref: 'chatLfg', room: CHAT_LFG_ROOM }),
});
const optArgs = (id) => ({ name: OPT_CHANNELS[id]?.name ?? id, id });
export const tradeChanOldText = () => t('net.chat.tradeOld', 'The Trade and LFG channels require the next server update.');
export const notJoinedText = (id) => t('net.chat.notJoined', 'You are not in the {name} channel. Use /join {id} to join.', optArgs(id));
export const optJoinedText = (id) => t('net.chat.joined', 'Joined the {name} channel. Use /leave {id} to leave.', optArgs(id));
export const optJoinedSayText = (id) => t('net.chat.joinedSay', 'Joined the {name} channel. Press Enter to chat, or use /leave {id} to leave.', optArgs(id));
export const optLeftText = (id) => t('net.chat.left', 'Left the {name} channel.', optArgs(id));
export const alreadyJoinedText = (id) => t('net.chat.already', 'You are already in the {name} channel. Use /leave {id} to leave.', optArgs(id));
export const optWaitText = (id) => t('net.chat.wait', 'The {name} channel is still opening. Try again in a moment.', optArgs(id));
export function mentions(text, name) {
  const n = String(name ?? '').trim();
  if (n.length < 2) return false;
  const esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}_])@${esc}(?![\\p{L}\\p{N}_])`, 'iu').test(String(text ?? ''));
}
export const GUILD_OLD_RELAY_TEXT = 'The company channel needs the server\'s next update.';
export const NO_GUILD_TEXT = 'You are not in a company.';
// Equal to NAME_RANGE in src/net/remotePlayers.js, the distance a peer's name is drawn at.
export const CHAT_SAY_RANGE = 60;
export const VOICE_RANGE = Object.freeze({ shout: CHAT_SAY_RANGE * 3, low: CHAT_SAY_RANGE / 4 });
export const VOICE_VOLS = Object.freeze(Object.keys(VOICE_RANGE));
export const sayRangeOf = (line) => VOICE_RANGE[line?.vol] ?? CHAT_SAY_RANGE;
export const voicedLine = (line) => (line?.vol === 'shout' ? { ...line, name: `${line.name} shouts` } : line?.vol === 'low' ? { ...line, name: `${line.name}, quietly` } : line);
export const isOocText = (text) => /^\(\(/.test(String(text ?? '').trim());
export const oocText = (text) => `((${String(text ?? '').trim()}))`;
export const isRpText = (text) => /^\*[\s\S]*[^*\s]\*$/.test(String(text ?? '').trim());
export const rpText = (text) => `*${String(text ?? '').replace(/\*/g, '').replace(/\s+/g, ' ').trim()}*`;
export function inEarshot(listener, speaker, range = CHAT_SAY_RANGE) {
  if (!listener || !speaker) return false;
  const dx = speaker[0] - listener[0], dz = speaker[2] - listener[2];
  return Number.isFinite(dx) && Number.isFinite(dz) && dx * dx + dz * dz <= range * range;
}
export function localLineHeard(line, near, here, range = CHAT_SAY_RANGE) {
  if (line?.mine) return true;
  const who = Array.isArray(near) ? near.find((p) => p?.id === line?.id) : null;
  return !!who && inEarshot(here, who.feet, range);
}
export function partyNoteTab(note, social, fallback) {
  const code = String(note?.code ?? '');
  if (!code.startsWith('party.') || !social?.party) return fallback;
  if (code === 'party.kicked' && note?.acct != null && note.acct === social.acct) return fallback;
  return 'party';
}
export const CHAT_KEEP = 200;
export const CHAT_FADE_MS = 20000;
export const CHAT_PEEK = 5;
export const CHAT_REJOIN_MS = 30000;

export function tagOf(id) {
  let h = 0x811c9dc5;
  for (const ch of String(id ?? '')) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return (h % (36 ** 4)).toString(36).padStart(4, '0');
}

export const CHAT_FIND_MAX = 32;
export const findQuery = (q) => String(q ?? '').trim().toLowerCase().slice(0, CHAT_FIND_MAX);
export function playerFound(name, id, query) {
  const q = findQuery(query);
  if (!q) return false;
  if (q.startsWith('#')) { const t = q.slice(1); return !!t && tagOf(id).startsWith(t); }
  return String(name ?? '').toLowerCase().includes(q);
}
export function lineFound(line, query) {
  const q = findQuery(query);
  if (!q || !line || line.system) return false;
  if (playerFound(line.name, line.id, q)) return true;
  return !q.startsWith('#') && String(line.text ?? '').toLowerCase().includes(q);
}
export function findLines(tabs, query) {
  const q = findQuery(query);
  if (!q) return [];
  const out = new Map();
  for (const tab of tabs ?? []) for (const line of tab?.messages ?? []) if (!out.has(line.seq) && lineFound(line, q)) out.set(line.seq, line);
  return [...out.values()].sort((a, b) => a.seq - b.seq);
}

// A tab is shown when the game wants it (`want`: a party, a joined channel) and the player has not closed it (`closed`).
const tabOf = (t) => ({ id: t.id, label: t.label, room: t.room, link: t.link !== false, hint: t.hint ?? '', place: null, messages: [], unread: 0, pings: 0, want: t.hidden !== true, closed: false, shown: t.hidden !== true, peekAll: t.peekAll === true, readOnly: t.readOnly === true });

export class ChatLog {
  constructor({ tabs = CHAT_TABS, keep = CHAT_KEEP, now = () => Date.now() } = {}) {
    this.tabs = tabs.map(tabOf);
    this.self = '';
    this.pingSeq = 0;
    this.heardSeq = 0;
    this.hears = null;
    this.active = this.tabs.find((t) => t.shown)?.id ?? null;
    this.open = false;
    this.version = 0;
    this.removed = 0;
    this._keep = Math.max(1, keep | 0);
    this._now = now;
    this._seq = 0;
  }

  tab(id) { return this.tabs.find((t) => t.id === id) ?? null; }

  setRoom(id, room, place = null) {
    const tab = this.tab(id);
    if (!tab) return false;
    if (tab.room === room && tab.place === place) return false;
    tab.room = room; tab.place = place;
    this.version++;
    return true;
  }

  push(tabId, fields = {}, { quiet = false } = {}) {
    const tab = this.tab(tabId);
    if (!fields.mine && typeof fields.sub === 'string' && fields.sub && this.hears && !this.hears(fields.sub)) return null;
    const line = tab ? this._line(fields, tab.id) : null;
    if (!line) return null;
    this._keepOn(tab, line);
    if (!quiet && !(this.open && tab.id === this.active)) tab.unread++;
    if (!quiet && !line.mine && !line.system) this.heardSeq = line.seq;
    if (!line.mine && !line.system && mentions(line.text, this.self)) {
      Object.assign(line, { ping: true });
      this.pingSeq = line.seq;
      if (!(this.open && tab.id === this.active)) tab.pings++;
    }
    this.version++;
    return line;
  }

  pushAll(fields = {}) {
    const line = this._line({ ...fields, system: true }, null);
    if (!line) return null;
    for (const tab of this.tabs) this._keepOn(tab, line);
    const active = this.tab(this.active);
    if (active && !this.open) active.unread++;
    this.version++;
    return line;
  }

  _line({ id = '', name = '', text = '', at = null, mine = false, system = false, red = false, dm = false, roll = null, me = false, sub = null, sg = null, raw = null, copy = null, item = null, items = null } = {}, tabId) {
    const rolled = roll && validRoll(roll) ? { n: roll.n, m: roll.m, k: roll.k, dice: [...roll.dice], total: roll.total } : null;
    if (roll && !rolled) return null;
    if (rolled) text = rollText(rolled);
    if (typeof text !== 'string' || !text) return null;
    const now = this._now();
    const sys = !!system || !!red || !!dm;
    const kind = rolled ? 'roll' : sys ? '' : me === true ? 'me' : isOocText(text) ? 'ooc' : isRpText(text) ? 'rp' : '';
    const stamp = typeof sg === 'string' && sg ? { sg, ...(typeof raw === 'string' && raw && raw !== text ? { raw } : {}) } : {};
    const said = !sys && typeof sub === 'string' && sub ? { sub, ...stamp } : {};
    const copied = sys && typeof copy === 'string' && copy ? { copy } : {};
    const list = !sys && Array.isArray(items) && items.length ? items.filter((it) => it && typeof it === 'object' && !Array.isArray(it))
      : (!sys && item && typeof item === 'object' && !Array.isArray(item) ? [item] : null);
    const linked = list?.length ? { items: list, item: list[0] } : {};
    return { seq: ++this._seq, id: String(id), name: String(name), text, at: Number.isFinite(at) ? at : now, t: now, mine: !!mine, system: sys, red: !!red, ...(dm ? { dm: true } : {}), kind, tab: tabId, ...(rolled ? { roll: rolled } : {}), ...said, ...copied, ...linked };
  }

  forgetSpeaker(sub) {
    if (typeof sub !== 'string' || !sub) return 0;
    let gone = 0;
    for (const tab of this.tabs) {
      const kept = tab.messages.filter((l) => l.sub !== sub || l.mine);
      gone += tab.messages.length - kept.length;
      tab.messages = kept;
    }
    if (gone) { this.version++; this.removed++; }
    return gone;
  }

  reportLines(sub, { seq = null, max = REPORT_LINES_MAX, before = 3 } = {}) {
    const picked = new Map();
    const now = this._now();
    const fresh = (/** @type {any} */ l) => !(now - l.t > REPORT_PICK_AGE_MS);
    for (const tab of this.tabs) {
      const lines = tab.messages;
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (l.sub !== sub || !l.sg || (seq !== null && l.seq !== seq) || !fresh(l)) continue;
        for (let j = Math.max(0, i - before); j <= i; j++) if (lines[j].sg && lines[j].sub && fresh(lines[j])) picked.set(lines[j].seq, lines[j]);
      }
    }
    const out = [...picked.values()].sort((a, b) => a.seq - b.seq);
    const own = out.filter((l) => l.sub === sub);
    const keep = new Set(own.slice(-max).map((l) => l.seq));
    for (const l of out.slice().reverse()) { if (keep.size >= max) break; keep.add(l.seq); }
    return out.filter((l) => keep.has(l.seq)).map((l) => ({ tab: l.tab, sub: l.sub, name: l.name, at: l.at, text: l.raw ?? l.text, sg: l.sg }));
  }

  _keepOn(tab, line) {
    tab.messages.push(line);
    if (tab.messages.length > this._keep) tab.messages.splice(0, tab.messages.length - this._keep);
  }

  addTab(row) {
    if (this.tab(row.id)) return false;
    this.tabs.push(tabOf(row));
    this.version++;
    return true;
  }

  /** The game's word on a tab: wanted (a party, a joined channel) or not. */
  setShown(id, shown) {
    const tab = this.tab(id);
    if (!tab) return false;
    tab.want = !!shown;
    return this._showIt(tab);
  }

  /** The player's word on a tab: closed or open again. The last tab shown cannot be closed. */
  setClosed(id, closed) {
    const tab = this.tab(id);
    if (!tab) return false;
    closed = !!closed;
    if (closed && tab.shown && this.tabs.filter((t) => t.shown).length <= 1) return false;
    if (tab.closed === closed) return false;
    tab.closed = closed;
    if (!this._showIt(tab)) this.version++;
    return true;
  }

  _showIt(tab) {
    const shown = tab.want && !tab.closed;
    if (tab.shown === shown) return false;
    tab.shown = shown;
    const id = tab.id;
    if (!shown) {
      tab.unread = 0; tab.pings = 0;
      if (this.active === id) {
        this.active = this.tabs.find((t) => t.shown)?.id ?? null;
        if (this.open && this.active) this.markRead(this.active);
      }
    } else if (!this.active) this.active = id;
    this.version++;
    return true;
  }

  select(id) {
    if (!this.tab(id)?.shown || id === this.active) return false;
    this.active = id;
    if (this.open) this.markRead(id);
    this.version++;
    return true;
  }

  setOpen(open) {
    open = !!open;
    if (open === this.open) return;
    this.open = open;
    if (open) this.markRead(this.active);
    this.version++;
  }

  markRead(id) {
    const tab = this.tab(id);
    if (tab && (tab.unread || tab.pings)) { tab.unread = 0; tab.pings = 0; this.version++; }
  }

  unreadTotal() { return this.tabs.reduce((n, t) => n + (t.shown ? t.unread : 0), 0); }
  pingTotal() { return this.tabs.reduce((n, t) => n + (t.shown ? t.pings : 0), 0); }

  recent(count = this._keep) {
    const tab = this.tab(this.active);
    return tab ? tab.messages.slice(-count) : [];
  }

  peek({ count = CHAT_PEEK, fade = CHAT_FADE_MS } = {}) {
    const now = this._now();
    const out = [];
    const heard = new Set();
    for (const tab of this.tabs) {
      if (!tab.shown) continue;
      if (tab.id !== this.active && !tab.peekAll) { for (let i = Math.max(0, tab.messages.length - count); i < tab.messages.length; i++) if (tab.messages[i].ping) heard.add(tab.messages[i]); continue; }
      for (let i = Math.max(0, tab.messages.length - count); i < tab.messages.length; i++) heard.add(tab.messages[i]);
    }
    const lines = [...heard].sort((a, b) => a.seq - b.seq);
    for (const line of lines.slice(-count)) {
      const age = now - line.t;
      if (age >= fade) continue;
      const hold = fade * 0.75;
      const alpha = age < hold ? 1 : Math.max(0, 1 - (age - hold) / (fade - hold));
      out.push({ line, alpha });
    }
    return out;
  }
}
