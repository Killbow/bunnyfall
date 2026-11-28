// @ts-check
export const STRAINS_MAX = 12;
export const STRAIN_TRAITS = Object.freeze(['quick', 'hardy', 'heavy', 'showy', 'sweet']);
export const QUICK_SHARE = .85;
export const crossChance = (careA, careB) => Math.min(.3, .05 + .02 * ((careA | 0) + (careB | 0)));

const NAMES = Object.freeze({
  first: Object.freeze(['Golden', 'Red', 'Hollow', 'Iliac', 'Sun', 'Old', 'Morrow', 'Silver', 'Wayrest', 'Dusk', 'Bright', 'Long', 'Stout', 'Gentle', 'Bay', 'High']),
  last: Object.freeze({ grain: ['Ear', 'Sheaf', 'Wheat', 'Awn'], mushroom: ['Cap', 'Button', 'Hood', 'Bell'], herbs: ['Leaf', 'Sprig', 'Bloom', 'Wort'],
    corn: ['Cob', 'Tassel', 'Maize'], cabbage: ['Head', 'Heart', 'Leaf'], tomato: ['Apple', 'Globe', 'Cherry'], sunflower: ['Face', 'Crown', 'Wheel'],
    berries: ['Berry', 'Bramble', 'Drop'], root: ['Root', 'Tuber', 'Knob'], flax: ['Flax', 'Thread', 'Blue'], gourd: ['Gourd', 'Belly', 'Drum'],
    grapes: ['Grape', 'Vine', 'Cluster'] }),
});
function hash(...xs) {
  let h = 0x811c9dc5;
  for (const x of xs) { h = Math.imul(h ^ (x | 0), 0x01000193) >>> 0; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; }
  return (h ^ (h >>> 15)) >>> 0;
}
export function strainName(crop, id) {
  const last = NAMES.last[crop] ?? ['Seed'];
  return `${NAMES.first[hash(id, 7) % NAMES.first.length]} ${last[hash(id, 13) % last.length]}`;
}
export const crossRoll = (mapId, bed, nowS) => hash(mapId >>> 0, bed, Math.floor(nowS)) / 4294967296;

export function strainTraits(id, parentTraits) {
  const out = [...new Set(parentTraits ?? [])].filter((t) => STRAIN_TRAITS.includes(t)).slice(0, 2);
  const n = hash(id, 3) % 3 === 0 ? 2 : 1;
  for (let k = 0; out.length < n && k < 10; k++) { const t = STRAIN_TRAITS[hash(id, 31 + k) % STRAIN_TRAITS.length]; if (!out.includes(t)) out.push(t); }
  return out;
}
export const strainOf = (garden, id) => (garden?.strains ?? []).find((s) => s.id === id) ?? null;

export function validStrains(garden, seedIds) {
  const int = (n, max) => Number.isSafeInteger(n) && n >= 1 && n <= max;
  if (garden.nextStrain !== undefined && !int(garden.nextStrain, 2147483647)) return false;
  return garden.strains === undefined || (Array.isArray(garden.strains) && garden.strains.length <= STRAINS_MAX && garden.strains.every((s) =>
    s && int(s.id, 2147483647) && seedIds.includes(s.crop) && typeof s.name === 'string' && s.name.length <= 40
    && Array.isArray(s.traits) && s.traits.length <= 2 && s.traits.every((t) => STRAIN_TRAITS.includes(t))));
}
export const validBedStrain = (b) => (b.strain === undefined || (Number.isSafeInteger(b.strain) && b.strain >= 1))
  && (b.traits === undefined || (Array.isArray(b.traits) && b.traits.length <= 2 && b.traits.every((t) => STRAIN_TRAITS.includes(t))));

export function addStrain(next, crop, parentTraits) {
  const strains = next.strains ?? [];
  if (strains.length >= STRAINS_MAX) return null;
  const id = next.nextStrain ?? 1;
  const strain = { id, crop, name: strainName(crop, id), traits: strainTraits(id, parentTraits) };
  next.strains = [...strains, strain]; next.nextStrain = id + 1;
  return strain;
}
