import { FACTION_TYPES } from '../formats/factionFile.js';
import { rand, randomRangeInclusive } from '../formats/dfRandom.js';

// Eleven neighbors per region, zero-padded, indexed [11 * region + i].
export const BORDER_REGIONS = Object.freeze([
   44,  45,  47,  21,  56,  48,  49,   2,  55,  12,  57,
    1,  49,  55,  12,  54,  53,  52,  50,  23,  10,   0,
   22,  40,  39,  17,  38,  37,  10,   0,   0,   0,   0,
    6,  37,  36,  35,  34,  24,  51,  23,   2,   0,   0,
    1,  55,   2,   0,   0,   0,   0,   0,   0,   0,   0,
   24,  53,  58,  51,   0,   0,   0,   0,   0,   0,   0,
   39,   6,  38,  36,  35,  34,  27,  24,  58,   0,   0,
   20,  59,  19,  43,  61,   0,   0,   0,   0,   0,   0,
   18,  59,  60,  33,  61,   0,   0,   0,   0,   0,   0,
   18,  59,   0,   0,   0,   0,   0,   0,   0,   0,   0,
   47,   1,  56,  48,  62,   0,   0,   0,   0,   0,   0,
   43,  42,  40,   6,   0,   0,   0,   0,   0,   0,   0,
    2,  50,  52,  51,  10,   0,   0,   0,   0,   0,   0,
   16,  58,  17,  27,  34,  10,  53,  51,   0,   0,   0,
   17,  34,  24,   0,   0,   0,   0,   0,   0,   0,   0,
   60,  19,  61,  41,   0,   0,   0,   0,   0,   0,   0,
   10,  35,  17,  27,  24,   0,   0,   0,   0,   0,   0,
   10,  36,  17,  34,   0,   0,   0,   0,   0,   0,   0,
   10,  37,  38,  17,  35,   0,   0,   0,   0,   0,   0,
   10,   6,  38,  36,   0,   0,   0,   0,   0,   0,   0,
   37,   6,  17,  36,   0,   0,   0,   0,   0,   0,   0,
   41,  40,   6,  17,   0,   0,   0,   0,   0,   0,   0,
   22,  42,  41,  39,   6,   0,   0,   0,   0,   0,   0,
   33,  61,  42,  40,  39,   0,   0,   0,   0,   0,   0,
   22,  43,  61,  41,  40,   0,   0,   0,   0,   0,   0,
   18,  61,  42,  22,   0,   0,   0,   0,   0,   0,   0,
   45,   1,   0,   0,   0,   0,   0,   0,   0,   0,   0,
   44,  46,  47,   1,   0,   0,   0,   0,   0,   0,   0,
   45,  47,   0,   0,   0,   0,   0,   0,   0,   0,   0,
   46,  45,   1,  21,   0,   0,   0,   0,   0,   0,   0,
   21,  56,   1,  49,  62,   0,   0,   0,   0,   0,   0,
   48,   1,   2,  62,   0,   0,   0,   0,   0,   0,   0,
    2,  52,  23,   0,   0,   0,   0,   0,   0,   0,   0,
   10,  23,  52,  53,  16,  24,   0,   0,   0,   0,   0,
   23,  50,   2,  53,  51,   0,   0,   0,   0,   0,   0,
   51,  52,   2,  16,  58,  24,   0,   0,   0,   0,   0,
    2,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    1,  12,   2,   0,   0,   0,   0,   0,   0,   0,   0,
    1,  21,  48,   0,   0,   0,   0,   0,   0,   0,   0,
    1,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
   24,  17,  16,  53,   0,   0,   0,   0,   0,   0,   0,
   18,  19,  60,  20,   0,   0,   0,   0,   0,   0,   0,
   33,  19,  59,   0,   0,   0,   0,   0,   0,   0,   0,
   18,  19,  33,  41,  42,  43,   0,   0,   0,   0,   0,
   21,  48,  49,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
    0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,
]);
export const BORDERS_PER_REGION = 11;

