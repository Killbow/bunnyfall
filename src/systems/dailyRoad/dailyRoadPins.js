// @ts-check
// Where an errand's "Show on map" points: the nearest town whose hall for that errand the player has already seen (the
// discovery record keeps every hall a visited town revealed), or the Engine Fall star while one is down. Court writs
// (any town's board), gathering (anywhere), shadow hunts (the lantern's job) and motherlodes (the Sense perk's job)
// get no pin. Pure: the caller passes the halls, the star and the player's map pixel.

/** The halls each errand is done at, by guild faction (net/bunnyGuildLaw.js). */
export const ERRAND_HALLS = Object.freeze({
  duty: Object.freeze([2005]),        // Hunters' Lodge clerk
  bounty: Object.freeze([2005]),      // Hunters' Lodge bounty board
  craftWrit: Object.freeze([2006, 2007]),   // Apothecaries' and Artisans' halls
});

/**
 * The towns holding a seen hall of each faction, from the discovery snapshot (maps/discovery.js snapshotDiscovery).
 * A building record's location id is `<regionIndex>:<town name>`.
 * @param {{ buildings?: Record<string, Record<string, { factionId?: number }>> }|null} snap
 * @returns {Array<{ region: number, name: string, factions: Set<number> }>}
 */
export function hallTownsOf(snap) {
  const out = [];
  for (const [id, recs] of Object.entries(snap?.buildings ?? {})) {
    const m = /^(\d+):(.+)$/.exec(id);
    if (!m) continue;
    const factions = new Set(Object.values(recs ?? {}).map((r) => Number(r?.factionId)).filter((f) => f >= 2001 && f <= 2007));
    if (factions.size) out.push({ region: Number(m[1]), name: m[2], factions });
  }
  return out;
}

/**
 * The spot an errand's map button marks, or why there is none.
 * @param {string} key the errand
 * @param {{ here: { x: number, y: number }|null, towns: ReturnType<typeof hallTownsOf>,
 *   pixelOf: (region: number, name: string) => ({ x: number, y: number }|null), engines?: ReadonlyArray<{ px: number, py: number }> }} o
 * @returns {{ x: number, y: number, town?: string } | { why: 'no-star'|'no-hall'|'nowhere' }}
 */
export function errandSpot(key, { here, towns, pixelOf, engines = [] }) {
  if (key === 'engine') {
    const s = engines.find((e) => Number.isFinite(e?.px) && Number.isFinite(e?.py));
    return s ? { x: s.px, y: s.py } : { why: 'no-star' };
  }
  const want = /** @type {Record<string, readonly number[]>} */ (ERRAND_HALLS)[key];
  if (!want) return { why: 'nowhere' };
  let best = null, bestD = Infinity;
  for (const t of towns) {
    if (!want.some((f) => t.factions.has(f))) continue;
    const p = pixelOf(t.region, t.name);
    if (!p) continue;
    const d = here ? (p.x - here.x) ** 2 + (p.y - here.y) ** 2 : 0;
    if (d < bestD) { bestD = d; best = { x: p.x, y: p.y, town: t.name }; }
  }
  return best ?? { why: 'no-hall' };
}
