// A file-backed localStorage for the desktop shell: Saves/SAVE<n>/ holds the slots, Prefs/ holds every other key.
// setItem throws on failure, so callers' quota handling sees a failed save.

'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Restated from src/characters/characterId.js, since CommonJS cannot import the ESM; each must equal its export.
const SAVE_DATA_PREFIX = 'dagger.save.';
const SAVE_INFO_PREFIX = 'dagger.saveinfo.';
const SAVE_SHOT_PREFIX = 'dagger.saveshot.';

const SAVES_DIR = 'Saves';
const PREFS_DIR = 'Prefs';
const DATA_FILE = 'SaveData.txt';
const INFO_FILE = 'SaveInfo.txt';
const SHOT_FILES = [
  ['Screenshot.jpg', 'image/jpeg'],
  ['Screenshot.png', 'image/png'],
  ['Screenshot.dataurl', null],
];

function slotOf(key) {
  for (const [prefix, kind] of [
    [SAVE_DATA_PREFIX, 'data'],
    [SAVE_INFO_PREFIX, 'info'],
    [SAVE_SHOT_PREFIX, 'shot'],
  ]) {
    if (key.startsWith(prefix)) {
      const tail = key.slice(prefix.length);
      const n = Number(tail);
      if (Number.isInteger(n) && n >= 0 && String(n) === tail) return { kind, n };
    }
  }
  return null;
}

// The empty key encodes as '%', which no other key produces; device names and a trailing dot are escaped for NTFS.
function encodePrefName(key) {
  if (key === '') return '%';
  let name = encodeURIComponent(key).replace(/[^A-Za-z0-9._%-]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
  const esc = (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0');
  if (/^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\.|$)/i.test(name)) name = esc(name[0]) + name.slice(1);
  if (name.endsWith('.')) name = name.slice(0, -1) + esc('.');
  return name;
}
function decodePrefName(name) {
  if (name === '%') return '';
  try { return decodeURIComponent(name); } catch { return null; }
}

function parseDataUrl(value) {
  const m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]*)$/i.exec(value);
  if (!m) return null;
  try { return { mime: m[1].toLowerCase(), bytes: Buffer.from(m[2], 'base64') }; }
  catch { return null; }
}

// The temp file is fsynced before the rename, or a power cut can leave a truncated new file.
// '~' never appears in a minted name, so a leftover temp file is never mistaken for a key.
const prefPath = (root, key) => path.join(root, PREFS_DIR, encodePrefName(key));

function readPref(root, key) {
  try { return fs.readFileSync(prefPath(root, String(key)), 'utf8'); } catch { return null; }
}

