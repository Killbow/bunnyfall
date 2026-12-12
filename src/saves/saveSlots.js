// @ts-check
import { SAVE_VERSION, QUICKSAVE_KEY } from './save.js';
import { SAVE_DATA_PREFIX, SAVE_INFO_PREFIX, SAVE_SHOT_PREFIX, characterIdOf, adoptLegacyCards, mintCharacterId } from '../characters/characterId.js';
import { BUILD_TAG } from '../buildTag.js';
import { appStorage, rescanSaves } from '../platform/appStorage.js';
import { summaryOf, summaryFromInfo } from './saveSummary.js';

export { SAVE_DATA_PREFIX, SAVE_INFO_PREFIX, SAVE_SHOT_PREFIX, characterIdOf, adoptLegacyCards, mintCharacterId };
export const QUICK_SAVE_NAME = 'QuickSave';

const store = () => appStorage();

// gameTime is classic minutes and realTime is Date.now() milliseconds: compare, no arithmetic.
/** @typedef {object} SaveInfo
 * @property {number} [saveVersion]
 * @property {string} [saveName]
 * @property {string} [characterName]
 * @property {{gameTime?: number, realTime?: number}} [dateAndTime]
 * @property {string} [dfuVersion]
 * @property {string} [characterId]
 * @property {import('./saveSummary.js').SaveSummary} [summary] */

const memo = new Map();

/** @returns {SaveInfo|null} */
const parseInfo = (raw) => { try { return JSON.parse(raw); } catch { return null; } };
/** @returns {any} */
const parseSnap = (raw) => { try { return JSON.parse(raw); } catch { return null; } };

// A slot counts only when its info key parses; a data key without info does not enumerate.
/** @returns {{ info: Map<number, SaveInfo>, characterSaves: Map<string, number[]> }} */
export function enumerateSaves(storage = store()) {
  const info = new Map();
  const characterSaves = new Map();
  if (!storage) return { info, characterSaves };
  migrateLegacyQuicksave(storage);
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (!k?.startsWith(SAVE_INFO_PREFIX)) continue;
    const key = Number(k.slice(SAVE_INFO_PREFIX.length));
    if (!Number.isInteger(key) || key < 0) continue;
    const saveInfo = parseInfo(storage.getItem(k));
    if (!saveInfo) continue;
    info.set(key, saveInfo);
    const name = saveInfo.characterName ?? '';
    if (!characterSaves.has(name)) characterSaves.set(name, []);
    characterSaves.get(name).push(key);
  }
  return { info, characterSaves };
}

// Writes the slot and checks it reads back before removing the legacy key, so a failed write keeps the old save.
export function migrateLegacyQuicksave(storage = store()) {
  if (!storage) return false;
  const raw = storage.getItem(QUICKSAVE_KEY);
  if (!raw) return false;
  const snap = parseSnap(raw);
  if (!snap) { storage.removeItem(QUICKSAVE_KEY); return false; }
  const key = firstFreeKey(storage);
  const saveInfo = {
    saveVersion: snap.v ?? 0,
    saveName: QUICK_SAVE_NAME,
    characterName: snap.name ?? '',
    dateAndTime: { gameTime: snap.classicMinutes ?? 0, realTime: 0 },
    dfuVersion: BUILD_TAG,
  };
  try {
    storage.setItem(SAVE_DATA_PREFIX + key, raw);
    storage.setItem(SAVE_INFO_PREFIX + key, JSON.stringify(saveInfo));
  } catch (err) {
    console.warn('[saveSlots] legacy quicksave migration failed:', err?.name ?? err);
    return false;
  }
  if (storage.getItem(SAVE_DATA_PREFIX + key) !== raw) return false;
  storage.removeItem(QUICKSAVE_KEY);
  return true;
}

// A data or an info key both hold an index, so a half-written slot is never reused.
export function firstFreeKey(storage = store()) {
  const taken = new Set();
  if (storage) {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      for (const prefix of [SAVE_DATA_PREFIX, SAVE_INFO_PREFIX]) {
        if (k?.startsWith(prefix)) {
          const key = Number(k.slice(prefix.length));
          if (Number.isInteger(key) && key >= 0) taken.add(key);
        }
      }
    }
  }
  let key = 0;
  while (taken.has(key)) key++;
  return key;
}

export function saveInfoOf(key, storage = store()) {
  return parseInfo(storage?.getItem(SAVE_INFO_PREFIX + key) ?? null);
}

export function saveKeysOfCharacter(characterName, storage = store()) {
  return enumerateSaves(storage).characterSaves.get(characterName) ?? [];
}

export function characterNames(storage = store()) {
  return [...enumerateSaves(storage).characterSaves.keys()];
}

// With a character id the match is (id, saveName), and a card without an id never matches an id.
export function findSave(characterName, saveName, storage = store(), characterId = null) {
  const { info } = enumerateSaves(storage);
  for (const [key, saveInfo] of info) {
    if (saveInfo.saveName !== saveName) continue;
    if (characterId ? saveInfo.characterId === characterId : saveInfo.characterName === characterName) return key;
  }
  return -1;
}

