// @ts-check
// Sir Aldric the Drowned: a knight of Daggerfall who swore at the Eternal Beacon to keep the water below it, and drowned
// in it. A group boss for three to five players at about level 16, with some five times a knight's health. He wakes on
// the shore below the Beacon between midnight and the third hour, for one who carries his tarnished sword (a Rattler of
// the Daggerfall wilds sometimes bears it, bestiary/hooks/tarnishedSword.js). He fights in three phases:
//   the Blade (full health): he presses, cleaves, charges and slams;
//   the Water (below 66%): he circles and hurls fans, rings and walls of water;
//   the Drowning (below 33%): charges and spirals; two Rattlers rise, and two more below 15%.
// He wears the Knight's own sprites, washed sea-green, and brings his theme and the sea with him (bestiary/bossShow.js).
// Cards: tools/codex/cards/bestiary-boss-rewards.md, tools/codex/cards/bestiary-boss-show.md.

const SHORE = [2885464, 10928264];          // the shore below the Beacon (native units)
const PLAQUE = [2884784, 10928144];         // the plaque, on the seaward side of the arena
const BEACON_STONE = [2891824, 10927744];   // the carving, at the foot of the Beacon's headland

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'sir-aldric-the-drowned',
  id: 3201,
  name: 'Sir Aldric the Drowned',
  family: 'undead',
  gender: 'male',
  note: 'Bring friends. He hits hard up close, then fills the shore with water: step between the orbs, and kill the Rattlers that rise.',
  base: 145,   // Knight: his career, his row and his sprites
  body: { level: [16, 16], health: [1150, 1350], damage: [14, 40], armor: 2, weight: 300 },
  fight: {
    combos: [
      { steps: [{ move: 'cleave' }], recover: 0.6, weight: 3 },
      { steps: [{ move: 'charge' }], recover: 1, weight: 2, when: { range: [5, 12] } },
      { steps: [{ move: 'slam' }, { move: 'cleave', gap: 0.4 }], recover: 1.2, weight: 2 },
    ],
    stance: 'presses',
    tactics: 'always',
    cooldown: [2.2, 3.4],
  },
  pictures: { mode: 'base', wash: [0.55, 1.15, 1.05], dye: 0.6 },
  appears: [],
  drops: { table: 'T' },
  boss: {
    kind: 'hidden',
    site: { wild: { at: SHORE, r: 40, plaque: PLAQUE } },
    waking: { all: [{ atSite: true }, { hour: [0, 2] }, { carries: 'aldric-sword' }] },
    clues: [
      { kind: 'rumour', ref: 'Daggerfall', text: 'They say a drowned knight walks the shore below the Eternal Beacon in the small hours, looking for his sword.' },
      { kind: 'npc', ref: 'Daggerfall', text: 'My grandmother swore the dead in the hills carry a knight\'s sword. Blue as drowned men, she said, and they fight from far off.' },
      { kind: 'book', ref: 'the-oath-at-the-beacon' },
      { kind: 'landmark', ref: 'beacon', at: BEACON_STONE, text: 'Here Aldric swore. Here the water keeps him.' },
    ],
    arena: {
      r: 16,
      hazards: [
        { kind: 'water', every: 20, share: 0.06 },
        { kind: 'dark', every: 55, last: 6 },
      ],
    },
    phases: [
      { below: 0.66, stance: 'circles', combos: [
        { steps: [{ move: 'hurl', pattern: 'fan' }], recover: 0.4, weight: 3 },
        { steps: [{ move: 'ring', pattern: 'ring' }], recover: 1, weight: 2 },
        { steps: [{ move: 'aimed', pattern: 'wall' }], recover: 1, weight: 2 },
        { steps: [{ move: 'cleave' }], recover: 0.6, weight: 1, when: { near: 1 } },
      ] },
      { below: 0.33, stance: 'presses', combos: [
        { steps: [{ move: 'charge' }, { move: 'pyre', pattern: 'spiral', gap: 0.5 }], recover: 1.5, weight: 3 },
        { steps: [{ move: 'hurl', pattern: 'fan' }, { move: 'hurl', pattern: 'fan', gap: 0.5 }], recover: 1, weight: 2 },
        { steps: [{ move: 'cleave' }, { move: 'slam', gap: 0.3 }], recover: 1, weight: 2 },
      ], adds: [{ slug: 'rattler', n: 2 }] },
      { below: 0.15, adds: [{ slug: 'rattler', n: 2 }] },
    ],
    rewards: { item: 'aldricSword', trophy: 'aldric-helm', title: 'lakewarden', plaque: 'Laid to rest by' },
    // his theme ("Fight", jonasblakewood, Pixabay) and the sea he brings with him (tools/bestiaryFxBake.mjs)
    show: {
      theme: 'aldric-theme',
      fx: {
        wake: ['drowned-geyser', 'drowned-whirlpool'],
        phase: ['drowned-whirlpool', 'drowned-geyser'],
        adds: ['drowned-splash'],
        water: ['drowned-wave'],
        falls: ['drowned-soul', 'drowned-geyser', 'drowned-whirlpool'],
      },
    },
  },
};
