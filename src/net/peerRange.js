// @ts-check
// A party mate is always drawn, whatever the distance.
// A peer drawn last frame stays drawn until it is PEER_RANGE_HOLD times the range away, so the edge is steady.

export const PEER_RANGE_TIERS = Object.freeze([150, 300, 600, 0]);
export const PEER_RANGE_DEFAULT = 300;
export const PEER_RANGE_HOLD = 1.1;

export const peerRangeOf = (v) => (PEER_RANGE_TIERS.includes(v) ? v : PEER_RANGE_DEFAULT);

/**
 * @param {ReadonlyArray<{ id: any }>} peers
 * @param {ArrayLike<number>|null} me
 * @param {{ at: (p: any) => ArrayLike<number>|null, range?: number, mate?: (id: any) => boolean, was?: Set<any>|null, hold?: number }} o
 * @param {Set<any>} [out]
 * @returns {Set<any>}
 */
export function rangeDrawn(peers, me, { at, range = PEER_RANGE_DEFAULT, mate = () => false, was = null, hold = PEER_RANGE_HOLD }, out = new Set()) {
  out.clear();
  if (!(range > 0) || !me) {
    for (const p of peers) out.add(p.id);
    return out;
  }
  const near = range * range, kept = range * hold * range * hold;
  for (const p of peers) {
    const f = at(p);
    if (f) {
      const dx = f[0] - me[0], dz = f[2] - me[2];
      if (dx * dx + dz * dz <= (was?.has(p.id) ? kept : near)) { out.add(p.id); continue; }
    }
    if (mate(p.id)) out.add(p.id);
  }
  return out;
}

export function createPeerRange() {
  let held = new Set(), spare = new Set(), live = false;
  const gone = new Set();
  /** @type {any[]} */
  const drawn = [];
  return {
    /**
     * @template {{ id: any }} P
     * @param {P[]} peers
     * @param {{ on?: boolean, me: ArrayLike<number>|null, at: (p: P) => ArrayLike<number>|null, range?: number, mate?: (id: any) => boolean }} o
     * @returns {P[]}
     */
    cut(peers, { on = true, me, at, range = PEER_RANGE_DEFAULT, mate = () => false }) {
      gone.clear();
      live = !!on && range > 0 && !!me;
      if (!live) { held.clear(); return peers; }
      const now = rangeDrawn(peers, me, { at, range, mate, was: held }, spare);
      spare = held; held = now;
      if (held.size === peers.length) return peers;
      drawn.length = 0;
      for (const p of peers) { if (held.has(p.id)) drawn.push(p); else gone.add(p.id); }
      return drawn;
    },
    shows: (id) => !gone.has(id),
    held: () => held,
    get live() { return live; },
  };
}
