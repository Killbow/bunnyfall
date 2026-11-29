// Region power and conditions update, ported from Daggerfall Unity. The power half runs on every call and the
// conditions half only when updateConditions is set.

import { dice100 } from '../combat/formulas.js';
import { changePower, getFlag, FACTION_FLAGS, THE_DARK_BROTHERHOOD, THE_THIEVES_GUILD } from './factionRep.js';
import { FACTION_TYPES } from '../formats/factionFile.js';
import { REGION_TEMPLES } from '../formats/mapsFile.js';
import { MERCHANTS_FACTION_ID } from './guilds.js';
import { findFactionByTypeAndRegion } from '../talk/talk.js';
import {
  getNumberOfCommonAlliesAndEnemies, endFactionAllies, endFactionEnemies,
  startFactionAllies, startFactionEnemies, isEnemyStatePermanentUntilWarOver,
  isFaction2AnAllyOfFaction1, isFaction2AnEnemyOfFaction1, getFaction2RelationToFaction1,
  isFaction2APotentialWarEnemyOfFaction1, setNewRulerData,
} from './factionRelations.js';
import {
  REGION_FLAGS, turnOnConditionFlag, turnOffConditionFlag, resetWarDataForRegion,
  conditionFlag, conditionGroupFlag,
} from '../world/regionConditions.js';

// Generic factions and ones such as Oblivion and The Septim Empire never enter the rumor mill, unlike in classic.
export const RUMOR_MILL_EXCLUDED = Object.freeze(new Set([
  17,
  514,
  844,
  845,
  846,
  847,
  848,
  240,
  810,
  813,
  811,
  852,
  350,
]));

export function isFactionValidForRumorMill(faction) {
  if (!faction) return false;
  const t = faction.type;
  if (t !== FACTION_TYPES.Province && t !== FACTION_TYPES.Group && t !== FACTION_TYPES.Subgroup) return false;
  return !RUMOR_MILL_EXCLUDED.has(faction.id);
}

// chance = parentPower/10 + alliesPower/10 + rulerPowerBonus - enemiesPower/10. A failed roll costs a point and a
// pass gains one. A faction with a child that outranks it then gains one more point, once, comparing against its
// power after the first change.
/** @returns {number} */
export function factionPowerStep(dict, faction, rolls = Math.random) {
  const powerOf = (id) => dict.get(id)?.power ?? 0;
  const sumOf = (ids) => ids.reduce((n, id) => n + powerOf(id), 0);

  const alliesPowerMod = Math.trunc(sumOf([faction.ally1, faction.ally2, faction.ally3]) / 10);
  const enemiesPowerMod = Math.trunc(sumOf([faction.enemy1, faction.enemy2, faction.enemy3]) / 10);
  // A parent id missing from the dictionary reads as a zero struct instead of being skipped; parent != 0 is the
  // only gate.
  const parentPowerMod = faction.parent !== 0 ? Math.trunc(powerOf(faction.parent) / 10) : 0;

  const chance = parentPowerMod + alliesPowerMod + faction.rulerPowerBonus - enemiesPowerMod;
  const store = { dict };
  let delta = 0;
  if (!dice100(chance, rolls())) { changePower(store, faction.id, -1); delta -= 1; }
  else { changePower(store, faction.id, 1); delta += 1; }

  if (faction.children) {
    for (const childID of faction.children) {
      const child = dict.get(childID);
      if (child && child.power > faction.power) {
        changePower(store, faction.id, 1); delta += 1;
        break;
      }
    }
  }
  return delta;
}

// Lookups that discard GetFactionData's result read C#'s zero struct on a miss (id 0, power 0) instead of skipping,
// which the id != 0 guards below rely on.
const ZERO_FACTION = Object.freeze({
  id: 0, power: 0, region: -1, type: FACTION_TYPES.None, parent: 0, rulerPowerBonus: 0,
  ally1: 0, ally2: 0, ally3: 0, enemy1: 0, enemy2: 0, enemy3: 0,
});

export const ALWAYS_AVAILABLE_RUMORS = Object.freeze([1450, 1451, 1452, 1453, 1454, 1455, 1456]);

