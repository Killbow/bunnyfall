// @ts-check
export const GATE_CROWD_TIERS = Object.freeze([0, 12, 24]);
export const GATE_CROWD_DEFAULT = 0;
export const GATE_CROWD_HOLD_M = 4;

export const gateCrowdMax = (v) => (GATE_CROWD_TIERS.includes(v) ? v : GATE_CROWD_DEFAULT);

/**
 * @param {ReadonlyArray<{ id: any }>} peers
 * @param {ArrayLike<number>} me
 * @param {{ at: (p: any) => ArrayLike<number>, max?: number, mate?: (id: any) => boolean, was?: Set<any>|null, hold?: number }} o
 * @param {Set<any>} [out]
 * @returns {Set<any>}
 */
export function crowdDrawn(peers, me, { at, max = GATE_CROWD_DEFAULT, mate = () => false, was = null, hold = GATE_CROWD_HOLD_M }, out = new Set()) {
  out.clear();
  if (!(max > 0) || peers.length <= max) {
    for (const p of peers) out.add(p.id);
    return out;
  }
  /** @type {{ id: any, d: number }[]} */
  const rest = [];
  for (const p of peers) {
    if (mate(p.id)) { out.add(p.id); continue; }
    const f = at(p);
    rest.push({ id: p.id, d: Math.hypot(f[0] - me[0], f[2] - me[2]) - (was?.has(p.id) ? hold : 0) });
  }
  rest.sort((a, b) => a.d - b.d || (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0));
  for (let i = 0; i < rest.length && out.size < max; i++) out.add(rest[i].id);
  return out;
}

/**
 * @param {Iterable<any>|null|undefined} party
 * @param {ReadonlyArray<any>} ones
 * @param {...(Iterable<any>|null|undefined)} lists
 * @returns {(id: any) => boolean}
 */
export function crowdKept(party, ones, ...lists) {
  const kept = new Set(party ?? []);
  for (const id of ones) if (id != null) kept.add(id);
  for (const list of lists) if (list) for (const id of list) kept.add(id);
  return (id) => kept.has(id);
}

/** @type {Set<any> | null} */
let _crowdGone = null;
export const crowdCutsPeer = (id) => id != null && !!_crowdGone?.has(id);
/** @param {any} f */
export const crowdKinHidden = (f) => {
  const owner = f?.puppet ?? f?._ownFrom ?? null;
  return owner != null && !f._pupMine && (f.companion != null || !!f.entity?.revenant || !!f.entity?.bandName) && crowdCutsPeer(owner);
};

export function createGateCrowd() {
  let held = new Set(), spare = new Set();
  const gone = new Set();
  /** @type {any[]} */
  const drawn = [];
  _crowdGone = gone;
  return {
    /**
     * @template {{ id: any }} P
     * @param {P[]} peers
     * @param {{ on: boolean, me: ArrayLike<number>, at: (p: P) => ArrayLike<number>, max?: number, mate?: (id: any) => boolean }} o
     * @returns {P[]}
     */
    cut(peers, { on, me, at, max = GATE_CROWD_DEFAULT, mate = () => false }) {
      gone.clear();
      if (!on) { held.clear(); return peers; }
      const now = crowdDrawn(peers, me, { at, max, mate, was: held }, spare);
      spare = held; held = now;
      if (held.size === peers.length) return peers;
      drawn.length = 0;
      for (const p of peers) { if (held.has(p.id)) drawn.push(p); else gone.add(p.id); }
      return drawn;
    },
    shows: (id) => !gone.has(id),
    held: () => held,
  };
}
