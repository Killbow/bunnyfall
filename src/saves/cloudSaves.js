// @ts-check
import {
  SAVE_DATA_PREFIX, SAVE_INFO_PREFIX, SAVE_SHOT_PREFIX, firstFreeKey, saveInfoOf, deleteSave, enumerateSaves,
} from './saveSlots.js';
import { importSlots } from './saveTransfer.js';
import { serviceBase, storedSession, forgetSession, accountRefusalText, forgetD1Bookmark } from '../net/accountClient.js';

// These words must stay disjoint from the service's refusal words in accountClient.js.
export const CLOUD_REFUSALS = Object.freeze({
  'no-character': 'Load this save once, then it can be backed up.',
  'no-save': 'That save is not on this device.',
  'signed-out': 'Sign in to back up your saves.',
  'no-room': 'There is no room on this device for that save.',
  'stale': 'Your backup changed since this list was drawn. Look again before restoring.',
});

export const cloudRefusalText = (error) => CLOUD_REFUSALS[error] ?? accountRefusalText(error);

/** @param {{fetch: (url: string, init: object) => Promise<any>, storage: any}} io */
export function cloudIo({ fetch, storage }) {
  const session = storedSession(storage);
  if (!session) return null;
  return { fetch, base: serviceBase(storage), secret: session.secret, storage };
}

export const slotKeyOf = (slot) => `${slot?.characterId ?? ''}|${slot?.saveName ?? ''}`;

// Both segments are encoded because a save name is free text; the service decodes the same way in savePathOf.
export const slotPath = (characterId, saveName, part = null) =>
  `/v1/saves/${encodeURIComponent(characterId)}/${encodeURIComponent(saveName)}${part ? `/${part}` : ''}`;

async function ask(io, path, { method = 'GET', json = null, raw = null } = {}) {
  if (!io) return { ok: false, error: 'signed-out' };
  const headers = { accept: 'application/json' };
  if (json) headers['content-type'] = 'application/json';
  if (raw != null) headers['content-type'] = 'application/octet-stream';
  headers.authorization = `Bearer ${io.secret}`;
  // A write forgets the D1 bookmark before it is sent and after it is answered.
  const writes = method !== 'GET';
  if (writes) forgetD1Bookmark();
  let res;
  try {
    res = await io.fetch(`${io.base}${path}`, {
      method, headers,
      body: json ? JSON.stringify(json) : (raw ?? undefined),
    });
  } catch {
    if (writes) forgetD1Bookmark();
    return { ok: false, error: 'offline' };
  }
  if (writes) forgetD1Bookmark();
  const type = res.headers?.get?.('content-type') ?? '';
  if (!res.ok) {
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    const error = typeof data?.error === 'string' ? data.error : 'server';
    // Only auth signs the player out, so an outage never does.
    if (error === 'auth') forgetSession(io.storage);
    return { ok: false, error, status: res.status };
  }
  if (type.includes('json')) {
    try { return { ok: true, data: await res.json() }; } catch { return { ok: false, error: 'server' }; }
  }
  return { ok: true, text: await res.text() };
}

export const cloudList = async (io) => {
  const r = await ask(io, '/v1/saves');
  return r.ok ? { ok: true, saves: Array.isArray(r.data?.saves) ? r.data.saves : [] } : r;
};

export function localSlot(storage, key) {
  if (!storage) return null;
  const data = storage.getItem(SAVE_DATA_PREFIX + key);
  const infoText = storage.getItem(SAVE_INFO_PREFIX + key);
  if (!data || !infoText) return null;
  let info;
  try { info = JSON.parse(infoText); } catch { return null; }
  if (!info || typeof info !== 'object') return null;
  return { key, data, infoText, info, shot: storage.getItem(SAVE_SHOT_PREFIX + key) ?? null };
}

