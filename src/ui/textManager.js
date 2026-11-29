export const TextCollections = Object.freeze({
  Internal: 'Internal', TextRSC: 'TextRSC', TextFlats: 'TextFlats', TextQuests: 'TextQuests', TextLocations: 'TextLocations',
  TextSettings: 'TextSettings', TextSpells: 'TextSpells', TextItems: 'TextItems', TextMagicItems: 'TextMagicItems', Factions: 'Factions',
  Port: 'Port',
});

export const DEFAULT_COLLECTION_NAMES = Object.freeze({
  Internal: 'Internal_Strings', TextRSC: 'Internal_RSC', TextFlats: 'Internal_Flats', TextQuests: 'Internal_Quests',
  TextLocations: 'Internal_Locations', TextSettings: 'Internal_Settings', TextSpells: 'Internal_Spells', TextItems: 'Internal_Items',
  TextMagicItems: 'Internal_MagicItems', Factions: 'Internal_Factions', Port: 'Port_Strings',
});

export const LOCALIZED_TEXT_LOOKUP_ERROR = '<LocaleText-NotFound>';

export const BASE_LOCALE = 'en';
export const PSEUDO_LOCALE = 'qps-ploc';

const _runtime = new Map(Object.entries(DEFAULT_COLLECTION_NAMES));

export function runtimeCollectionName(collection) { return _runtime.get(collection) ?? _runtime.get(TextCollections.Internal); }
export function setRuntimeCollectionName(collection, name) {
  if (!Object.hasOwn(DEFAULT_COLLECTION_NAMES, collection)) throw new Error(`unknown text collection '${collection}'`);
  _runtime.set(collection, name || DEFAULT_COLLECTION_NAMES[collection]);
  _listCache.clear();
}
export function defaultCollectionName(collection) {
  if (collection === TextCollections.TextFlats) return DEFAULT_COLLECTION_NAMES.Internal;
  return DEFAULT_COLLECTION_NAMES[collection] ?? DEFAULT_COLLECTION_NAMES.Internal;
}

const _tables = new Map();
const _infos = new Map();
const _listCache = new Map();
const _listeners = new Set();
let _locale = BASE_LOCALE;

export function registerLocale(info) {
  if (!info?.code || typeof info.code !== 'string') throw new Error('a locale needs a code');
  const prev = _infos.get(info.code) ?? {};
  _infos.set(info.code, Object.freeze({ dir: 'ltr', source: 'community', ...prev, ...info }));
  return _infos.get(info.code);
}
export const localeInfo = (code = _locale) => _infos.get(code) ?? null;
export const availableLocales = () => [..._infos.values()];
export const currentLocale = () => _locale;

export function localeChain(code = _locale) {
  const out = [];
  const parts = String(code || BASE_LOCALE).split('-');
  for (let n = parts.length; n > 0; n--) out.push(parts.slice(0, n).join('-'));
  if (!out.includes(BASE_LOCALE)) out.push(BASE_LOCALE);
  return out;
}

export function setLocale(code) {
  const next = code || BASE_LOCALE;
  if (next === _locale) return false;
  _locale = next;
  _listCache.clear();
  _revision++;
  chooseGrammar();
  for (const fn of [..._listeners]) { try { fn(next); } catch (err) { console.error('[text] a locale listener threw:', err?.message ?? err); } }
  return true;
}
export function onLocaleChange(fn) { _listeners.add(fn); return () => _listeners.delete(fn); }

export function localeTable(locale, name, { create = false } = {}) {
  let set = _tables.get(locale);
  if (!set) { if (!create) return null; set = new Map(); _tables.set(locale, set); }
  let table = set.get(name);
  if (!table && create) { table = new Map(); set.set(name, table); }
  return table ?? null;
}
export function patchStringTable(table, rows) {
  let n = 0;
  for (const [k, v] of rows instanceof Map ? rows : rows ?? []) { table.set(k, v); n++; }
  return n;
}
export function patchLocaleTable(locale, name, rows) {
  const n = patchStringTable(localeTable(locale, name, { create: true }), rows);
  if (n) { _listCache.clear(); _revision++; }
  return n;
}
export function clearLocaleTables(locale) {
  const had = _tables.delete(locale);
  if (_docs.delete(locale) || had) { _listCache.clear(); _revision++; }
}

