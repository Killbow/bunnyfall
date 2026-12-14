// @ts-check
// BUNNYFALL (RP suite, "Who you are"): the game's half of RP profiles. It keeps this character's RP status (worn on the
// pose as `rs`, kept on the account service), answers /status and /story, gives the chat menu its rows, the profile
// window its Story tab, the overhead names their status line and the Online drawer its Looking for RP mark.
// Installed once by src/net/onlineSessionWorld.js with the online world's `shared`; every piece reads it lazily.
import { playerEntity } from '../characters/playerEntity.js';
import { appStorage } from '../platform/appStorage.js';
import { contentOn } from '../mods/contentOff.js';
import { accountRp, rpRefusalText } from '../net/rpProfileClient.js';
import {
  RP_STATUSES, RP_LFRP, rpStatusPose, rpStatusOfWord, rpStatusName, rpStatusKept, rpStatusCode, rpNameOf,
} from '../net/rpProfileLaw.js';
import { t } from '../ui/textManager.js';
import { profileView, setProfileStoryTab } from '../ui/profileWindow.js';
import { rpStoryNode, rpStatusLabel } from '../ui/rpStoryView.js';
import { createRpEditor } from '../ui/rpProfileEditor.js';
import { setRpRoster, bumpRpRoster } from './rpRoster.js';

export const RP_STORY_FRESH_MS = 60_000;
export const RP_LOOKING_FRESH_MS = 60_000;
export const RP_HIDDEN_KEY = 'bunnyfall.rp.hidden';
export const RP_HIDDEN_MAX = 200;

/** @type {any} */
let S = null;
/** @type {ReturnType<typeof accountRp>|null} */
let api = null;
let status = 0;
/** @type {ReturnType<typeof createRpEditor>|null} */
let editor = null;
/** Stories asked for, by `account|name`. @type {Map<string, any>} */
const stories = new Map();
/** Story windows opened for players not standing here: their key to who they are. @type {Map<string, { sub: string, name: string, badge: any }>} */
const far = new Map();
let looking = { at: -Infinity, asking: false, both: new Set(), names: new Set() };

const on = () => contentOn('rpProfile') && !!api;
const myChar = () => { const id = S?.realmSession?.id; return typeof id === 'string' ? id : null; };
const myName = () => (typeof playerEntity?.name === 'string' ? playerEntity.name : '');
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const keyOf = (/** @type {string} */ sub, /** @type {string} */ name) => `${sub}|${String(name).toLowerCase()}`;

const hiddenSet = () => {
  try { const v = JSON.parse(appStorage()?.getItem?.(RP_HIDDEN_KEY) ?? '[]'); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); } catch { return new Set(); }
};
const setHidden = (/** @type {string} */ id, /** @type {boolean} */ hide) => {
  const s = hiddenSet();
  if (hide) s.add(id); else s.delete(id);
  try { appStorage()?.setItem?.(RP_HIDDEN_KEY, JSON.stringify([...s].slice(-RP_HIDDEN_MAX))); } catch { /* kept for this sitting only */ }
};

/** The pose's field: this character's RP status (src/net/onlineWorld.js spreads it into the pose). */
export const rpPoseField = () => (on() ? rpStatusPose(status) : {});
export const rpStatusNow = () => status;

/** The overhead label's status, from the peer's pose (src/net/onlineWorld.js, the names' mask). @param {any} p */
export function rpNameTag(p) {
  if (!p?.id || !on()) return p;
  const rs = rpStatusCode(S?.online?.peers?.get?.(p.id)?.pose?.rs);
  return rs ? { ...p, rp: rs } : p;
}

async function setStatus(/** @type {number} */ code, /** @type {((line: string) => void)|null} */ say = null) {
  status = rpStatusCode(code);
  bumpRpRoster();
  say?.(status ? t('rp.status.set', 'Your RP status: {status}. Players near you see it under your name.', { status: rpStatusLabel(status) }) : t('rp.status.cleared', 'Your RP status is cleared.'));
  S?.chatSafety?.reachCheck?.();   // RP2: requests held while Busy or AFK are named once the status ends
  const c = myChar();
  if (!api || !c) return;
  const r = await api.status(c, myName(), rpStatusName(status));
  if (!r.ok) say?.(rpRefusalText(r.error));
  else if (status === RP_LFRP || looking.both.size) looking.at = -Infinity;
}

const repaint = () => { try { S?.profileWin?.repaint?.(); } catch { /* the window may be gone */ } };

