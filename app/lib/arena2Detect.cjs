// Finds and judges the player's ARENA2 folder. Read-only, bounded, and it never throws.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

// Must list the same files as REQUIRED_ARENA2 in src/scenes/dataSource.js.
const REQUIRED_ARENA2 = Object.freeze([
  'ARCH3D.BSA', 'BLOCKS.BSA', 'MAPS.BSA', 'MONSTER.BSA', 'WOODS.WLD', 'TEXT.RSC', 'ART_PAL.COL',
]);

const STEAM_APP_ID = '1812390';

const GOG_PRODUCT_ID = '1435829353';

const SEARCH_DEPTH = 4;
const SEARCH_DIRS_MAX = 400;

const DAGGERFALL_DIR_RE = /daggerfall/i;
const BUNDLE_RE = /\.app$/i;

function listUpper(dir, fsImpl = fs) {
  try {
    const m = new Map();
    for (const f of fsImpl.readdirSync(dir)) m.set(f.toUpperCase(), f);
    return m;
  } catch { return null; }
}

function findCaseInsensitive(dir, name, fsImpl = fs) {
  const onDisk = listUpper(dir, fsImpl)?.get(String(name).toUpperCase());
  return onDisk ? path.join(dir, onDisk) : null;
}

function allCaseInsensitive(dir, name, fsImpl = fs) {
  try {
    const want = String(name).toUpperCase();
    return fsImpl.readdirSync(dir).filter((f) => f.toUpperCase() === want).map((f) => path.join(dir, f));
  } catch { return []; }
}

function missingArena2(dir, fsImpl = fs) {
  const names = listUpper(dir, fsImpl);
  if (!names) return null;
  return REQUIRED_ARENA2.filter((n) => !names.has(n));
}

function judgeArena2(dir, fsImpl = fs) {
  if (!dir || typeof dir !== 'string') return { missing: null, unreadable: false };
  let names;
  try { names = fsImpl.readdirSync(dir); } catch { return { missing: null, unreadable: true }; }
  const lacks = (list) => {
    const have = new Set(list.map((n) => String(n).toUpperCase()));
    return REQUIRED_ARENA2.filter((n) => !have.has(n));
  };
  const top = lacks(names);
  if (!top.length) return { dir };
  let missing = top.length < REQUIRED_ARENA2.length ? top : null;
  for (const n of names.filter((f) => String(f).toUpperCase() === 'ARENA2')) {
    const nested = path.join(dir, n);
    let inner;
    try { inner = fsImpl.readdirSync(nested); } catch { continue; }
    const m = lacks(inner);
    if (!m.length) return { dir: nested };
    if (!missing && m.length < REQUIRED_ARENA2.length) missing = m;
  }
  return { missing, unreadable: false };
}

function resolveArena2(dir, fsImpl = fs) {
  return judgeArena2(dir, fsImpl).dir ?? null;
}

function diagnoseArena2(dir, fsImpl = fs) {
  const judged = judgeArena2(dir, fsImpl);
  return judged.dir ? [] : judged.missing;
}

const realOf = (p, fsImpl) => { try { return fsImpl.realpathSync(p); } catch { return null; } };
const isDir = (p, fsImpl) => { try { return fsImpl.statSync(p).isDirectory(); } catch { return false; } };
function childDirs(dir, fsImpl) {
  let entries;
  try { entries = fsImpl.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries
    .filter((e) => !BUNDLE_RE.test(e.name) && (e.isDirectory() || (e.isSymbolicLink() && isDir(path.join(dir, e.name), fsImpl))))
    .map((e) => path.join(dir, e.name));
}

const LEAD_RE = /daggerfall|^df$|^dagger$|^arena2$/i;

// Folders named for Daggerfall open first, so a wide folder such as steamapps/common cannot spend the budget.
function walkForArena2(root, fsImpl = fs, depth = SEARCH_DEPTH) {
  const leads = [[root, 0, LEAD_RE.test(path.basename(root))]];
  const rest = [];
  const opened = new Set();
  while (leads.length || rest.length) {
    if (opened.size >= SEARCH_DIRS_MAX) return { dir: null, cut: true };
    const [dir, d, lead] = leads.length ? leads.shift() : rest.shift();
    const real = realOf(dir, fsImpl) ?? dir;
    if (opened.has(real)) continue;
    opened.add(real);
    const found = resolveArena2(dir, fsImpl);
    if (found) return { dir: found, cut: false };
    if (d >= depth) continue;
    for (const child of childDirs(dir, fsImpl)) {
      const isLead = lead || LEAD_RE.test(path.basename(child));
      (isLead ? leads : rest).push([child, d + 1, isLead]);
    }
  }
  return { dir: null, cut: false };
}

function searchArena2(root, fsImpl = fs, depth = SEARCH_DEPTH) {
  return walkForArena2(root, fsImpl, depth).dir;
}

function pickArena2(dir, fsImpl = fs) {
  const judged = judgeArena2(dir, fsImpl);
  if (judged.dir || judged.unreadable) return judged;
  const walked = walkForArena2(dir, fsImpl);
  return walked.dir ? { dir: walked.dir } : { ...judged, cut: walked.cut };
}

function vdfValues(text, key) {
  const re = new RegExp(`"${key}"\\s+"((?:[^"\\\\]|\\\\.)*)"`, 'gi');
  return [...String(text ?? '').matchAll(re)].map((m) => m[1].replace(/\\(.)/g, '$1'));
}

function dfuDaggerfallPath(text) {
  let section = '';
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    const sec = /^\[(.+)\]$/.exec(line);
    if (sec) { section = sec[1].trim(); continue; }
    const kv = /^MyDaggerfallPath\s*=\s*(.*)$/i.exec(line);
    if (kv && section.toLowerCase() === 'daggerfall') return kv[1].trim() || null;
  }
  return null;
}

