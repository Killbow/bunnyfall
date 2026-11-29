export const LOCALE_CATALOG = Object.freeze([
  { code: 'en', name: 'English', englishName: 'English', script: 'latin', source: 'base' },
  { code: 'bg', name: 'Български', englishName: 'Bulgarian', script: 'cyrillic' },
  { code: 'zh-Hans', name: '简体中文', englishName: 'Chinese (Simplified)', script: 'han', drafting: true },
  { code: 'zh-Hant', name: '繁體中文', englishName: 'Chinese (Traditional)', script: 'han', drafting: true },
  { code: 'cs', name: 'Čeština', englishName: 'Czech', script: 'latin' },
  { code: 'da', name: 'Dansk', englishName: 'Danish', script: 'latin' },
  { code: 'nl', name: 'Nederlands', englishName: 'Dutch', script: 'latin', drafting: true },
  { code: 'fi', name: 'Suomi', englishName: 'Finnish', script: 'latin', drafting: true },
  { code: 'fr', name: 'Français', englishName: 'French', script: 'latin' },
  { code: 'de', name: 'Deutsch', englishName: 'German', script: 'latin' },
  { code: 'el', name: 'Ελληνικά', englishName: 'Greek', script: 'greek', drafting: true },
  { code: 'hu', name: 'Magyar', englishName: 'Hungarian', script: 'latin', drafting: true },
  { code: 'id', name: 'Bahasa Indonesia', englishName: 'Indonesian', script: 'latin' },
  { code: 'it', name: 'Italiano', englishName: 'Italian', script: 'latin' },
  { code: 'ja', name: '日本語', englishName: 'Japanese', script: 'han', drafting: true },
  { code: 'ko', name: '한국어', englishName: 'Korean', script: 'hangul' },
  { code: 'nb', name: 'Norsk bokmål', englishName: 'Norwegian', script: 'latin' },
  { code: 'pl', name: 'Polski', englishName: 'Polish', script: 'latin', drafting: true },
  { code: 'pt-BR', name: 'Português (Brasil)', englishName: 'Portuguese (Brazil)', script: 'latin' },
  { code: 'ro', name: 'Română', englishName: 'Romanian', script: 'latin' },
  { code: 'ru', name: 'Русский', englishName: 'Russian', script: 'cyrillic' },
  { code: 'es', name: 'Español', englishName: 'Spanish', script: 'latin' },
  { code: 'sv', name: 'Svenska', englishName: 'Swedish', script: 'latin', drafting: true },
  { code: 'tr', name: 'Türkçe', englishName: 'Turkish', script: 'latin', drafting: true },
  { code: 'uk', name: 'Українська', englishName: 'Ukrainian', script: 'cyrillic', drafting: true },
  { code: 'vi', name: 'Tiếng Việt', englishName: 'Vietnamese', script: 'latin', drafting: true },
  { code: 'qps-ploc', name: 'Pseudo', englishName: 'Pseudo-locale (testing)', script: 'latin', source: 'pseudo', hidden: true },
].map((l) => Object.freeze({ dir: 'ltr', source: 'machine', ...l })));

const BY_CODE = new Map(LOCALE_CATALOG.map((l) => [l.code, l]));
export const catalogLocale = (code) => BY_CODE.get(code) ?? null;

export function localeFileOf(path) {
  const m = /(?:^|\/)locales\/([A-Za-z0-9-]+)\/([A-Za-z0-9_]+)\.csv$/.exec(String(path ?? ''));
  return m ? { code: m[1], table: m[2] } : null;
}

export function resolveLocale(wanted, has = () => true) {
  const code = String(wanted ?? '');
  return BY_CODE.has(code) && has(code) ? code : 'en';
}

const CHINESE_TRADITIONAL_REGIONS = new Set(['TW', 'HK', 'MO']);
function catalogTagFor(tag) {
  const parts = String(tag ?? '').split(/[-_]/);
  const lang = parts[0].toLowerCase();
  if (lang === 'zh') {
    if (parts.some((p) => p.toLowerCase() === 'hant') || CHINESE_TRADITIONAL_REGIONS.has(parts[1]?.toUpperCase())) return 'zh-Hant';
    return 'zh-Hans';
  }
  if (lang === 'no' || lang === 'nn') return 'nb';
  return null;
}

export function localeForBrowser(languages, has = () => true) {
  const ok = (code) => !!code && code !== 'en' && !catalogLocale(code)?.hidden && BY_CODE.has(code) && has(code);
  for (const tag of languages ?? []) {
    const raw = String(tag ?? '');
    if (!raw) continue;
    const lang = raw.split(/[-_]/)[0].toLowerCase();
    if (lang === 'en') return null;
    const exact = LOCALE_CATALOG.find((l) => l.code.toLowerCase() === raw.toLowerCase())?.code;
    if (ok(exact)) return exact;
    const folded = catalogTagFor(raw);
    if (ok(folded)) return folded;
    const byLang = LOCALE_CATALOG.find((l) => l.code.split('-')[0].toLowerCase() === lang)?.code;
    if (ok(byLang)) return byLang;
  }
  return null;
}
