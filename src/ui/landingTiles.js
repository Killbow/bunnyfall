const nextFrame = (f) => (globalThis.requestAnimationFrame ?? ((g) => setTimeout(g, 16)))(f);

/**
 * @template S
 * @param {(spec: S, landed: () => void) => any} draw
 * @param {{ alive?: () => boolean, later?: (f: () => void) => any }} [o]
 */
export function landingTiles(draw, { alive = () => true, later = nextFrame } = {}) {
  const waiting = new Map();
  let queued = false;
  const counts = { landings: 0, painted: 0 };
  const landed = () => {
    if (queued) return;
    queued = true;
    later(pass);
  };
  function pass() {
    queued = false;
    counts.landings++;
    for (const [tile, spec] of waiting) {
      if (!alive() || tile.isConnected === false) { waiting.delete(tile); continue; }
      const fresh = draw(spec, landed);
      if (!fresh.classList.contains('has-icon')) continue;
      waiting.delete(tile);
      const bar = tile.querySelector('.wear');
      if (bar) fresh.append(bar);
      tile.replaceWith(fresh);
      counts.painted++;
    }
  }
  return {
    /** @param {S} spec */
    tile(spec) {
      const t = draw(spec, landed);
      if (!t.classList.contains('has-icon')) waiting.set(t, spec);
      return t;
    },
    clear() { waiting.clear(); },
    counts,
    reset() { counts.landings = 0; counts.painted = 0; },
  };
}
