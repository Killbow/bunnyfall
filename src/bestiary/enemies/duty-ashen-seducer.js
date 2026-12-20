// @ts-check
// The Ashen Seducer: the second boss of the Ember Vault. A Daedra Seducer washed ash-grey; lunges and rings, with
// Fire Daedra at 60% and 30%.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'duty-ashen-seducer',
  id: 3217,
  name: 'The Ashen Seducer',
  family: 'daedra',
  gender: 'female',
  note: 'She flanks and lunges, then floods the room with rings. Fire Daedra answer her call twice.',
  base: 29,
  body: { level: [19, 19], health: [1050, 1150], damage: [14, 34], armor: 3, weight: 120 },
  fight: {
    combos: [{steps: [{move: 'lunge'}], recover: 0.9, weight: 3}, {steps: [{move: 'hurl', pattern: 'fan'}], recover: 0.9, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}],
    stance: 'flanks',
    tactics: 'always',
    cooldown: [2.2, 3.4],
  },
  pictures: { mode: 'base', wash: [0.75, 0.7, 0.75], dye: 0.55 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [{below: 0.6, stance: 'circles', combos: [{steps: [{move: 'ring', pattern: 'ring'}], recover: 0.9, weight: 3}, {steps: [{move: 'lunge'}, {move: 'hurl', pattern: 'fan', gap: 0.4}], recover: 1.2, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}]}, {below: 0.3, stance: 'stalks', combos: [{steps: [{move: 'pyre', pattern: 'spiral'}], recover: 0.9, weight: 3}, {steps: [{move: 'lunge'}, {move: 'lunge', gap: 0.4}], recover: 1.2, weight: 2}, {steps: [{move: 'aimed', pattern: 'wall'}], recover: 0.9, weight: 2}]}],
  },
};