export function findMostRecentSave(storage = store()) {
  let mostRecentTime = -1;
  let mostRecentKey = -1;
  for (const [key, saveInfo] of enumerateSaves(storage).info) {
    const t = saveInfo.dateAndTime?.realTime ?? 0;
    if (t > mostRecentTime) { mostRecentTime = t; mostRecentKey = key; }
  }
  return mostRecentKey;
}

const _slotSaved = new Set();
export function onSlotSaved(fn) { _slotSaved.add(fn); return () => _slotSaved.delete(fn); }
const _slotLoaded = new Set();
export function onSlotLoaded(fn) { _slotLoaded.add(fn); return () => _slotLoaded.delete(fn); }
export function slotLoaded(characterId) { for (const fn of _slotLoaded) { try { fn(characterId ?? null); } catch (e) { console.warn('[saveSlots] a load listener failed', e?.message ?? e); } } }

/** @returns {{ ok: boolean, key: number }} */
export function saveSlot(characterName, saveName, snap, { screenshot = null, storage = store(), now = Date.now() } = {}) {
  if (!storage || !snap) return { ok: false, key: -1 };
  const characterId = typeof snap.characterId === 'string' && snap.characterId ? snap.characterId : null;
  rescanSaves();
  let key = findSave(characterName, saveName, storage, characterId);
  if (key === -1) key = firstFreeKey(storage);
  const saveInfo = {
    saveVersion: snap.v ?? SAVE_VERSION,
    saveName,
    characterName,
    characterId,
    dateAndTime: { gameTime: Math.floor(snap.classicMinutes ?? 0), realTime: now },
    dfuVersion: BUILD_TAG,
    summary: summaryOf(snap),
  };
  memo.delete(key);
  let previous = null;
  try {
    const payload = JSON.stringify(snap);
    const metadata = JSON.stringify(saveInfo);
    previous = [SAVE_DATA_PREFIX, SAVE_SHOT_PREFIX, SAVE_INFO_PREFIX].map((prefix) => {
      const name = prefix + key;
      return [name, storage.getItem(name)];
    });
    // The info key is written last: a slot exists only once its info is present.
    storage.setItem(SAVE_DATA_PREFIX + key, payload);
    if (screenshot) storage.setItem(SAVE_SHOT_PREFIX + key, screenshot);
    else storage.removeItem(SAVE_SHOT_PREFIX + key);
    storage.setItem(SAVE_INFO_PREFIX + key, metadata);
    for (const fn of _slotSaved) { try { fn(characterId, key); } catch (e) { console.warn('[saveSlots] a save listener failed', e?.message ?? e); } }
    return { ok: true, key };
  } catch (err) {
    console.warn('[saveSlots] save write failed:', err?.name ?? err);
    // Restores that shrink a key run before ones that grow it, so the old payload still fits a full quota.
    for (const expanding of [false, true]) {
      for (const [name, value] of previous ?? []) {
        try {
          const current = storage.getItem(name);
          if (current === value || ((value?.length ?? 0) > (current?.length ?? 0)) !== expanding) continue;
          if (value === null) storage.removeItem(name);
          else storage.setItem(name, value);
        } catch (rollbackError) { console.warn('[saveSlots] rollback failed:', rollbackError?.name ?? rollbackError); }
      }
    }
    return { ok: false, key };
  }
}

export function loadSlot(key, storage = store()) {
  return parseSnap(storage?.getItem(SAVE_DATA_PREFIX + key) ?? null);
}

export function restorableSlot(key, storage = store()) {
  const snap = loadSlot(key, storage);
  return snap && snap.v === SAVE_VERSION ? snap : null;
}

function slotsByRecency(storage) {
  return [...enumerateSaves(storage).info.entries()]
    .sort((a, b) => (b[1].dateAndTime?.realTime ?? 0) - (a[1].dateAndTime?.realTime ?? 0));
}

/** Whether the slot's save data is present and whole, read as text without parsing it. */
function dataPresent(key, storage) {
  const raw = storage.getItem(SAVE_DATA_PREFIX + key);
  return typeof raw === 'string' && raw.trimEnd().endsWith('}');
}

/** The slot's card summary. A missing or unversioned summary is read from the save once and stored on the info. */
function summaryOfSlot(key, info, storage) {
  const own = summaryFromInfo(info);
  if (own && own.v !== undefined) return own;
  const realTime = info.dateAndTime?.realTime ?? 0;
  const held = memo.get(key);
  if (held && held.realTime === realTime) return held.summary;
  const snap = loadSlot(key, storage);
  const summary = snap ? summaryOf(snap) : null;
  memo.set(key, { realTime, summary });
  if (summary) {
    try {
      const now = storage.getItem(SAVE_INFO_PREFIX + key);
      if (now !== null && JSON.stringify(parseInfo(now)) === JSON.stringify(info)) {
        storage.setItem(SAVE_INFO_PREFIX + key, JSON.stringify({ ...info, summary }));
        memo.delete(key);
      }
    } catch { /* the memo answers */ }
  }
  return summary;
}

