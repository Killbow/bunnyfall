// @ts-check
// Dungeon Traps (GoatBoy-11's Daggerfall Unity mod, 1.2.1): where traps go and how hard they hit. Pure: no DOM, no
// renderer, no clock. Points are [x, y, z] in metres. Ported from the mod's TrapRules.cs (vendor/dungeon-traps/).

/** The trap kinds Bunnyfall lays. The mod's crushers, boulders, logs, descending ceilings, closing walls, nets,
 *  spear walls, trapped chests and doors are not ported (see vendor/dungeon-traps/README.md). */
export const TRAP_KINDS = Object.freeze(['spikes', 'arrows', 'blade', 'rockfall', 'glyph', 'gas', 'bear', 'dart', 'alarm', 'flame']);

/** The most of each kind in one dungeon (the mod's defaults). */
export const TRAP_MAX = Object.freeze({ spikes: 10, arrows: 8, blade: 4, rockfall: 4, glyph: 4, gas: 4, bear: 4, dart: 4, alarm: 3, flame: 3 });

/** Health damage of one hit, before half the player's level is added and the Damage setting scales it. */
export const TRAP_DAMAGE = Object.freeze({
  spikes: [5, 12], arrows: [4, 9], blade: [8, 15], rockfall: [10, 20], glyph: [10, 18], bear: [6, 12], dart: [2, 4], flame: [10, 18],
});

/** Metres between any two traps. */
export const MIN_SPACING = 8;
/** No trap this close to the dungeon's entrance, its start marker or where the player stood on arrival. */
export const SAFE_RADIUS = 10;
/** No trap this close to a door, a lever, a moving platform or a quest marker. */
export const CLEAR_RADIUS = 3;
/** Metres within which a hidden trap may be noticed. */
export const DETECT_RANGE = 6;
/** The side of a pressure plate. */
export const PLATE_SIZE = 1.6;

/** A seeded generator (mulberry32): every client draws the same numbers for the same dungeon. */
export function trapRng(seed) {
  let s = (Number(seed) >>> 0) || 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [lo, hi] from a 0..1 roll. */
export const rollRange = (/** @type {() => number} */ rng, /** @type {number} */ lo, /** @type {number} */ hi) => lo + Math.floor(rng() * (hi - lo + 1));

/**
 * Percent chance to notice a hidden trap on coming near it: 10 + half Stealth + a fifth of Luck above 50 (or less
 * below), +20 while sneaking; 5 to 95.
 */
export function detectChance(stealth, luck, sneaking) {
  const chance = 10 + Math.trunc(stealth / 2) + Math.trunc((luck - 50) / 5) + (sneaking ? 20 : 0);
  return Math.max(5, Math.min(95, chance));
}

/** Disarming in Steal mode: a d100 roll of 96 to 100 sets the trap off; otherwise it is made safe at or under the
 *  skill, counted as 5 to 95. */
export function disarmResult(skill, roll) {
  if (roll >= 96) return 'triggered';
  return roll <= Math.max(5, Math.min(95, skill)) ? 'disarmed' : 'failed';
}

/** Health damage of one hit: the kind's range plus half the player's level, scaled by damagePercent; at least 1. */
export function trapDamage(kind, playerLevel, damagePercent, rng) {
  const [lo, hi] = TRAP_DAMAGE[kind] ?? TRAP_DAMAGE.spikes;
  const roll = rollRange(rng, lo, hi) + Math.trunc(Math.max(0, playerLevel) / 2);
  return Math.max(1, Math.trunc(roll * damagePercent / 100));
}

const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
export const nearAny = (p, points, radius) => points.some((q) => dist2(p, q) < radius * radius);

/**
 * Indices of the candidates that get a trap: densityPercent of those far enough from every safe and clear point,
 * at least MIN_SPACING apart. Sorted by position before the shuffle, so the order the layout lists them in never
 * changes the result: a dungeon's traps are where they were last time, for everyone.
 */
export function pickSites(seed, candidates, safe, clear, densityPercent) {
  const eligible = [];
  for (let i = 0; i < candidates.length; i++) {
    if (!nearAny(candidates[i], safe, SAFE_RADIUS) && !nearAny(candidates[i], clear, CLEAR_RADIUS)) eligible.push(i);
  }
  eligible.sort((a, b) => candidates[a][0] - candidates[b][0] || candidates[a][1] - candidates[b][1] || candidates[a][2] - candidates[b][2]);
  const rng = trapRng(seed);
  for (let i = eligible.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [eligible[i], eligible[j]] = [eligible[j], eligible[i]];
  }
  const wanted = Math.round(eligible.length * Math.max(0, Math.min(100, densityPercent)) / 100);
  const picked = [], points = [];
  for (const i of eligible) {
    if (picked.length >= wanted) break;
    if (nearAny(candidates[i], points, MIN_SPACING)) continue;
    picked.push(i);
    points.push(candidates[i]);
  }
  return picked;
}

/** One of the allowed kinds, each as likely; null if none is allowed and the spot stays empty. */
export function chooseKind(rng, allowed) {
  const kinds = TRAP_KINDS.filter((k) => allowed[k]);
  return kinds.length ? kinds[Math.floor(rng() * kinds.length)] : null;
}

/** The glyphs' spells: the classic spell each casts (the first the game has), its colour and its impact sound. */
export const GLYPH_SPELLS = Object.freeze([
  Object.freeze({ id: 'fire', names: ['Fireball', 'Fire Storm', "God's Fire"], rgb: [255, 115, 38], element: 'fire' }),
  Object.freeze({ id: 'frost', names: ['Ice Bolt', 'Ice Storm', 'Frostbite'], rgb: [128, 204, 255], element: 'frost' }),
  Object.freeze({ id: 'shock', names: ['Shock', 'Lightning', 'Wildfire'], rgb: [204, 153, 255], element: 'shock' }),
  Object.freeze({ id: 'paralysis', names: ['Paralysis', 'Hold Humanoid'], rgb: [102, 255, 128], element: 'magic' }),
  Object.freeze({ id: 'silence', names: ['Silence', 'Far Silence'], rgb: [217, 217, 230], element: 'magic' }),
  Object.freeze({ id: 'curse', names: ['Strength Leech', 'Magicka Leech', 'Spell Drain'], rgb: [191, 51, 64], element: 'poison' }),
  Object.freeze({ id: 'blindness', names: [], rgb: [89, 77, 115], element: 'magic' }),
  Object.freeze({ id: 'teleport', names: [], rgb: [77, 153, 255], element: 'shock' }),
]);
export const BLIND_SECONDS = 8;

/** Gas vents: poison gas (Nux Vomica) or sleeping gas (Somnalius). */
export const GASES = Object.freeze([
  Object.freeze({ id: 'poison', poison: 128, rgb: [115, 179, 64] }),
  Object.freeze({ id: 'sleep', poison: 132, rgb: [166, 140, 217] }),
]);
/** Poison darts' venoms: Arsenic, Moonseed, Drothweed, Nux Vomica. */
export const DART_VENOMS = Object.freeze([129, 130, 131, 128]);

/** Seconds a bear trap holds whoever it catches. */
export const BEAR_HOLD_S = 3;
/** Metres round an alarm plate within which hostile monsters come to look. */
export const ALARM_RADIUS = 40;
