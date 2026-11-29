// Per-file game updates: manifest checks, pack encodings, the fetch plan, and which path a release takes.
'use strict';

const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { parseVersion, parseReleaseTag } = require('./updateCheck.cjs');
const { releaseAssetUrl } = require('./downloads.cjs');

// A shell meeting a manifest of another generation takes the installer path, so old shells can always read it.
const GAME_CHANNEL = 1;

const GAME_FILES = Object.freeze({
  manifest: 'Bunnyfall-game.json.gz',
  pack: 'Bunnyfall-game.pack',
});

const GAME_ENTRY = 'play/index.html';

const ENCODINGS = Object.freeze(['br', 'raw']);

const TEXT_FILE_RE = /\.(?:js|mjs|cjs|json|html|css|svg|txt|xml|map|glsl)$/i;
const TEXT_QUALITY = 11;
const MEDIA_QUALITY = 5;

const RANGE_GAP = 64 * 1024;
const RANGE_MAX = 4 * 1024 * 1024;

const MAX_FILES = 200000;
const MAX_PATH = 512;

const HEX64 = /^[0-9a-f]{64}$/;
const RESERVED_SEGMENT = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\..*)?$/i;

class GameChannelError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'GameChannelError';
    this.code = code;
  }
}
const fail = (code, message) => { throw new GameChannelError(code, message); };

const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

// Rejects names Windows cannot hold: devices, and segments ending in a dot or a space.
function isSafeGamePath(p) {
  if (typeof p !== 'string' || p.length === 0 || p.length > MAX_PATH) return false;
  if (p.startsWith('/') || /[\\\0:]/.test(p)) return false;
  return p.split('/').every((s) => s !== '' && !/[. ]$/.test(s) && !RESERVED_SEGMENT.test(s));
}

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;

// Paths that differ only in case count as one file, as Windows and macOS hold them.
function checkFiles(files, { pack } = {}) {
  if (!Array.isArray(files) || files.length === 0 || files.length > MAX_FILES) fail('files', 'no file list');
  const seen = new Set();
  const out = [];
  for (const f of files) {
    if (!isSafeGamePath(f?.path)) fail('path', `an unsafe path: ${String(f?.path).slice(0, 80)}`);
    const key = f.path.toLowerCase();
    if (seen.has(key)) fail('path', `a path named twice: ${f.path}`);
    seen.add(key);
    if (!isCount(f.size) || typeof f.sha256 !== 'string' || !HEX64.test(f.sha256)) fail('file', `a file without its size and sha256: ${f.path}`);
    const e = { path: f.path, size: f.size, sha256: f.sha256 };
    if (pack) {
      if (!ENCODINGS.includes(f.encoding) || !isCount(f.offset) || !isCount(f.length)) fail('file', `a file without its place in the pack: ${f.path}`);
      if (f.offset + f.length > pack.size) fail('file', `a file past the pack's end: ${f.path}`);
      if (f.encoding === 'raw' && f.length !== f.size) fail('file', `a raw file of the wrong length: ${f.path}`);
      Object.assign(e, { offset: f.offset, length: f.length, encoding: f.encoding });
    }
    out.push(e);
  }
  if (!seen.has(GAME_ENTRY)) fail('files', `no ${GAME_ENTRY}`);
  return out;
}

function checkHead(m, version) {
  if (!m || typeof m !== 'object') fail('shape', 'not a manifest');
  if (m.channel !== GAME_CHANNEL) fail('channel', `channel ${m.channel} - this shell reads ${GAME_CHANNEL}`);
  if (!parseVersion(m.version)) fail('version', `no version: ${m.version}`);
  if (version != null && m.version !== version) fail('version', `it is v${m.version}, the release v${version}`);
  if (typeof m.shell !== 'string' || !HEX64.test(m.shell)) fail('shell', 'no shell');
}

/**
 * @returns {{ channel: number, version: string, update: string|null, shell: string, pack: { file: string, size: number },
 *   files: Array<{ path: string, size: number, sha256: string, offset: number, length: number, encoding: string }> }}
 */
function readManifest(m, { version = null } = {}) {
  checkHead(m, version);
  if (m.pack?.file !== GAME_FILES.pack || !isCount(m.pack?.size)) fail('pack', 'no pack');
  const pack = { file: m.pack.file, size: m.pack.size };
  return {
    channel: m.channel,
    version: m.version,
    update: typeof m.update === 'string' && /^\d+\.\d+\.\d+$/.test(m.update) ? m.update : null,
    shell: m.shell,
    pack,
    files: checkFiles(m.files, { pack }),
  };
}

function readSeed(s) {
  checkHead(s, null);
  return { channel: s.channel, version: s.version, shell: s.shell, files: checkFiles(s.files) };
}

function parseManifestFile(bytes, opts) {
  let json;
  try { json = JSON.parse(zlib.gunzipSync(bytes).toString('utf8')); } catch { fail('shape', 'the manifest does not read'); }
  return readManifest(json, opts);
}

