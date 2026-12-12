// @ts-check
// Finding places on the World Map: the ranked suggestions under the search box. Pure over the model's places, so the
// window only draws what these return.

const KIND_RANK = Object.freeze({ city: 0, town: 1, village: 2, dungeon: 3, temple: 4, home: 5, graveyard: 6 });
export const SUGGEST_MAX = 8;

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const distOf = (p, me) => Math.hypot(p.x - (me?.x ?? 0), p.y - (me?.y ?? 0));

/**
 * How well a name answers the typed words: 0 the whole name, 1 its start, 2 the start of a later word, 3 anywhere,
 * or -1 not at all.
 * @param {string} name @param {string} v already normalised
 */
export function matchRank(name, v) {
  const n = norm(name);
  if (!v) return -1;
  if (n === v) return 0;
  if (n.startsWith(v)) return 1;
  if (n.split(' ').some((w, i) => i > 0 && w.startsWith(v))) return 2;
  return n.includes(v) ? 3 : -1;
}

/**
 * The places whose names answer `words`, best first: by how well the name matches, then cities before towns before
 * villages and sites, then nearest to `me`.
 * @template {{ name: string, kind: string, x: number, y: number }} P
 * @param {P[]} places
 * @param {string} words @param {{ x: number, y: number }} [me] @param {number} [limit]
 * @returns {P[]}
 */
export function suggestPlaces(places, words, me = { x: 0, y: 0 }, limit = SUGGEST_MAX) {
  const v = norm(words);
  if (!v) return [];
  const hits = [];
  for (const p of places ?? []) {
    const r = matchRank(p.name, v);
    if (r >= 0) hits.push({ p, r, k: KIND_RANK[p.kind] ?? 7, d: distOf(p, me) });
  }
  hits.sort((a, b) => a.r - b.r || a.k - b.k || a.d - b.d);
  return hits.slice(0, Math.max(0, limit)).map((h) => h.p);
}

/** The typed words with the matched part marked, for a suggestion row: [before, match, after]. */
export function splitMatch(name, words) {
  const s = String(name ?? ''), v = norm(words);
  const i = v ? s.toLowerCase().indexOf(v) : -1;
  return i < 0 ? [s, '', ''] : [s.slice(0, i), s.slice(i, i + v.length), s.slice(i + v.length)];
}
