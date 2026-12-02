// Talk foundation: faction lookups, compass hints, the reaction layer under the talk window, and pickpocketing.

import { SOCIAL_GROUP_COUNT, FACTION_TYPES, SOCIAL_GROUPS, GUILD_GROUPS } from '../formats/factionFile.js';
import { racialSuppressCrime } from '../afflictions/lycanthropy.js';
import { CRIMES } from '../justice/crimes.js';
import { tallyCrimeGuildRequirements } from '../guilds/crimeGuilds.js';
import { dressTempleBonus } from '../justice/clothingStanding.js';
import { calculatePickpocketingChance, dice100 } from '../combat/formulas.js';
import { skillValue, tallySkill, SKILLS } from '../characters/skills.js';
import { addGoldPieces } from '../items/inventory.js';
import { longitudeLatitudeToMapPixel } from '../formats/mapsFile.js';

export {
  RAY_DISTANCE,
  DEFAULT_ACTIVATION_DISTANCE,
  STATIC_NPC_ACTIVATION_DISTANCE,
  MOBILE_NPC_ACTIVATION_DISTANCE,
  PICKPOCKET_DISTANCE,
} from '../player/activate.js';
import { MOBILE_NPC_ACTIVATION_DISTANCE, PICKPOCKET_DISTANCE } from '../player/activate.js';
export const FOUND_NOTHING_VALUABLE_TEXT_ID = 8999;

export const DIRECTION_HINTS = localizedStrings({
  east: 'east', northeast: 'northeast', north: 'north', northwest: 'northwest',
  west: 'west', southwest: 'southwest', south: 'south', southeast: 'southeast',
  resolvingError: '...never mind...',
  thisPlace: 'this place',
});

// Bands are half-open upward and east takes both ends, so 337.5 is east and 22.5 is northeast.
// A zero vector gives NaN, falls through every band, and answers the resolving error.
/**
 * @param {number} x
 * @param {number} y
 */
export function directionHintString(x, y) {
  const magnitude = Math.sqrt(x * x + y * y);
  let angle = (Math.acos(x / magnitude) / Math.PI) * 180.0;
  if (y < 0) angle = 180.0 + (180.0 - angle);
  if ((angle >= 0.0 && angle < 22.5) || (angle >= 337.5 && angle <= 360.0)) return DIRECTION_HINTS.east;
  if (angle >= 22.5 && angle < 67.5) return DIRECTION_HINTS.northeast;
  if (angle >= 67.5 && angle < 112.5) return DIRECTION_HINTS.north;
  if (angle >= 112.5 && angle < 157.5) return DIRECTION_HINTS.northwest;
  if (angle >= 157.5 && angle < 202.5) return DIRECTION_HINTS.west;
  if (angle >= 202.5 && angle < 247.5) return DIRECTION_HINTS.southwest;
  if (angle >= 247.5 && angle < 292.5) return DIRECTION_HINTS.south;
  if (angle >= 292.5 && angle < 337.5) return DIRECTION_HINTS.southeast;
  return DIRECTION_HINTS.resolvingError;
}

/**
 * @param {object} deps
 * @param {Array} deps.listBuildings
 * @param {number[]|null} deps.playerPos
 * @param {boolean} deps.isPlayerInside
 * @param {number} deps.currentBuildingKey
 */
export function buildingCompassDirection({
  listBuildings = [], playerPos = null, isPlayerInside = false, currentBuildingKey = 0,
} = {}, buildingKey) {
  const ZERO = { buildingKey: 0, position: [0, 0, 0] };
  const list = listBuildings ?? [];
  const target = list.find((b) => b.buildingKey === buildingKey) ?? ZERO;
  let px;
  let pz;
  if (!isPlayerInside) {
    if (!playerPos) return DIRECTION_HINTS.resolvingError;
    px = playerPos[0];
    pz = playerPos[2];
  } else {
    const current = list.find((b) => b.buildingKey === currentBuildingKey) ?? ZERO;
    px = current.position?.[0] ?? 0;
    pz = current.position?.[2] ?? 0;
    if ((current.buildingKey ?? 0) === (target.buildingKey ?? 0)) return DIRECTION_HINTS.thisPlace;
  }
  const tp = target.position ?? ZERO.position;
  return directionHintString(tp[0] - px, tp[2] - pz);
}

// The row comes through the first-wins name lookup, so a duplicated name resolves to its first row.
// A location at map pixel (0, 0) reads as not found, and y is inverted before the hint.
/**
 * @param {object} deps
 * @param {function():{x:number,y:number}} deps.playerMapPixel
 * @param {object} deps.maps
 * @param {string} locationName
 */
export function locationCompassDirection({ playerMapPixel, maps }, locationName) {
  const player = playerMapPixel?.() ?? { x: 0, y: 0 };
  let region = (maps?.getPoliticIndex?.(player.x, player.y) ?? 0) - 128;
  if (region < 0 || region >= (maps?.regionCount ?? 0)) region = -1;
  const dfRegion = maps?.getRegion?.(region) ?? null;
  const names = dfRegion?.mapNames ?? [];
  const wanted = String(locationName ?? '').toLowerCase();
  const lookup = dfRegion?.mapNameLookup ?? null;
  let loc = { x: 0, y: 0 };
  for (let i = 0; i < names.length; i++) {
    if (String(names[i]).toLowerCase() !== wanted) continue;
    if (!lookup?.has(names[i])) continue;
    const row = dfRegion.mapTable?.[lookup.get(names[i])];
    if (!row) continue;
    loc = longitudeLatitudeToMapPixel(Math.trunc(row.longitude), Math.trunc(row.latitude));
  }
  if (loc.x === 0 && loc.y === 0) return DIRECTION_HINTS.resolvingError;
  return directionHintString(loc.x - player.x, -(loc.y - player.y));
}