function encodeFile(filePath, bytes) {
  const quality = TEXT_FILE_RE.test(filePath) ? TEXT_QUALITY : MEDIA_QUALITY;
  const br = zlib.brotliCompressSync(bytes, {
    params: { [zlib.constants.BROTLI_PARAM_QUALITY]: quality, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: bytes.length },
  });
  return br.length < bytes.length ? { encoding: 'br', data: br } : { encoding: 'raw', data: Buffer.from(bytes) };
}

function decodeFile(entry, data) {
  let bytes;
  if (data.length !== entry.length) fail('hash', `${entry.path}: ${data.length} bytes where the pack holds ${entry.length}`);
  try { bytes = entry.encoding === 'br' ? zlib.brotliDecompressSync(data) : Buffer.from(data); } catch { fail('hash', `${entry.path} does not decode`); }
  if (bytes.length !== entry.size || sha256(bytes) !== entry.sha256) fail('hash', `${entry.path} is not the file the manifest names`);
  return bytes;
}

/**
 * @param {ReturnType<typeof readManifest>} manifest
 * @param {{ seed: Map<string, string>, own?: Map<string, string> }} have
 */
function planUpdate(manifest, { seed, own = new Map() }) {
  const ownBySha = new Map(), seedBySha = new Map();
  for (const [p, h] of own) if (!ownBySha.has(h)) ownBySha.set(h, p);
  for (const [p, h] of seed) if (!seedBySha.has(h)) seedBySha.set(h, p);
  const plan = { seed: [], carry: [], fetch: [], bytes: 0 };
  for (const e of manifest.files) {
    if (seed.get(e.path) === e.sha256) plan.seed.push(e);
    else if (ownBySha.has(e.sha256)) plan.carry.push({ ...e, from: { own: true, path: ownBySha.get(e.sha256) } });
    else if (seedBySha.has(e.sha256)) plan.carry.push({ ...e, from: { own: false, path: seedBySha.get(e.sha256) } });
    else { plan.fetch.push(e); plan.bytes += e.length; }
  }
  return plan;
}

function planRanges(entries, { gap = RANGE_GAP, max = RANGE_MAX } = {}) {
  const sorted = [...entries].filter((e) => e.length > 0).sort((a, b) => a.offset - b.offset);
  const ranges = [];
  let cur = null;
  for (const e of sorted) {
    const end = e.offset + e.length;
    if (cur && e.offset - cur.end <= gap && end - cur.start <= max) {
      cur.end = Math.max(cur.end, end);
      cur.entries.push(e);
    } else {
      cur = { start: e.offset, end, entries: [e] };
      ranges.push(cur);
    }
  }
  return ranges;
}

function checkRangeAnswer({ status, contentRange, bytes }, { start, end, size }) {
  if (status !== 206) fail('range', `the pack answered ${status} to a range`);
  if (contentRange !== `bytes ${start}-${end - 1}/${size}`) fail('range', `the pack answered ${contentRange} for bytes ${start}-${end - 1}/${size}`);
  if (bytes.length !== end - start) fail('range', `${bytes.length} bytes for a range of ${end - start}`);
  return bytes;
}

function routeFor({ seed, manifest, failed = [] }) {
  if (!seed) return { route: 'installer', why: 'this copy carries no game index' };
  if (manifest.channel !== GAME_CHANNEL) return { route: 'installer', why: `channel ${manifest.channel}` };
  if (manifest.shell !== seed.shell) return { route: 'installer', why: 'the release changes the app itself' };
  if (failed.includes(manifest.version)) return { route: 'installer', why: `the channel failed on v${manifest.version} here` };
  return { route: 'game', why: '' };
}

function deltaOf(prev, next) {
  const had = new Set(prev.files.map((f) => f.sha256));
  let bytes = 0, files = 0;
  for (const f of next.files) if (!had.has(f.sha256)) { files++; bytes += f.length; }
  return { files, bytes, total: next.pack.size, share: next.pack.size ? bytes / next.pack.size : 0 };
}

function gameAssetsOf(release) {
  const manifest = releaseAssetUrl(release, GAME_FILES.manifest);
  const pack = releaseAssetUrl(release, GAME_FILES.pack);
  const packSize = (Array.isArray(release?.assets) ? release.assets : []).find((a) => a?.name === GAME_FILES.pack)?.size;
  return manifest && pack && isCount(packSize) ? { manifest, pack, packSize } : null;
}

const versionOfTag = (tag) => (parseReleaseTag(tag) ? String(tag).trim().replace(/^app-v/, '') : null);

module.exports = {
  GAME_CHANNEL, GAME_FILES, GAME_ENTRY, ENCODINGS, TEXT_FILE_RE, TEXT_QUALITY, MEDIA_QUALITY, RANGE_GAP, RANGE_MAX,
  GameChannelError, sha256, isSafeGamePath, readManifest, readSeed, parseManifestFile, encodeFile, decodeFile,
  planUpdate, planRanges, checkRangeAnswer, routeFor, deltaOf, gameAssetsOf, versionOfTag,
};