const readText = (p, fsImpl) => { try { return fsImpl.readFileSync(p, 'utf8'); } catch { return null; } };
const childDirsMatching = (dir, re, fsImpl) => childDirs(dir, fsImpl).filter((d) => re.test(path.basename(d)));

function regFileValues(text, key, value, { recursive = false } = {}) {
  const full = (k) => k.toUpperCase()
    .replace(/^HKLM\\/, 'HKEY_LOCAL_MACHINE\\').replace(/^HKCU\\/, 'HKEY_CURRENT_USER\\');
  const want = full(key);
  const out = [];
  let inKey = false;
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.replace(/^\uFEFF/, '').trim();
    const sec = /^\[(.+)\]$/.exec(line);
    if (sec) {
      const k = full(sec[1]);
      inKey = k === want || (recursive && k.startsWith(`${want}\\`));
      continue;
    }
    if (!inKey) continue;
    const kv = /^"((?:[^"\\]|\\.)*)"="((?:[^"\\]|\\.)*)"$/.exec(line);
    if (kv && kv[1].replace(/\\(.)/g, '$1').toLowerCase() === value.toLowerCase()) out.push(kv[2].replace(/\\(.)/g, '$1'));
  }
  return out;
}

// reg.exe is spawned by full path, since a bare name is searched for in the current folder first.
const regExe = (env) => path.join(env.SystemRoot || env.windir || 'C:\\Windows', 'System32', 'reg.exe');

// `reg export` is used because `reg query` output is in the OEM code page and garbles non-ASCII paths.
function defaultRegQuery(key, value, { recursive = false } = {}) {
  const tmp = path.join(os.tmpdir(), `dagger-reg-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.reg`);
  try {
    execFileSync(regExe(process.env), ['export', key, tmp, '/y'], { timeout: 3000, windowsHide: true, stdio: 'ignore' });
    return regFileValues(fs.readFileSync(tmp).toString('utf16le'), key, value, { recursive });
  } catch { return []; } finally {
    try { fs.unlinkSync(tmp); } catch { }
  }
}

function dfuSettingsDirs({ platform, home, env }) {
  const tail = path.join('Daggerfall Workshop', 'Daggerfall Unity');
  if (platform === 'win32') return [path.join(env.USERPROFILE || home, 'AppData', 'LocalLow', tail)];
  if (platform === 'darwin') {
    const support = path.join(home, 'Library', 'Application Support');
    return [path.join(support, tail), path.join(support, 'unity.Daggerfall Workshop.Daggerfall Unity')];
  }
  return [path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), 'unity3d', tail)];
}

function steamRoots({ platform, home, env }, regQuery) {
  if (platform === 'win32') {
    const reg = regQuery('HKCU\\Software\\Valve\\Steam', 'SteamPath').map((p) => path.normalize(p));
    return [...reg, ...[env['ProgramFiles(x86)'], env.ProgramFiles].filter(Boolean).map((p) => path.join(p, 'Steam'))];
  }
  if (platform === 'darwin') return [path.join(home, 'Library', 'Application Support', 'Steam')];
  return [
    path.join(home, '.steam', 'steam'),
    path.join(env.XDG_DATA_HOME || path.join(home, '.local', 'share'), 'Steam'),
    path.join(home, '.var', 'app', 'com.valvesoftware.Steam', '.local', 'share', 'Steam'),
    path.join(home, 'snap', 'steam', 'common', '.local', 'share', 'Steam'),
  ];
}

function gogRoots({ platform, home, env }) {
  if (platform === 'win32') {
    const pf = [env['ProgramFiles(x86)'], env.ProgramFiles].filter(Boolean);
    return [
      path.join(env.SystemDrive ? `${env.SystemDrive}\\` : 'C:\\', 'GOG Games'),
      ...pf.map((p) => path.join(p, 'GOG Galaxy', 'Games')),
      ...pf.map((p) => path.join(p, 'GOG.com')),
    ];
  }
  if (platform === 'darwin') return [];
  return [path.join(home, 'GOG Games'), path.join(home, 'Games', 'Heroic'), path.join(home, 'Games', 'gog')];
}

