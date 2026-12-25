// @ts-check
// BUNNYFALL: the arena hazards of a Duty Finder boss fight (systems/duty/dutyStage.js): telegraphed ground zones laid
// out on the arena (world/duty/dutyHall.js), drawn and landed by the Legend fights' zones (legend/legendZones.js).
// Pure: where a beat's zones fall comes from a seed of the run, the boss, its phase and the beat's number, so every
// client lays the same ones; zones aimed at players are judged on each client's own player. Each zone carries its
// `harm`, a share of the player's top health. Balance: docs/notes/duty-finder.md.

/** Every pattern: its wind-up (seconds from shown to landing) and harm (share of top health) when it lands on you. */
export const HAZARDS = Object.freeze({
  graves: Object.freeze({ windup: 2.0, harm: 0.22, n: 5, r: 2.6 }),         // hands burst from the floor: scattered circles, one on you
  out: Object.freeze({ windup: 2.4, harm: 0.3, r: 7 }),                    // a blast round the boss: get away
  in: Object.freeze({ windup: 2.8, harm: 0.3, rIn: 5, rOut: 30 }),          // everything but the boss's feet: get in close
  lanes: Object.freeze({ windup: 2.4, harm: 0.25, n: 3, halfW: 2.4 }),      // stripes across the arena (north to south)
  rows: Object.freeze({ windup: 2.4, harm: 0.25, n: 3, halfW: 2.4 }),       // stripes along the arena (west to east)
  cross: Object.freeze({ windup: 2.2, harm: 0.3, halfW: 2.2, len: 44 }),    // a cross through the boss
  quarters: Object.freeze({ windup: 2.6, harm: 0.3, r: 26, gap: 3.4 }),     // two opposite quarters of the arena, then the other two
  spread: Object.freeze({ windup: 1.9, harm: 0.2, r: 2.6 }),                // a circle under every player: stand apart
  meteors: Object.freeze({ windup: 2.0, harm: 0.28, n: 7, r: 3.2, stagger: 1.6 }),  // falling fire or stone, landing one after another
  haven: Object.freeze({ windup: 4.2, harm: 0.6, n: 3, r: 2.8 }),           // the whole arena but three safe circles (marked green)
});
export const HAZARD_RED = Object.freeze([1, 0.25, 0.15, 0.85]);
export const HAZARD_SAFE = Object.freeze([0.35, 1, 0.45, 0.85]);

