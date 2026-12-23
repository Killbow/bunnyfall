// @ts-check
// The adventure diary's rules: which moments are written, how an entry is kept, how repeats fold into one entry.
// Pure: no DOM, no clock, no game state. The host (diaryHost.js) feeds it facts; the words are in diaryWords.js.
// Card: tools/codex/cards/adventure-diary.md.

/** The kinds of entry, in the order the Chronicle lists them. */
export const DIARY_KINDS = Object.freeze(['fight', 'first', 'death', 'quest', 'growth', 'travel', 'people']);

/** Entries kept per character; the oldest go first. */
export const DIARY_MAX = 400;
/** A notable kill in the same place within this many game minutes of the last one folds into it. */
export const FOLD_MINUTES = 120;
/** Health left (share of the most) at or under which a won fight is a close call. */
export const CLOSE_CALL_SHARE = 0.15;
/** A foe this many levels over the player, and this many times the player's level, is far stronger. */
export const STRONGER_GAP = 6;
export const STRONGER_RATIO = 1.5;
/** One people entry for the same person and the same kind a game day. */
export const PEOPLE_GAP_MINUTES = 1440;

const TEXT_MAX = 80;
const KEY_MAX = 40;
const FIRSTS_MAX = 600;
const VISITED_MAX = 4000;

const cleanText = (/** @type {unknown} */ v, max = TEXT_MAX) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
const int = (/** @type {unknown} */ v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.trunc(/** @type {number} */ (v)))) : null);

/**
 * Why a kill is worth writing down, or null.
 * @param {{ boss?: boolean, named?: boolean, elite?: boolean, champion?: boolean, foeLevel?: number|null }} foe
 * @param {{ level?: number|null, share?: number|null }} me  `share`: the least health the player had in the fight, of the most
 * @returns {'boss'|'close'|'stronger'|'elite'|null}
 */
export function killReason(foe, me) {
  if (foe?.boss || foe?.named) return 'boss';
  const share = Number(me?.share);
  if (Number.isFinite(share) && share > 0 && share <= CLOSE_CALL_SHARE) return 'close';
  const fl = Number(foe?.foeLevel), pl = Number(me?.level);
  if (Number.isFinite(fl) && Number.isFinite(pl) && pl >= 1 && fl - pl >= STRONGER_GAP && fl >= pl * STRONGER_RATIO) return 'stronger';
  if (foe?.elite || foe?.champion) return 'elite';
  return null;
}

/** Bosses and close calls always get an entry of their own; other notable kills may fold. */
export const foldable = (/** @type {string} */ reason) => reason === 'elite' || reason === 'stronger';

/**
 * The entry a new foldable kill folds into: the newest entry, if it is a foldable fight in the same place not long ago.
 * @param {any[]} entries newest last
 * @param {{ at: number, p: any }} next
 * @returns {any|null}
 */
export function foldTarget(entries, next) {
  const last = entries[entries.length - 1];
  if (!last || last.k !== 'fight' || !foldable(last.why)) return null;
  if (!Number.isFinite(next.at) || next.at - last.at > FOLD_MINUTES || next.at < last.at) return null;
  return samePlace(last.p, next.p) ? last : null;
}

export const samePlace = (/** @type {any} */ a, /** @type {any} */ b) => (a?.n ?? '') === (b?.n ?? '') && (a?.r ?? '') === (b?.r ?? '');

/**
 * Whether a people entry repeats one written lately (same kind, same person, within PEOPLE_GAP_MINUTES).
 * @param {any[]} entries @param {{ k: string, ev: string, who: string, at: number }} next
 */
export function peopleRepeat(entries, next) {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (next.at - e.at > PEOPLE_GAP_MINUTES) return false;
    if (e.k === 'people' && e.ev === next.ev && e.who === next.who) return true;
  }
  return false;
}

/** @param {unknown} p */
export function cleanPlace(p) {
  if (!p || typeof p !== 'object') return null;
  const n = cleanText(/** @type {any} */ (p).n), r = cleanText(/** @type {any} */ (p).r);
  return n || r ? { n, r } : null;
}