// An exact type and region match returns at once. Otherwise the last region-less faction of that type is the
// fallback.
export function findFactionByTypeAndRegion(factionDict, type, regionIndex) {
  let partial = null;
  for (const item of factionDict.values()) {
    if (type === item.type && regionIndex === item.region) return item;
    if (type === item.type && item.region === -1) partial = item;
  }
  return partial;
}

export function findFactions(factionDict, { type = -1, socialGroup = -1, guildGroup = -1, region = -1 } = {}) {
  const out = [];
  for (const item of factionDict.values()) {
    if (type !== -1 && type !== item.type) continue;
    if (socialGroup !== -1 && socialGroup !== item.sgroup) continue;
    if (guildGroup !== -1 && guildGroup !== item.ggroup) continue;
    if (region !== -1 && region !== item.region) continue;
    out.push(item);
  }
  return out;
}

export function getPeopleOfCurrentRegion(factionDict, regionIndex) {
  const factions = findFactions(factionDict, {
    type: FACTION_TYPES.People,
    socialGroup: SOCIAL_GROUPS.Commoners,
    guildGroup: GUILD_GROUPS.GeneralPopulace,
    region: regionIndex,
  });
  if (factions.length !== 1) return null;
  return factions[0];
}

export function getCourtOfCurrentRegion(factionDict, regionIndex) {
  const factions = findFactions(factionDict, {
    type: FACTION_TYPES.Courts,
    guildGroup: GUILD_GROUPS.Region,
    region: regionIndex,
  });
  if (factions.length !== 1) return null;
  return factions[0];
}

export function ensureReactionState(entity) {
  if (!entity.sGroupReputations) entity.sGroupReputations = new Array(SOCIAL_GROUP_COUNT).fill(0);
  if (!entity.reactionMods) entity.reactionMods = new Array(SOCIAL_GROUP_COUNT).fill(0);
  if (entity.biographyReactionMod === undefined) entity.biographyReactionMod = 0;
  return entity;
}

export function getReactionToPlayer(faction, player) {
  ensureReactionState(player);
  let reaction = faction.rep + player.biographyReactionMod;
  const sgroup = faction.sgroup;
  if (sgroup >= 0 && sgroup < player.reactionMods.length) reaction += player.reactionMods[sgroup];
  if (sgroup >= 0 && sgroup < player.sGroupReputations.length) reaction += player.sGroupReputations[sgroup];
  reaction += dressTempleBonus(faction, player);
  return reaction;
}

export function markPickpocketCrime(player) {
  if (racialSuppressCrime(player)) return false;
  player.crimeCommitted = CRIMES.Pickpocketing;
  return true;
}

export function pickpocket(player, { target = null, rolls = Math.random, nothingText = () => 'You found nothing valuable.', crimeOnFailure = true } = {}) {
  tallySkill(player, SKILLS.Pickpocket, 1);
  const chance = calculatePickpocketingChance(skillValue(player, SKILLS.Pickpocket), player.level,
    target ? target.level ?? 0 : null);
  if (dice100(chance, rolls())) {
    if (!dice100(33, rolls())) {
      const gold = Math.floor(rolls() * 6) + 1;
      addGoldPieces(player, gold);
      // Only the arm that takes gold tallies toward the Thieves Guild requirement.
      tallyCrimeGuildRequirements(player, true, 1);
      return { success: true, gold, modal: true, message: gold === 1 ? localizedText('youPinchedGoldPiece', 'You pinched 1 gold piece.')
        : localizedText('youPinchedGoldPieces', 'You pinched %d gold pieces.').replace('%d', String(gold)) };
    }
    return { success: true, gold: 0, modal: true, message: nothingText() };
  }
  if (!target && crimeOnFailure) markPickpocketCrime(player);
  return { success: false, gold: 0, modal: false, message: 'You are not successful.' };
}

// A first child that is an Individual is the ruler. Otherwise the ruler is generated, seeded from rulerNameSeed:
// the high half for the old ruler, the low half for the current one.

import { GENDERS, getNameBank, fullName } from '../characters/nameHelper.js';
import { srand } from '../formats/dfRandom.js';
import { localizedStrings, localizedText, getLocalizedFactionName } from '../ui/textManager.js';

export const FACTION_RACE_KEYS = Object.freeze({
  0: 'Nord', 1: 'Khajiit', 2: 'Redguard', 3: 'Breton',
  4: 'Argonian', 5: 'WoodElf', 6: 'HighElf', 7: 'DarkElf',
});

/**
 * @param {Map<number, object>} factionDict
 * @param {number} factionId
 * @param {boolean} [oldRuler]
 */
export function lordNameForFaction(factionDict, factionId, oldRuler = false) {
  const fd = factionDict?.get(factionId);
  const children = fd?.children ?? null;
  if (children && children.length > 0) {
    const firstChild = factionDict.get(children[0]);
    if (firstChild?.type === FACTION_TYPES.Individual) return getLocalizedFactionName(children[0], firstChild.name);
  }
  const gender = ((fd?.ruler ?? 0) + 1) % 2 === 1 ? GENDERS.Female : GENDERS.Male;
  const raceKey = FACTION_RACE_KEYS[fd?.race ?? 0] ?? null;
  const seed = fd?.rulerNameSeed ?? 0;
  srand(oldRuler ? seed >>> 16 : seed & 0xffff);
  return fullName(getNameBank(raceKey), gender);
}
