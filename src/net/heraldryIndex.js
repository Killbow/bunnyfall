// @ts-check
import { heraldryOf } from './heraldryLaw.js';

/**
 * @param {...any} sources
 * @returns {Map<string, {name: string|null, heraldry: {field: string, border: string, device: string}}>}
 */
export function heraldryIndex(...sources) {
  const out = new Map();
  const put = (g) => {
    const h = heraldryOf(g?.heraldry);
    if (h && typeof g.tag === 'string' && g.tag && !out.has(g.tag)) out.set(g.tag, { name: typeof g.name === 'string' ? g.name : null, heraldry: h });
  };
  const seat = (s) => { put(s?.holder?.guild); put(s?.battle?.guild); put(s?.battle?.against); };
  for (const src of sources) {
    if (!src || typeof src !== 'object') continue;
    put(src);
    seat(src);
    for (const s of Array.isArray(src.seats) ? src.seats : []) seat(s);
    for (const r of Array.isArray(src.standings) ? src.standings : []) put(r?.guild);
  }
  return out;
}

/**
 * @param {...any} sources
 * @returns {Map<string, {field: string, border: string, device: string}>}
 */
export function heraldryByTag(...sources) {
  return new Map([...heraldryIndex(...sources)].map(([tag, e]) => [tag, e.heraldry]));
}

/**
 * @param {Map<string, {name: string|null, heraldry: any}>} index
 * @param {string} tag
 * @param {string} [name]
 */
export function armsNamed(index, tag, name = undefined) {
  const e = index.get(tag);
  return e && (name === undefined || e.name === name) ? e.heraldry : null;
}
