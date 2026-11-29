// @ts-check
import { BOARD_CACHE_MS, boardKeyOk, unseenCount, NOTE_ID_RE, NOTE_DAYS, noteReplySubject, GUILD_NOTES_LIVE_MAX } from './boardLaw.js';
import { accountRefusalText } from './accountClient.js';

export const NOTE_USAGE = 'Usage: /note remove <note id>, with the id a moderator sees on the note.';
export function parseNoteCommand(text) {
  const m = /^\/note(?:\s+([\s\S]*))?$/i.exec(String(text ?? '').trim());
  if (!m) return null;
  const [op, id, ...more] = (m[1] ?? '').trim().split(/\s+/).filter(Boolean);
  if (String(op ?? '').toLowerCase() !== 'remove' || !id || more.length || !NOTE_ID_RE.test(id)) return { error: NOTE_USAGE };
  return { op: 'remove', id };
}

export const NOTICE_SEEN_KEY = 'notice1.seen';
export const NOTICE_SEEN_MAX = 200;
export const NOTICE_TRIES = 3;
const RETRY = Object.freeze(['offline', 'server']);
export const NOTICE_RETRY_MS = Object.freeze([400, 1500]);
const SHUT = Object.freeze(['board-closed', 'no-session', 'auth']);

export const NOTE_LETTER_START = Object.freeze({
  party: 'I would like to join your party.',
  guild: 'I would like to join your guild.',
  duel: 'I accept your challenge. Where shall we meet?',
});
export const NOTE_LETTER_LOST = 'Your letters could not be opened. The note is still on the board.';

/**
 * @param {any} note
 * @param {{ duelHere?: boolean, mail?: string|null, letters?: boolean, signedOutText?: string }} o
 */
export function planNoteAnswer(note, { duelHere = false, mail = null, letters = false, signedOutText = '' } = {}) {
  if (!note || typeof note.from !== 'string') return { kind: 'refuse', text: 'That note is too faded to answer.' };
  if (note.button === 'duel' && duelHere) return { kind: 'duel' };
  if (!letters || mail == null || mail === 'guest') return { kind: 'refuse', text: accountRefusalText('mail-needs-account') };
  if (mail === 'signed-out') return { kind: 'refuse', text: signedOutText || accountRefusalText('no-session') };
  return { kind: 'letter', draft: { to: note.from, subject: noteReplySubject(note.subject), body: NOTE_LETTER_START[note.button] ?? '' } };
}

export const GUILD_BOARD_WORDS = Object.freeze({
  'notes-full': `You have ${GUILD_NOTES_LIVE_MAX} notes up on your guild's board already. Take one down first.`,
  'no-note': 'That note is no longer on your guild\'s board.',
});
const guildRefusal = (e) => GUILD_BOARD_WORDS[e] ?? accountRefusalText(e);

function withKnownBadges(lean, prev) {
  const known = new Map((prev?.notes ?? []).map((n) => [n.id, n]));
  return { ...lean, notes: (lean.notes ?? []).map((n) => { const k = known.get(n.id); return k ? { ...n, title: k.title ?? null, glyphs: k.glyphs ?? [] } : n; }) };
}

export function mintNoticeRid(rand = (b) => globalThis.crypto.getRandomValues(b)) {
  const b = new Uint8Array(15);
  rand(b);
  return `n${[...b].map((x) => (x % 36).toString(36)).join('')}`;
}

