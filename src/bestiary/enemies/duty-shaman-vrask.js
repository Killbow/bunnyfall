// @ts-check
// Shaman Vrask: the second boss of Orcstone Hold. An Orc Shaman washed sickly green; volleys and walls from range,
// orcs at 60% and a sergeant at 30%.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'duty-shaman-vrask',
  id: 3214,
  name: 'Shaman Vrask',
  family: 'monsters',
  gender: 'female',
  note: 'She hides behind her guards and hurls volleys. Kill the guards fast or rush her through the fire.',
  base: 21,
  body: { level: [14, 14], health: [1140, 1290], damage: [12, 32], armor: 2, weight: 150 },
  fight: {
    combos: [{steps: [{move: 'hurl', pattern: 'volley'}], recover: 0.9, weight: 3}, {steps: [{move: 'aimed', pattern: 'wall'}], recover: 0.9, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}],
    stance: 'keeps-distance',
    tactics: 'always',
    cooldown: [1.8, 2.7],
  },
  pictures: { mode: 'base', wash: [0.8, 1.15, 0.75], dye: 0.5 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [{below: 0.6, stance: 'circles', combos: [{steps: [{move: 'ring', pattern: 'ring'}], recover: 0.9, weight: 3}, {steps: [{move: 'hurl', pattern: 'volley'}, {move: 'hurl', pattern: 'volley', gap: 0.4}], recover: 1.2, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}]}, {below: 0.3, stance: 'keeps-distance', combos: [{steps: [{move: 'pyre', pattern: 'spiral'}], recover: 0.9, weight: 3}, {steps: [{move: 'hurl', pattern: 'volley'}, {move: 'hurl', pattern: 'volley', gap: 0.4}], recover: 1.2, weight: 2}, {steps: [{move: 'sweep'}], recover: 0.9, weight: 1, when: {near: 1}}]}],
  },
};
