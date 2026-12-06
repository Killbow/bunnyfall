// Synthetic dungeon block layouts for the bestiary golden test (tools/bestiary.test.mjs): random and fixed enemy
// markers of every kind the layout reads (slots, passive, dry and wet, the Sentinel's six species), built from a seed.
// tools/fixtures/dungeonPopulations.json holds what collectDungeonEnemies made of them before the kit's slot swaps.
export const GOLDEN_SEEDS = 200;
export const GOLDEN_TYPES = Array.from({ length: 19 }, (_, i) => i);
const FIXED_SPECIES = [15, 12, 22, 36, 135, 137, 0, 3, 7, 9, 16, 21, 24, 140, 146, 128];

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** @param {number} seed */
export function goldenCase(seed) {
  const r = rng(seed * 2654435761);
  const blocks = [];
  for (let b = 0; b < 3; b++) {
    const wet = r() < 0.3;
    const markers = [];
    for (let m = 0; m < 14; m++) {
      const fixed = r() < 0.3;
      const x = Math.round(r() * 2000) / 10, z = Math.round(r() * 2000) / 10, rawY = Math.round(r() * 400) - 200;
      markers.push({
        archive: 199, record: fixed ? 16 : 15, x, y: rawY / 40, z, rawY,
        flags: Math.floor(r() * 8), loadID: Math.floor(r() * 5000), soundIndex: 0,
        actionByte: r() < 0.1 ? 99 : 0,
        factionOrMobileId: fixed ? FIXED_SPECIES[Math.floor(r() * FIXED_SPECIES.length)] : 0,
      });
    }
    blocks.push({ markers, originX: b * 2048, originZ: 0, waterLevel: wet ? Math.round(r() * 200) - 100 : 10000 });
  }
  return { blocks, locationId: 1000 + seed * 37, playerLevel: 1 + (seed % 20), alternate: seed % 3 === 0 };
}

/** One population as a compact string: type, gender, fixed. */
export const populationKey = (enemies) => enemies.map((e) => `${e.mobileType}${e.gender[0]}${e.fixed ? 'f' : ''}`).join(',');

/** FNV-1a of a population key, as eight hex digits (the fixture stores these, not the lists). @param {string} s */
export function populationHash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
