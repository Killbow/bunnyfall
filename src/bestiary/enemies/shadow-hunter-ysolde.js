// @ts-check
// Ysolde the Lampkiller: the first of the three followers the Mageslayer took with him when he broke from Brannoc
// Veyl's order. She hunts by the light a traveller carries, and comes for the Hooded Lantern. An Assassin washed
// grey-violet who stalks behind her target. A hunt boss for one to two players at about level 15.
//   full health: she stalks, cuts and lunges from behind;
//   below 60%: she circles and throws fans and volleys of dark;
//   below 30%: charges and spirals, and two shades rise from the dark. Card: tools/codex/cards/shadow-hunts.md.
import { HUNT_SPOT_POINTS, HUNT_WAKING, HUNT_AGAIN_S } from '../huntSpots.js';

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'shadow-hunter-ysolde',
  id: 3240,
  name: 'Ysolde the Lampkiller',
  family: 'humans',
  gender: 'female',
  note: 'She circles behind you and strikes when you turn away. Keep her in front of you, and kill the shades when they rise.',
  base: 139,   // Assassin: her career, her row and her sprites
  body: { level: [15, 15], health: [700, 800], damage: [10, 28], armor: 2, weight: 120 },
  fight: {
    combos: [
      { steps: [{ move: 'cleave' }], recover: 0.6, weight: 3 },
      { steps: [{ move: 'lunge' }, { move: 'cleave', gap: 0.35 }], recover: 1, weight: 2 },
      { steps: [{ move: 'charge' }], recover: 1, weight: 1, when: { range: [5, 12] } },
    ],
    stance: 'stalks',
    tactics: 'always',
    cooldown: [2, 3.2],
  },
  pictures: { mode: 'base', wash: [0.7, 0.55, 0.95], dye: 0.7 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'hidden',
    site: { wild: { at: HUNT_SPOT_POINTS[0], r: 40 } },
    roams: { spots: HUNT_SPOT_POINTS, slot: 0 },
    waking: HUNT_WAKING,
    clues: [
      { kind: 'rumour', ref: 'Wrothgarian Mountains', text: 'Travellers on the mountain roads say a woman comes out of the dark for anyone who carries a light. They put their lanterns out and walk blind.' },
      { kind: 'rumour', ref: 'Wayrest', text: 'A carter from the mountains swears his lantern went out by itself, and then something stood where the light had been.' },
      { kind: 'npc', ref: 'Daggerfall', text: 'The Mageslayer did not leave Veyl\'s order alone. Three went with him. One of them, Ysolde, used to put out the lamps of the mages she hunted.' },
    ],
    arena: { r: 18, hazards: [{ kind: 'dark', every: 30, last: 5 }] },
    phases: [
      { below: 0.6, stance: 'circles', combos: [
        { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 0.5, weight: 3 },
        { steps: [{ move: 'aimed', pattern: 'volley' }], recover: 0.8, weight: 2 },
        { steps: [{ move: 'cleave' }], recover: 0.6, weight: 1, when: { near: 1 } },
      ] },
      { below: 0.3, stance: 'stalks', combos: [
        { steps: [{ move: 'charge' }, { move: 'pyre', pattern: 'spiral', gap: 0.5 }], recover: 1.4, weight: 3 },
        { steps: [{ move: 'lunge' }, { move: 'cleave', gap: 0.3 }], recover: 0.9, weight: 2 },
        { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 0.6, weight: 1 },
      ], adds: [{ slug: 'lightless-shade', n: 2 }] },
    ],
    rewards: { item: 'shadowHunts', trophy: 'ysolde-snuffer', title: 'lampwarden', againS: HUNT_AGAIN_S },
  },
};