async function fetchStory(/** @type {string} */ key, /** @type {string} */ sub, /** @type {string} */ name) {
  const was = stories.get(key);
  const entry = { phase: 'asking', at: now(), data: null, said: null, bad: false, form: false, reporting: false, ...(was?.data ? { phase: 'ready', data: was.data } : {}) };
  stories.set(key, entry);
  const r = api ? await api.readByName(sub, name, myChar()) : { ok: false, error: 'rp-off' };
  if (r.ok) { entry.phase = 'ready'; entry.data = r.data; }
  else if (r.error === 'rp-none') { entry.phase = 'none'; entry.data = null; }
  else { entry.phase = 'error'; entry.said = rpRefusalText(r.error); }
  repaint();
}

/** Who a profile window's key is: a peer standing here, or a story window opened from the roster. @param {string} key */
function whoOf(key) {
  const f = far.get(key);
  if (f) return f;
  const p = S?.online?.peers?.get?.(key);
  return p ? { sub: typeof p.sub === 'string' ? p.sub : null, name: String(p.name ?? '') } : null;
}

/** The profile window's Story tab (src/ui/profileWindow.js setProfileStoryTab). @param {string} peerKey @param {Document} doc */
function storyTab(peerKey, doc) {
  if (!on()) return null;
  const who = whoOf(peerKey);
  if (!who) return null;
  if (!who.sub || !rpNameOf(who.name)) return rpStoryNode(doc, { phase: 'error', said: t('rp.story.noAccount', 'Their story cannot be read: they play without an account.') });
  const key = keyOf(who.sub, who.name);
  let entry = stories.get(key);
  if (!entry || (entry.phase !== 'asking' && now() - entry.at > RP_STORY_FRESH_MS && !entry.form && !entry.reporting)) { void fetchStory(key, who.sub, who.name); entry = stories.get(key); }
  const d = entry?.data;
  const say = (/** @type {string} */ text, bad = false) => { entry.said = text; entry.bad = bad; repaint(); };
  const view = { ...entry, hidden: !!d?.character && hiddenSet().has(d.character) };
  return rpStoryNode(doc, view, {
    canRelate: !!(d?.character && !d.mine && myChar() && api?.linked()),
    form: (v) => { entry.form = v; entry.said = null; repaint(); },
    reportForm: (v) => { entry.reporting = v; entry.said = null; repaint(); },
    hide: (v) => { if (d?.character) setHidden(d.character, v); repaint(); },
    relate: async (v) => {
      const c = myChar();
      if (!api || !c || !d?.character) return;
      const r = await api.relate(c, d.character, v);
      if (!r.ok) { say(rpRefusalText(r.error), true); return; }
      entry.form = false;
      await fetchStory(key, who.sub, who.name);
      const e = stories.get(key); if (e) { e.said = t('rp.story.related', 'Saved to your relationships.'); repaint(); }
    },
    unrelate: async () => {
      const c = myChar();
      if (!api || !c || !d?.character) return;
      const r = await api.unrelate(c, d.character);
      if (!r.ok) { say(rpRefusalText(r.error), true); return; }
      entry.form = false;
      await fetchStory(key, who.sub, who.name);
    },
    ...(d && !d.mine ? {
      report: async (why) => {
        if (!api || !d?.character) return;
        const r = await api.report(d.character, why);
        if (!r.ok) { say(rpRefusalText(r.error), true); return; }
        entry.reporting = false;
        say(t('rp.story.reported', 'Report sent. A moderator will read it.'));
      },
    } : {}),
  });
}

/** Opens a player's story (the profile window, Story tab). Standing here: their full profile on the Story tab; else the
 * story alone under their name. @param {string} id @param {{ sub?: string|null, name?: string, badge?: any }} who */
function openStory(id, who = {}) {
  const win = S?.profileWin;
  if (!win) return false;
  const p = S?.online?.peers?.get?.(id);
  if (p) {
    const view = profileView({ name: p.name, peer: p, look: p.look ?? null, state: 'silent' });
    return win.show(id, { ...view, note: null, storyOnly: true }, { tab: 'story' });
  }
  if (!who.sub || !who.name) return false;
  const key = `rp:${keyOf(who.sub, who.name)}`;
  far.set(key, { sub: who.sub, name: who.name, badge: who.badge ?? null });
  if (far.size > 32) far.delete(far.keys().next().value);
  const view = profileView({ name: who.name, peer: who.badge ?? null, state: 'silent' });
  return win.show(key, { ...view, note: null, storyOnly: true }, { tab: 'story' });
}