const _docs = new Map();
let _revision = 0;
export const textRevision = () => _revision;
export function setLocaleDocuments(locale, docs) { _docs.set(locale, new Map(docs)); _revision++; }
export function localeDocument(kind, name, code = _locale) {
  for (const loc of localeChain(code)) {
    const v = _docs.get(loc)?.get(`${kind}:${name}`);
    if (v !== undefined) return v;
  }
  return null;
}

function readTable(name, key, chain = localeChain()) {
  const k = String(key);
  for (const loc of chain) {
    const v = _tables.get(loc)?.get(name)?.get(k);
    if (v !== undefined) return v;
  }
  return undefined;
}

export function tryGetLocalizedText(collection, key) { return readTable(runtimeCollectionName(collection), key); }

export function getLocalizedText(key, collection = TextCollections.Internal, exception = false) {
  const v = readTable(runtimeCollectionName(collection), key) ?? readTable(defaultCollectionName(collection), key);
  if (v !== undefined) return v;
  if (exception) throw new Error(`Localized text not found for collection='${collection}', key='${key}'`);
  return LOCALIZED_TEXT_LOOKUP_ERROR;
}

export function getLocalizedTextWithReversion(key, collection = TextCollections.Internal, exception = false, reversion = null) {
  const v = readTable(runtimeCollectionName(collection), key) ?? readTable(defaultCollectionName(collection), key);
  if (v !== undefined) return v;
  if (reversion) return reversion;
  if (exception) throw new Error(`Localized text not found for collection='${collection}', key='${key}'`);
  return LOCALIZED_TEXT_LOOKUP_ERROR;
}

export function splitTextList(textList) { return String(textList).replace(/[\n\r]+$/, '').split(/\r\n|\r|\n/); }

export function getLocalizedTextList(key, collection = TextCollections.Internal, exception = true, reversion = null) {
  const name = runtimeCollectionName(collection);
  const cacheKey = `${_locale}\u0000${name}\u0000${key}`;
  const hit = _listCache.get(cacheKey);
  if (hit) return hit;
  const v = readTable(name, key);
  if (v === undefined) {
    if (reversion) return reversion;
    if (exception) throw new Error(`${name}${key} array text not found`);
    return null;
  }
  const list = Object.freeze(splitTextList(v));
  _listCache.set(cacheKey, list);
  return list;
}

export function getLocalizedTextListFromKeyArray(keyArray, collection = TextCollections.Internal, exception = true) {
  if (!keyArray?.length) { if (exception) throw new Error('keyArray is null or empty'); return null; }
  const name = runtimeCollectionName(collection);
  const out = [];
  for (const key of keyArray) {
    const v = readTable(name, key);
    if (v === undefined) { if (exception) throw new Error(`Text for key ${key} not found`); return null; }
    out.push(v);
  }
  return out;
}