// The facts each kind keeps, beyond id, k, at, p and s. Strings are cut to TEXT_MAX.
const FIELDS = Object.freeze({
  fight: { foe: 's', named: 'b', why: 's', hp: 'n', by: 's', wpn: 's', more: 'n' },
  first: { foe: 's' },
  death: { foe: 's', named: 'b' },
  quest: { quest: 's', ok: 'b' },
  growth: { ev: 's', n: 'n', skill: 'n', title: 's' },
  travel: { ev: 's' },
  people: { ev: 's', who: 's', won: 'b' },
});

/**
 * A stored entry made safe, or null: what a save or an old build hands back.
 * @param {unknown} raw
 */
export function cleanEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const r = /** @type {any} */ (raw);
  const fields = FIELDS[r.k];
  const id = int(r.id, 1, Number.MAX_SAFE_INTEGER), at = Number.isFinite(r.at) ? Math.trunc(r.at) : null;
  if (!fields || id == null || at == null) return null;
  /** @type {any} */
  const out = { id, k: r.k, at, p: cleanPlace(r.p), s: int(r.s, 0, 0x7fffffff) ?? 0 };
  for (const [key, type] of Object.entries(fields)) {
    const v = r[key];
    if (type === 's') { const s = cleanText(v); if (s) out[key] = s; } else if (type === 'b') { if (v === true) out[key] = true; } else {
      const n = int(v, 0, 1_000_000); if (n != null) out[key] = n;
    }
  }
  return out;
}

/** The kinds the player switched off, cleaned. @param {unknown} v */
export const cleanOff = (v) => (Array.isArray(v) ? [...new Set(v.filter((k) => DIARY_KINDS.includes(k)))] : []);

/** A set of short keys (firsts, places seen), cleaned and capped. @param {unknown} v @param {number} max */
export function cleanKeys(v, max) {
  if (!Array.isArray(v)) return [];
  const out = [];
  for (const k of v) {
    const s = cleanText(k, KEY_MAX);
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

/** The diary as a save holds it. */
export function newDiary() {
  return { v: 1, next: 1, entries: /** @type {any[]} */ ([]), off: /** @type {string[]} */ ([]), firsts: /** @type {string[]} */ ([]), seen: /** @type {string[]} */ ([]), fresh: false };
}

/** A save's diary made whole. @param {unknown} raw */
export function cleanDiary(raw) {
  const d = newDiary();
  if (!raw || typeof raw !== 'object') return d;
  const r = /** @type {any} */ (raw);
  const entries = Array.isArray(r.entries) ? r.entries.map(cleanEntry).filter(Boolean) : [];
  d.entries = entries.slice(-DIARY_MAX);
  const top = d.entries.reduce((m, e) => Math.max(m, e.id), 0);
  d.next = Math.max(top + 1, int(r.next, 1, Number.MAX_SAFE_INTEGER) ?? 1);
  d.off = cleanOff(r.off);
  d.firsts = cleanKeys(r.firsts, FIRSTS_MAX);
  d.seen = cleanKeys(r.seen, VISITED_MAX);
  d.fresh = r.fresh === true;
  return d;
}

/**
 * Adds an entry (already shaped) and keeps the cap. Returns the entry as stored, or null when cleaning refused it.
 * @param {ReturnType<typeof newDiary>} d @param {any} entry without id
 */
export function addEntry(d, entry) {
  const e = cleanEntry({ s: entrySeed(d.next, Number(entry?.at) || 0), ...entry, id: d.next });
  if (!e) return null;
  d.next += 1;
  d.entries.push(e);
  if (d.entries.length > DIARY_MAX) d.entries.splice(0, d.entries.length - DIARY_MAX);
  return e;
}

/** Remembers a short key in a capped list; true when it is new. @param {string[]} list @param {string} key @param {number} max */
export function rememberKey(list, key, max) {
  const k = cleanText(key, KEY_MAX);
  if (!k || list.includes(k)) return false;
  list.push(k);
  if (list.length > max) list.splice(0, list.length - max);
  return true;
}
export const FIRSTS_KEPT = FIRSTS_MAX;
export const SEEN_KEPT = VISITED_MAX;

/** A small seed for picking the wording of an entry, stable for the entry. @param {number} id @param {number} at */
export const entrySeed = (id, at) => ((Math.imul(id | 0, 0x9e3779b1) ^ Math.imul(at | 0, 0x85ebca6b)) >>> 1);
