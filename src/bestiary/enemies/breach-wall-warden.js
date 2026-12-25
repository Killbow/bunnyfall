// @ts-check
// The Wall Warden: the first boss of the Breach. What is left of the last watchman of Cromwark's outer wall, hollowed
// by the haze. A Knight washed grey-violet; slow, heavy slams and cleaves, and two Zombies at half health.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'breach-wall-warden',
  id: 3250,
  name: 'The Wall Warden',
  family: 'undead',
  gender: 'male',
  note: 'The last watchman of the wall, still at his post. He is slow and hits very hard: step out of his slams, and kill the dead he calls.',
  base: 145,   // Knight: his career, his row and his sprites
  body: { level: [16, 16], health: [1350, 1500], damage: [15, 40], armor: 6, weight: 450 },
  fight: {
    combos: [
      { steps: [{ move: 'slam' }], recover: 1.2, weight: 3 },
      { steps: [{ move: 'cleave' }], recover: 1.1, weight: 2, when: { near: 1 } },
      { steps: [{ move: 'charge' }], recover: 1.4, weight: 1, when: { range: [5, 12] } },
    ],
    stance: 'presses',
    tactics: 'always',
    cooldown: [2.1, 3.0],
  },
  pictures: { mode: 'base', wash: [0.72, 0.68, 0.85], dye: 0.55 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [
      { below: 0.5, stance: 'presses', combos: [
        { steps: [{ move: 'slam' }, { move: 'slam', gap: 0.5 }], recover: 1.6, weight: 3 },
        { steps: [{ move: 'ring' }], recover: 1.2, weight: 2 },
        { steps: [{ move: 'charge' }, { move: 'cleave', gap: 0.4 }], recover: 1.6, weight: 1, when: { range: [5, 12] } },
      ] },
    ],
  },
};
