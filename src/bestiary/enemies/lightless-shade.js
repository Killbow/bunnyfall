// @ts-check
// A Lightless Shade: a Wraith washed near black that rises beside a shadow hunter (bestiary/enemies/shadow-hunter-*.js)
// late in its fight. It never takes a slot of its own in the world. Card: tools/codex/cards/shadow-hunts.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'lightless-shade',
  id: 3243,
  name: 'Lightless Shade',
  family: 'undead',
  note: 'It rises beside a shadow hunter. Kill it fast; it is weak, but it keeps you busy.',
  base: 23,   // Wraith: its career, its row and its sprites
  body: { level: [12, 12], health: [40, 70], damage: [4, 12], armor: 3, weight: 0 },
  fight: {
    combos: [
      { steps: [{ move: 'sweep' }], recover: 0.6, weight: 3 },
      { steps: [{ move: 'lunge' }], recover: 0.8, weight: 1 },
    ],
    stance: 'flanks',
    tactics: 'always',
    cooldown: [2.2, 3.4],
  },
  pictures: { mode: 'base', wash: [0.45, 0.4, 0.6], dye: 0.8 },
  appears: [],
  drops: { table: 'T' },
};
