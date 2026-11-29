import { registerLocale, patchLocaleTable, setLocale, loadStringTableCsv, localeChain, localeInfo, clearLocaleTables, registerLocalizedFont, currentLocale, setLocaleDocuments, localeDocument, BASE_LOCALE, PSEUDO_LOCALE } from './textManager.js';
import { LOCALE_CATALOG, localeFileOf, resolveLocale, localeForBrowser, catalogLocale } from './localeCatalog.js';
import { getPref } from './uiPrefs.js';
import { installLocaleFaces } from './localeFaces.js';
import { createGlyphFace } from './glyphFace.js';
import { PACK_KIND, classifyPackFile } from './translationPacks.js';
import * as packStore from './translationStore.js';
import '../systems/grammar/frenchGrammar.js';

const IN_BROWSER = typeof window !== 'undefined';
const FILES = IN_BROWSER ? import.meta.glob('../../locales/*/*.csv', { query: '?raw', import: 'default' }) : {};
const BUNDLED_TEXT = IN_BROWSER ? import.meta.glob(['../../locales/*/pack/**/*.csv', '../../locales/*/pack/**/*.txt'], { query: '?raw', import: 'default' }) : {};
const BUNDLED_FONTS = IN_BROWSER ? import.meta.glob(['../../locales/*/pack/**/*.ttf', '../../locales/*/pack/**/*.otf'], { query: '?url', import: 'default' }) : {};
const BUNDLED_META = IN_BROWSER ? import.meta.glob('../../locales/*/pack/PACK.json', { eager: true, import: 'default' }) : {};
const TRANSLATORS = IN_BROWSER ? import.meta.glob('../../locales/*/translators.json', { eager: true, import: 'default' }) : {};

export function indexLocaleFiles(glob) {
  const byCode = new Map();
  for (const [path, load] of Object.entries(glob ?? {})) {
    const f = localeFileOf(path);
    if (!f || f.code === BASE_LOCALE) continue;
    if (!byCode.has(f.code)) byCode.set(f.code, []);
    byCode.get(f.code).push({ table: f.table, load });
  }
  return byCode;
}
let byCode = indexLocaleFiles(FILES);

export function indexBundledPacks({ text = {}, fonts = {}, meta = {} } = {}) {
  const out = new Map();
  const at = (path) => /locales\/([^/]+)\/pack\/(.+)$/.exec(String(path).replace(/\\/g, '/'));
  for (const [path, m] of Object.entries(meta)) {
    const hit = at(path);
    if (hit && hit[1] !== BASE_LOCALE && m && typeof m === 'object') out.set(hit[1], { meta: m, files: [] });
  }
  for (const [glob, font] of [[text, false], [fonts, true]]) {
    for (const [path, load] of Object.entries(glob)) {
      const hit = at(path);
      const pack = hit && out.get(hit[1]);
      const f = pack && classifyPackFile(hit[2]);
      if (f && (font === (f.kind === PACK_KIND.FONT))) pack.files.push({ ...f, load, font });
    }
  }
  return out;
}
let _bundled = indexBundledPacks({ text: BUNDLED_TEXT, fonts: BUNDLED_FONTS, meta: BUNDLED_META });
export const bundledPackFor = (code) => _bundled.get(code)?.meta ?? null;

export function indexTranslators(glob = {}) {
  const out = new Map();
  for (const [path, names] of Object.entries(glob)) {
    const hit = /locales\/([^/]+)\/translators\.json$/.exec(String(path).replace(/\\/g, '/'));
    const list = Array.isArray(names) ? names.filter((n) => typeof n === 'string' && n.trim()).map((n) => n.trim()) : [];
    if (hit && hit[1] !== BASE_LOCALE && list.length) out.set(hit[1], Object.freeze(list));
  }
  return out;
}
let _translators = indexTranslators(TRANSLATORS);

let _packs = new Map();
export const hasLocaleText = (code) => code === BASE_LOCALE || code === PSEUDO_LOCALE || (byCode.has(code) && !catalogLocale(code)?.drafting)
  || ((_packs.has(code) || _bundled.has(code)) && !!catalogLocale(code));

const localeRecord = (info) => ({ ...info, pack: _packs.get(info.code) ?? null, bundled: bundledPackFor(info.code), translators: _translators.get(info.code) ?? [] });

let _registered = false;
export function registerLocales() {
  if (_registered) return;
  _registered = true;
  for (const info of LOCALE_CATALOG) if (hasLocaleText(info.code)) registerLocale(localeRecord(info));
}
export async function refreshPacks() {
  _packs = await packStore.installedPacks();
  for (const info of LOCALE_CATALOG) if (hasLocaleText(info.code)) registerLocale(localeRecord(info));
  return _packs;
}
export const installedPackFor = (code) => _packs.get(code) ?? null;

export const localePackText = (kind, name, code = currentLocale()) => localeDocument(kind, name, code);