function alliesEnemiesSnapshot(dict, faction) {
  const allies = [faction.ally1, faction.ally2, faction.ally3];
  const enemies = [faction.enemy1, faction.enemy2, faction.enemy3];
  let alliesPower = 0;
  for (let i = 0; i < 3; i++) alliesPower += dict.get(allies[i])?.power ?? 0;
  return { allies, enemies, alliesPower };
}

// The partner pick removes from keys2 the value read from the outer key list, not keys2[randomKeyIndex], so after
// the first miss it removes the wrong entries. This matches Daggerfall Unity.
function pickPartnerFaction(dict, keys, rolls) {
  const keys2 = [...keys];
  let count = keys2.length;
  let random = ZERO_FACTION;
  do {
    const randomKeyIndex = Math.floor(rolls() * count);
    const at = dict.get(keys2[randomKeyIndex]);
    random = (at ? dict.get(at.id) : null) ?? ZERO_FACTION;
    const removeAt = keys2.indexOf(keys[randomKeyIndex]);
    if (removeAt >= 0) keys2.splice(removeAt, 1);
    count--;
  } while (!isFactionValidForRumorMill(random) && count > 0);
  return random;
}

// Order: end alliances, end rivalries, start one alliance, fight the war, start one rivalry, roll a new ruler, then
// the province-only conditions and the merchant and underworld tallies. The war arm assigns combinedPower =
// -powerLoss rather than subtracting, and both sides gain power from the battle.
/**
 * @param {Map} dict
 * @param {object} faction
 * @param {number[]} keys
 * @param {object} snapshot
 * @returns {boolean}
 */
