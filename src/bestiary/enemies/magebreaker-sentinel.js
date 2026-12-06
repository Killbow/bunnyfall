// @ts-check
// The Magebreaker Sentinel: a level 10 shield-bearer that resists half of every spell, braces, sweeps, slams, rings
// and shield-charges every 2.6 to 4 seconds. It moved into the kit with its play unchanged: its id (3144), archive
// (9949), frames and its old slot-swap salt are kept. Card: tools/codex/cards/magebreaker-sentinel.md.

const side = (facing) => (facing < 3 ? 'front' : 'back');
/** @type {Record<string, string[]>} */
const records = {};
for (let f = 0; f < 5; f++) {
  records[f] = [0, 1, 2].map((i) => `walk-${side(f)}-${i}`);
  records[5 + f] = [0, 1].map((i) => `attack-${side(f)}-${i}`);
  records[10 + f] = [`idle-${side(f)}`];
  records[15 + f] = [`idle-${side(f)}`];
}
records[20] = ['charge-ready'];
records[21] = ['charge'];
records[22] = ['defeat-front'];
records[23] = ['defeat-back'];

/** @type {import('../bestiaryLaw.js').EnemyFile} */
export default {
  slug: 'magebreaker-sentinel',
  id: 3144,
  legacyId: true,
  name: 'Magebreaker Sentinel',
  family: 'monsters',
  note: 'Halves every spell. Throws a telegraphed blow whenever it may; dodge it, then punish.',
  base: 12,   // Orc Sergeant: its career and its row
  gender: 'male',
  body: { level: [10, 10], health: [85, 110], damage: [7, 16], armor: 2, weight: 40 },
  fight: {
    combos: [
      { steps: [{ move: 'sweep' }], recover: 0, weight: 1 },
      { steps: [{ move: 'slam' }], recover: 0, weight: 1 },
      { steps: [{ move: 'ring' }], recover: 0, weight: 1 },
      { steps: [{ move: 'charge' }], recover: 0, weight: 1 },
    ],
    stance: 'presses',
    tactics: 'always',
    cooldown: [2.6, 4.0],
    spellShare: 0.5,
  },
  pictures: {
    mode: 'frames', archive: 9949, dir: 'bunnyfall-magebreaker-sentinel', scale: 0.69, records,
    layout: { move: 0, attack: 5, hurt: 10, idle: 15 },
    charge: { ready: 20, dash: 21 },
    corpse: { record: 22, byFacing: true },
  },
  appears: [{
    from: [15, 12, 22, 36, 144, 145],   // Skeletal Warrior, Orc Sergeant, Gargoyle, Iron Atronach, Warrior, Knight
    places: { dungeon: 'any' },
    level: [7, 99],
    chance: 0.1,
    salt: 0x92470a35,
  }],
  drops: { table: 'B' },
};
