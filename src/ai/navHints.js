// @ts-check
// BUNNYFALL (2026-12-03, cavern shapes): hosts' hints to the dungeon's one Enhanced-AI bake, added by `ctx.addNavHints`
// (mineHost.js): buckets the soup leaves out (a cavern's breakable rocks) and anchors where the host's own foes live.

/** @typedef {() => ({ skip?: (key: string) => boolean, anchors?: number[][] } | null)} NavHint */

/**
 * @param {{ _buckets: Map<string, unknown> }} collider @param {NavHint[]} hints
 * @param {{ exclude: Set<string>, anchors: any[] }} base what the dungeon leaves out and keeps @param {(p: number[]) => any} land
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
