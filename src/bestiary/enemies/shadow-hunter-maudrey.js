// @ts-check
// Sister Maudrey: the third of the Mageslayer's three followers, once the order's confessor, who learned its wards to
// break them. A Nightblade washed pale ash who fills the road with rings and spirals. A hunt boss for one to two
// players at about level 15.
//   full health: she circles and throws rings and fans;
//   below 66%: spirals and walls, and the light gutters more often;
//   below 33%: she presses with cuts, and three shades rise. Card: tools/codex/cards/shadow-hunts.md.
import { HUNT_SPOT_POINTS, HUNT_WAKING, HUNT_AGAIN_S } from '../huntSpots.js';

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'shadow-hunter-maudrey',
  id: 3242,
  name: 'Sister Maudrey',
  family: 'humans',
  gender: 'female',
  note: 'She fills the road with rings of dark. Watch for the gaps, move through them, and hit her when she stops to cast.',
  base: 133,   // Nightblade: her career, her row and her sprites
  body: { level: [15, 15], health: [650, 750], damage: [8, 22], armor: 1, weight: 110 },
  fight: {
    combos: [
      { steps: [{ move: 'ring', pattern: 'ring' }], recover: 0.9, weight: 3 },
      { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 0.5, weight: 2 },
      { steps: [{ move: 'cleave' }], recover: 0.7, weight: 1, when: { near: 1 } },
    ],
    stance: 'circles',
    tactics: 'always',
    cooldown: [2.4, 3.6],
  },
  pictures: { mode: 'base', wash: [1.05, 1, 1.15], dye: 0.55 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'hidden',
    site: { wild: { at: HUNT_SPOT_POINTS[0], r: 40 } },
    roams: { spots: HUNT_SPOT_POINTS, slot: 2 },
    waking: HUNT_WAKING,
    clues: [
      { kind: 'rumour', ref: 'Wrothgarian Mountains', text: 'A woman in a sister\'s habit walks the roads round Cromwark after dark. Where she prays, the lights go out.' },
      { kind: 'npc', ref: 'Wayrest', text: 'Maudrey heard the confessions of Veyl\'s hunters and learned every ward they knew. Then she went with the Mageslayer and taught him how to break them.' },
    ],
    arena: { r: 18, hazards: [{ kind: 'dark', every: 25, last: 4 }] },
    phases: [
      { below: 0.66, stance: 'keeps-distance', combos: [
        { steps: [{ move: 'pyre', pattern: 'spiral' }], recover: 1, weight: 3 },
        { steps: [{ move: 'aimed', pattern: 'wall' }], recover: 0.9, weight: 2 },
        { steps: [{ move: 'ring', pattern: 'ring' }], recover: 0.9, weight: 1 },
      ] },
      { below: 0.33, stance: 'presses', combos: [
        { steps: [{ move: 'cleave' }, { move: 'cleave', gap: 0.4 }], recover: 1, weight: 3 },
        { steps: [{ move: 'ring', pattern: 'ring' }], recover: 0.8, weight: 2 },
        { steps: [{ move: 'pyre', pattern: 'spiral' }], recover: 1, weight: 1 },
      ], adds: [{ slug: 'lightless-shade', n: 3 }] },
    ],
    rewards: { item: 'shadowHunts', trophy: 'maudrey-beads', title: 'nightwatcher', againS: HUNT_AGAIN_S },
  },
};
