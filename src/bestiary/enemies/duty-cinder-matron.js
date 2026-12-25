// @ts-check
// The Cinder Matron: the first boss of the Ember Vault. A Fire Atronach burning hotter; pyres and fans, another
// atronach at half health.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'duty-cinder-matron',
  id: 3216,
  name: 'The Cinder Matron',
  family: 'daedra',
  gender: 'female',
  note: 'A living fire that guards the Vault\'s first hall. She drops pyres under your feet: keep moving, and never fight her in a corridor.',
  base: 35,
  body: { level: [19, 19], health: [1650, 1800], damage: [18, 45], armor: 3, weight: 200 },
  fight: {
    combos: [{steps: [{move: 'pyre', pattern: 'spiral'}], recover: 0.9, weight: 3}, {steps: [{move: 'hurl', pattern: 'fan'}], recover: 0.9, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}],
    stance: 'circles',
    tactics: 'always',
    cooldown: [1.8, 2.7],
  },
  pictures: { mode: 'base', wash: [1.3, 0.85, 0.6], dye: 0.5 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [{below: 0.5, stance: 'presses', combos: [{steps: [{move: 'pyre', pattern: 'spiral'}], recover: 0.9, weight: 3}, {steps: [{move: 'ring', pattern: 'ring'}], recover: 0.9, weight: 2}, {steps: [{move: 'slam'}], recover: 0.9, weight: 1, when: {near: 1}}]}, {below: 0.25, stance: 'circles', combos: [{steps: [{move: 'pyre', pattern: 'spiral'}, {move: 'hurl', pattern: 'fan', gap: 0.4}], recover: 1.1, weight: 3}, {steps: [{move: 'ring', pattern: 'ring'}, {move: 'pyre', pattern: 'spiral', gap: 0.4}], recover: 1.2, weight: 2}]}],
  },
};