/** @param {{ door: ReturnType<typeof import('./accountClient.js').accountBoard>, storage?: { getItem: (k: string) => (string|null), setItem: (k: string, v: string) => void }|null, nowMs?: () => number, rid?: () => string, sleep?: (ms: number) => Promise<void>, }} deps */
export function createNoticeBook({ door, storage = null, nowMs = () => Date.now(), rid = () => mintNoticeRid(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const boards = new Map();
  let open = null;
  let _seen = null;
  const counts = new Map();

  const seenTable = () => {
    if (_seen) return _seen;
    _seen = {};
    try {
      const v = JSON.parse(storage?.getItem?.(NOTICE_SEEN_KEY) ?? 'null');
      if (v && typeof v === 'object' && !Array.isArray(v)) _seen = v;
    } catch { }
    return _seen;
  };
  const writeSeen = (t) => {
    const keep = Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, NOTICE_SEEN_MAX);
    _seen = Object.fromEntries(keep);
    try { storage?.setItem?.(NOTICE_SEEN_KEY, JSON.stringify(_seen)); } catch { }
  };

  async function ask(fn, { gone = [] } = {}) {
    let r = null, lost = false;
    for (let i = 0; i < NOTICE_TRIES; i++) {
      if (i > 0) await sleep(NOTICE_RETRY_MS[Math.min(i - 1, NOTICE_RETRY_MS.length - 1)]);
      try { r = await fn(); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok) return r;
      if (lost && gone.includes(r?.error)) return { ok: true, data: null, gone: true };
      if (!RETRY.includes(r?.error)) return r;
      lost = true;
    }
    return r;
  }

  function read(map, { force = false } = {}) {
    if (!boardKeyOk(map)) return Promise.resolve({ board: null, error: 'bad-board', stale: false });
    const e = boards.get(map) ?? { board: null, at: -Infinity, error: null, pending: null };
    boards.set(map, e);
    if (!force && !e.lean && nowMs() - e.at < BOARD_CACHE_MS) return Promise.resolve({ board: e.board, error: e.error, stale: !!(e.error && e.board) });
    // A forced read after a write waits out any read that set out before the write.
    if (e.pending) return force ? e.pending.then(() => read(map, { force: true })) : e.pending.then((v) => (e.lean && !v?.error ? read(map) : v));
    e.pending = (async () => {
      const r = await ask(() => door.read(map));
      e.pending = null;
      if (r?.ok) {
        open = true; e.board = r.data; e.lean = false; e.at = nowMs(); e.error = null;
        return { board: e.board, error: null, stale: false };
      }
      if (SHUT.includes(r?.error)) { open = false; e.board = null; }
      e.error = r?.error ?? 'server';
      e.at = nowMs();
      return { board: e.board, error: e.error, stale: !!e.board };
    })();
    return e.pending;
  }

  /**
   * @param {() => (number|null)} townMap
   * @returns {import('./heartbeat.js').HeartbeatPart}
   */
  function heartbeatPart(townMap) {
    /** @type {{ map: number, e: any, settle: (v: any) => void, at: number } | null} */
    let asking = null;
    const ready = (/** @type {number} */ t, /** @type {number} */ early) => {
      if (asking) return false;
      const map = townMap();
      if (!boardKeyOk(map)) return false;
      const e = boards.get(map);
      return !e?.pending && (!e || t - e.at >= BOARD_CACHE_MS - early);
    };
    return {
      due: (t) => ready(t, 0),
      soon: (t, early) => ready(t, early),
      every: BOARD_CACHE_MS,
      extra: () => ({ boardLean: true }),
      body: () => {
        const map = townMap();
        if (!boardKeyOk(map)) return undefined;
        const e = boards.get(map) ?? { board: null, at: -Infinity, error: null, pending: null };
        boards.set(map, e);
        /** @type {(v: any) => void} */
        let settle = () => {};
        e.pending = new Promise((r) => { settle = r; });
        asking = { map, e, settle, at: nowMs() };
        return map;
      },
      take: (r) => {
        const a = asking;
        asking = null;
        if (!a) return;
        const { e } = a;
        e.pending = null;
        if (r?.ok) {
          open = true; e.lean = r.data?.lean === true; e.board = e.lean ? withKnownBadges(r.data, e.board) : r.data; e.at = a.at; e.error = null;
          a.settle({ board: e.board, error: null, stale: false });
          return;
        }
        if (SHUT.includes(r?.error)) { open = false; e.board = null; }
        e.error = r?.error ?? 'server';
        e.at = a.at;
        a.settle({ board: e.board, error: e.error, stale: !!e.board });
      },
    };
  }

  const cached = (map) => boards.get(map)?.board ?? null;
  const forget = (map) => { const e = boards.get(map); if (e) e.at = -Infinity; };

  const seenAt = (map) => { const v = seenTable()[String(map)]; return Number.isFinite(v) ? v : null; };
  function markSeen(map) {
    const b = cached(map);
    if (!b) return;
    const newest = Math.max(0, ...[...(b.notices ?? []), ...(b.notes ?? [])].map((x) => (Number.isFinite(x.at) ? x.at : 0)));
    const t = seenTable();
    if ((t[String(map)] ?? -1) >= newest) return;
    t[String(map)] = newest;
    writeSeen(t);
  }
  const unseen = (map) => {
    const b = cached(map);
    if (!b) return 0;
    const seen = seenAt(map);
    const c = counts.get(map);
    if (c && c.board === b && c.seen === seen) return c.n;
    const n = unseenCount(b, seen);
    counts.set(map, { board: b, seen, n });
    return n;
  };

  async function write(map, fn, okText, opts) {
    const r = await ask(fn, opts);
    if (r?.ok) { forget(map); await read(map, { force: true }); return { ok: true, data: r.data, text: okText }; }
    return { ok: false, error: r?.error ?? 'server', text: accountRefusalText(r?.error) };
  }

  const kept = new Map();
  // A request id is saved with its words until the service answers, so a repeated pin never makes a second note.
  function once(key, words, send, okText, map, after = null) {
    const w = JSON.stringify(words);
    let k = kept.get(key);
    if (k?.promise) return k.promise;
    if (!k || k.words !== w) kept.set(key, k = { words: w, id: rid(), promise: null });
    const id = k.id;
    const entry = k;
    entry.promise = (async () => {
      const r = await ask(() => send(id));
      entry.promise = null;
      if (!RETRY.includes(r?.error) && kept.get(key) === entry) kept.delete(key);
      if (r?.ok) {
        if (after) await after(); else { forget(map); await read(map, { force: true }); }
        return { ok: true, data: r.data, text: okText };
      }
      return { ok: false, error: r?.error ?? 'server', text: after ? guildRefusal(r?.error) : accountRefusalText(r?.error) };
    })();
    return entry.promise;
  }

  const guildBoards = new Map();
  function readGuild(character, { force = false } = {}) {
    if (typeof character !== 'string' || !character) return Promise.resolve({ data: null, error: 'no-guild', stale: false });
    const e = guildBoards.get(character) ?? { data: null, at: -Infinity, error: null, pending: null };
    guildBoards.set(character, e);
    if (!force && nowMs() - e.at < BOARD_CACHE_MS) return Promise.resolve({ data: e.data, error: e.error, stale: !!(e.error && e.data) });
    if (e.pending) return force ? e.pending.then(() => readGuild(character, { force: true })) : e.pending;
    e.pending = (async () => {
      const r = await ask(() => door.guildRead(character));
      e.pending = null;
      e.at = nowMs();
      if (r?.ok) { e.data = r.data; e.error = null; return { data: e.data, error: null, stale: false }; }
      if (SHUT.includes(r?.error) || r?.error === 'no-guild') e.data = null;
      e.error = r?.error ?? 'server';
      return { data: e.data, error: e.error, stale: !!e.data };
    })();
    return e.pending;
  }
  const forgetGuild = (character) => { const e = guildBoards.get(character); if (e) e.at = -Infinity; };
  const guildDrafts = new Map();

  const drafts = new Map();
  const noticeDraft = { subject: '', body: '', days: 3 };

  return {
    read, cached, markSeen, seenAt, unseen, heartbeatPart,
    get open() { return open; },
    draft(map) {
      let d = drafts.get(map);
      if (!d) drafts.set(map, d = { subject: '', body: '', days: NOTE_DAYS[NOTE_DAYS.length - 1], button: '' });
      return d;
    },
    noticeDraft: () => noticeDraft,
    /**
     * @param {number} map
     * @param {{ subject: string, body: string, days: number, button?: string|null, character?: string|null }} note
     */
    pin: (map, note) => once(`pin:${map}`, note, (id) => door.pin({ map, ...note }, id), 'Your note is pinned up.', map),
    takeDown: (map, id) => write(map, () => door.takeDown(id), 'Your note is taken down.', { gone: ['no-note'] }),
    async modRemoveAnywhere(id) {
      const r = await ask(() => door.modRemove(id), { gone: ['no-note'] });
      for (const e of boards.values()) e.at = -Infinity;
      return r?.ok ? { ok: true, text: 'The note is removed.' } : { ok: false, error: r?.error ?? 'server', text: accountRefusalText(r?.error) };
    },
    report: (map, id) => write(map, () => door.report(id), 'Reported. You will not see that note again.'),
    modRemove: (map, id) => write(map, () => door.modRemove(id), 'The note is removed.', { gone: ['no-note'] }),
    modRestore: (map, id) => write(map, () => door.modRestore(id), 'The note is restored.'),
    notice: (map, n) => once('notice', n, (id) => door.notice(n, id), 'The notice is up on every board.', map),
    noticeRemove: (map, id) => write(map, () => door.noticeRemove(id), 'The notice is taken down.', { gone: ['no-notice'] }),
    readGuild,
    cachedGuild: (character) => guildBoards.get(character)?.data ?? null,
    guildDraft(character) {
      let d = guildDrafts.get(character);
      if (!d) guildDrafts.set(character, d = { subject: '', body: '', days: NOTE_DAYS[NOTE_DAYS.length - 1] });
      return d;
    },
    pinGuild: (character, note) => once(`gpin:${character}`, note, (id) => door.guildPin({ character, ...note }, id), 'Your note is up on the guild\'s board.', null,
      async () => { forgetGuild(character); await readGuild(character, { force: true }); }),
    async takeDownGuild(character, id) {
      const r = await ask(() => door.guildTakeDown(character, id), { gone: ['no-note'] });
      if (r?.ok) { forgetGuild(character); await readGuild(character, { force: true }); return { ok: true, text: 'The note is taken down.' }; }
      return { ok: false, error: r?.error ?? 'server', text: guildRefusal(r?.error) };
    },
    _entry: (map) => boards.get(map) ?? null,
  };
}
