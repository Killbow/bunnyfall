// @ts-check
// The adventure diary in the game: hears kills, blows taken and what diaryBus.js is told, writes entries by the
// rules of diaryLaw.js, and keeps them with the character's save. The Chronicle's Diary page reads `diaryBook()`.
// Installed once by bootWorld (src/scenes/world.js). Card: tools/codex/cards/adventure-diary.md.

import { registerModSaveData } from '../../saves/modSaveData.js';
import { registerPlayerKillListener } from '../../player/playerKills.js';
import { registerPlayerHurtListener, registerPlayerDoorOpen } from '../../characters/playerEntity.js';
import { pendingPlayerBlow } from '../../items/sigilSetPowers.js';
import { foeTitle } from '../../characters/foeTitle.js';
import { properName } from '../../characters/champions.js';
import { enemyDisplayName } from '../../characters/enemyBasics.js';
import { strikingWeaponOf } from '../../combat/combatStats.js';
import { weaponTypeForItem, WEAPON_TYPES } from '../../combat/fpsWeapon.js';
import { itemLongName } from '../../items/itemInfo.js';
import { skyMinutes } from '../../world/worldTick.js';
import { hearDiary } from './diaryBus.js';
import {
  DIARY_KINDS, newDiary, cleanDiary, addEntry, killReason, foldTarget, peopleRepeat, rememberKey, FIRSTS_KEPT, SEEN_KEPT,
} from './diaryLaw.js';

export const DIARY_SAVE_VENDOR = 'BunnyDiary';
/** Real milliseconds a low point in health counts toward the next kill's close call. */
export const LOW_HEALTH_MS = 45_000;
/** Skill values worth an entry below the softcap milestones (which arrive with their own titles). */
export const SKILL_MARKS = Object.freeze([25, 50, 75, 100]);

let diary = newDiary();
/** @type {Set<() => void>} */
const watchers = new Set();
const changed = () => { for (const fn of watchers) { try { fn(); } catch { } } };

/** What the installed host drops when another character's diary comes in. */
let forget = () => {};
/** What a new character's diary starts with; the installed host writes where the road began. */
let freshStart = () => { diary.fresh = true; };

// Registered when the module loads, so a save read before the host is installed still brings its diary.
registerModSaveData(DIARY_SAVE_VENDOR, {
  newSaveData: () => newDiary(),
  getSaveData: () => ({ ...diary, entries: diary.entries.map((e) => ({ ...e })), off: [...diary.off], firsts: [...diary.firsts], seen: [...diary.seen] }),
  restoreSaveData: (/** @type {any} */ r) => { diary = cleanDiary(r); forget(); changed(); },
  newGame: () => { diary = newDiary(); freshStart(); forget(); changed(); },
});

/** The diary as the Chronicle reads and changes it. */
export function diaryBook() {
  return {
    entries: () => diary.entries,
    off: () => diary.off,
    isOn: (/** @type {string} */ k) => !diary.off.includes(k),
    setOn(/** @type {string} */ k, /** @type {boolean} */ on) {
      if (!DIARY_KINDS.includes(k)) return;
      diary.off = on ? diary.off.filter((x) => x !== k) : [...new Set([...diary.off, k])];
      changed();
    },
    remove(/** @type {number} */ id) {
      const i = diary.entries.findIndex((e) => e.id === id);
      if (i >= 0) { diary.entries.splice(i, 1); changed(); }
    },
    watch(/** @type {() => void} */ fn) { watchers.add(fn); return () => { watchers.delete(fn); }; },
  };
}

/** The foe's name as the diary writes it, and whether it is a proper name. @param {any} foe */
export function foeNaming(foe) {
  const own = properName(foe);
  if (own) return { name: own, named: true };
  const base = enemyDisplayName(foe?.mobileType) || foe?.career?.name || foe?.name || '';
  const title = foeTitle(foe, base) || base;
  const named = !!(foe?.revenant?.name || foe?.staffBoss?.name || foe?.raidLeader?.name);
  return { name: String(title ?? ''), named };
}

