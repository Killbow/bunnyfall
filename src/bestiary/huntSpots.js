// @ts-check
// The shadow hunts' spots: fifteen places on the roads of the Foothills and the Passes round Cromwark, each in the
// middle of a road pixel 2 to 6 map pixels from a town that still stands (found with the road data and the
// Cromwark mask, 2026-12-22). Every hunter roams this one list, each in its own slot, so on any day the three stand
// at three different spots (bestiary/roams.js). `near` and `side` name the town and the side of it the spot is on,
// for the lantern's words. Pure data, read by the relay. Card: tools/codex/cards/shadow-hunts.md.

/** @type {readonly { at: [number, number], near: string, side: string }[]} */
export const HUNT_SPOTS = Object.freeze([
  { at: [29605888, 14958592], near: 'Aldingworth', side: 'west' },              // px 903,43
  { at: [25772032, 13320192], near: 'Oxhope', side: 'east' },                   // px 786,93
  { at: [28819456, 16007168], near: 'Lamworth', side: 'south-west' },           // px 879,11
  { at: [25051136, 15384576], near: 'Crossing', side: 'south-east' },           // px 764,30
  { at: [25214976, 13221888], near: 'Penhope Garden', side: 'north-east' },     // px 769,96
  { at: [29048832, 13516800], near: 'Longcart', side: 'south-west' },           // px 886,87
  { at: [29376512, 14008320], near: 'Wilderlech', side: 'north' },              // px 896,72
  { at: [25772032, 15908864], near: 'Blacklech', side: 'north-west' },          // px 786,14
  { at: [28819456, 13025280], near: 'Ipsley', side: 'north-east' },             // px 879,102
  { at: [26034176, 13680640], near: 'Kirklech', side: 'west' },                 // px 794,82
  { at: [28459008, 13680640], near: 'Ripcroft Hall', side: 'east' },            // px 868,82
  { at: [29671424, 14696448], near: 'Knightsford Borough', side: 'north-west' }, // px 905,51
  { at: [27705344, 13615104], near: 'Kirkpath', side: 'south-east' },           // px 845,84
  { at: [28917760, 14237696], near: 'Tamwich Court', side: 'north-east' },      // px 882,65
  { at: [25182208, 14958592], near: 'Ripwall', side: 'north' },                 // px 768,43
].map((s) => Object.freeze({ ...s, at: /** @type {[number, number]} */ (Object.freeze(s.at)) })));

/** The spots' native points, the list every hunter's `roams.spots` names. */
export const HUNT_SPOT_POINTS = Object.freeze(HUNT_SPOTS.map((s) => s.at));

/** The waking every hunter shares: at its spot, by night (20:00 to 04:59), while someone there holds the Hooded Lantern
 *  lit (systems/shadowHunts/ notes the use each tick it is lit). */
export const HUNT_WAKING = Object.freeze({ all: Object.freeze([{ atSite: true }, { hour: [20, 4] }, { uses: 'hooded-lantern' }]) });
/** A hunter's repeat lock: its spoils come again 20 hours after a character's last rewarded kill (placeholder, for review). */
export const HUNT_AGAIN_S = 20 * 3600;
