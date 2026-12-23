// @ts-check
import { SAVE_DATA_PREFIX, SAVE_INFO_PREFIX, SAVE_SHOT_PREFIX, firstFreeKey } from './saveSlots.js';

export const TRANSFER_DIR = 'Saves';
export const TRANSFER_DATA_FILE = 'SaveData.txt';
export const TRANSFER_INFO_FILE = 'SaveInfo.txt';
// These file names must match the ones in app/lib/fileStorage.cjs.
export const TRANSFER_SHOT_FILES = Object.freeze([
  ['Screenshot.jpg', 'image/jpeg'],
  ['Screenshot.png', 'image/png'],
  ['Screenshot.dataurl', null],
]);
export const TRANSFER_ZIP_NAME = 'Campfire-Embertales-Saves.zip';

export function slotsOf(storage) {
  const out = [];
  if (!storage) return out;
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (!k?.startsWith(SAVE_INFO_PREFIX)) continue;
    const tail = k.slice(SAVE_INFO_PREFIX.length);
    const key = Number(tail);
    if (!Number.isInteger(key) || key < 0 || String(key) !== tail) continue;
    const info = storage.getItem(k), data = storage.getItem(SAVE_DATA_PREFIX + key);
    if (!info || !data) continue;
    try { JSON.parse(info); } catch { continue; }
    out.push({ key, data, info, shot: storage.getItem(SAVE_SHOT_PREFIX + key) ?? null });
  }
  out.sort((a, b) => a.key - b.key);
  return out;
}

const enc = new TextEncoder(), dec = new TextDecoder();
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToBytes(s) {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor(clean.length * 3 / 4));
  let o = 0, buf = 0, bits = 0;
  for (let i = 0; i < clean.length; i++) {
    buf = (buf << 6) | B64.indexOf(clean[i]); bits += 6;
    if (bits >= 8) { bits -= 8; out[o++] = (buf >> bits) & 255; }
  }
  return out.subarray(0, o);
}
export function bytesToBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (b === undefined ? '=' : B64[(n >> 6) & 63]) + (c === undefined ? '=' : B64[n & 63]);
  }
  return s;
}

export function shotToFile(shot) {
  if (!shot) return null;
  const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=\s]+)$/.exec(shot);
  if (m) {
    const spelling = TRANSFER_SHOT_FILES.find(([, mime]) => mime === m[1]);
    if (spelling) return { name: spelling[0], data: base64ToBytes(m[2]) };
  }
  // Anything that is not a decodable jpeg or png data URL is stored as text, never as bytes under a false name.
  return { name: 'Screenshot.dataurl', data: enc.encode(shot) };
}
export function fileToShot(name, data) {
  const spelling = TRANSFER_SHOT_FILES.find(([n]) => n === name);
  if (!spelling) return null;
  if (!spelling[1]) return dec.decode(data);
  return `data:${spelling[1]};base64,${bytesToBase64(data)}`;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

export function zipStore(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  const u16 = (v) => [v & 255, (v >> 8) & 255];
  const u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
  for (const { name, data } of entries) {
    const nameB = enc.encode(name), crc = crc32(data);
    const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nameB.length), ...u16(0), ...nameB]);
    locals.push(local, data);
    centrals.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nameB.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...nameB]));
    offset += local.length + data.length;
  }
  const centralSize = centrals.reduce((a, c) => a + c.length, 0);
  const eocd = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(entries.length), ...u16(entries.length), ...u32(centralSize), ...u32(offset), ...u16(0)]);
  const total = offset + centralSize + eocd.length;
  const out = new Uint8Array(total);
  let p = 0;
  for (const part of [...locals, ...centrals, eocd]) { out.set(part, p); p += part.length; }
  return out;
}

