// @ts-check
// Skills pinned to the screen: up to three character skills or professions, kept in the save, and the row each shows
// (uses still needed, or whether a rest will raise it). The card that draws them is src/ui/skillPinCard.js.
import { registerModSaveData } from '../saves/modSaveData.js';
import { SKILL_NAMES, trainedSkillValue } from './skills.js';
import { skillAdvanceProgress } from './advancement.js';
import { PROF_RANK_MAX, xpForRank, isProfession, trackOf, professionName } from '../net/professionLaw.js';
import { t } from '../ui/textManager.js';

export const SKILL_PIN_MAX = 3;
export const SKILL_PIN_SAVE = 'SkillPins';

export const skillPinKey = (/** @type {number} */ id) => `s${id}`;
export const profPinKey = (/** @type {string} */ id) => `p:${trackOf(id)}`;

/** @param {unknown} key */
export function validPinKey(key) {
  if (typeof key !== 'string') return false;
  const m = /^s(\d{1,2})$/.exec(key);
  if (m) return Number(m[1]) < SKILL_NAMES.length;
  return key.startsWith('p:') && isProfession(key.slice(2));
}

export class SkillPins {
  constructor() {
    /** @type {string[]} */
    this.keys = [];
    this.rev = 0;
  }

  has(key) { return this.keys.includes(key); }
  full() { return this.keys.length >= SKILL_PIN_MAX; }

  /** @param {string} key @returns {'pinned'|'unpinned'|'full'|'bad'} */
  toggle(key) {
    if (!validPinKey(key)) return 'bad';
    if (this.has(key)) { this.keys = this.keys.filter((k) => k !== key); this.rev++; return 'unpinned'; }
    if (this.full()) return 'full';
    this.keys = [...this.keys, key];
    this.rev++;
    return 'pinned';
  }

  /** @param {unknown} list */
  restore(list) {
    const seen = new Set();
    this.keys = (Array.isArray(list) ? list : []).filter((k) => validPinKey(k) && !seen.has(k) && seen.add(k)).slice(0, SKILL_PIN_MAX);
    this.rev++;
  }
}

export const skillPins = new SkillPins();

registerModSaveData(SKILL_PIN_SAVE, {
  newSaveData: () => ({ keys: [] }),
  getSaveData: () => ({ keys: [...skillPins.keys] }),
  restoreSaveData: (r) => skillPins.restore(r?.keys),
});

export const PIN_WORDS = Object.freeze({
  pinLabel: (name) => t('skillPin.pinLabel', 'Pin {name} to the screen', { name }),
  unpinLabel: (name) => t('skillPin.unpinLabel', 'Unpin {name} from the screen', { name }),
  full: () => t('skillPin.full', 'Up to {n} can be pinned. Unpin one first', { n: SKILL_PIN_MAX }),
});

// The line over a list of pin toggles: what the diamond does, and how many are in use.
export const skillPinNote = () => (skillPins.full() ? PIN_WORDS.full()
  : t('skillPin.note', 'Press \u25c7 to pin a skill to the screen and see its uses toward the next point ({n} of {max} pinned)', { n: skillPins.keys.length, max: SKILL_PIN_MAX }));

const hoursOf = (minutes) => Math.max(1, Math.ceil(minutes / 60));

/**
 * The words a pinned character skill shows: the uses still needed, or what a rest does.
 * @param {{ have: number, need: number, ready: boolean, held: string|null, wait: number }} p
 */
export function skillPinText(p) {
  if (p.held === 'cap') return t('skillPin.cap', 'At its limit');
  if (p.held === 'master') return t('skillPin.master', 'At 100. Master it to go higher');
  if (p.held === 'lock') return t('skillPin.lock', 'On hold while a primary skill is at 100');
  if (p.ready && p.wait > 0) return t('skillPin.readyLater', 'Ready. Rest {hours, plural, one {# hour} other {# hours}} to raise it', { hours: hoursOf(p.wait) });
  if (p.ready) return t('skillPin.ready', 'Ready. Rest to raise it');
  const left = Math.max(1, p.need - p.have);
  return t('skillPin.uses', '{left, plural, one {# more use} other {# more uses}} ({have} / {need})', { left, have: p.have, need: p.need });
}

/**
 * One row of the card. `book` is the professions book (null offline), `now` the game clock in minutes.
 * @param {string} key
 * @param {any} entity
 * @param {{ now?: number|null, book?: any }} [o]
 */
export function pinRow(key, entity, { now = null, book = null } = {}) {
  if (!validPinKey(key)) return null;
  if (key.startsWith('s')) {
    const id = Number(key.slice(1));
    const p = skillAdvanceProgress(entity ?? {}, id, { now });
    const value = entity?.skills ? trainedSkillValue(entity, id) : 0;
    const tone = p.held ? 'held' : p.ready ? (p.wait > 0 ? 'later' : 'ready') : 'count';
    const frac = p.held ? 1 : p.need > 0 ? Math.max(0, Math.min(1, p.have / p.need)) : 0;
    return { key, name: SKILL_NAMES[id] ?? '', value: String(value), frac, tone, text: skillPinText(p) };
  }
  const prof = key.slice(2);
  const name = professionName(prof);
  const track = typeof book?.track === 'function' ? book.track(prof) : null;
  if (!track) return { key, name, value: '', frac: 0, tone: 'held', text: t('skillPin.offline', 'Shown when online') };
  const rank = Number(track.rank) || 0, xp = Number(track.xp) || 0;
  if (rank >= PROF_RANK_MAX) return { key, name, value: String(rank), frac: 1, tone: 'held', text: t('skillPin.profMaster', 'Master') };
  const lo = xpForRank(rank), hi = xpForRank(rank + 1);
  const frac = hi > lo ? Math.max(0, Math.min(1, (xp - lo) / (hi - lo))) : 0;
  return { key, name, value: String(rank), frac, tone: 'count', text: t('skillPin.profXp', '{xp, number} XP to rank {rank}', { xp: Math.max(0, hi - xp), rank: rank + 1 }) };
}

