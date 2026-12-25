// @ts-check
// Kragh, Lord of Embers: the last boss of the Ember Vault. A Daedra Lord washed ember-red; walls, spirals and leaps,
// Fire Daedra at 66% and Daedroths at 33%.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'duty-kragh-lord-of-embers',
  id: 3218,
  name: 'Kragh, Lord of Embers',
  family: 'daedra',
  gender: 'male',
  note: 'The Daedra lord on the Vault\'s altar. Everything he does burns: dodge the walls, spread for the spirals, and kill his Daedroths first.',
  base: 31,
  body: { level: [20, 20], health: [2250, 2480], damage: [20, 55], armor: 6, weight: 500 },
  fight: {
    combos: [{steps: [{move: 'cleave'}], recover: 0.9, weight: 3}, {steps: [{move: 'hurl', pattern: 'fan'}], recover: 0.9, weight: 2}, {steps: [{move: 'charge'}], recover: 0.9, weight: 2, when: {range: [5, 12]}}],
    stance: 'presses',
    tactics: 'always',
    cooldown: [1.8, 2.7],
  },
  pictures: { mode: 'base', wash: [1.3, 0.7, 0.55], dye: 0.5 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [{below: 0.66, stance: 'circles', combos: [{steps: [{move: 'aimed', pattern: 'wall'}], recover: 0.9, weight: 3}, {steps: [{move: 'pyre', pattern: 'spiral'}], recover: 0.9, weight: 2}, {steps: [{move: 'cleave'}], recover: 0.9, weight: 1, when: {near: 1}}]}, {below: 0.33, stance: 'presses', combos: [{steps: [{move: 'charge'}, {move: 'pyre', pattern: 'spiral', gap: 0.4}], recover: 1.2, weight: 3}, {steps: [{move: 'ring', pattern: 'ring'}, {move: 'hurl', pattern: 'fan', gap: 0.4}], recover: 1.2, weight: 2}, {steps: [{move: 'leap'}, {move: 'slam', gap: 0.4}], recover: 1.2, weight: 2}]}],
  },
};