export function getLocalizedRegionName(regionIndex, canonical) {
  const list = getLocalizedTextList('regionNames', TextCollections.Internal, false);
  if (!list?.length || !Number.isInteger(regionIndex) || regionIndex < 0 || regionIndex >= list.length) return canonical(regionIndex);
  return list[regionIndex];
}
export const getLocalizedLocationName = (mapId, fallback) => tryGetLocalizedText(TextCollections.TextLocations, mapId) ?? fallback;
export const getLocalizedSpellName = (id, standardName) => tryGetLocalizedText(TextCollections.TextSpells, id) ?? standardName;
export const getLocalizedItemName = (id, fallback) => tryGetLocalizedText(TextCollections.TextItems, id) ?? fallback;
export const getLocalizedMagicItemName = (id, fallback) => tryGetLocalizedText(TextCollections.TextMagicItems, id) ?? fallback;
export const getLocalizedFactionName = (id, fallback) => tryGetLocalizedText(TextCollections.Factions, id) ?? fallback;
const _customEnemyNameText = [];
export function registerCustomEnemyNameText(fn) {
  if (typeof fn !== 'function') throw new Error('registerCustomEnemyNameText: a function of the enemy id');
  _customEnemyNameText.unshift(fn);
  return () => { const i = _customEnemyNameText.indexOf(fn); if (i >= 0) _customEnemyNameText.splice(i, 1); };
}
export function getLocalizedEnemyName(enemyId, fallback) {
  const id = Number(enemyId);
  if (!Number.isInteger(id)) return fallback;
  if (!((id >= 0 && id <= 42) || (id >= 128 && id <= 146))) {
    for (const fn of _customEnemyNameText) {
      const name = fn(id);
      if (typeof name === 'string' && name !== '') return name;
    }
    return fallback;
  }
  const row = getLocalizedTextList('enemyNames', TextCollections.Internal, false)?.[id < 128 ? id : 43 + id - 128];
  return row ?? fallback;
}

const _fonts = new Map();
let _forceSdf = null;
export function setSdfForcer(fn) { _forceSdf = typeof fn === 'function' ? fn : null; }
const fontKey = (locale, fontName) => `${fontName}_${locale}`;
export function registerLocalizedFont(locale, fontName, font) {
  if (locale == null || font == null) { console.error('RegisterLocalizedFont() locale and font cannot be null.'); return; }
  _fonts.set(fontKey(locale, fontName), font);
  _forceSdf?.();
}
export const hasLocalizedFont = (fontName, locale = _locale) => locale != null && _fonts.has(fontKey(locale, fontName));
export const getLocalizedFont = (fontName, locale = _locale) => (locale == null ? null : _fonts.get(fontKey(locale, fontName)) ?? null);