const get = (dict, id) => dict?.get(id) ?? null;
const alliesOf = (f) => [f.ally1, f.ally2, f.ally3];
const enemiesOf = (f) => [f.enemy1, f.enemy2, f.enemy3];

// The 3x3 comparison has no zero guard, so empty slots match: two factions with no allies or enemies score 18, as
// in Daggerfall Unity.
export function getNumberOfCommonAlliesAndEnemies(dict, factionID1, factionID2) {
  const f1 = get(dict, factionID1); const f2 = get(dict, factionID2);
  if (!f1 || !f2) return 0;
  const a1 = alliesOf(f1); const a2 = alliesOf(f2);
  const e1 = enemiesOf(f1); const e2 = enemiesOf(f2);
  let count = 0;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (a1[i] === a2[j]) count++;
      if (e1[i] === e2[j]) count++;
    }
  }
  return count;
}

export function isFaction2AnAllyOfFaction1(dict, factionID1, factionID2) {
  const f1 = get(dict, factionID1);
  if (!f1 || !get(dict, factionID2)) return false;
  return alliesOf(f1).includes(factionID2);
}

export function isFaction2AnEnemyOfFaction1(dict, factionID1, factionID2) {
  const f1 = get(dict, factionID1);
  if (!f1 || !get(dict, factionID2)) return false;
  return enemiesOf(f1).includes(factionID2);
}

// Returns 0 for the same faction, 1 when faction2 is an ancestor of faction1, and 3 when it is a descendant. It
// returns 2 when they share an ancestor and -1 when unrelated or unknown, as Daggerfall Unity numbers them.
export function getFaction2RelationToFaction1(dict, factionID1, factionID2) {
  let f1 = get(dict, factionID1); const start2 = get(dict, factionID2);
  if (!f1 || !start2) return -1;
  if (factionID1 === factionID2) return 0;
  while (f1.parent !== 0) {
    if (f1.parent === factionID2) return 1;
    const next = dict.get(f1.parent);
    if (!next) break;
    f1 = next;
  }
  let f2 = start2;
  while (f2.parent !== 0) {
    if (f2.parent === factionID1) return 3;
    const next = dict.get(f2.parent);
    if (!next) break;
    f2 = next;
  }
  if (f1.id !== factionID1 && f2.id !== factionID2 && f1.id === f2.id) return 2;
  return -1;
}

export function isFaction2RelatedToFaction1(dict, factionID1, factionID2) {
  if (getFaction2RelationToFaction1(dict, factionID1, factionID2) > -1
    || isFaction2AnAllyOfFaction1(dict, factionID1, factionID2)
    || isFaction2AnEnemyOfFaction1(dict, factionID1, factionID2)) return true;
  const f1 = get(dict, factionID1);
  if (f1 && f1.parent !== 0) return isFaction2RelatedToFaction1(dict, f1.parent, factionID2);
  return false;
}

// Daggerfall Unity mutates two struct copies and writes both back, so with id1 === id2 the second write wins. The
// helper below copies and writes back the same way.
function mutatePair(dict, id1, id2, fn) {
  const f1 = get(dict, id1); const f2 = get(dict, id2);
  if (!f1 || !f2) return false;
  const c1 = { ...f1 }; const c2 = { ...f2 };
  fn(c1, c2);
  Object.assign(f1, c1);
  Object.assign(f2, c2);
  return true;
}

// Faction1's slot is set at the given index, overwriting it, while faction2 takes faction1 only in its first empty
// slot. The call returns true either way.
export function startFactionAllies(dict, factionID1, allyNumberForFaction1, factionID2) {
  return mutatePair(dict, factionID1, factionID2, (c1, c2) => {
    if (allyNumberForFaction1 === 0) c1.ally1 = factionID2;
    else if (allyNumberForFaction1 === 1) c1.ally2 = factionID2;
    else if (allyNumberForFaction1 === 2) c1.ally3 = factionID2;
    if (c2.ally1 === 0) c2.ally1 = factionID1;
    else if (c2.ally2 === 0) c2.ally2 = factionID1;
    else if (c2.ally3 === 0) c2.ally3 = factionID1;
  });
}

