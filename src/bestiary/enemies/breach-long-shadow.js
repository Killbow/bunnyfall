// @ts-check
// The Long Shadow: the last boss of the Breach. A tall dark figure that hunts by the shadows its cold light throws. A
// Nightblade washed near black. Its own blows are cleaves, fans and charges; its shadow strikes (it sinks, rises at
// the far end of a player's shadow and runs back down it) come from systems/breach/longShadow.js, which owns every
// lunge this file throws, so its combos never name `lunge`. Below 60% it marks two players and shades rise; below 25%
// the light dims, shadows grow and the strikes come faster. Its health is for four players (dutyBossHealth).
// Balance: docs/notes/duty-finder.md. Card: tools/codex/cards/breach-long-shadow.md.

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'breach-long-shadow',
  id: 3252,
  name: 'The Long Shadow',
  family: 'humans',
  note: 'It hunts you by your shadow. When your shadow starts to move, step sideways out of it. Standing near the light keeps your shadow short.',
  base: 133,   // Nightblade: its career, its row and its sprites
  body: { level: [17, 17], health: [1720, 1950], damage: [15, 38], armor: 4, weight: 160 },
  fight: {
    combos: [
      { steps: [{ move: 'cleave' }], recover: 0.9, weight: 3, when: { near: 1 } },
      { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 1, weight: 2 },
      { steps: [{ move: 'charge' }], recover: 1.2, weight: 1, when: { range: [5, 12] } },
    ],
    stance: 'stalks',
    tactics: 'always',
    cooldown: [1.9, 2.9],
  },
  pictures: { mode: 'base', wash: [0.42, 0.36, 0.6], dye: 0.8 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'duty',
    phases: [
      { below: 0.6, stance: 'circles', combos: [
        { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 1, weight: 3 },
        { steps: [{ move: 'aimed', pattern: 'volley' }], recover: 1, weight: 2 },
        { steps: [{ move: 'cleave' }], recover: 0.9, weight: 1, when: { near: 1 } },
      ] },
      { below: 0.25, stance: 'presses', combos: [
        { steps: [{ move: 'cleave' }, { move: 'cleave', gap: 0.4 }], recover: 1.1, weight: 3, when: { near: 1 } },
        { steps: [{ move: 'pyre', pattern: 'spiral' }], recover: 1.1, weight: 2 },
        { steps: [{ move: 'charge' }], recover: 1.2, weight: 1, when: { range: [5, 12] } },
      ] },
    ],
  },
};
