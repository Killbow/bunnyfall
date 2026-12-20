// @ts-check
// E6 (renaissance): fight profiles. Every classic and Enemy Expansion creature fights as one of six archetypes, each
// a table of knobs the tactics brain already has (ai/profileTactics.js reads them). Pure data with no imports, keyed
// by mobileType, so every client holds the same table and nothing travels on the wire.
// Design: docs/archive/renaissance/work/LANE-enemy-brains.md. Card: tools/codex/cards/enemy-fight-profiles.md.

/**
 * @typedef {{ name: string, stance: 'presses'|'flanks'|'stalks', windup: number, cadence: number,
 *   recover?: readonly number[], hop?: number, backoff: 'hurt'|'never'|'strike', coward?: boolean,
 *   feints?: 'always', tokens?: number, kite?: readonly number[], breakShare?: number, solo?: number,
 *   strikeFrom?: number, patience?: number, packed?: boolean }} Archetype
 */

/** @type {Readonly<Record<string, Readonly<Archetype>>>} */
export const ARCHETYPES = Object.freeze({
  // Do not trade: dodge the shape and punish the long stand after it.
  brute: Object.freeze({ name: 'brute', stance: 'presses', windup: 1.15, cadence: 1.25, recover: Object.freeze([1.2, 1.8]), hop: 0, backoff: 'never', coward: false }),
  // Reads as a fencer: quicker blows and feints at any level.
  duelist: Object.freeze({ name: 'duelist', stance: 'presses', windup: 1, cadence: 0.8, feints: 'always', backoff: 'hurt' }),
  // Bites from your side while the pack is with it, and the pack breaks once half of it is down.
  pack: Object.freeze({ name: 'pack', stance: 'flanks', windup: 1, cadence: 1, backoff: 'hurt', breakShare: 0.5, strikeFrom: 60, patience: 1.5, packed: true }),
  // Keeps its distance to cast or shoot, and runs when cornered and hurt.
  caster: Object.freeze({ name: 'caster', stance: 'presses', windup: 1, cadence: 1, backoff: 'hurt', coward: true, kite: Object.freeze([9, 12]) }),
  // Many and weak: one more of them may attack at once, few big shapes, and the last one runs.
  swarm: Object.freeze({ name: 'swarm', stance: 'presses', windup: 1, cadence: 1.5, backoff: 'hurt', tokens: 1, solo: 3 }),
  // Circles to your back, strikes when you look away, and slips out of reach after every blow.
  stalker: Object.freeze({ name: 'stalker', stance: 'stalks', windup: 1, cadence: 1, backoff: 'strike', strikeFrom: 110, patience: 3 }),
});

const ids = (/** @type {string} */ arch, /** @type {number[]} */ list) => list.map((id) => /** @type {[number, string]} */ ([id, arch]));

/** Creature id to archetype name. The Horse (39) has none: it is never hostile. */
export const PROFILE_OF = Object.freeze(new Map([
  // classic monsters 0-42
  ...ids('swarm', [0, 2, 3]),
  ...ids('caster', [1, 21, 32, 33, 35, 38]),
  ...ids('pack', [4, 5, 6, 9, 14, 20, 34, 40]),
  ...ids('duelist', [7, 8, 12, 15, 25, 26, 28, 29, 30, 42]),
  ...ids('stalker', [10, 11, 13, 18, 23]),
  ...ids('brute', [16, 17, 19, 22, 24, 27, 31, 36, 37, 41]),
  // classes 128-146
  ...ids('caster', [128, 130, 131, 132, 134, 141, 142]),
  ...ids('duelist', [129, 136, 140, 143, 144, 145, 146]),
  ...ids('stalker', [133, 135, 137, 138, 139]),
  // Enemy Expansion monsters 256-290
  ...ids('swarm', [256, 257, 260, 281, 288]),
  ...ids('duelist', [258, 259, 261, 266, 275, 285]),
  ...ids('pack', [262, 263, 264, 267, 271, 277, 278, 280, 287]),
  ...ids('brute', [265, 269, 270, 272, 276, 279, 282, 284, 286, 289, 290]),
  ...ids('stalker', [268, 273, 274, 283]),
  // Enemy Expansion classes 384-398
  ...ids('caster', [384, 388, 389, 398]),
  ...ids('duelist', [385, 386, 390, 391, 393, 395, 396, 397]),
  ...ids('stalker', [387, 392, 394]),
]));

/** The archetype a creature id fights as, or null. @param {number} mobileType @returns {Readonly<Archetype>|null} */
export function profileOf(mobileType) {
  const a = PROFILE_OF.get(mobileType);
  return a ? ARCHETYPES[a] : null;
}
