// @ts-check
// The move library: every telegraphed blow shape an enemy can throw. The eight classic shapes moved here from
// ai/blowShapes.js with their numbers unchanged (it re-exports them as BLOW); kit moves follow them.
// Card: tools/codex/cards/bestiary-moves-and-combos.md.

const DEG = Math.PI / 180;

export const MOVES = Object.freeze({
  lunge: Object.freeze({ windup: 0.7, len: 4.5, halfW: 0.6, mult: 1.5 }),
  sweep: Object.freeze({ windup: 0.8, r: 3.2, halfArc: (65 * Math.PI) / 180, mult: 1.25 }),
  slam: Object.freeze({ windup: 0.9, r: 2.0, ahead: 1.0, mult: 1.75 }),
  ring: Object.freeze({ windup: 1.0, rIn: 1.6, rOut: 4.0, mult: 1.5 }),
  charge: Object.freeze({ windup: 0.9, len: 9.0, halfW: 0.8, mult: 1.5, cross: 0.45, from: 5, to: 12 }),
  leap: Object.freeze({ windup: 1.0, r: 1.8, mult: 1.6, from: 3, range: 9, arc: 0.35 }),
  aimed: Object.freeze({ windup: 0.6, halfW: 0.25, mult: 1.4, speed: 1.3 }),
  pyre: Object.freeze({ windup: 1.2, r: 2.2, mult: 1, range: 12 }),
  // Kit moves. `every`: the blow strikes every target in its shape, each once a swing, not only the one it was aimed at.
  cleave: Object.freeze({ windup: 0.85, r: 3.4, halfArc: 80 * DEG, mult: 1.3, every: true }),
  // `ranged`: thrown from `from` to `range` metres with a clear line, drawn as an aimed lane to the target; it strikes
  // nothing itself (its pattern's shots do the harm), and a miss is no overreach.
  hurl: Object.freeze({ windup: 0.9, halfW: 0.35, mult: 1, ranged: true, from: 3, range: 14 }),
  // A spell's wind-up (ai/castTell.js): the lane a missile or touch spell is aimed down, `touch` the touch spell's
  // shorter wind-up. The spell does the harm.
  cast: Object.freeze({ windup: 0.8, touch: 0.5, halfW: 0.3, mult: 1, ranged: true }),
});

/** The classic shapes, in the order `wk` numbers them on the wire (ai/puppetBlows.js WIRE_KINDS). */
export const CLASSIC_MOVES = Object.freeze(['lunge', 'sweep', 'slam', 'ring', 'charge', 'leap', 'aimed', 'pyre']);

/** Kit moves on the wire: `wm` is an index into this list. Append only, never reorder or remove. */
export const MOVE_WIRE = Object.freeze(['cleave', 'hurl', 'cast']);
export const MOVE_WIRE_MAX = 63;

/** The classic shape a kit move is drawn as by a peer that does not know it (and the shape its arc test borrows). */
export const MOVE_STANDS_FOR = Object.freeze({ cleave: 'sweep', hurl: 'aimed', cast: 'aimed' });

/** @param {string} move */
export const isKitMove = (move) => MOVE_WIRE.includes(move);
/** @param {string} move @returns {string} */
export const classicOf = (move) => /** @type {Record<string, string>} */ (MOVE_STANDS_FOR)[move] ?? move;
/** @param {string} move */
export const isRangedMove = (move) => /** @type {any} */ (MOVES)[move]?.ranged === true;
/** A spell's wind-up: drawn and judged by no swing; the spell fires when it lands. @param {string} move */
export const isCastMove = (move) => move === 'cast';
/** @param {string} move */
export const strikesEvery = (move) => /** @type {any} */ (MOVES)[move]?.every === true;

/**
 * The targets a landing blow strikes, each once: with `every`, everyone inside its shape not already struck by this
 * swing; otherwise only its own target, if inside. Records the struck on `b.struck`.
 * @param {any} b a blow (ai/foeBlows.js makeBlow)
 * @param {Array<{ key: any, feet: number[] }>} targets
 * @param {(b: any, x: number, z: number) => boolean} inside the shape test (ai/blowShapes.js inBlow)
 * @returns {any[]} the keys struck now
 */
export function blowVerdicts(b, targets, inside) {
  if (!b) return [];
  const struck = b.struck instanceof Set ? b.struck : (b.struck = new Set());
  const out = [];
  for (const t of targets) {
    if (!t?.feet || struck.has(t.key)) continue;
    if (!strikesEvery(b.kind) && t.key !== b.key) continue;
    if (!inside(b, t.feet[0], t.feet[2])) continue;
    struck.add(t.key);
    out.push(t.key);
  }
  return out;
}