function looseRoots({ platform, home, env }, looseDirs = []) {
  const own = ['Downloads', 'Desktop', 'Documents'].map((d) => path.join(home, d));
  const named = [...looseDirs.filter((d) => typeof d === 'string' && path.isAbsolute(d)), ...own];
  const roots = [...new Set(named)].map((dir) => ({ dir, guarded: platform === 'darwin' }));
  roots.push({ dir: path.join(home, 'Games'), guarded: false });
  if (platform === 'win32') roots.push({ dir: path.join(env.SystemDrive ? `${env.SystemDrive}\\` : 'C:\\', 'Games'), guarded: false });
  // Unguarded folders sort first, so the macOS privacy prompts come only when nothing else was found.
  return roots.sort((a, b) => Number(a.guarded) - Number(b.guarded));
}

/**
 * @param {{ platform?: string, home?: string, env?: object, fs?: object, looseDirs?: string[],
 *           regQuery?: (key: string, value: string, opts?: object) => string[],
 *           onFound?: (f: { dir: string, source: string }) => void }} [opts]
 */
function detectArena2(opts = {}) {
  const platform = opts.platform ?? process.platform;
  const home = opts.home ?? os.homedir();
  const env = opts.env ?? process.env;
  const fsImpl = opts.fs ?? fs;
  const regQuery = opts.regQuery ?? (platform === 'win32' ? defaultRegQuery : () => []);
  const ctx = { platform, home, env };
  const found = [];
  const seen = new Set();
  // The real path, since ~/.steam/steam is usually a link to ~/.local/share/Steam: one install is offered once.
  const real = (d) => { try { return fsImpl.realpathSync(d); } catch { return path.resolve(d); } };
  const key = (d) => (platform === 'linux' ? real(d) : real(d).toLowerCase());
  const add = (dir, source) => {
    if (!dir || seen.has(key(dir))) return;
    seen.add(key(dir));
    const f = { dir: real(dir), source };
    found.push(f);
    try { opts.onFound?.(f); } catch { }
  };
  try {
    for (const d of dfuSettingsDirs(ctx)) {
      let names = [];
      try { names = fsImpl.readdirSync(d).filter((f) => /^settings(-.+)?\.ini$/i.test(f)); } catch { }
      for (const f of names) {
        const p = dfuDaggerfallPath(readText(path.join(d, f), fsImpl));
        // A portable DFU stores a path relative to its own exe, which is not known here.
        if (p && path.isAbsolute(p)) add(resolveArena2(p, fsImpl), 'dfu');
      }
    }
    const libraries = [];
    for (const root of steamRoots(ctx, regQuery)) {
      const vdf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'), fsImpl)
        ?? readText(path.join(root, 'config', 'libraryfolders.vdf'), fsImpl);
      for (const lib of [root, ...vdfValues(vdf, 'path')]) if (!libraries.includes(lib)) libraries.push(lib);
    }
    for (const lib of libraries) {
      const common = path.join(lib, 'steamapps', 'common');
      const manifest = readText(path.join(lib, 'steamapps', `appmanifest_${STEAM_APP_ID}.acf`), fsImpl);
      const dirs = vdfValues(manifest, 'installdir').map((d) => path.join(common, d));
      for (const d of dirs.length ? dirs : childDirsMatching(common, DAGGERFALL_DIR_RE, fsImpl)) {
        if (isDir(d, fsImpl)) add(searchArena2(d, fsImpl), 'steam');
      }
    }
    const gogDirs = platform === 'win32'
      ? [
        ...regQuery(`HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games\\${GOG_PRODUCT_ID}`, 'path'),
        ...regQuery('HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games', 'path', { recursive: true }).filter((p) => DAGGERFALL_DIR_RE.test(p)),
      ]
      : [];
    for (const root of gogRoots(ctx)) gogDirs.push(...childDirsMatching(root, DAGGERFALL_DIR_RE, fsImpl));
    for (const d of gogDirs) add(searchArena2(d, fsImpl), 'gog');
    const roots = looseRoots(ctx, opts.looseDirs);
    for (const { dir, guarded } of roots) {
      if (guarded && found.length) continue;
      add(resolveArena2(dir, fsImpl), 'folder');
      for (const d of childDirsMatching(dir, DAGGERFALL_DIR_RE, fsImpl)) add(searchArena2(d, fsImpl), 'folder');
    }
  } catch { }
  return found;
}

function answerArena2(question, onFound) {
  const q = question ?? {};
  if (q.op === 'judge') return judgeArena2(q.dir);
  if (q.op === 'pick') return pickArena2(q.dir);
  if (q.op === 'detect') {
    detectArena2({ looseDirs: Array.isArray(q.looseDirs) ? q.looseDirs : [], onFound });
    return { done: true };
  }
  return { failed: true };
}

module.exports = {
  REQUIRED_ARENA2, STEAM_APP_ID, GOG_PRODUCT_ID, SEARCH_DEPTH, SEARCH_DIRS_MAX,
  findCaseInsensitive, allCaseInsensitive, missingArena2, judgeArena2, resolveArena2, diagnoseArena2,
  walkForArena2, searchArena2, pickArena2, vdfValues, dfuDaggerfallPath, regFileValues, looseRoots, detectArena2, answerArena2,
};