export function factionConditionsStep(dict, faction, keys, { allies, enemies, alliesPower }, {
  regionConditions = null, rumorMill = null, rolls = Math.random,
} = {}) {
  if (!regionConditions) return false;
  const store = { dict };
  const rumor = (f1, f2, regionID, type, textId) => rumorMill?.addNonQuestRumor?.(f1, f2, regionID, type, textId);
  const powerOf = (id) => dict.get(id)?.power ?? 0;
  const factionPowerMod = Math.trunc(faction.power / 5);
  const powerSum = () => factionPowerMod + faction.rulerPowerBonus;
  const common = (id) => getNumberOfCommonAlliesAndEnemies(dict, faction.id, id);
  const refreshAllies = () => { allies[0] = faction.ally1; allies[1] = faction.ally2; allies[2] = faction.ally3; };
  const refreshEnemies = () => { enemies[0] = faction.enemy1; enemies[1] = faction.enemy2; enemies[2] = faction.enemy3; };

  for (let i = 0; i < 3; i++) {
    if (allies[i] !== 0) {
      if (!dice100(Math.trunc((powerSum() + common(allies[i]) * 3) / 5) + 70, rolls())) {
        endFactionAllies(dict, faction.id, allies[i]);
        rumor(faction.id, allies[i], -1, 100, 1402);
      }
    }
  }
  refreshAllies();

  for (let i = 0; i < 3; i++) {
    const enemy = dict.get(enemies[i]) ?? null;
    if (enemy && !isEnemyStatePermanentUntilWarOver(faction, enemy)) {
      if (dice100(Math.trunc((powerSum() + common(enemies[i]) * 3) / 5), rolls())) {
        endFactionEnemies(dict, faction.id, enemies[i]);
        rumor(faction.id, enemies[i], -1, 100, 1403);
      }
    }
  }
  refreshEnemies();

  for (let i = 0; i < 3; i++) {
    if (allies[i] === 0) {
      const random = pickPartnerFaction(dict, keys, rolls);
      if (!isFaction2AnAllyOfFaction1(dict, faction.id, random.id)
        && !isFaction2AnEnemyOfFaction1(dict, faction.id, random.id)
        && !isFaction2AnEnemyOfFaction1(dict, faction.ally1, random.id)
        && !isFaction2AnEnemyOfFaction1(dict, faction.ally2, random.id)
        && !isFaction2AnEnemyOfFaction1(dict, faction.ally3, random.id)
        && !isFaction2AnAllyOfFaction1(dict, faction.enemy1, random.id)
        && !isFaction2AnAllyOfFaction1(dict, faction.enemy2, random.id)
        && !isFaction2AnAllyOfFaction1(dict, faction.enemy3, random.id)
        && getFaction2RelationToFaction1(dict, faction.id, random.id) === -1) {
        if (dice100(Math.trunc((powerSum() + common(random.id) * 3) / 5), rolls())) {
          if (faction.type === FACTION_TYPES.Province && faction.region !== -1) rumor(faction.id, random.id, faction.region, 26, 1481);
          if (random.type === FACTION_TYPES.Province && random.region !== -1) rumor(random.id, faction.id, random.region, 26, 1481);
          startFactionAllies(dict, faction.id, i, random.id);
          rumor(faction.id, random.id, -1, 100, 1400);
        }
      }
      break;
    }
  }
  refreshAllies();

  let warEnemyID = 0;
  if (isFaction2APotentialWarEnemyOfFaction1(dict, faction.id, faction.enemy1)) warEnemyID = faction.enemy1;
  else if (isFaction2APotentialWarEnemyOfFaction1(dict, faction.id, faction.enemy2)) warEnemyID = faction.enemy2;
  else if (isFaction2APotentialWarEnemyOfFaction1(dict, faction.id, faction.enemy3)) warEnemyID = faction.enemy3;

  if (warEnemyID !== 0) {
    const warEnemy = dict.get(warEnemyID) ?? null;
    if (warEnemy) {
      // C# copies the war enemy struct, so the won-war spoils read pre-battle power while the lost-war arm reads
      // post-battle power.
      const warEnemyPowerAtCopy = warEnemy.power;
      const region = faction.region;
      if (conditionFlag(regionConditions, region, REGION_FLAGS.WarWon)
        || conditionFlag(regionConditions, region, REGION_FLAGS.WarLost)) {
        resetWarDataForRegion(regionConditions, faction, FACTION_TYPES.Province);
        resetWarDataForRegion(regionConditions, warEnemy, FACTION_TYPES.Province);
        endFactionEnemies(dict, faction.id, warEnemyID);
      } else if (conditionFlag(regionConditions, region, REGION_FLAGS.WarBeginning)) {
        rumor(faction.id, warEnemyID, region, 0, 1479);
        rumor(warEnemyID, faction.id, warEnemy.region, 0, 1479);
        turnOnConditionFlag(regionConditions, region, REGION_FLAGS.WarOngoing, rolls);
        turnOnConditionFlag(regionConditions, region, REGION_FLAGS.WarOngoing, rolls);
      } else if (conditionFlag(regionConditions, region, REGION_FLAGS.WarOngoing)) {
        if (!dice100(5, rolls())) {
          let combinedPower = faction.power + Math.trunc(alliesPower / 5);
          let warEnemyAlliesPower = 0;
          for (const id of [warEnemy.ally1, warEnemy.ally2, warEnemy.ally3]) warEnemyAlliesPower += powerOf(id);
          let combinedEnemyPower = warEnemyPowerAtCopy + Math.trunc(warEnemyAlliesPower / 5);

          const powerLoss = 1 + Math.floor(rolls() * Math.trunc(combinedEnemyPower / 10));
          const enemyPowerLoss = 1 + Math.floor(rolls() * Math.trunc(combinedPower / 10));

          changePower(store, faction.id, powerLoss);
          changePower(store, warEnemy.id, enemyPowerLoss);

          combinedPower = -powerLoss;
          combinedEnemyPower -= enemyPowerLoss;

          if (combinedPower - combinedEnemyPower > combinedEnemyPower) {
            rumor(faction.id, warEnemy.id, -1, 100, 1408);
            changePower(store, faction.id, Math.trunc(warEnemyPowerAtCopy / 2));
            turnOnConditionFlag(regionConditions, warEnemy.region, REGION_FLAGS.WarLost, rolls);
            turnOnConditionFlag(regionConditions, region, REGION_FLAGS.WarWon, rolls);
          } else if (combinedEnemyPower - combinedPower > combinedPower) {
            rumor(warEnemy.id, faction.id, -1, 100, 1408);
            changePower(store, warEnemy.id, Math.trunc(faction.power / 2));
            turnOnConditionFlag(regionConditions, warEnemy.region, REGION_FLAGS.WarWon, rolls);
            turnOnConditionFlag(regionConditions, region, REGION_FLAGS.WarLost, rolls);
          } else {
            rumor(faction.id, warEnemy.id, -1, 100, 1407);
          }
        } else {
          turnOffConditionFlag(regionConditions, region, REGION_FLAGS.WarOngoing);
          turnOffConditionFlag(regionConditions, warEnemy.region, REGION_FLAGS.WarOngoing);
        }
      }
    }
  }
  refreshEnemies();

  for (let i = 0; i < 3; i++) {
    if (enemies[i] === 0) {
      const random = pickPartnerFaction(dict, keys, rolls);
      if (!isFaction2AnAllyOfFaction1(dict, faction.id, random.id)
        && !isFaction2AnEnemyOfFaction1(dict, faction.id, random.id)
        && !isFaction2AnEnemyOfFaction1(dict, faction.ally1, random.id)
        && !isFaction2AnEnemyOfFaction1(dict, faction.ally2, random.id)
        && !isFaction2AnEnemyOfFaction1(dict, faction.ally3, random.id)
        && !isFaction2AnAllyOfFaction1(dict, faction.enemy1, random.id)
        && !isFaction2AnAllyOfFaction1(dict, faction.enemy2, random.id)
        && !isFaction2AnAllyOfFaction1(dict, faction.enemy3, random.id)) {
        const relation = getFaction2RelationToFaction1(dict, faction.id, random.id);
        if (relation === -1 || relation === 2) {
          const mod = relation === 2 ? 10 : 0;
          if (!dice100(mod + Math.trunc((powerSum() + common(random.id) * 3) / 5) + 70, rolls())) {
            if (faction.region !== -1 && faction.type === FACTION_TYPES.Province) rumor(faction.id, random.id, faction.region, 27, 1482);
            if (random.region !== -1 && random.type === FACTION_TYPES.Province) rumor(random.id, faction.id, random.region, 27, 1482);
            startFactionEnemies(dict, faction.id, i, random.id);
            rumor(faction.id, random.id, -1, 100, 1401);
            if (faction.region !== -1 && faction.type === FACTION_TYPES.Province
              && random.region !== -1 && random.type === FACTION_TYPES.Province
              && isEnemyStatePermanentUntilWarOver(faction, random)) {
              rumor(faction.id, random.id, -1, 100, 1407);
              rumor(faction.id, random.id, faction.region, 28, 1479);
              rumor(random.id, faction.id, random.region, 28, 1479);
              turnOnConditionFlag(regionConditions, faction.region, REGION_FLAGS.WarBeginning, rolls);
              turnOnConditionFlag(regionConditions, random.region, REGION_FLAGS.WarBeginning, rolls);
            }
          }
        }
      }
      break;
    }
  }

  if (!getFlag(store, faction.id, FACTION_FLAGS.RulerImmune)) {
    const mod = Math.trunc(faction.rulerPowerBonus / 3);
    if (!dice100(mod + 70, rolls())) {
      if (faction.region !== -1 && faction.type === FACTION_TYPES.Province) rumor(faction.id, 0, -1, 12, 1480);
      setNewRulerData(dict, faction.id);
    }
  }

  if (faction.region !== -1 && faction.type === FACTION_TYPES.Province) {
    const region = faction.region;
    let ap = 0;
    for (let i = 0; i < 3; i++) ap += powerOf(allies[i]);
    const alliesPowerMod = Math.trunc(ap / 10);

    if (conditionFlag(regionConditions, region, REGION_FLAGS.FamineEnding)) {
      turnOffConditionFlag(regionConditions, region, REGION_FLAGS.FamineEnding);
    } else if (conditionFlag(regionConditions, region, REGION_FLAGS.FamineOngoing)) {
      if (dice100(Math.trunc(faction.rulerPowerBonus / 5) + alliesPowerMod + Math.trunc(faction.power / 5), rolls())) {
        turnOnConditionFlag(regionConditions, region, REGION_FLAGS.FamineEnding, rolls);
        rumor(faction.id, 0, region, 7, 1477);
      }
    } else if (conditionFlag(regionConditions, region, REGION_FLAGS.FamineBeginning)) {
      turnOnConditionFlag(regionConditions, region, REGION_FLAGS.FamineOngoing, rolls);
      rumor(faction.id, 0, region, 7, 1477);
    } else if (dice100(2, rolls()) && !dice100(faction.rulerPowerBonus + alliesPowerMod, rolls())) {
      turnOnConditionFlag(regionConditions, region, REGION_FLAGS.FamineBeginning, rolls);
      rumor(faction.id, 0, region, 7, 1477);
    }

    // The persecuted-temple arm reads the temple power from before the plague arms bill it, so snapshot it now.
    const temple = dict.get(REGION_TEMPLES[region]) ?? ZERO_FACTION;
    const templePowerAtCopy = temple.power;
    if (conditionFlag(regionConditions, region, REGION_FLAGS.PlagueEnding)) {
      turnOffConditionFlag(regionConditions, region, REGION_FLAGS.PlagueEnding);
    } else if (conditionFlag(regionConditions, region, REGION_FLAGS.PlagueOngoing)) {
      if (temple.id !== 0) changePower(store, temple.id, -1);
      changePower(store, faction.id, -1);
      if (dice100(Math.trunc(faction.power / 5) + Math.trunc(faction.rulerPowerBonus / 5) + alliesPowerMod, rolls())) {
        turnOnConditionFlag(regionConditions, region, REGION_FLAGS.PlagueEnding, rolls);
        rumor(faction.id, 0, region, 4, 1478);
      }
    } else if (conditionFlag(regionConditions, region, REGION_FLAGS.PlagueBeginning)) {
      if (temple.id !== 0) changePower(store, temple.id, -1);
      changePower(store, faction.id, -1);
      rumor(faction.id, 0, region, 4, 1478);
      turnOnConditionFlag(regionConditions, region, REGION_FLAGS.PlagueOngoing, rolls);
    } else if (dice100(2, rolls()) && !dice100(faction.rulerPowerBonus + alliesPowerMod, rolls())) {
      if (temple.id !== 0) changePower(store, temple.id, -1);
      changePower(store, faction.id, -1);
      rumor(faction.id, 0, region, 4, 1478);
      turnOnConditionFlag(regionConditions, region, REGION_FLAGS.PlagueBeginning, rolls);
    }

    if (REGION_TEMPLES[region] !== 0) {
      if (!dice100(Math.trunc((templePowerAtCopy - faction.power + 5) / 5), rolls())) {
        turnOffConditionFlag(regionConditions, region, REGION_FLAGS.PersecutedTemple);
      } else if (templePowerAtCopy >= 2 * faction.power) {
        turnOffConditionFlag(regionConditions, region, REGION_FLAGS.PersecutedTemple);
      } else {
        regionConditions[region].idOfPersecutedTemple = temple.id & 0xFFFF;
        turnOnConditionFlag(regionConditions, region, REGION_FLAGS.PersecutedTemple, rolls);
        changePower(store, temple.id, -1);
        rumor(faction.id, 0, region, 18, 1476);
      }
    }

    if (conditionFlag(regionConditions, region, REGION_FLAGS.CrimeWave)) changePower(store, faction.id, -1);
    const thievesGuild = dict.get(THE_THIEVES_GUILD) ?? ZERO_FACTION;
    const darkBrotherhood = dict.get(THE_DARK_BROTHERHOOD) ?? ZERO_FACTION;
    if (!dice100(Math.trunc((Math.trunc((thievesGuild.power + darkBrotherhood.power) / 2) - faction.power + 5) / 5), rolls())) {
      turnOffConditionFlag(regionConditions, region, REGION_FLAGS.CrimeWave);
    } else {
      turnOnConditionFlag(regionConditions, region, REGION_FLAGS.CrimeWave, rolls);
      changePower(store, faction.id, -1);
      rumor(0, 0, region, 11, 1410);
    }

    const witches = findFactionByTypeAndRegion(dict, FACTION_TYPES.WitchesCoven, region) ?? ZERO_FACTION;
    const witchesPowerAtCopy = witches.power;
    if (conditionFlag(regionConditions, region, REGION_FLAGS.WitchBurnings)) changePower(store, witches.id, -1);
    if (witches.id !== 0) {
      if (!dice100(Math.trunc((witchesPowerAtCopy - faction.power + 5) / 5), rolls())) {
        turnOffConditionFlag(regionConditions, region, REGION_FLAGS.WitchBurnings);
      } else {
        turnOnConditionFlag(regionConditions, region, REGION_FLAGS.WitchBurnings, rolls);
        changePower(store, witches.id, -1);
        rumor(faction.id, 0, region, 10, 1475);
      }
    }
  }

  // These counts are per faction, so they reach 1 at most and the arms that need 3 never fire, as in the original.
  let numberOfCrimeWaves = 0;
  let numberOfPricesHigh = 0;
  let numberOfPricesLow = 0;
  let numberOfFamines = 0;
  let numberOfWars = 0;
  if (faction.region !== -1 && faction.type === FACTION_TYPES.Province) {
    const region = faction.region;
    if (conditionFlag(regionConditions, region, REGION_FLAGS.CrimeWave)) numberOfCrimeWaves++;
    if (conditionFlag(regionConditions, region, REGION_FLAGS.PricesHigh)) numberOfPricesHigh++;
    if (conditionFlag(regionConditions, region, REGION_FLAGS.PricesLow)) numberOfPricesLow++;
    if (conditionGroupFlag(regionConditions, region, 2)) numberOfFamines++;
    if (conditionGroupFlag(regionConditions, region, 0)) numberOfWars++;
  }
  changePower(store, (dict.get(THE_THIEVES_GUILD) ?? ZERO_FACTION).id, numberOfCrimeWaves);
  changePower(store, (dict.get(THE_DARK_BROTHERHOOD) ?? ZERO_FACTION).id, numberOfCrimeWaves);
  const merchants = dict.get(MERCHANTS_FACTION_ID) ?? ZERO_FACTION;
  if (numberOfPricesHigh >= 3) changePower(store, merchants.id, 1);
  if (numberOfPricesLow >= 3) changePower(store, merchants.id, -1);
  if (numberOfFamines >= 3) changePower(store, merchants.id, -1);
  if (numberOfWars >= 3) changePower(store, merchants.id, 1);
  return true;
}

