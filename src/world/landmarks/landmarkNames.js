// @ts-check
// WILD LANDS PART 4: names for the natural wonders, in the voice of the land they stand in: Breton High Rock,
// Redguard Hammerfell, or Orcish Wrothgar. Deterministic from (kind, region, seed).
import { REGION_NAMES, REGION_RACES } from '../../formats/mapsTables.js';
import { rng } from '../rockFormationMesh.js';

const ORCISH = new Set(['Wrothgarian Mountains', 'Orsinium Area', 'Dragontail Mountains']);

/** @type {Record<string, Record<string, string[]>>} what each kind is called, per voice */
const NOUNS = {
  breton: {
    arch: ['Arch', 'Gate', 'Window', 'Bow'],
    splitPeak: ['Cleft', 'Sundered Peak', 'Twin Horns', 'Broken Crown'],
    monolith: ['Spire', 'Needle', 'Finger', 'Standing Stone'],
    balancedRock: ['Hanging Stone', 'Poised Stone', 'Rocking Stone', 'Teetering Tor'],
    seaStacks: ['Sisters', 'Drowned Choir', 'Pillars', 'Teeth of the Tide'],
  },
  redguard: {
    arch: ['Arch', 'Eye', 'Door of the Wind', 'Gate'],
    splitPeak: ['Split Throne', 'Riven Mount', 'Sundered Anvil', 'Cleft'],
    monolith: ['Pillar', 'Spear', 'Sentinel', 'Obelisk'],
    balancedRock: ['Held Stone', 'Waiting Stone', 'Scale', 'Promise'],
    seaStacks: ['Pillars', 'Watchers', 'Sisters of the Shore', 'Oars'],
  },
  orcish: {
    arch: ['Maw', 'Gate', 'Yoke', 'Arch'],
    splitPeak: ['Axe-Cut', 'Broken Tusk', 'Riven Horn', 'Cleft'],
    monolith: ['Tooth', 'Tusk', 'Spike', 'Fang'],
    balancedRock: ['Stubborn Stone', 'Hanging Fist', 'Weighed Stone', 'Skull'],
    seaStacks: ['Tusks', 'Teeth', 'Spikes', 'Fangs'],
  },
};
const ADJECTIVES = {
  breton: ['Weeping', 'Grey', 'Hollow', 'Lonely', 'Old', 'Silent', 'Pale', 'Crooked', 'Mourning', 'Lantern'],
  redguard: ['Burning', 'Red', 'Patient', 'Singing', 'Sunward', 'Golden', 'Hungry', 'Long', 'Silent', 'Proud'],
  orcish: ['Black', 'Broken', 'Bloody', 'Iron', 'Grim', 'Angry', 'Cold', 'Old', 'Stubborn', 'Bitter'],
};
const OWNERS = {
  breton: ["Saint Alessia's", "the Witch's", "the King's", "Gaiden Shinji's", "the Drowned Man's"],
  redguard: ["Frandar's", "the Ansei's", "Tava's", "Leki's", "the Hoonding's"],
  orcish: ["Malacath's", "Trinimac's", "the Chieftain's", "Gortwog's", "the Mountain Father's"],
};

/** @param {string} regionName */
export function voiceOf(regionName) {
  if (ORCISH.has(regionName)) return 'orcish';
  const i = REGION_NAMES.indexOf(regionName);
  return i >= 0 && REGION_RACES[i] === 1 ? 'redguard' : 'breton';
}

/**
 * A natural wonder's name, "The Weeping Spire" or "Malacath's Tooth" style, always starting "The ".
 * @param {string} kind one of NATURAL_KINDS @param {string} regionName @param {number} seed
 */
export function naturalName(kind, regionName, seed) {
  const v = voiceOf(regionName);
  let h = 0x9e3779b1;
  for (const ch of `${kind}|${regionName}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  const r = rng((h ^ Math.imul(seed | 0, 0x85ebca6b)) >>> 0);
  const pick = (/** @type {string[]} */ a) => a[Math.floor(r() * a.length) % a.length];
  const noun = pick(NOUNS[v][kind] ?? NOUNS[v].monolith);
  if (r() < 0.3) {
    const owner = pick(OWNERS[v]);
    return `The ${owner.startsWith('the ') ? owner.slice(4).replace(/^./, (c) => c.toUpperCase()) : owner} ${noun}`;
  }
  return `The ${pick(ADJECTIVES[v])} ${noun}`;
}