const TMP_MARK = '~tmp';
function writeAtomic(file, data, durable = true) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}${TMP_MARK}${process.pid}`;
  fs.writeFileSync(tmp, data);
  // Slot files are fsynced so a finished save survives a power cut; prefs skip it, and the rename stays atomic.
  if (durable) {
    const fd = fs.openSync(tmp, 'r+');
    try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  }
  fs.renameSync(tmp, file);
}

/**
 * @returns {{ length:()=>number, key:(i:number)=>string|null,
 *             getItem:(k:string)=>string|null,
 *             setItem:(k:string,v:string)=>void,
 *             removeItem:(k:string)=>void,
 *             rescan:()=>void, root:string }}
 */
function createFileStorage(root, { readTtlMs = 1000 } = {}) {
  const savesDir = path.join(root, SAVES_DIR);
  const prefsDir = path.join(root, PREFS_DIR);
  const slotDir = (n) => path.join(savesDir, `SAVE${n}`);

  const fileOf = (key) => {
    const slot = slotOf(key);
    if (!slot) return { pref: prefPath(root, key) };
    if (slot.kind === 'data') return { file: path.join(slotDir(slot.n), DATA_FILE) };
    if (slot.kind === 'info') return { file: path.join(slotDir(slot.n), INFO_FILE) };
    return { shotDir: slotDir(slot.n) };
  };

  // The newest mtime wins, since a crash between a write and a removal can leave two spellings.
  const shotFileOn = (dir) => {
    const found = [];
    for (const [name, mime] of SHOT_FILES) {
      const p = path.join(dir, name);
      try { found.push({ path: p, mime, mtime: fs.statSync(p).mtimeMs }); } catch { }
    }
    if (!found.length) return null;
    found.sort((a, b) => b.mtime - a.mtime);
    return found[0];
  };

  // Prefs are cached for the session because this store is their only writer while the game runs.
  const read = new Map();
  let keys = [];
  const rescan = () => {
    for (const [k, kept] of read) if (!kept.pref) read.delete(k);
    keys = [];
    const seen = new Set();
    const push = (k) => { if (!seen.has(k)) { seen.add(k); keys.push(k); } };
    let slots = [];
    try {
      // Only canonical SAVE<n> names count: a hand-restored SAVE03 would otherwise list slot 3 twice.
      slots = fs.readdirSync(savesDir, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => /^SAVE(\d+)$/.exec(e.name))
        .filter((m) => m && String(Number(m[1])) === m[1])
        .map((m) => Number(m[1]));
    } catch { }
    slots.sort((a, b) => a - b);
    for (const n of slots) {
      const dir = slotDir(n);
      if (fs.existsSync(path.join(dir, DATA_FILE))) push(SAVE_DATA_PREFIX + n);
      if (fs.existsSync(path.join(dir, INFO_FILE))) push(SAVE_INFO_PREFIX + n);
      if (shotFileOn(dir)) push(SAVE_SHOT_PREFIX + n);
    }
    try {
      for (const e of fs.readdirSync(prefsDir, { withFileTypes: true })) {
        if (!e.isFile()) continue;
        if (e.name.includes(TMP_MARK)) continue;
        const k = decodePrefName(e.name);
        if (k == null) continue;
        // A hand-placed Prefs file named like a slot key is skipped, since getItem would route it to Saves.
        if (slotOf(k)) continue;
        push(k);
      }
    } catch { }
  };
  rescan();
  // The index follows every write, since enumerateSaves sweeps key(i) and a stale one hides or ghosts a slot.
  const indexAdd = (k) => { if (!keys.includes(k)) keys.push(k); };
  const indexDrop = (k) => { const i = keys.indexOf(k); if (i !== -1) keys.splice(i, 1); };

  return {
    root,
    rescan,
    length: () => keys.length,
    key: (i) => keys[i] ?? null,

    getItem(key) {
      key = String(key);
      const kept = read.get(key);
      const now = Date.now();
      if (kept && (kept.pref || kept.shot || (now >= kept.at && now - kept.at < readTtlMs))) return kept.value;
      const at = fileOf(key);
      if (at.pref || at.file) {
        let value;
        try { value = fs.readFileSync(at.pref ?? at.file, 'utf8'); } catch { value = null; }
        read.set(key, { value, at: now, pref: !!at.pref });
        return value;
      }
      let value = null;
      try {
        const shot = shotFileOn(at.shotDir);
        if (shot && !shot.mime) value = fs.readFileSync(shot.path, 'utf8');
        else if (shot) value = `data:${shot.mime};base64,${fs.readFileSync(shot.path).toString('base64')}`;
      } catch { value = null; }
      read.set(key, { value, at: now, shot: true });
      return value;
    },

    setItem(key, value) {
      key = String(key);
      value = String(value);
      const at = fileOf(key);
      if (at.pref || at.file) {
        read.delete(key);
        writeAtomic(at.pref ?? at.file, value, !at.pref);
        read.set(key, { value, at: Date.now(), pref: !!at.pref });
      } else {
        read.delete(key);
        const parsed = parseDataUrl(value);
        // Other image types are saved verbatim as .dataurl, so webp bytes never land in Screenshot.jpg.
        const target = parsed?.mime === 'image/png' ? 'Screenshot.png'
          : parsed?.mime === 'image/jpeg' ? 'Screenshot.jpg'
          : 'Screenshot.dataurl';
        writeAtomic(path.join(at.shotDir, target),
          target === 'Screenshot.dataurl' ? value : parsed.bytes, false);
        for (const [name] of SHOT_FILES) {
          if (name === target) continue;
          try { fs.rmSync(path.join(at.shotDir, name), { force: true }); } catch { }
        }
      }
      indexAdd(key);
    },

    removeItem(key) {
      key = String(key);
      const at = fileOf(key);
      read.delete(key);
      try {
        if (at.pref || at.file) fs.rmSync(at.pref ?? at.file, { force: true });
        else for (const [name] of SHOT_FILES) fs.rmSync(path.join(at.shotDir, name), { force: true });
      } catch { }
      indexDrop(key);
      const dir = at.shotDir ?? (at.file ? path.dirname(at.file) : null);
      if (dir) {
        try {
          for (const f of fs.readdirSync(dir)) {
            if (f.includes(TMP_MARK)) fs.rmSync(path.join(dir, f), { force: true });
          }
          if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
        } catch { }
      }
    },
  };
}

module.exports = {
  createFileStorage, readPref,
  SAVE_DATA_PREFIX, SAVE_INFO_PREFIX, SAVE_SHOT_PREFIX,
  encodePrefName, decodePrefName, parseDataUrl,
};