// Twelve iterations of both the false and the true update, so every faction starts 24 power-walk steps in and the
// first regional price day has a seeded merchant term.
export function bootstrapRegionPower(store, { rumorMill = null, regionConditions = null, rolls = Math.random } = {}) {
  for (let i = 0; i < 12; i++) {
    regionPowerUpdate(store, { rumorMill, rolls });
    regionPowerUpdate(store, { rumorMill, rolls, updateConditions: true, regionConditions });
  }
}

export function regionPowerUpdate(store, {
  rumorMill = null, rolls = Math.random, updateConditions = false, regionConditions = null,
} = {}) {
  const dict = store?.dict;
  if (!dict) return { walked: 0, changed: 0 };
  rumorMill?.refreshRumorMill?.();
  // The key list is snapshotted because the body can mutate the dictionary; it fixes the order of the roll stream.
  const keys = [...dict.keys()];
  let walked = 0, changed = 0;
  for (const key of keys) {
    const faction = dict.get(key);
    if (!isFactionValidForRumorMill(faction)) continue;
    walked++;
    const snapshot = alliesEnemiesSnapshot(dict, faction);
    if (factionPowerStep(dict, faction, rolls) !== 0) changed++;
    if (updateConditions) {
      factionConditionsStep(dict, faction, keys, snapshot, { regionConditions, rumorMill, rolls });
    }
  }
  if (updateConditions) {
    for (const textId of ALWAYS_AVAILABLE_RUMORS) rumorMill?.addNonQuestRumor?.(0, 0, -1, 100, textId);
  }
  return { walked, changed };
}
