// @ts-check
// Ossric the Unburied: the last boss of the Sunken Barrow. A Lich washed violet; spirals and rings of orbs, and
// skeletons at 66% and 33%.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'duty-ossric-unburied',
  id: 3212,
  name: 'Ossric the Unburied',
  family: 'undead',
  gender: 'male',
  note: 'The thing at the bottom of the barrow. He fills the room with spirals and rings, and calls skeletons: kill them before they surround you.',
  base: 32,
  body: { level: [9, 9], health: [1050, 1200], damage: [10, 28], armor: 3, weight: 120 },
  fight: {
    combos: [{steps: [{move: 'hurl', pattern: 'fan'}], recover: 0.9, weight: 3}, {steps: [{move: 'ring', pattern: 'ring'}], recover: 0.9, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}],
    stance: 'keeps-distance',
    tactics: 'always',
    cooldown: [1.8, 2.7],
  },
  pictures: { mode: 'base', wash: [0.9, 0.75, 1.2], dye: 0.55 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [{below: 0.66, stance: 'circles', combos: [{steps: [{move: 'pyre', pattern: 'spiral'}], recover: 0.9, weight: 3}, {steps: [{move: 'hurl', pattern: 'fan'}, {move: 'hurl', pattern: 'fan', gap: 0.4}], recover: 1.2, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}]}, {below: 0.33, stance: 'presses', combos: [{steps: [{move: 'pyre', pattern: 'spiral'}, {move: 'ring', pattern: 'ring', gap: 0.4}], recover: 1.2, weight: 3}, {steps: [{move: 'aimed', pattern: 'wall'}], recover: 0.9, weight: 2}, {steps: [{move: 'slam'}], recover: 0.9, weight: 1, when: {near: 1}}]}],
  },
};
