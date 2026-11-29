// @ts-check
// Token claims: `hn` house, `hc` member given name, `hb` 1 for a Bloodline, `hg` generation.
export const HOUSE_NAME_MAX = 24;
export const HOUSE_GIVEN_MAX = 20;
export const HOUSE_GEN_MAX = 20;
export const BLOODLINE_MARK = '☠';

const nameOk = (s, max) => typeof s === 'string' && s.length > 0 && s.length <= max && /^[\p{L}][\p{L}'\- ]*$/u.test(s) && !/ {2}|[ '-]$/.test(s);
export const houseNameOk = (s) => nameOk(s, HOUSE_NAME_MAX);
export const houseGivenOk = (s) => nameOk(s, HOUSE_GIVEN_MAX);

export function houseClaimOk(c) {
  if (c?.hn === undefined) return c?.hc === undefined && c?.hb === undefined && c?.hg === undefined;
  if (!houseNameOk(c.hn)) return false;
  if (c.hc !== undefined && !houseGivenOk(c.hc)) return false;
  if (c.hb !== undefined && c.hb !== 1) return false;
  if (c.hg !== undefined && !(Number.isSafeInteger(c.hg) && c.hg >= 2 && c.hg <= HOUSE_GEN_MAX)) return false;
  return true;
}

export function readHouse(row) {
  if (!row || row.hn === undefined || row.hn === null) return null;
  const h = { hn: row.hn, ...(row.hc !== undefined ? { hc: row.hc } : {}), ...(row.hb !== undefined ? { hb: row.hb } : {}), ...(row.hg !== undefined ? { hg: row.hg } : {}) };
  return houseClaimOk(h) ? h : null;
}

/** @type {ReadonlyArray<[number, string]>} */
const ROMAN = Object.freeze([[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]);
export function romanOf(n) {
  let left = Math.max(1, Math.min(HOUSE_GEN_MAX, Math.floor(n)));
  let out = '';
  for (const [v, s] of ROMAN) while (left >= v) { out += s; left -= v; }
  return out;
}

export function houseLine(h) {
  if (!h || !houseNameOk(h.hn)) return null;
  const who = h.hc ? `${h.hc}${h.hg ? ` ${romanOf(h.hg)}` : ''} ` : '';
  const house = /^of /i.test(h.hn) ? h.hn : `of House ${h.hn}`;
  return `${h.hb === 1 ? `${BLOODLINE_MARK} ` : ''}${who}${house}`;
}

/**
 * @param {any} record
 * @param {number} personId
 */
export function houseOfRecord(record, personId) {
  const people = Array.isArray(record?.people) ? record.people : [];
  const p = people.find((x) => x?.id === personId);
  if (!p) return null;
  const hn = String(record.surname ?? '').trim();
  if (!houseNameOk(hn)) return null;
  const given = String(p.given ?? '').trim();
  const before = people.filter((x) => x && x.id < p.id && (x.kind ?? 'member') === 'member' && String(x.given ?? '').trim() === given).length;
  const h = { hn, ...(houseGivenOk(given) ? { hc: given } : {}), ...(record.model === 'bloodline' ? { hb: 1 } : {}), ...(before > 0 && houseGivenOk(given) ? { hg: Math.min(HOUSE_GEN_MAX, before + 1) } : {}) };
  return houseClaimOk(h) ? h : null;
}
