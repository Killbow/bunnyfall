// @ts-check
// Gutrak Ironjaw: the first boss of Orcstone Hold. An Orc Sergeant washed rust-red; charges and cleaves, and calls two
// orcs at half health.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'duty-gutrak-ironjaw',
  id: 3213,
  name: 'Gutrak Ironjaw',
  family: 'monsters',
  gender: 'male',
  note: 'Orcstone\'s gate captain. He charges whoever stands far off and cleaves whoever stands close. Spread out, and do not stand in a line.',
  base: 12,
  body: { level: [14, 14], health: [800, 900], damage: [10, 28], armor: 4, weight: 300 },
  fight: {
    combos: [{steps: [{move: 'cleave'}], recover: 0.9, weight: 3}, {steps: [{move: 'charge'}], recover: 0.9, weight: 2, when: {range: [5, 12]}}, {steps: [{move: 'slam'}, {move: 'cleave', gap: 0.4}], recover: 1.2, weight: 2}],
    stance: 'presses',
    tactics: 'always',
    cooldown: [2.2, 3.4],
  },
  pictures: { mode: 'base', wash: [1.05, 0.85, 0.7], dye: 0.45 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [{below: 0.5, stance: 'presses', combos: [{steps: [{move: 'charge'}, {move: 'cleave', gap: 0.4}], recover: 1.2, weight: 3}, {steps: [{move: 'leap'}], recover: 0.9, weight: 2}, {steps: [{move: 'cleave'}], recover: 0.9, weight: 2}]}],
  },
};