/** Restorable slots for the menus, most recent first, read from their summaries. */
export function restorableCards(storage = store()) {
  const out = [];
  for (const [key, info] of slotsByRecency(storage)) {
    if (!dataPresent(key, storage)) continue;
    const summary = summaryOfSlot(key, info, storage);
    if (summary && summary.v === SAVE_VERSION) out.push({ key, info, summary });
  }
  return out;
}

export function restorableSaves(storage = store()) {
  const out = [];
  for (const [key, info] of slotsByRecency(storage)) {
    const snap = restorableSlot(key, storage);
    if (snap) out.push({ key, info, snap });
  }
  return out;
}

/** @param {(entry: { key: number, info: SaveInfo, snap: any }) => boolean} [accept]
 * @returns {{ key: number, info: SaveInfo, snap: any }|null} */
export function firstRestorable(accept = () => true, storage = store()) {
  for (const [key, info] of slotsByRecency(storage)) {
    const snap = restorableSlot(key, storage);
    if (snap && accept({ key, info, snap })) return { key, info, snap };
  }
  return null;
}

export function mostRecentRestorable(storage = store()) {
  const first = firstRestorable(undefined, storage);
  return first ? { key: first.key, snap: first.snap } : null;
}

export function screenshotOf(key, storage = store()) {
  return storage?.getItem(SAVE_SHOT_PREFIX + key) ?? null;
}

export const SCREENSHOT_W = 320;
export const SCREENSHOT_H = 200;
let _pendingShot = null;
export function requestScreenshot(key) {
  _pendingShot = Number.isInteger(key) && key >= 0 ? { key, frames: 2 } : null;
}
export function capturePendingScreenshot(canvas, storage = store()) {
  if (!_pendingShot || !canvas || !storage) return false;
  if (--_pendingShot.frames > 0) return false;
  const { key } = _pendingShot;
  _pendingShot = null;
  try {
    const info = saveInfoOf(key, storage);
    if (!info) return false;
    const realTime = info.dateAndTime?.realTime;
    const off = document.createElement('canvas');
    off.width = SCREENSHOT_W; off.height = SCREENSHOT_H;
    off.getContext('2d').drawImage(canvas, 0, 0, SCREENSHOT_W, SCREENSHOT_H);
    off.toBlob((blob) => {
      if (!blob) return;
      const reader = new FileReader();
      reader.onload = () => {
        const url = reader.result;
        if (typeof url !== 'string' || !url.startsWith('data:image/')) return;
        // The picture is stored only if the slot is unchanged since the capture was armed.
        const latest = saveInfoOf(key, storage);
        if (!latest || latest.dateAndTime?.realTime !== realTime) return;
        try { storage.setItem(SAVE_SHOT_PREFIX + key, url); } catch { }
      };
      reader.readAsDataURL(blob);
    }, 'image/jpeg', 0.7);
    return true;
  } catch { return false; }
}

export function deleteSave(key, storage = store()) {
  if (!storage || !saveInfoOf(key, storage)) return false;
  memo.delete(key);
  storage.removeItem(SAVE_DATA_PREFIX + key);
  storage.removeItem(SAVE_INFO_PREFIX + key);
  storage.removeItem(SAVE_SHOT_PREFIX + key);
  return true;
}

export function renameSave(key, newSaveName, storage = store()) {
  const saveInfo = saveInfoOf(key, storage);
  if (!saveInfo) return false;
  if (newSaveName === saveInfo.saveName) return false;
  saveInfo.saveName = newSaveName;
  try {
    storage.setItem(SAVE_INFO_PREFIX + key, JSON.stringify(saveInfo));
    return true;
  } catch (err) {
    console.warn('[saveSlots] rename write failed:', err?.name ?? err);
    return false;
  }
}

export function quickSaveSlot(characterName, snap, opts = {}) {
  return saveSlot(characterName, QUICK_SAVE_NAME, snap, opts);
}

export function hasQuickSave(characterName, storage = store(), characterId = null) {
  return findSave(characterName, QUICK_SAVE_NAME, storage, characterId) !== -1;
}

export function quickLoadSlot(characterName, storage = store(), characterId = null) {
  const key = findSave(characterName, QUICK_SAVE_NAME, storage, characterId);
  return key === -1 ? null : loadSlot(key, storage);
}

export function exitAutosaveNames(entity, { deathUp = false, storage = store() } = {}) {
  // A dead character is never written to a slot, or every load of that slot dies again.
  if (deathUp || !(entity?.health > 0)) return [];
  const id = typeof entity.characterId === 'string' && entity.characterId ? entity.characterId : null;
  const own = saveKeysOfCharacter(entity.name, storage).map((key) => saveInfoOf(key, storage))
    .filter((info) => info?.saveName && (!id || info.characterId === id));
  return [...new Set([QUICK_SAVE_NAME, ...own.map((info) => info.saveName)])];
}
