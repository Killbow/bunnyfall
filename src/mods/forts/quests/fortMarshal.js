// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 4, the region Marshals (Marshals.cs). A Marshal stands in each palace of High Rock
// and Hammerfell, beside the court's own people, and gives the fort quests (fortQuestOffers.js offerMarshal). He wears the
// High Rock or the Hammerfell Marshal's look (fortKinds.js). The palaces of the three castles (Daggerfall, Wayrest,
// Sentinel) have their own courts and no Marshal, as in the C#. He is a person of the room, not a fort soldier: he cannot
// be attacked, so the C#'s dead-Marshal record (fortQuestSave.js marshalDead) is kept but never written.
import { fortKind, marshalFor, HIGH_ROCK_REGIONS, HAMMERFELL_REGIONS } from '../people/fortKinds.js';
import { WARDEN_IDLE_RECORD } from '../people/bountyWarden.js';
import { fortRng, fortMix } from '../people/fortKinds.js';

const CASTLES = Object.freeze(['Daggerfall', 'Wayrest', 'Sentinel']);

/**
 * The Marshal of a palace, or null: the building's key and the region it stands in.
 * @param {{ palace: boolean, region: string, locationName: string, key: number, on: boolean }} o
 */
export function marshalHall(o) {
  if (!o.on || !o.palace || CASTLES.includes(o.locationName)) return null;
  if (!HIGH_ROCK_REGIONS.includes(o.region) && !HAMMERFELL_REGIONS.includes(o.region)) return null;
  return { key: o.key >>> 0, region: o.region };
}

/** His name, fixed by the palace (a Breton in High Rock, a Redguard in Hammerfell). */
const BRETON = Object.freeze(['Aubert', 'Gerard', 'Lothaire', 'Edmond', 'Renald', 'Odric', 'Bernard', 'Mathieu', 'Gaston', 'Henri']);
const BRETON_LAST = Object.freeze(['Montclair', 'Vanech', 'Leclair', 'Dorell', 'Brenier', 'Gautier', 'Marsel', 'Corbin']);
const REDGUARD = Object.freeze(['Azan', 'Kematu', 'Faraz', 'Hassim', 'Rashad', 'Tavir', 'Joran', 'Malik', 'Sadir', 'Varun']);
const REDGUARD_LAST = Object.freeze(['al-Sabr', 'at-Rihad', 'ben-Haram', 'al-Taneth', 'at-Saran', 'ben-Ozar', 'al-Kemar', 'at-Biran']);
export function marshalName(/** @type {{ key: number, region: string }} */ hall) {
  const rng = fortRng(fortMix('marshal', hall.key)), pick = (/** @type {readonly string[]} */ a) => a[Math.floor(rng() * a.length)];
  return HAMMERFELL_REGIONS.includes(hall.region) ? `Marshal ${pick(REDGUARD)} ${pick(REDGUARD_LAST)}` : `Marshal ${pick(BRETON)} ${pick(BRETON_LAST)}`;
}

/**
 * Stands the Marshal near the room's first person (a copy of that person's record, so the room draws and clicks him
 * the same way), with his own position so his quest identity is his own.
 * @param {any[]} people @param {number[][]} spots @param {{ key: number, region: string }} hall
 */
export function seatMarshal(people, spots, hall) {
  if (people.some((pn) => pn.fortMarshal)) return people.find((pn) => pn.fortMarshal);
  const kind = fortKind(marshalFor(hall.region));
  if (!kind) return null;
  const near = people.find((pn) => pn.active !== false) ?? null;
  const at = near ? [near.x + 1.2, near.y, near.z - 0.6] : spots[1] ?? spots[0] ?? null;
  if (!at) return null;
  const marshal = {
    ...(near ?? {}), x: at[0], y: at[1], z: at[2], textureArchive: kind.archive, textureRecord: WARDEN_IDLE_RECORD,
    drawArchive: undefined, drawRecord: undefined, factionID: 0, flags: 0, questBehaviour: null, active: true, lamp: false,
    position: (fortMix('marshal-seat', hall.key) & 0x7fffffff) | 1, rawX: Math.round(at[0] * 40), rawY: Math.round(at[1] * 40), rawZ: Math.round(at[2] * 40),
    bunnyClerk: undefined, bountyWarden: undefined, fortMarshal: hall, editorPerson: { name: marshalName(hall), lines: [] },
  };
  people.push(marshal);
  return marshal;
}