// Three separate ifs, not else-ifs, so a faction listed twice loses both entries.
export function endFactionAllies(dict, factionID1, factionID2) {
  return mutatePair(dict, factionID1, factionID2, (c1, c2) => {
    if (c1.ally1 === factionID2) c1.ally1 = 0;
    if (c1.ally2 === factionID2) c1.ally2 = 0;
    if (c1.ally3 === factionID2) c1.ally3 = 0;
    if (c2.ally1 === factionID1) c2.ally1 = 0;
    if (c2.ally2 === factionID1) c2.ally2 = 0;
    if (c2.ally3 === factionID1) c2.ally3 = 0;
  });
}

export function startFactionEnemies(dict, factionID1, enemyNumberForFaction1, factionID2) {
  return mutatePair(dict, factionID1, factionID2, (c1, c2) => {
    if (enemyNumberForFaction1 === 0) c1.enemy1 = factionID2;
    else if (enemyNumberForFaction1 === 1) c1.enemy2 = factionID2;
    else if (enemyNumberForFaction1 === 2) c1.enemy3 = factionID2;
    if (c2.enemy1 === 0) c2.enemy1 = factionID1;
    else if (c2.enemy2 === 0) c2.enemy2 = factionID1;
    else if (c2.enemy3 === 0) c2.enemy3 = factionID1;
  });
}

// Three separate ifs, not else-ifs, so a faction listed twice loses both entries.
export function endFactionEnemies(dict, factionID1, factionID2) {
  return mutatePair(dict, factionID1, factionID2, (c1, c2) => {
    if (c1.enemy1 === factionID2) c1.enemy1 = 0;
    if (c1.enemy2 === factionID2) c1.enemy2 = 0;
    if (c1.enemy3 === factionID2) c1.enemy3 = 0;
    if (c2.enemy1 === factionID1) c2.enemy1 = 0;
    if (c2.enemy2 === factionID1) c2.enemy2 = 0;
    if (c2.enemy3 === factionID1) c2.enemy3 = 0;
  });
}

// The padding zeros compare like any other entry, so region 0 reads as a neighbor of every region with a short row.
export function isEnemyStatePermanentUntilWarOver(faction1, faction2) {
  if (!faction1 || !faction2) return false;
  if (faction1.region === -1 || faction2.region === -1) return false;
  for (let i = 0; i < BORDERS_PER_REGION; i++) {
    if (BORDER_REGIONS[(BORDERS_PER_REGION * faction1.region) + i] === faction2.region) return true;
  }
  return false;
}

export function isFaction2APotentialWarEnemyOfFaction1(dict, factionID1, factionID2) {
  const f1 = get(dict, factionID1); const f2 = get(dict, factionID2);
  if (!f1 || !f2) return false;
  return f1.region !== -1 && f1.type === FACTION_TYPES.Province
    && f2.region !== -1 && f2.type === FACTION_TYPES.Province
    && isFaction2AnEnemyOfFaction1(dict, factionID1, factionID2)
    && isEnemyStatePermanentUntilWarOver(f1, f2);
}

// Draw order: the power bonus first, then the name seed, whose shifted half is drawn before its low half.
export function setNewRulerData(dict, factionID) {
  const f = get(dict, factionID);
  if (!f) return false;
  f.rulerPowerBonus = randomRangeInclusive(0, 50) + 20;
  const high = (rand() << 16) >>> 0;
  f.rulerNameSeed = (rand() | high) >>> 0;
  return true;
}

export function setRulerType(dict, factionID, ruler) {
  const f = get(dict, factionID);
  if (!f) return false;
  f.ruler = ruler;
  return true;
}