const CSV_LINE = /(?:\n|^)([^",\n]*),((?:"[^"]*")+|[^",\n]*)/g;
const trimCrLf = (s) => s.replace(/^[\r\n]+|[\r\n]+$/g, '');
function unescapeCsvValue(value) {
  if (value.length > 0 && value[0] === '"') return value.substring(1, value.length - 1).replaceAll('""', '"');
  return value;
}
export function parseStringTableCsv(csvText) {
  const rows = [];
  for (const m of String(csvText ?? '').matchAll(CSV_LINE)) rows.push([trimCrLf(m[1]), trimCrLf(unescapeCsvValue(m[2]))]);
  if (rows.length > 0 && rows[0][0] === 'Key' && rows[0][1] === 'Value') rows.shift();
  return rows;
}
export function loadStringTableCsv(csvText) {
  if (csvText == null) return null;
  const s = String(csvText).replace(/^\uFEFF/, '');
  if (!s) return null;
  try { return parseStringTableCsv(s); } catch (err) {
    console.error(`Could not parse CSV. Exception message: ${err?.message ?? err}`);
    return null;
  }
}
export function formatStringTableCsv(rows) {
  let out = 'Key,Value\n';
  for (const [k, v] of rows instanceof Map ? rows : rows ?? []) {
    const key = String(k), value = String(v);
    if (/[",\r\n]/.test(key)) throw new Error(`a string-table key cannot hold a comma, quote or line break: ${JSON.stringify(key)}`);
    if (/^[\r\n]|[\r\n]$/.test(value)) throw new Error(`a string-table value cannot begin or end with a line break: ${key}`);
    out += `${key},"${value.replaceAll('"', '""')}"\n`;
  }
  return out;
}
export function loadStringTableDictionary(csvText) {
  const dict = new Map();
  for (const [k, v] of loadStringTableCsv(csvText) ?? []) {
    if (dict.has(k)) throw new Error(`An item with the same key has already been added. Key: ${k}`);
    dict.set(k, v);
  }
  return dict;
}

export class GrammarRules {
  processGrammar(text) { return text; }
  setHeroGenderGetter(getter) { GrammarManager.heroGender = typeof getter === 'function' ? getter : null; }
  setNPCGenderGetter(getter) { GrammarManager.npcGender = typeof getter === 'function' ? getter : null; }
}
export class DefaultGrammarRules extends GrammarRules {}
const DEFAULT_GRAMMAR = new DefaultGrammarRules();
export const GrammarManager = { grammarProcessor: DEFAULT_GRAMMAR, heroGender: null, npcGender: null };
export const processGrammar = (text) => GrammarManager.grammarProcessor.processGrammar(text);

// Registrations survive _resetTextManagerForTests, as an import does.
const _grammars = new Map();
export function registerGrammarRules(language, rules) { _grammars.set(language, rules); chooseGrammar(); }
function chooseGrammar() {
  for (const loc of localeChain(_locale)) {
    const rules = _grammars.get(loc) ?? _grammars.get(loc.split('-')[0]);
    if (rules) { GrammarManager.grammarProcessor = rules; return; }
  }
  GrammarManager.grammarProcessor = DEFAULT_GRAMMAR;
}

export function localizedText(key, en = '', collection = TextCollections.Internal) {
  const v = readTable(runtimeCollectionName(collection), key) ?? readTable(defaultCollectionName(collection), key);
  if (v !== undefined) return v;
  return _locale === PSEUDO_LOCALE ? pseudoLocalize(en) : en;
}
export function localizedTextList(key, en, collection = TextCollections.Internal) {
  const list = getLocalizedTextList(key, collection, false, null);
  if (list) return list;
  return _locale === PSEUDO_LOCALE ? Object.freeze(en.map((s) => pseudoLocalize(s))) : en;
}

export function t(key, en, args = null) {
  const v = readTable(runtimeCollectionName(TextCollections.Port), key);
  const pattern = v ?? en;
  const pseudo = v === undefined && _locale === PSEUDO_LOCALE;
  return formatMessage(pattern, args, { locale: intlLocale(), pseudo });
}

/**
 * @template {Record<string, string>} T
 * @param {T} en
 * @param {string} [collection]
 * @returns {Readonly<T>}
 */
export function localizedStrings(en, collection = TextCollections.Internal) {
  const out = {};
  for (const [key, value] of Object.entries(en)) {
    Object.defineProperty(out, key, { enumerable: true, get: () => localizedText(key, value, collection) });
  }
  return /** @type {Readonly<T>} */ (Object.freeze(out));
}

export function localizedTable(entries, collection = TextCollections.Internal) {
  const out = {};
  for (const [name, entry] of Object.entries(entries)) {
    const get = typeof entry === 'function' ? entry : () => localizedText(entry[0], entry[1], collection);
    Object.defineProperty(out, name, { enumerable: true, get });
  }
  return Object.freeze(out);
}

export function formatText(pattern, ...args) {
  return String(pattern).replace(/\{(\d+)(?::(0+))?\}/g, (whole, i, zeros) => {
    if (Number(i) >= args.length) return whole;
    const v = args[Number(i)];
    if (!zeros || !Number.isFinite(Number(v))) return String(v ?? '');
    const n = Number(v);
    return (n < 0 ? '-' : '') + String(Math.abs(Math.round(n))).padStart(zeros.length, '0');
  });
}

export function tIn(code, key, en, args = null) {
  const v = readTable(runtimeCollectionName(TextCollections.Port), key, localeChain(code));
  return formatMessage(v ?? en, args, { locale: intlLocale(code), pseudo: v === undefined && code === PSEUDO_LOCALE });
}

export const intlLocale = (code = _locale) => (code === PSEUDO_LOCALE ? BASE_LOCALE : code);
const _numberFormats = new Map();
export function formatNumber(n, options = null) {
  const loc = intlLocale();
  const key = `${loc}|${options ? JSON.stringify(options) : ''}`;
  let f = _numberFormats.get(key);
  if (!f) { f = new Intl.NumberFormat(loc, options ?? undefined); _numberFormats.set(key, f); }
  return f.format(n);
}
const _pluralRules = new Map();
function pluralRules(locale, type) {
  const key = `${locale}|${type}`;
  let r = _pluralRules.get(key);
  if (!r) { r = new Intl.PluralRules(locale, { type }); _pluralRules.set(key, r); }
  return r;
}

const _parsed = new Map();
export function parseMessage(pattern) {
  const hit = _parsed.get(pattern);
  if (hit) return hit;
  const src = String(pattern);
  let i = 0;
  const ws = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  const fail = (what) => { throw new Error(`message pattern: ${what} at ${i} in "${src}"`); };
  function message(inPlural) {
    const nodes = [];
    let text = '';
    const flush = () => { if (text) { nodes.push(text); text = ''; } };
    while (i < src.length) {
      const c = src[i];
      if (c === '}') break;
      if (c === '{') { flush(); nodes.push(argument(inPlural)); continue; }
      if (c === '#' && inPlural) { flush(); nodes.push({ pound: true }); i++; continue; }
      if (c === "'") {
        const next = src[i + 1];
        if (next === "'") { text += "'"; i += 2; continue; }
        if (next === '{' || next === '}' || (inPlural && next === '#')) {
          i++;
          while (i < src.length) {
            if (src[i] === "'") { if (src[i + 1] === "'") { text += "'"; i += 2; continue; } i++; break; }
            text += src[i++];
          }
          continue;
        }
      }
      text += c; i++;
    }
    flush();
    return nodes;
  }
  function argument(inPlural) {
    i++;
    ws();
    const start = i;
    while (i < src.length && !/[\s,}{]/.test(src[i])) i++;
    const name = src.slice(start, i);
    if (!name) fail('an argument without a name');
    ws();
    if (src[i] === '}') { i++; return { arg: name }; }
    if (src[i] !== ',') fail(`'${src[i] ?? 'end'}' after an argument name`);
    i++; ws();
    const ts = i;
    while (i < src.length && /[a-z]/i.test(src[i])) i++;
    const type = src.slice(ts, i);
    ws();
    if (type === 'number') {
      let style = '';
      if (src[i] === ',') { i++; ws(); const ss = i; while (i < src.length && src[i] !== '}') i++; style = src.slice(ss, i).trim(); }
      if (src[i] !== '}') fail('an unclosed number argument');
      i++;
      return { arg: name, type, style };
    }
    if (type !== 'plural' && type !== 'selectordinal' && type !== 'select') fail(`an unknown argument type '${type}'`);
    if (src[i] !== ',') fail(`no options for a ${type} argument`);
    i++; ws();
    let offset = 0;
    if (type !== 'select' && src.startsWith('offset:', i)) {
      i += 7; ws();
      const os = i; while (i < src.length && /[0-9]/.test(src[i])) i++;
      offset = Number(src.slice(os, i)); ws();
    }
    const options = new Map();
    while (i < src.length && src[i] !== '}') {
      const ks = i;
      while (i < src.length && !/[\s{}]/.test(src[i])) i++;
      const sel = src.slice(ks, i);
      if (!sel) fail('an option without a selector');
      ws();
      if (src[i] !== '{') fail(`option '${sel}' without a message`);
      i++;
      const branch = message(type === 'select' ? inPlural : true);
      if (src[i] !== '}') fail(`option '${sel}' unclosed`);
      i++; ws();
      options.set(sel, branch);
    }
    if (src[i] !== '}') fail(`an unclosed ${type} argument`);
    i++;
    if (!options.has('other')) fail(`a ${type} argument without an 'other' option`);
    return { arg: name, type, offset, options };
  }
  const tree = message(false);
  if (i < src.length) fail("an unmatched '}'");
  _parsed.set(pattern, tree);
  return tree;
}

export function formatMessage(pattern, args = null, { locale = BASE_LOCALE, pseudo = false } = {}) {
  let tree;
  try { tree = parseMessage(pattern); } catch (err) {
    console.error(`[text] ${err?.message ?? err}`);
    return String(pattern);
  }
  const lit = pseudo ? pseudoBody : (s) => s;
  const out = (nodes, pound) => {
    let s = '';
    for (const node of nodes) {
      if (typeof node === 'string') { s += lit(node); continue; }
      if (node.pound) { s += pound ?? '#'; continue; }
      const value = args?.[node.arg];
      if (!node.type) { s += value === undefined ? `{${node.arg}}` : String(value); continue; }
      if (node.type === 'number') {
        s += Number.isFinite(Number(value)) ? formatNumber(Number(value), node.style === 'integer' ? { maximumFractionDigits: 0 } : null) : String(value);
        continue;
      }
      if (node.type === 'select') { s += out(node.options.get(String(value)) ?? node.options.get('other'), pound); continue; }
      const n = Number(value);
      const exact = node.options.get(`=${n}`);
      const shown = n - node.offset;
      if (exact) { s += out(exact, String(shown)); continue; }
      const cat = Number.isFinite(shown) ? pluralRules(locale, node.type === 'selectordinal' ? 'ordinal' : 'cardinal').select(shown) : 'other';
      s += out(node.options.get(cat) ?? node.options.get('other'), String(shown));
    }
    return s;
  };
  const s = out(tree, null);
  return pseudo && s ? `[${s}]` : s;
}

const PSEUDO_KEEP = /%[A-Za-z][A-Za-z0-9]*|\{\d+\}|\[\/[^\]]*\]|={0,2}#?_{0,4}[A-Za-z][A-Za-z0-9.]*_(?=\W|$)|<[^>\s]{1,8}>|&[a-z]+;|&#\d+;/g;
const PSEUDO_MAP = {
  a: 'å', b: 'ƀ', c: 'ç', d: 'ð', e: 'é', f: 'ƒ', g: 'ĝ', h: 'ĥ', i: 'î', j: 'ĵ', k: 'ķ', l: 'ļ', m: 'ɱ', n: 'ñ', o: 'ö', p: 'þ',
  q: 'ǫ', r: 'ŕ', s: 'š', t: 'ţ', u: 'û', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
  A: 'Å', B: 'Ɓ', C: 'Ç', D: 'Ð', E: 'É', F: 'Ƒ', G: 'Ĝ', H: 'Ĥ', I: 'Î', J: 'Ĵ', K: 'Ķ', L: 'Ļ', M: 'Ṁ', N: 'Ñ', O: 'Ö', P: 'Þ',
  Q: 'Ǫ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Û', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
};
const pseudoRun = (s) => s.replace(/[A-Za-z]/g, (ch) => (/[aeiouAEIOU]/.test(ch) ? PSEUDO_MAP[ch] + PSEUDO_MAP[ch] : PSEUDO_MAP[ch]));
function pseudoBody(text) {
  const s = String(text ?? '');
  let out = '', last = 0;
  for (const m of s.matchAll(PSEUDO_KEEP)) { out += pseudoRun(s.slice(last, m.index)) + m[0]; last = m.index + m[0].length; }
  return out + pseudoRun(s.slice(last));
}
export function pseudoLocalize(text) {
  const s = String(text ?? '');
  return s ? `[${pseudoBody(s)}]` : s;
}

export function _resetTextManagerForTests() {
  _tables.clear(); _infos.clear(); _listCache.clear(); _listeners.clear(); _fonts.clear(); _parsed.clear();
  _runtime.clear(); for (const [k, v] of Object.entries(DEFAULT_COLLECTION_NAMES)) _runtime.set(k, v);
  _locale = BASE_LOCALE; _forceSdf = null; _docs.clear(); _revision = 0;
  GrammarManager.grammarProcessor = DEFAULT_GRAMMAR; GrammarManager.heroGender = null; GrammarManager.npcGender = null;
}
