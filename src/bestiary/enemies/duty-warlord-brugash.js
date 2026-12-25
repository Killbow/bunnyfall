// @ts-check
// Warlord Brugash: the last boss of Orcstone Hold. An Orc Warlord washed iron-red; leaps, slams and spins, with
// sergeants at 66% and a shaman at 33%.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'duty-warlord-brugash',
  id: 3215,
  name: 'Warlord Brugash',
  family: 'monsters',
  gender: 'male',
  note: 'The warlord of Orcstone. He leaps onto the farthest fighter, slams, and spins. Healers keep back; everyone else keeps him busy.',
  base: 24,
  body: { level: [15, 15], health: [1650, 1800], damage: [15, 42], armor: 5, weight: 350 },
  fight: {
    combos: [{steps: [{move: 'cleave'}], recover: 0.9, weight: 3}, {steps: [{move: 'leap'}], recover: 0.9, weight: 2}, {steps: [{move: 'charge'}], recover: 0.9, weight: 2, when: {range: [5, 12]}}],
    stance: 'presses',
    tactics: 'always',
    cooldown: [1.8, 2.7],
  },
  pictures: { mode: 'base', wash: [1.15, 0.8, 0.65], dye: 0.45 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [{below: 0.66, stance: 'flanks', combos: [{steps: [{move: 'leap'}, {move: 'slam', gap: 0.4}], recover: 1.2, weight: 3}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 2}, {steps: [{move: 'charge'}], recover: 0.9, weight: 2, when: {range: [5, 12]}}]}, {below: 0.33, stance: 'presses', combos: [{steps: [{move: 'ring'}, {move: 'cleave', gap: 0.4}], recover: 1.2, weight: 3}, {steps: [{move: 'leap'}, {move: 'slam', gap: 0.4}], recover: 1.2, weight: 2}, {steps: [{move: 'hurl', pattern: 'fan'}], recover: 0.9, weight: 2}]}],
  },
};