/** A roster row's player: their account and badge, from the chat session's own lists. @param {string} id */
function rosterWho(id) {
  const src = S?.chatRosterOf?.(S?.chatLog?.active) ?? null;
  const e = src?.peers?.get?.(id) ?? src?.hubOnline?.get?.(id) ?? src?.guildOnline?.get?.(id) ?? S?.online?.peers?.get?.(id) ?? null;
  return e ? { sub: typeof e.sub === 'string' ? e.sub : null, name: String(e.name ?? ''), badge: e } : null;
}

function openEditor() {
  if (!on()) return false;
  if (!myChar()) return false;
  if (!editor) {
    editor = createRpEditor({
      name: () => myName(),
      status: () => status,
      setStatus: (c) => { void setStatus(c, null); },
      load: async () => {
        const c = myChar();
        if (!api || !c) return { ok: false, text: rpRefusalText('rp-character') };
        const r = await api.readById(c);
        if (r.ok) return { ok: true, data: r.data };
        if (r.error === 'rp-none') return { ok: true, data: { profile: {}, relations: [] } };
        return { ok: false, text: rpRefusalText(r.error) };
      },
      save: async (profile) => {
        const c = myChar();
        if (!api || !c) return { ok: false, text: rpRefusalText('rp-character') };
        const r = await api.save(c, myName(), profile);
        return r.ok ? { ok: true } : { ok: false, text: rpRefusalText(r.error) };
      },
      relate: async (other, v) => { const c = myChar(); const r = api && c ? await api.relate(c, other, v) : { ok: false, error: 'rp-character' }; return r.ok ? { ok: true } : { ok: false, text: rpRefusalText(r.error) }; },
      unrelate: async (other) => { const c = myChar(); const r = api && c ? await api.unrelate(c, other) : { ok: false, error: 'rp-character' }; return r.ok ? { ok: true } : { ok: false, text: rpRefusalText(r.error) }; },
      onOpen: () => S?.surfaceOpen?.('rp-story'),
      onClose: () => S?.surfaceClose?.('rp-story'),
    });
  }
  return editor.show();
}

const STATUS_USAGE = () => t('rp.status.usage', 'Usage: /status ic, ooc, looking, busy, afk or off. Players near you see it under your name.');
const STORY_USAGE = () => t('rp.story.usage', '/story opens your character\'s story to write; /story <name> reads another player\'s.');

/** /status and /story (src/net/onlineSessionWorld.js onSend). True when the line was one of them.
 * @param {string} text @param {(line: string) => void} say */
export function rpCommand(text, say) {
  const m = /^\/(status|story)(?:\s+([\s\S]*))?$/i.exec(String(text ?? '').trim());
  if (!m) return false;
  if (!on()) { say(rpRefusalText('rp-off')); return true; }
  const arg = (m[2] ?? '').trim();
  if (m[1].toLowerCase() === 'status') {
    if (!arg) { say(t('rp.status.now', 'Your RP status: {status}.', { status: rpStatusLabel(status) })); say(STATUS_USAGE()); return true; }
    const code = rpStatusOfWord(arg);
    if (code == null) { say(STATUS_USAGE()); return true; }
    void setStatus(code, say);
    return true;
  }
  if (!arg) { if (!openEditor()) say(rpRefusalText('rp-character')); return true; }
  const staff = /^(reports|clear|close)(?:\s+(.+))?$/i.exec(arg);
  if (staff) { void staffOp(staff[1].toLowerCase(), (staff[2] ?? '').trim(), say); return true; }
  const want = arg.toLowerCase();
  for (const [id, p] of S?.online?.peers ?? []) if (String(p?.name ?? '').toLowerCase() === want) { if (!openStory(id)) say(STORY_USAGE()); return true; }
  const src = S?.chatRosterOf?.(S?.chatLog?.active) ?? null;
  for (const list of [src?.peers, src?.hubOnline, src?.guildOnline]) {
    for (const [, e] of list ?? []) {
      if (String(e?.name ?? '').toLowerCase() !== want || typeof e?.sub !== 'string') continue;
      if (!openStory(String(e.id ?? ''), { sub: e.sub, name: String(e.name), badge: e })) say(STORY_USAGE());
      return true;
    }
  }
  say(t('rp.story.notOnline', 'No one online is called {name}.', { name: arg }));
  return true;
}

