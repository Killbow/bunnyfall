// @ts-check
// Harrow Greycoat: the second of the Mageslayer's three followers, a tracker who walked the roads for Veyl's order
// before he followed the Mageslayer out of it. A Ranger washed ash-brown who keeps his distance and shoots down lanes.
// A hunt boss for one to two players at about level 15.
//   full health: he keeps away and shoots fans and volleys;
//   below 60%: walls and rings, and two shades rise;
//   below 25%: he closes in and charges. Card: tools/codex/cards/shadow-hunts.md.
import { HUNT_SPOT_POINTS, HUNT_WAKING, HUNT_AGAIN_S } from '../huntSpots.js';

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'shadow-hunter-harrow',
  id: 3241,
  name: 'Harrow Greycoat',
  family: 'humans',
  gender: 'male',
  note: 'He stays out of reach and shoots down the lane he shows you first. Step out of the lane, close in, and stay close.',
  base: 142,   // Ranger: his career, his row and his sprites
  body: { level: [15, 15], health: [650, 750], damage: [8, 24], armor: 3, weight: 140 },
  fight: {
    combos: [
      { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 0.5, weight: 3 },
      { steps: [{ move: 'aimed', pattern: 'volley' }, { move: 'aimed', pattern: 'volley', gap: 0.4 }], recover: 1.2, weight: 2 },
      { steps: [{ move: 'sweep' }], recover: 0.8, weight: 1, when: { near: 1 } },
    ],
    stance: 'keeps-distance',
    tactics: 'always',
    cooldown: [2.2, 3.4],
  },
  pictures: { mode: 'base', wash: [0.85, 0.75, 0.65], dye: 0.65 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'hidden',
    site: { wild: { at: HUNT_SPOT_POINTS[0], r: 40 } },
    roams: { spots: HUNT_SPOT_POINTS, slot: 1 },
    waking: HUNT_WAKING,
    clues: [
      { kind: 'rumour', ref: 'Wrothgarian Mountains', text: 'There\'s a man in a grey coat on the passes at night. He shoots at lanterns, they say, never at the dark.' },
      { kind: 'npc', ref: 'Daggerfall', text: 'Harrow tracked for Veyl\'s order for twenty years. When the Mageslayer left, Harrow went with him, and took the roads with him too.' },
    ],
    arena: { r: 20, hazards: [{ kind: 'dark', every: 40, last: 4 }] },
    phases: [
      { below: 0.6, stance: 'circles', combos: [
        { steps: [{ move: 'ring', pattern: 'ring' }], recover: 1, weight: 2 },
        { steps: [{ move: 'pyre', pattern: 'wall' }], recover: 1, weight: 2 },
        { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 0.5, weight: 2 },
      ], adds: [{ slug: 'lightless-shade', n: 2 }] },
      { below: 0.25, stance: 'presses', combos: [
        { steps: [{ move: 'charge' }, { move: 'sweep', gap: 0.3 }], recover: 1.2, weight: 3 },
        { steps: [{ move: 'aimed', pattern: 'volley' }], recover: 0.6, weight: 2 },
      ] },
    ],
    rewards: { item: 'shadowHunts', trophy: 'harrow-bow', title: 'trailbreaker', againS: HUNT_AGAIN_S },
  },
};
