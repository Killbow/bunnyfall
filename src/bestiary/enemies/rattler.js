// @ts-check
// The Rattler: a Skeletal Warrior washed blue that will not come to blows. It circles its target at nine to twelve
// metres and hurls fans of bone-cold orbs down a telegraphed lane, twice in a row now and then, and sweeps only
// whoever corners it. It wears the Skeletal Warrior's own sprites (pictures mode `base`) and sometimes takes a
// Skeletal Warrior's slot, in dungeons and in the wild. Card: tools/codex/cards/bestiary-kit-overview.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'rattler',
  id: 3200,
  name: 'Rattler',
  family: 'undead',
  note: 'Circles at range and hurls fans of orbs down a lane it shows first. Step out of the lane, then close in.',
  base: 15,   // Skeletal Warrior: its career, its row and its sprites
  body: { level: [11, 11], health: [30, 75], damage: [5, 15], armor: 2, weight: 80 },
  fight: {
    combos: [
      { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 0, weight: 3 },
      { steps: [{ move: 'hurl', pattern: 'fan' }, { move: 'hurl', pattern: 'fan', gap: 0.5 }], recover: 1.5, weight: 1 },
      { steps: [{ move: 'sweep' }], recover: 0.8, weight: 2, when: { near: 1 } },   // cornered
    ],
    stance: 'circles',
    tactics: 'always',
    cooldown: [2.4, 3.6],
  },
  pictures: { mode: 'base', wash: [0.55, 0.8, 1.35], dye: 0.65 },
  appears: [{
    from: [15],   // Skeletal Warrior
    places: { dungeon: 'any', wild: true },
    level: [6, 99],
    chance: 0.15,
  }],
  drops: { table: 'H', hook: 'tarnishedSword' },   // in the Daggerfall wilds it sometimes bears Sir Aldric's sword
};