/** A small seeded random: the same seed gives the same numbers on every client. @param {number} seed */
export function hazardRand(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
/** The seed of one beat. @param {number} run @param {string} slug @param {number} phase @param {number} beat @param {string} pattern */
export function hazardSeed(run, slug, phase, beat, pattern) {
  let h = 2166136261 ^ (run | 0);
  for (const ch of `${slug}|${phase}|${beat}|${pattern}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/**
 * One beat of a pattern: the zones it lays, each `{ shape, at: [x, z], ..., show, land, harm, color, fx }` with show and
 * land in seconds from now (legendZones.js), and `local` on a zone aimed at this client's player.
 * @param {string} pattern
 * @param {{ centre: number[], half: number[] }} arena its middle [x, y, z] and half sizes [x, z]
 * @param {number[]} boss the boss's feet
 * @param {{ me: number[] | null, peers: Array<number[] | null | undefined> }} who
 * @param {() => number} rand
 * @returns {any[]}
 */
export function hazardZones(pattern, arena, boss, who, rand) {
  const H = /** @type {any} */ (HAZARDS)[pattern];
  if (!H) return [];
  const [cx, , cz] = arena.centre, [hx, hz] = arena.half;
  const inside = (/** @type {number} */ m) => [cx + (rand() * 2 - 1) * (hx - m), cz + (rand() * 2 - 1) * (hz - m)];
  const zone = (/** @type {any} */ z) => ({ show: 0, land: H.windup, harm: H.harm, color: HAZARD_RED, ...z });
  const out = [];
  if (pattern === 'graves' || pattern === 'meteors') {
    for (let i = 0; i < H.n; i++) {
      const at = inside(H.r + 1), land = H.windup + (H.stagger ? (i / H.n) * H.stagger : 0);
      out.push(zone({ id: `${pattern}${i}`, shape: 'circle', at, r: H.r, land, fx: pattern === 'meteors' ? 'star' : 'hands' }));
    }
    if (pattern === 'graves' && who.me) out.push(zone({ id: 'graves-me', shape: 'circle', at: [who.me[0], who.me[2]], r: H.r, local: true, fx: 'hands' }));
  } else if (pattern === 'out') {
    out.push(zone({ id: 'out', shape: 'circle', at: [boss[0], boss[2]], r: H.r, fx: 'blast' }));
  } else if (pattern === 'in') {
    out.push(zone({ id: 'in', shape: 'donut', at: [boss[0], boss[2]], rIn: H.rIn, rOut: H.rOut, fx: 'burst' }));
  } else if (pattern === 'lanes' || pattern === 'rows') {
    // Stripes with a gap the width of one between them, shifted by the seed, so a safe stripe is always there.
    const along = pattern === 'lanes', span = along ? hx : hz, step = H.halfW * 4, shift = (rand() - 0.5) * step;
    for (let i = 0; i < H.n; i++) {
      const off = (i - (H.n - 1) / 2) * step + shift;
      if (Math.abs(off) > span) continue;
      out.push(along
        ? zone({ id: `lane${i}`, shape: 'line', at: [cx + off, cz - hz], yaw: 0, len: hz * 2, halfW: H.halfW, fx: 'burst' })
        : zone({ id: `row${i}`, shape: 'line', at: [cx - hx, cz + off], yaw: Math.PI / 2, len: hx * 2, halfW: H.halfW, fx: 'burst' }));
    }
  } else if (pattern === 'cross') {
    const turn = rand() < 0.5 ? 0 : Math.PI / 4;
    for (let k = 0; k < 2; k++) {
      const yaw = turn + (k * Math.PI) / 2, fx = Math.sin(yaw), fz = Math.cos(yaw);
      out.push(zone({ id: `cross${k}`, shape: 'line', at: [boss[0] - fx * H.len / 2, boss[2] - fz * H.len / 2], yaw, len: H.len, halfW: H.halfW, fx: 'burst' }));
    }
  } else if (pattern === 'quarters') {
    const first = Math.floor(rand() * 2);
    for (let k = 0; k < 4; k++) {
      const pair = (k % 2 === first) ? 0 : 1, yaw = Math.PI / 4 + (k * Math.PI) / 2;
      out.push(zone({ id: `quarter${k}`, shape: 'cone', at: [cx, cz], yaw, r: H.r, halfArc: Math.PI / 4, show: pair * H.gap, land: H.windup + pair * H.gap, fx: 'blast' }));
    }
  } else if (pattern === 'spread') {
    if (who.me) out.push(zone({ id: 'spread-me', shape: 'circle', at: [who.me[0], who.me[2]], r: H.r, local: true, fx: 'burst' }));
    who.peers.forEach((p, i) => { if (p) out.push(zone({ id: `spread${i}`, shape: 'circle', at: [p[0], p[2]], r: H.r, harm: 0, fx: null })); });
  } else if (pattern === 'haven') {
    /** @type {number[][]} */ const safe = [];
    for (let i = 0; i < H.n; i++) { const at = inside(H.r + 2); safe.push([at[0], at[1], H.r]); }
    out.push(zone({ id: 'haven', shape: 'arena', at: [cx, cz], R: Math.hypot(hx, hz), safe, hidden: true, fx: 'blast' }));
    safe.forEach(([x, z, r], i) => out.push(zone({ id: `safe${i}`, shape: 'circle', at: [x, z], r, harm: 0, color: HAZARD_SAFE, fx: 'rune' })));
  }
  return out;
}
