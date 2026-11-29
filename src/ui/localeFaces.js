import { registerLocalizedFont, hasLocalizedFont, setSdfForcer, localeInfo, BASE_LOCALE, PSEUDO_LOCALE } from './textManager.js';
import { setValue } from '../platform/settings.js';
import { catalogLocale } from './localeCatalog.js';
import { createGlyphFace, canRasterise } from './glyphFace.js';

export const CLASSIC_FONT_NAMES = Object.freeze(['FONT0000', 'FONT0001', 'FONT0002', 'FONT0003', 'FONT0004']);

const LATIN = ['"Segoe UI"', '"Noto Sans"', 'Roboto', '"Helvetica Neue"', 'Arial', '"DejaVu Sans"', 'sans-serif'];
export const FACE_FAMILIES = Object.freeze({
  latin: LATIN,
  cyrillic: LATIN,
  greek: LATIN,
  ja: ['"Hiragino Sans"', '"Hiragino Kaku Gothic ProN"', '"Yu Gothic UI"', '"Yu Gothic"', 'Meiryo', '"Noto Sans CJK JP"', '"Noto Sans JP"', 'sans-serif'],
  'zh-Hans': ['"PingFang SC"', '"Microsoft YaHei UI"', '"Microsoft YaHei"', '"Noto Sans CJK SC"', '"Noto Sans SC"', '"Source Han Sans SC"', 'sans-serif'],
  'zh-Hant': ['"PingFang TC"', '"Microsoft JhengHei UI"', '"Microsoft JhengHei"', '"Noto Sans CJK TC"', '"Noto Sans TC"', '"Source Han Sans TC"', 'sans-serif'],
  hangul: ['"Apple SD Gothic Neo"', '"Malgun Gothic"', '"Noto Sans CJK KR"', '"Noto Sans KR"', '"Source Han Sans K"', 'sans-serif'],
});

export function faceFamilyFor(code) {
  const list = FACE_FAMILIES[code] ?? FACE_FAMILIES[localeInfo(code)?.script ?? catalogLocale(code)?.script] ?? LATIN;
  return list.join(', ');
}

const forceSdf = () => setValue('GUI', 'SDFFontRendering', true);

const _faces = new Map();
export function installLocaleFaces(code, { createFace = createGlyphFace, canDraw = canRasterise } = {}) {
  if (!code || code === BASE_LOCALE || !canDraw()) return false;
  setSdfForcer(forceSdf);
  let face = _faces.get(code);
  if (!face) {
    face = createFace(faceFamilyFor(code), { name: `locale-${code}`, lang: code === PSEUDO_LOCALE ? BASE_LOCALE : code, weight: 500 });
    _faces.set(code, face);
  }
  for (const n of CLASSIC_FONT_NAMES) if (!hasLocalizedFont(n, code)) registerLocalizedFont(code, n, face);
  return true;
}

export function _resetLocaleFacesForTests() { _faces.clear(); }
