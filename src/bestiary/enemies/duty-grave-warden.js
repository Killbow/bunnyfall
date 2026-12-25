// @ts-check
// Morrow the Grave-Warden: the first boss of the Sunken Barrow (net/duty/dutyLaw.js). A Mummy washed river-green who
// keeps the barrow's doors. Below half health he rings the floor and two zombies rise with him.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'duty-grave-warden',
  id: 3210,
  name: 'Morrow the Grave-Warden',
  family: 'undead',
  gender: 'male',
  note: 'The Sunken Barrow\'s first keeper. He slams the floor and sweeps wide: keep moving round him, and cut down the dead he calls.',
  base: 19,
  body: { level: [8, 8], health: [720, 840], damage: [8, 22], armor: 3, weight: 200 },
  fight: {
    combos: [{steps: [{move: 'sweep'}], recover: 0.9, weight: 3}, {steps: [{move: 'slam'}], recover: 0.9, weight: 2}, {steps: [{move: 'charge'}], recover: 0.9, weight: 2, when: {range: [5, 12]}}],
    stance: 'presses',
    tactics: 'always',
    cooldown: [1.8, 2.7],
  },
  pictures: { mode: 'base', wash: [0.75, 0.95, 0.8], dye: 0.5 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [{below: 0.5, stance: 'presses', combos: [{steps: [{move: 'slam'}, {move: 'sweep', gap: 0.4}], recover: 1.2, weight: 3}, {steps: [{move: 'ring'}], recover: 0.9, weight: 2}, {steps: [{move: 'charge'}], recover: 0.9, weight: 2, when: {range: [5, 12]}}]}, {below: 0.25, stance: 'presses', combos: [{steps: [{move: 'charge'}, {move: 'slam', gap: 0.3}], recover: 1.1, weight: 3}, {steps: [{move: 'ring'}, {move: 'sweep', gap: 0.3}], recover: 1.1, weight: 2}]}],
  },
};