async function staffOp(/** @type {string} */ op, /** @type {string} */ arg, /** @type {(line: string) => void} */ say) {
  if (!api) return;
  if (op === 'reports') {
    const r = await api.staff({ op: 'list' });
    if (!r.ok) { say(rpRefusalText(r.error)); return; }
    const list = Array.isArray(r.data?.reports) ? r.data.reports : [];
    if (!list.length) { say(t('rp.staff.none', 'No open reports on RP stories.')); return; }
    for (const x of list.slice(0, 20)) say(t('rp.staff.line', '#{id} {name}: {why}', { id: x.id, name: x.name, why: x.why || '-' }));
    say(t('rp.staff.hint', '/story clear <name> removes a story\'s words; /story close <number> closes a report.'));
    return;
  }
  if (op === 'close') {
    const id = Number(arg.replace(/^#/, ''));
    const r = await api.staff({ op: 'close', id: Number.isSafeInteger(id) ? id : -1 });
    say(r.ok ? t('rp.staff.closed', 'Report closed.') : rpRefusalText(r.error));
    return;
  }
  if (!arg) { say(rpRefusalText('rp-op')); return; }
  const r = await api.staff({ op: 'clear', name: arg });
  say(r.ok ? t('rp.staff.cleared', 'The story of {name} is cleared, and its reports closed.', { name: arg }) : rpRefusalText(r.error));
}

/** The chat menu's rows for a roster name (src/net/onlineSessionWorld.js rowActions). Rows for yourself are marked
 * `self`, the only rows your own name opens. @param {string} peerId @param {any} [row] */
export function rpRowActions(peerId, row = null) {
  if (!on()) return [];
  if (row?.me) {
    if (!myChar()) return [];
    return [
      { self: true, label: t('rp.menu.editStory', 'Write my story'), run: () => { openEditor(); } },
      { self: true, label: t('rp.menu.status', 'RP status: {status}', { status: rpStatusLabel(status) }),
        menu: RP_STATUSES.map((_, i) => ({ label: rpStatusLabel(i), ...(i === status ? { enabled: false, why: t('rp.menu.statusNow', 'Now') } : {}), run: () => { void setStatus(i, null); } })) },
    ];
  }
  const who = rosterWho(peerId);
  if (!who?.sub) return [];
  return [{ label: t('rp.menu.readStory', 'Read their story'), run: () => { openStory(peerId, who); } }];
}

/** The Online drawer's mark (src/rp/rpRoster.js): Looking for RP from a peer's pose, my own status, or the list. */
function rosterMark(/** @type {any} */ src, /** @type {any} */ row) {
  if (!on() || !row) return 0;
  if (row.me) return status;
  const rs = rpStatusCode(S?.online?.peers?.get?.(row.id)?.pose?.rs);
  if (rs) return rs;
  const e = src?.peers?.get?.(row.id) ?? src?.hubOnline?.get?.(row.id) ?? null;
  const name = String(row.name ?? '').toLowerCase();
  if (typeof e?.sub === 'string') return looking.both.has(`${e.sub}|${name}`) ? RP_LFRP : 0;
  return looking.names.has(name) ? RP_LFRP : 0;
}

function lookAgain() {
  if (!on() || looking.asking || now() - looking.at < RP_LOOKING_FRESH_MS) return;
  looking.asking = true;
  looking.at = now();
  void api?.looking().then((r) => {
    looking.asking = false;
    if (!r.ok) return;
    const l = Array.isArray(r.data?.l) ? r.data.l : [];
    looking = { at: looking.at, asking: false, both: new Set(l.map((x) => `${x.a}|${String(x.n).toLowerCase()}`)), names: new Set(l.map((x) => String(x.n).toLowerCase())) };
    bumpRpRoster();
  }, () => { looking.asking = false; });
}

/** Once, when the online session starts. @param {any} shared */
export function installRpProfile(shared) {
  S = shared;
  if (!contentOn('rpProfile') || api) return;
  api = accountRp({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  setProfileStoryTab(storyTab);
  setRpRoster(rosterMark, lookAgain);
  // The status this character wore last time, Busy and Away excepted; and the name readers ask by, kept current.
  const c = myChar();
  if (!c) return;
  void api.readById(c).then((r) => {
    if (!r.ok) return;
    const kept = rpStatusKept(r.data?.status);
    if (kept && !status) { status = kept; bumpRpRoster(); }
    if (r.data?.status !== kept || (r.data?.name && r.data.name !== myName())) void api?.status(c, myName(), rpStatusName(status));
  }, () => {});
}
