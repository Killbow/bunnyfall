// @ts-check
// BUNNYFALL (2026-12-03, cavern shapes): HOSTS' HINTS TO THE ENHANCED-AI BAKE. The one bake per dungeon
// (dungeonContext.js, ENHANCED AI 3b) reads the whole collider and keeps the components where agents live. A host that
// stood things into the dungeon (systems/mine/mineHost.js) hands it, through `ctx.addNavHints`, buckets to leave out of
// the soup - a cavern's breakable rock walls, which would otherwise end the walking map at the first one - and anchors
// for places its own foes live - each hall's spawn, which no layout foe marks.

/** @typedef {() => ({ skip?: (key: string) => boolean, anchors?: number[][] } | null)} NavHint */

/**
 * @param {{ _buckets: Map<string, unknown> }} collider
 * @param {NavHint[]} hints
 * @param {{ exclude: Set<string>, anchors: any[] }} base what the dungeon itself leaves out and keeps
 * @param {(p: number[]) => any} land floor-lands a point, as the dungeon lands a layout foe
 */
export function navBakeHints(collider, hints, base, land) {
  if (!hints.length) return base;
  const exclude = new Set(base.exclude), anchors = [...base.anchors];
  for (const hint of hints) {
    let h = null;
    try { h = hint(); } catch (e) { console.warn('[enhanced-ai] a nav hint failed', /** @type {any} */ (e)?.message ?? e); }
    if (!h) continue;
    if (h.skip) for (const key of collider._buckets.keys()) if (h.skip(key)) exclude.add(key);
    for (const a of h.anchors ?? []) anchors.push(land([a[0], a[1] + 0.2, a[2]]));
  }
  return { exclude, anchors };
}
