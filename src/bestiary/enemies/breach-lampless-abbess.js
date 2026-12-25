// @ts-check
// The Lampless Abbess: the second boss of the Breach. A robed keeper of the dark who puts out every light she passes.
// A Mage washed ash-violet; she circles and throws fans and walls, ghosts rise below 66% and a wraith below 33%.
// Its health is for four players; a smaller run stands it lower (dutyBossHealth). Card: tools/codex/cards/duty-finder.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'breach-lampless-abbess',
  id: 3251,
  name: 'The Lampless Abbess',
  family: 'humans',
  gender: 'female',
  note: 'She keeps the dark behind the wall and puts out any light she passes. Stay close so she cannot throw freely, and spread out when she spins.',
  base: 128,   // Mage: her career, her row and her sprites
  body: { level: [16, 16], health: [1280, 1420], damage: [12, 35], armor: 2, weight: 120 },
  fight: {
    combos: [
      { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 0.9, weight: 3 },
      { steps: [{ move: 'aimed', pattern: 'wall' }], recover: 1, weight: 2 },
      { steps: [{ move: 'sweep' }], recover: 0.8, weight: 1, when: { near: 1 } },
    ],
    stance: 'circles',
    tactics: 'always',
    cooldown: [1.8, 2.7],
  },
  pictures: { mode: 'base', wash: [0.6, 0.55, 0.75], dye: 0.6 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [
      { below: 0.66, stance: 'circles', combos: [
        { steps: [{ move: 'pyre', pattern: 'spiral' }], recover: 1, weight: 3 },
        { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 0.9, weight: 2 },
        { steps: [{ move: 'sweep' }], recover: 0.8, weight: 1, when: { near: 1 } },
      ] },
      { below: 0.33, stance: 'keeps-distance', combos: [
        { steps: [{ move: 'ring', pattern: 'ring' }], recover: 1.1, weight: 3 },
        { steps: [{ move: 'aimed', pattern: 'wall' }, { move: 'hurl', pattern: 'fan', gap: 0.5 }], recover: 1.3, weight: 2 },
        { steps: [{ move: 'pyre', pattern: 'spiral' }], recover: 1, weight: 2 },
      ] },
    ],
  },
};
