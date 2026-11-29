// @ts-check
// Sorted-key JSON used to compare a realm trade's two halves on the client and in the account Worker
// (realmTradeLaw.js).

export function canon(/** @type {any} */ v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
}
