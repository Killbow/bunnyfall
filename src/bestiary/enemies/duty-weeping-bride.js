// @ts-check
// The Weeping Bride: the second boss of the Sunken Barrow. A Wraith washed pale blue who fights from range with walls
// and rings of orbs. Ghosts rise beside her at 60% and again at 25%.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'duty-weeping-bride',
  id: 3211,
  name: 'The Weeping Bride',
  family: 'undead',
  gender: 'female',
  note: 'She keeps her distance and throws walls of grave-cold orbs. Step through the gaps, and close in when she stops to weep.',
  base: 23,
  body: { level: [8, 8], health: [690, 810], damage: [8, 20], armor: 2, weight: 60 },
  fight: {
    combos: [{steps: [{move: 'hurl', pattern: 'fan'}], recover: 0.9, weight: 3}, {steps: [{move: 'aimed', pattern: 'wall'}], recover: 0.9, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}],
    stance: 'keeps-distance',
    tactics: 'always',
    cooldown: [1.8, 2.7],
  },
  pictures: { mode: 'base', wash: [0.8, 0.85, 1.3], dye: 0.6 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [{below: 0.6, stance: 'circles', combos: [{steps: [{move: 'ring', pattern: 'ring'}], recover: 0.9, weight: 3}, {steps: [{move: 'hurl', pattern: 'fan'}, {move: 'hurl', pattern: 'fan', gap: 0.4}], recover: 1.2, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}]}, {below: 0.25, stance: 'keeps-distance', combos: [{steps: [{move: 'pyre', pattern: 'spiral'}], recover: 0.9, weight: 3}, {steps: [{move: 'aimed', pattern: 'wall'}], recover: 0.9, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}]}],
  },
};
