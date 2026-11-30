// @ts-check
import { TITLES, AURAS } from './identityToken.js';

export const INSIGNIA = Object.freeze([
  Object.freeze({ id: 'title:barmaster', kind: 'title', key: 'barmaster', price: 100, currency: 'favor' }),
  Object.freeze({ id: 'title:legendarybartender', kind: 'title', key: 'legendarybartender', price: 500, currency: 'favor' }),
  Object.freeze({ id: 'title:gatebreaker', kind: 'title', key: 'gatebreaker', price: 30 }),
  Object.freeze({ id: 'aura:dagonfire', kind: 'aura', key: 'dagonfire', price: 50 }),
  Object.freeze({ id: 'title:cromwarksurvivor', kind: 'title', key: 'cromwarksurvivor', price: 15, currency: 'nyx' }),
  Object.freeze({ id: 'title:heartwarden', kind: 'title', key: 'heartwarden', price: 30, currency: 'nyx' }),
  Object.freeze({ id: 'aura:hearthfire', kind: 'aura', key: 'hearthfire', price: 25, currency: 'honor' }),
  Object.freeze({ id: 'aura:nyxveil', kind: 'aura', key: 'nyxveil', price: 60, currency: 'nyx' }),
]);
export const insigniaById = (id) => INSIGNIA.find((r) => r.id === id) ?? null;
export const insigniaVocabularyOk = () => INSIGNIA.every((r) => (r.kind === 'title' ? TITLES.includes(r.key) : AURAS.includes(r.key)));

export const INSIGNIA_COLUMN_MAX = INSIGNIA.map((r) => r.id).join(' ').length;

/**
 * @param {unknown} column
 * @returns {string[]}
 */
export function insigniaHeld(column) {
  if (typeof column !== 'string' || !column || column.length > INSIGNIA_COLUMN_MAX) return [];
  const out = [];
  for (const w of column.split(' ')) if (insigniaById(w) && !out.includes(w)) out.push(w);
  return out;
}
export const insigniaWith = (column, id) => [...insigniaHeld(column).filter((w) => w !== id), id].join(' ');
export const insigniaKeys = (column, kind) => { const held = insigniaHeld(column); return INSIGNIA.filter((r) => r.kind === kind && held.includes(r.id)).map((r) => r.key); };

/**
 * @param {{ id: string, price: number }} offer
 * @param {{ held: string[], stones: number, online: boolean }} state
 */
export function insigniaRefusal(offer, { held, stones, online }) {
  if (!offer || !insigniaById(offer.id)) return 'gone';
  if (Array.isArray(held) && held.includes(offer.id)) return 'owned';
  if (!online) return 'offline';
  if (!(stones >= offer.price)) return 'stones';
  return null;
}

export const BROKER_RID_RE = /^b[a-z0-9]{15,31}$/;
export function mintBrokerRid(rand = (b) => globalThis.crypto.getRandomValues(b)) {
  const b = new Uint8Array(15);
  rand(b);
  return `b${[...b].map((x) => (x % 36).toString(36)).join('')}`;
}