export function exportEntries(storage) {
  const entries = [];
  for (const s of slotsOf(storage)) {
    const dir = `${TRANSFER_DIR}/SAVE${s.key}/`;
    entries.push({ name: dir + TRANSFER_DATA_FILE, data: enc.encode(s.data) });
    entries.push({ name: dir + TRANSFER_INFO_FILE, data: enc.encode(s.info) });
    const shot = shotToFile(s.shot);
    if (shot) entries.push({ name: dir + shot.name, data: shot.data });
  }
  return entries;
}
export function exportSavesZip(storage) {
  const entries = exportEntries(storage);
  return entries.length ? zipStore(entries) : null;
}

export function slotPathOf(name) {
  const m = /(?:^|\/)SAVE(\d+)\/([^/]+)$/.exec(name);
  if (!m || String(Number(m[1])) !== m[1]) return null;
  return { n: Number(m[1]), file: m[2] };
}

export function collectSlots(entries) {
  const byN = new Map();
  for (const e of entries) {
    const at = slotPathOf(e.name);
    if (!at) continue;
    const bytes = e.data instanceof Uint8Array ? e.data : new Uint8Array(e.data);
    const slot = byN.get(at.n) ?? { n: at.n, data: null, info: null, shot: null, shotSpelling: -1 };
    if (at.file === TRANSFER_DATA_FILE) slot.data = dec.decode(bytes);
    else if (at.file === TRANSFER_INFO_FILE) slot.info = dec.decode(bytes);
    else {
      const idx = TRANSFER_SHOT_FILES.findIndex(([n]) => n === at.file);
      // When a slot holds two screenshot spellings, the earlier one in TRANSFER_SHOT_FILES wins.
      if (idx >= 0 && (slot.shotSpelling < 0 || idx < slot.shotSpelling)) { slot.shot = fileToShot(at.file, bytes); slot.shotSpelling = idx; }
    }
    byN.set(at.n, slot);
  }
  const out = [];
  for (const s of [...byN.values()].sort((a, b) => a.n - b.n)) {
    if (!s.data || !s.info) continue;
    try { JSON.parse(s.info); JSON.parse(s.data); } catch { continue; }
    out.push({ n: s.n, data: s.data, info: s.info, shot: s.shot });
  }
  return out;
}

const sameSave = (a, b) => (a?.characterName ?? '') === (b?.characterName ?? '') && (a?.saveName ?? '') === (b?.saveName ?? '')
  && (a?.dateAndTime?.gameTime ?? -1) === (b?.dateAndTime?.gameTime ?? -1);

/** @returns {{ imported: number[], skipped: number, failed: number }} */
export function importSlots(slots, storage) {
  const result = { imported: [], skipped: 0, failed: 0 };
  if (!storage) return result;
  const held = slotsOf(storage).map((s) => { try { return JSON.parse(s.info); } catch { return null; } });
  for (const s of slots) {
    let info;
    try { info = JSON.parse(s.info); } catch { result.failed++; continue; }
    // A slot keeps its number when free, else takes the first free one; a save already held is skipped.
    if (held.some((h) => sameSave(h, info))) { result.skipped++; continue; }
    const taken = storage.getItem(SAVE_DATA_PREFIX + s.n) != null || storage.getItem(SAVE_INFO_PREFIX + s.n) != null;
    const key = taken ? firstFreeKey(storage) : s.n;
    try {
      // The info key is written last, so a slot whose write throws is removed without a card.
      storage.setItem(SAVE_DATA_PREFIX + key, s.data);
      if (s.shot) storage.setItem(SAVE_SHOT_PREFIX + key, s.shot);
      storage.setItem(SAVE_INFO_PREFIX + key, s.info);
      held.push(info);
      result.imported.push(key);
    } catch {
      try { storage.removeItem(SAVE_DATA_PREFIX + key); storage.removeItem(SAVE_SHOT_PREFIX + key); } catch { }
      result.failed++;
    }
  }
  return result;
}

export async function entriesFromFiles(files) {
  const out = [];
  for (const f of files) {
    const name = f.webkitRelativePath || f.name;
    if (!slotPathOf(name)) continue;
    out.push({ name, data: new Uint8Array(await f.arrayBuffer()) });
  }
  return out;
}