async function packFontFace(tag, name, bytes) {
  if (typeof globalThis.FontFace !== 'function') return null;
  try {
    const family = `dfu-pack-${tag}-${name}`;
    const face = new globalThis.FontFace(family, bytes);
    await face.load();
    globalThis.document?.fonts?.add?.(face);
    return createGlyphFace(`"${family}"`, { name: `pack-${tag}-${name}`, lang: tag });
  } catch (err) {
    console.warn(`[text] the pack's ${name} did not load - the language's own face stands:`, err?.message ?? err);
    return null;
  }
}

async function patchPackFiles(tag, files, text) {
  for (const f of files) {
    if (f.kind === PACK_KIND.TABLE) {
      const rows = loadStringTableCsv(f.data);
      if (rows) patchLocaleTable(tag, f.name, rows);
    } else if (f.kind === PACK_KIND.FONT) {
      const face = await packFontFace(tag, f.name, f.data);
      if (face) registerLocalizedFont(tag, f.name, face);
    } else {
      text.set(`${f.kind}:${f.name}`, f.data);
    }
  }
}
async function bundledFiles(tag) {
  const pack = _bundled.get(tag);
  if (!pack) return [];
  const files = pack.files.filter((f) => !f.font || typeof globalThis.FontFace === 'function');
  return (await Promise.all(files.map(async (f) => {
    const got = await f.load();
    if (!f.font) return { kind: f.kind, name: f.name, data: got };
    try {
      return { kind: f.kind, name: f.name, data: await (await fetch(got)).arrayBuffer() };
    } catch (err) {
      console.warn(`[text] the bundled pack's ${f.name} did not fetch - the language's own face stands:`, err?.message ?? err);
      return null;
    }
  }))).filter(Boolean);
}
async function applyPack(tag) {
  if (!_packs.has(tag) && !_bundled.has(tag)) return;
  const text = new Map();
  await patchPackFiles(tag, await bundledFiles(tag), text);
  if (_packs.has(tag)) await patchPackFiles(tag, await packStore.packFiles(tag), text);
  setLocaleDocuments(tag, text);
}

const _loaded = new Map();
export function loadLocaleText(code) {
  const jobs = [];
  for (const tag of localeChain(code)) {
    if (!byCode.has(tag) && !_packs.has(tag) && !_bundled.has(tag)) continue;
    if (!_loaded.has(tag)) {
      _loaded.set(tag, Promise.all((byCode.get(tag) ?? []).map(async ({ table, load }) => {
        const rows = loadStringTableCsv(await load());
        if (rows) patchLocaleTable(tag, table, rows);
      })).then(() => applyPack(tag)).catch((err) => { _loaded.delete(tag); throw err; }));
    }
    jobs.push(_loaded.get(tag));
  }
  return Promise.all(jobs);
}

export async function reloadLocaleText(code) {
  clearLocaleTables(code);
  _loaded.delete(code);
  await loadLocaleText(code);
}

export async function installTranslationPack(code, entries, opts = {}) {
  if (!catalogLocale(code) || code === BASE_LOCALE || catalogLocale(code).hidden) throw new Error(`${code} is not a language a pack can be installed for`);
  const record = await packStore.installPack(code, entries, opts);
  await refreshPacks();
  await reloadLocaleText(code);
  return record;
}
export async function removeTranslationPack(code) {
  const had = await packStore.removePack(code);
  await refreshPacks();
  await reloadLocaleText(code);
  return had;
}

export function applyDocumentLanguage(code) {
  const html = globalThis.document?.documentElement;
  if (!html) return;
  html.lang = code === PSEUDO_LOCALE ? BASE_LOCALE : code;
  html.dir = localeInfo(code)?.dir ?? 'ltr';
}

export async function switchLocale(wanted) {
  registerLocales();
  const code = resolveLocale(wanted, hasLocaleText);
  await loadLocaleText(code);
  installLocaleFaces(code);
  setLocale(code);
  applyDocumentLanguage(code);
  return code;
}

export function browserLanguages() {
  const nav = globalThis.navigator;
  return nav?.languages?.length ? [...nav.languages] : [nav?.language].filter(Boolean);
}

export async function initLocale(params = null, { languages = browserLanguages() } = {}) {
  try {
    _packs = await packStore.installedPacks();
    const code = await switchLocale(params?.get?.('lang') ?? getPref('language'));
    if (code === BASE_LOCALE && !params?.has?.('lang') && !getPref('languageOffered')) {
      const offer = localeForBrowser(languages, hasLocaleText);
      if (offer) await loadLocaleText(offer).catch((err) => console.warn('[text] the offered language could not load:', err?.message ?? err));
    }
    return code;
  } catch (err) {
    console.error('[text] the language could not load; English stands:', err?.message ?? err);
    setLocale(BASE_LOCALE);
    applyDocumentLanguage(BASE_LOCALE);
    return BASE_LOCALE;
  }
}

export function _useLocaleFilesForTests(glob, bundled = {}) {
  byCode = indexLocaleFiles(glob);
  _bundled = indexBundledPacks(bundled);
  _translators = indexTranslators(bundled.translators);
  _registered = false;
  _loaded.clear();
  _packs = new Map();
}