export async function pushSlot(io, storage, key) {
  if (!io) return { ok: false, error: 'signed-out' };
  const slot = localSlot(storage, key);
  if (!slot) return { ok: false, error: 'no-save' };
  const characterId = typeof slot.info.characterId === 'string' ? slot.info.characterId : '';
  if (!characterId) return { ok: false, error: 'no-character' };
  const saveName = typeof slot.info.saveName === 'string' && slot.info.saveName ? slot.info.saveName : '';
  if (!saveName) return { ok: false, error: 'no-save' };

  // The card goes first because it creates the slot; the service refuses a data blob that no card names.
  const card = await ask(io, slotPath(characterId, saveName), {
    method: 'PUT',
    json: {
      characterName: slot.info.characterName ?? null,
      gameTime: slot.info.dateAndTime?.gameTime ?? null,
      realTime: slot.info.dateAndTime?.realTime ?? null,
      dfuVersion: slot.info.dfuVersion ?? null,
      saveVersion: slot.info.saveVersion ?? null,
    },
  });
  if (!card.ok) return card;

  const data = await ask(io, slotPath(characterId, saveName, 'data'), { method: 'PUT', raw: slot.data });
  if (!data.ok) return data;

  // A failed shot upload does not fail the push.
  let shot = { ok: true };
  if (slot.shot) shot = await ask(io, slotPath(characterId, saveName, 'shot'), { method: 'PUT', raw: slot.shot });

  return { ok: true, characterId, saveName, bytes: data.data?.bytes ?? 0, shot: shot.ok };
}

export async function pullSlot(io, storage, cloudCard, { replaces = null } = {}) {
  if (!io) return { ok: false, error: 'signed-out' };
  const characterId = cloudCard?.characterId;
  const saveName = cloudCard?.saveName;
  if (!characterId || !saveName) return { ok: false, error: 'no-slot' };

  const data = await ask(io, slotPath(characterId, saveName, 'data'));
  if (!data.ok) return data;
  // A restore that replaces a slot checks the blob's own minute, since another device may have backed up after the
  // listing was drawn.
  if (replaces != null && Number.isFinite(cloudCard.gameTime) && minuteOf(data.text) !== cloudCard.gameTime) return { ok: false, error: 'stale' };
  const shot = await ask(io, slotPath(characterId, saveName, 'shot'));

  // The card is rebuilt from the cloud columns in the SaveInfo shape that saveSlots.js writes.
  const info = {
    saveVersion: cloudCard.saveVersion ?? undefined,
    saveName,
    characterName: cloudCard.characterName ?? '',
    dateAndTime: { gameTime: cloudCard.gameTime ?? 0, realTime: cloudCard.realTime ?? 0 },
    dfuVersion: cloudCard.dfuVersion ?? '',
    characterId,
  };
  const r = importSlots(
    [{ n: firstFreeKey(storage), data: data.text, info: JSON.stringify(info), shot: shot.ok ? shot.text : null }],
    storage,
  );
  const done = r.imported.length ? { ok: true, key: r.imported[0] } : r.skipped ? { ok: true, key: null, skipped: true } : null;
  if (!done) return { ok: false, error: 'no-room' };
  // The replaced local slot is removed only after the backup is in the store.
  if (replaces != null) done.replaced = dropReplaced(storage, replaces, cloudCard, done.key);
  return done;
}

const minuteOf = (text) => { try { return Math.floor(JSON.parse(text)?.classicMinutes ?? 0); } catch { return NaN; } };

// The old slot goes only if it is unchanged since the listing and a copy of the backup's save is here.
function dropReplaced(storage, replaces, card, landedKey) {
  const key = replaces?.key;
  const info = saveInfoOf(key, storage);
  if (!info || slotKeyOf(info) !== slotKeyOf(card)) return false;
  if ((info.dateAndTime?.gameTime ?? -1) === (card?.gameTime ?? -1)) return false;
  if (info.dateAndTime?.gameTime !== replaces.gameTime || info.dateAndTime?.realTime !== replaces.realTime) return false;
  if (landedKey == null && !holdsSave(storage, card, key)) return false;
  return deleteSave(key, storage);
}

const holdsSave = (storage, card, except) => [...enumerateSaves(storage).info.entries()]
  .some(([k, i]) => k !== except && slotKeyOf(i) === slotKeyOf(card) && i.dateAndTime?.gameTime === card?.gameTime);

/**
 * @param {Array<any>|null|undefined} cards
 * @param {Array<any>|null|undefined} saves
 */
export function cloudOnly(cards, saves) {
  const here = new Set((saves ?? []).map((s) => slotKeyOf(s)));
  return (cards ?? []).filter((c) => c?.characterId && c?.saveName && !here.has(slotKeyOf(c)));
}

export const removeCloudSlot = (io, { characterId, saveName }) =>
  ask(io, slotPath(characterId, saveName), { method: 'DELETE' });