/** What finished a kill, by the blow's kind and the player's hands. @param {any} player @param {string} kind */
export function finisherOf(player, kind) {
  if (kind === 'spell') return { by: 'spell' };
  const right = strikingWeaponOf(player, true), left = strikingWeaponOf(player, false);
  const isBow = (/** @type {any} */ it) => !!it && weaponTypeForItem(it) === WEAPON_TYPES.Bow;
  if (kind === 'arrow' || kind === 'remote') {
    const bow = isBow(right) ? right : isBow(left) ? left : null;
    if (kind === 'arrow' || bow) return { by: 'arrow', wpn: bow ? itemLongName(bow) : '' };
    return { by: '' };
  }
  if (kind !== 'melee' && kind !== 'lunge') return { by: '' };
  const w = right ?? left;
  if (!w) return { by: 'fists' };
  return { by: 'weapon', wpn: itemLongName(w) };
}

/**
 * @param {{ entity: any, where: () => ({ n?: string, r?: string }|null), now?: () => number, wall?: () => number, later?: (fn: () => void) => void }} o
 *   `where`: the place as the diary names it (`n` the town or dungeon, `r` the region)
 */
export function installDiary({ entity, where, now = () => skyMinutes(), wall = () => Date.now(), later = (/** @type {() => void} */ fn) => globalThis.queueMicrotask(fn) }) {
  const at = () => Math.floor(Number(now()) || 0);
  const place = () => { try { return where() ?? null; } catch { return null; } };
  const on = (/** @type {string} */ k) => !diary.off.includes(k);
  const write = (/** @type {any} */ e) => { const r = addEntry(diary, e); if (r) changed(); return r; };

  /** @type {{ share: number, at: number }|null} */ let low = null;
  /** @type {any} */ let attacker = null;
  /** @type {{ foe: any, at: number }|null} */ let lastFoe = null;

  const shareNow = () => {
    const max = Number(entity?.maxHealth), hp = Number(entity?.health);
    return max > 0 && Number.isFinite(hp) ? Math.max(0, hp) / max : null;
  };

  /** @type {{ key: string, place: any }|null} */ let lastArrive = null;
  forget = () => { low = null; attacker = null; lastFoe = null; lastArrive = null; };
  // A new game is set up after the first town is reached, so the road begins at the last place arrived at.
  freshStart = () => {
    // A start in a dungeon (Privateer's Hold) has no arrival; the place the player stands in names it.
    const p = lastArrive?.place ?? place();
    if (!p?.n) { diary.fresh = true; return; }
    if (lastArrive) rememberKey(diary.seen, lastArrive.key, SEEN_KEPT);
    if (on('travel')) addEntry(diary, { k: 'travel', at: at(), p, ev: 'start' });
  };

  registerPlayerDoorOpen('diary', (/** @type {any} */ e) => { if (e?.isPlayer && !e.peer) attacker = pendingPlayerBlow()?.attacker ?? null; });
  registerPlayerHurtListener('diary', (/** @type {any} */ e, /** @type {any} */ hurt) => {
    if (!e?.isPlayer || e.peer) return;
    if (attacker) lastFoe = { foe: attacker, at: wall() };
    attacker = null;
    const share = shareNow();
    if (share != null && (!low || share < low.share || wall() - low.at > LOW_HEALTH_MS)) low = { share, at: wall() };
    // A death is the blow that took the player from living to 0; a save that held the blow is no death.
    if (hurt?.saved || !(Number(hurt?.before) > 0) || !(Number(hurt?.after) <= 0) || !on('death')) return;
    const recent = lastFoe && wall() - lastFoe.at <= LOW_HEALTH_MS ? foeNaming(lastFoe.foe) : null;
    const entry = { k: 'death', at: at(), p: place(), ...(recent?.name ? { foe: recent.name, named: recent.named } : {}) };
    lastFoe = null;
    // A hook that turns the death away runs after the listeners; only a death that stands is written.
    later(() => { if (!(Number(e.health) > 0)) write(entry); });
  });

  registerPlayerKillListener('diary', (/** @type {any} */ foe, /** @type {any} */ info) => {
    if (!foe || foe.isPlayer) return;
    const when = at(), p = place();
    const species = enemyDisplayName(foe.mobileType) || foe?.career?.name || '';
    const firstKey = String(foe.mobileType ?? species);
    const isFirst = !!species && rememberKey(diary.firsts, firstKey, FIRSTS_KEPT);
    const wroteFight = on('fight') && fightEntry(foe, info, when, p);
    // A kill the Fights page already tells is not told again as a first.
    if (isFirst && !wroteFight && on('first')) write({ k: 'first', at: when, p, foe: species });
  });

  /** Writes or folds the kill's fight entry; true when the kill is told. @param {any} foe @param {any} info @param {number} when @param {any} p */
  function fightEntry(foe, info, when, p) {
    const nowShare = shareNow();
    const recentLow = low && wall() - low.at <= LOW_HEALTH_MS ? low.share : null;
    const share = recentLow != null && nowShare != null ? Math.min(nowShare, recentLow) : nowShare;
    const naming = foeNaming(foe);
    const why = killReason({
      boss: !!(foe.kitBoss || foe.dutyBoss || foe.staffBoss || foe.raidLeader),
      named: !!foe.revenant?.name,
      elite: !!foe.eliteFoe, champion: typeof foe.champion === 'string' && !!foe.champion,
      foeLevel: Number.isFinite(foe.level) ? foe.level : null,
    }, { level: entity?.level ?? null, share: nowShare != null && nowShare > 0 ? share : null });
    if (!why) return false;
    const fold = why === 'elite' || why === 'stronger' ? foldTarget(diary.entries, { at: when, p }) : null;
    if (fold) { fold.more = (fold.more ?? 0) + 1; changed(); return true; }
    const hp = Math.max(1, Math.round(Number(entity?.health) || 0));
    write({ k: 'fight', at: when, p, foe: naming.name, named: naming.named, why, ...(why === 'close' ? { hp } : {}), ...finisherOf(entity, info?.kind ?? 'melee') });
    low = null;
    return true;
  }

  hearDiary((kind, f) => {
    const when = at();
    if (kind === 'quest') {
      if (on('quest') && f?.name) write({ k: 'quest', at: when, p: place(), quest: String(f.name), ok: !!f.ok });
    } else if (kind === 'level') {
      if (on('growth') && Number.isFinite(f?.level)) write({ k: 'growth', at: when, ev: 'level', n: f.level });
    } else if (kind === 'renown') {
      if (on('growth') && Number.isFinite(f?.level)) write({ k: 'growth', at: when, ev: 'renown', n: f.level });
    } else if (kind === 'skill') {
      const n = Number(f?.value);
      if (!on('growth') || !Number.isInteger(f?.id) || !Number.isFinite(n)) return;
      if (f.title) write({ k: 'growth', at: when, ev: 'skill', skill: f.id, n, title: String(f.title) });
      else if (SKILL_MARKS.includes(n)) write({ k: 'growth', at: when, ev: 'skill', skill: f.id, n });
    } else if (kind === 'arrive' || kind === 'found') {
      const p = f?.place ?? null;
      const key = String(f?.key ?? '');
      if (kind === 'arrive' && p?.n && key) lastArrive = { key, place: p };
      if (!p?.n || !key) return;
      if (diary.fresh && kind === 'arrive') {
        diary.fresh = false;
        rememberKey(diary.seen, key, SEEN_KEPT);
        if (on('travel')) write({ k: 'travel', at: when, p, ev: 'start' });
        return;
      }
      // Only a place the map had not marked yet is a first visit; one marked before the diary existed is not.
      if (f?.first !== true || !rememberKey(diary.seen, key, SEEN_KEPT)) return;
      if (on('travel')) write({ k: 'travel', at: when, p, ev: kind === 'found' ? 'found' : 'town' });
    } else if (kind === 'party' || kind === 'friend' || kind === 'trade' || kind === 'duel') {
      if (!on('people') || !f?.who) return;
      const ev = kind === 'duel' ? (f.won ? 'duel' : f.lost ? 'duel' : 'draw') : kind;
      const e = { k: 'people', at: when, p: place(), ev, who: String(f.who), ...(kind === 'duel' && f.won ? { won: true } : {}) };
      if (kind !== 'duel' && peopleRepeat(diary.entries, e)) return;
      write(e);
    }
  });

  return diaryBook();
}

/** Test seam: the diary as it stands, and a way to set it. */
export const _diaryState = () => diary;
export function _setDiaryForTests(/** @type {any} */ d) { diary = cleanDiary(d); }
