// @ts-check
import { heraldryOf, heraldryText, heraldryKey } from '../net/heraldryLaw.js';
import { heraldryIndex, armsNamed } from '../net/heraldryIndex.js';
import { shieldSvg } from './heraldryArt.js';

export const HERALDRY_SWATCH_CLASS = 'dfherald';
export const HERALDRY_SWATCH_PX = 14;

export const heraldrySwatchSrc = (heraldry) => {
  const svg = shieldSvg(heraldry, { size: HERALDRY_SWATCH_PX });
  return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : '';
};

const painted = new WeakMap();
export function paintSwatch(img, heraldry) {
  const h = heraldryOf(heraldry);
  const key = h ? heraldryKey(h) : '';
  if (painted.get(img) === key) return !!h;
  painted.set(img, key);
  if (h) {
    img.src = heraldrySwatchSrc(h);
    img.alt = heraldryText(h);
    img.title = heraldryText(h);
  } else img.alt = '';
  img.style.display = h ? '' : 'none';
  return !!h;
}

export function heraldrySwatch(doc, heraldry, { size = HERALDRY_SWATCH_PX, className = HERALDRY_SWATCH_CLASS } = {}) {
  if (!heraldryOf(heraldry)) return null;
  const img = doc.createElement('img');
  img.className = className;
  img.setAttribute('width', String(size));
  img.setAttribute('height', String(Math.round(size * 1.04)));
  img.style.verticalAlign = 'middle';
  img.style.marginRight = '0.3em';
  paintSwatch(img, heraldry);
  return img;
}

/** @param {() => any[]} sources */
export function heraldryLookup(sources) {
  /** @type {any[]} */ let seen = [];
  let index = new Map();
  return (tag, name = undefined) => {
    if (typeof tag !== 'string' || !tag) return null;
    const now = sources() ?? [];
    if (now.length !== seen.length || now.some((x, i) => x !== seen[i])) { seen = [...now]; index = heraldryIndex(...now); }
    return armsNamed(index, tag, name);
  };
}

const CHRONICLE_FIRST = Object.freeze({
  contested: 'a', 'siege-forfeit': 'against', 'siege-void': 'holder',
  'fealty-sworn': 'vassal', 'fealty-broken': 'breaker', 'fealty-tribute': 'vassal', 'fealty-lapsed': 'vassal',
});
export function chronicleGuildOf(row) {
  const d = row?.data ?? {};
  if (row?.kind === 'siege-void' && d.battle === 'tourney') return null;
  const g = row?.kind === 'siege-voided' ? (d.restored ? d.holder : null) : d[CHRONICLE_FIRST[row?.kind] ?? 'guild'];
  return g && typeof g === 'object' && typeof g.tag === 'string' && g.tag ? g : null;
}
