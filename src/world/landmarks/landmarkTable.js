// @ts-check
// WILD LANDS PART 4: the Iliac Bay's named landmarks (docs/superpowers/specs/2026-12-05-wild-lands-landmarks-design.md).
// A built landmark is generated in code (gen/*.js) and sited near its anchor by landmarkSites.js; a `place` row names
// a place that already stands (its location in MAPS.BSA) and is only marked when reached.

/**
 * @typedef {{ id: string, name: string, kind: string, region: string, anchor: [number, number], radius: number,
 *   frames?: 'road', place?: { region: string, location: string } }} Landmark
 */

/** The ten built kinds of the first wave, one landmark each. */
export const BUILT_KINDS = Object.freeze(['sword', 'leviathan', 'giants', 'gates', 'bridge', 'crown', 'beacon', 'glass',
  'observatory', 'sails']);

/** The natural wonders placed by hash in regions with no built landmark near. */
export const NATURAL_KINDS = Object.freeze(['arch', 'splitPeak', 'monolith', 'balancedRock', 'seaStacks']);

/** The reach of a named-only place, metres from its centre. */
export const PLACE_RADIUS = 250;

// Anchors: a map pixel near a road in good ground, picked with a one-off script over MAPS.BSA, the generated roads and
// the erosion horizon (2026-12-05). Siting spirals out from here, so an anchor is a wish, not a promise.
/** @type {readonly Landmark[]} */
export const LANDMARKS = Object.freeze(/** @type {Landmark[]} */ ([
  { id: 'sword', kind: 'sword', name: 'The Sword of the First Ansei', region: "Alik'r Desert", anchor: [253, 466], radius: 120 },
  { id: 'leviathan', kind: 'leviathan', name: 'The Bones of the Sand Leviathan', region: "Alik'r Desert", anchor: [613, 396], radius: 200 },
  { id: 'giants', kind: 'giants', name: 'The Giants of Ilessan', region: 'Ilessan Hills', anchor: [247, 129], radius: 220 },
  { id: 'gates', kind: 'gates', name: 'The Gates of the Mountain Father', region: 'Wrothgarian Mountains', anchor: [984, 61], radius: 120, frames: 'road' },
  { id: 'bridge', kind: 'bridge', name: 'The Bridge of Kings', region: 'Daggerfall', anchor: [155, 147], radius: 330 },
  { id: 'crown', kind: 'crown', name: "The Raven's Crown", region: 'Dwynnen', anchor: [577, 27], radius: 180 },
  { id: 'beacon', kind: 'beacon', name: 'The Eternal Beacon', region: 'Daggerfall', anchor: [88, 166], radius: 120 },
  { id: 'glass', kind: 'glass', name: 'The Black Glass Fields', region: "Dak'fron", anchor: [638, 462], radius: 260 },
  { id: 'observatory', kind: 'observatory', name: "The Stargazer's Observatory", region: 'Bergama', anchor: [400, 462], radius: 160 },
  { id: 'sails', kind: 'sails', name: 'The Graveyard of Sails', region: 'Ayasofya', anchor: [447, 400], radius: 240 },
  { id: 'privateersHold', kind: 'place', name: "Privateer's Hold", region: 'Daggerfall', anchor: [109, 158], radius: PLACE_RADIUS, place: { region: 'Daggerfall', location: "Privateer's Hold" } },
  { id: 'scourgBarrow', kind: 'place', name: 'Scourg Barrow', region: 'Dragontail Mountains', anchor: [958, 450], radius: PLACE_RADIUS, place: { region: 'Dragontail Mountains', location: 'Scourg Barrow' } },
  { id: 'orsinium', kind: 'place', name: 'Orsinium', region: 'Orsinium Area', anchor: [892, 146], radius: PLACE_RADIUS, place: { region: 'Orsinium Area', location: 'Orsinium' } },
  { id: 'adamantineTower', kind: 'place', name: 'The Adamantine Tower', region: 'Isle of Balfiera', anchor: [718, 204], radius: PLACE_RADIUS, place: { region: 'Isle of Balfiera', location: 'Direnni Tower' } },
  { id: 'cromwark', kind: 'place', name: 'The Ruins of Cromwark', region: 'Wrothgarian Mountains', anchor: [823, 35], radius: PLACE_RADIUS, place: { region: 'Wrothgarian Mountains', location: 'Cromwark Hamlet' } },
]));
