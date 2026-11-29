// @ts-check
import { SKILLS } from '../characters/skills.js';
import { mintCharacterId } from '../characters/characterId.js';
import { VAMPIRE_CLANS, LYCANTHROPY_TYPES } from '../afflictions/infection.js';
import { raceById } from '../characters/races.js';
import { RECORD_TYPES, ENVIRONMENTS, isWagonRecord } from '../formats/saveTreeFile.js';
import { readMapSaveDiscovery } from '../formats/saveGames.js';
import { SHIP_TYPES } from '../trade/banking.js';
import { SAVE_VERSION } from './save.js';
import { LEVELING_CLASSIC, newCharacterLevelingSystem } from '../characters/oblivionLeveling.js';
import { STAT_KEYS_ORDER } from '../characters/statMods.js';
import { SOCIAL_GROUP_COUNT } from '../formats/factionFile.js';
import { ITEM_GROUP_BY_ID } from '../characters/biography.js';
import { GROUP_TEMPLATE_INDICES, templateFor } from '../items/itemTemplates.js';
import { ENCHANTMENT_TYPES } from '../formats/magicDef.js';
import { isPotion, isPotionRecipe } from '../items/useItem.js';
import {
  CLASSIC_RECIPE_KEYS,
  ITEM_ARTIFACT_MASK, ITEM_IDENTIFIED_MASK, legacyArtifactIndexBitfieldCheck,
} from '../items/loot.js';
import { equipItem } from '../characters/equip.js';
import { guildGroupOfFaction, membershipKey, daySinceZero } from '../guilds/guilds.js';
import { createGuildForGroup } from '../guilds/guildVariants.js';
import { dateFromClassicMinutes } from '../world/gameDate.js';
import { createVampirismCurse } from '../afflictions/vampirism.js';
import { createLycanthropyCurse } from '../afflictions/lycanthropy.js';
import { SPECIAL_ABILITY_BITS } from '../characters/specialAdvantages.js';
import { spellPoints, spellPointMultiplier } from '../characters/chargen.js';
import { levelUpSkillSum } from '../characters/advancement.js';
import { ClassFile } from '../formats/classFile.js';
import { usingRightHandFromSaveVars } from '../combat/playerWeapon.js';

export const TRANSFORMED_RACES = Object.freeze({
  None: -1,
  Vampire: 9, Werewolf: 10, Wereboar: 11,
});

const STAT = Object.freeze({
  Strength: 0, Intelligence: 1, Willpower: 2, Agility: 3,
  Endurance: 4, Personality: 5, Speed: 6, Luck: 7,
});

/**
 * @param {import('../formats/characterRecord.js').CharacterRecordData} parsedData
 * @param {number} [stripLycanthropyType]
 * @returns {{liveRace: number, classicTransformedRace: number}}
 */
export function stripTransformedRace(parsedData, stripLycanthropyType = LYCANTHROPY_TYPES.None) {
  let liveRace = parsedData.race + 1;
  /** @type {number} */
  let classicTransformedRace = TRANSFORMED_RACES.None;
  if (liveRace === TRANSFORMED_RACES.Vampire ||
      liveRace === TRANSFORMED_RACES.Werewolf ||
      liveRace === TRANSFORMED_RACES.Wereboar) {
    classicTransformedRace = liveRace;
    liveRace = parsedData.race2 + 1;
  }

  const stats = parsedData.currentStats;
  const skills = parsedData.skills;

  if (classicTransformedRace === TRANSFORMED_RACES.Vampire) {
    stats[STAT.Strength] -= 20;
    stats[STAT.Willpower] -= 20;
    stats[STAT.Agility] -= 20;
    stats[STAT.Endurance] -= 20;
    stats[STAT.Personality] -= 20;
    stats[STAT.Speed] -= 20;
    stats[STAT.Luck] -= 20;
    if (parsedData.vampireClan === VAMPIRE_CLANS.Anthotis)
      stats[STAT.Intelligence] -= 20;

    skills[SKILLS.Jumping] -= 30;
    skills[SKILLS.Running] -= 30;
    skills[SKILLS.Stealth] -= 30;
    skills[SKILLS.CriticalStrike] -= 30;
    skills[SKILLS.Climbing] -= 30;
    skills[SKILLS.HandToHand] -= 30;
  }

  if (classicTransformedRace === TRANSFORMED_RACES.Werewolf ||
      classicTransformedRace === TRANSFORMED_RACES.Wereboar ||
      stripLycanthropyType !== LYCANTHROPY_TYPES.None) {
    stats[STAT.Strength] -= 40;
    stats[STAT.Speed] -= 40;
    stats[STAT.Agility] -= 40;
    stats[STAT.Endurance] -= 40;

    skills[SKILLS.Swimming] -= 30;
    skills[SKILLS.Running] -= 30;
    skills[SKILLS.Stealth] -= 30;
    skills[SKILLS.CriticalStrike] -= 30;
    skills[SKILLS.Climbing] -= 30;
    skills[SKILLS.HandToHand] -= 30;
    skills[SKILLS.Jumping] -= 30;
  }

  return { liveRace, classicTransformedRace };
}

/**
 * @param {import('../formats/characterRecord.js').CharacterRecordData} parsedData
 * @param {number} [stripLycanthropyType]
 */
export function toCharacterDocument(parsedData, stripLycanthropyType = LYCANTHROPY_TYPES.None) {
  // The strip runs first, so the stats and skills below are the restored ones; maxHealth comes from baseHealth.
  const { liveRace, classicTransformedRace } =
    stripTransformedRace(parsedData, stripLycanthropyType);

  return {
    raceTemplate: raceById(liveRace),
    gender: parsedData.gender,
    career: parsedData.career,
    name: parsedData.characterName,
    faceIndex: parsedData.faceIndex,
    workingStats: parsedData.currentStats,
    workingSkills: parsedData.skills,
    reflexes: parsedData.reflexes,
    currentHealth: parsedData.currentHealth,
    maxHealth: parsedData.baseHealth,
    currentSpellPoints: parsedData.currentSpellPoints,
    reputationCommoners: parsedData.reputationCommoners,
    reputationMerchants: parsedData.reputationMerchants,
    reputationNobility: parsedData.reputationNobility,
    reputationScholars: parsedData.reputationScholars,
    reputationUnderworld: parsedData.reputationUnderworld,
    currentFatigue: parsedData.currentFatigue,
    skillUses: parsedData.skillUses,
    skillsRaisedThisLevel1: parsedData.skillsRaisedThisLevel1,
    skillsRaisedThisLevel2: parsedData.skillsRaisedThisLevel2,
    startingLevelUpSkillSum: parsedData.startingLevelUpSkillSum,
    minMetalToHit: parsedData.minMetalToHit,
    armorValues: parsedData.armorValues,
    timeToBecomeVampireOrWerebeast: parsedData.timeToBecomeVampireOrWerebeast,
    hasStartedInitialVampireQuest: parsedData.hasStartedInitialVampireQuest,
    lastTimeVampireNeedToKillSatiated: parsedData.lastTimeVampireNeedToKillSatiated,
    lastTimePlayerAteOrDrankAtTavern: parsedData.lastTimePlayerAteOrDrankAtTavern,
    lastTimePlayerBoughtTraining: parsedData.lastTimePlayerBoughtTraining,
    timeForThievesGuildLetter: parsedData.timeForThievesGuildLetter,
    timeForDarkBrotherhoodLetter: parsedData.timeForDarkBrotherhoodLetter,
    vampireClan: parsedData.vampireClan,
    darkBrotherhoodRequirementTally: parsedData.darkBrotherhoodRequirementTally,
    thievesGuildRequirementTally: parsedData.thievesGuildRequirementTally,
    biographyReactionMod: parsedData.biographyReactionMod,
    classicTransformedRace,
  };
}

// Classic pitch spans -256 to 256 for 45 degrees each way, and 2048 yaw units are a full turn.
export const classicPitchDegrees = (pitch) => (pitch !== 0 ? (pitch * 45) / 256 : 0);
export const classicYawDegrees = (yaw) => (yaw !== 0 ? (yaw * 360) / 2048 : 0);

export function convertClassicClimateWeathers(climateWeathers) {
  const out = Uint8Array.from(climateWeathers ?? []);
  for (let i = 0; i < out.length; i++) {
    // The 0x80 fog flag is masked off, and values 5 and 6 swap because classic and this port order them oppositely.
    out[i] &= 0x7f;
    if (out[i] === 5) out[i] = 6;
    else if (out[i] === 6) out[i] = 5;
  }
  return out;
}

export function classicGlobalVars(saveVars) {
  const entries = [];
  const globals = saveVars.globalVars ?? [];
  for (let i = 0; i < globals.length; i++) {
    // Each global must be exactly 0 or 1, as in DFU; anything else throws.
    if (globals[i] !== 0 && globals[i] !== 1)
      throw new Error('ImportClassicGlobalVars() Ecnountered an unexpected global variable value.');
    entries.push([i, globals[i] === 1]);
  }
  return entries;
}

/**
 * @param {import('../formats/saveTreeFile.js').SaveTreeRecord|null} bankRecord
 * @param {number} regionCount
 */
export function classicBankAccounts(bankRecord, regionCount = 62) {
  const accounts = Array.from({ length: regionCount }, (_, regionIndex) => ({
    regionIndex, accountGold: 0, loanTotal: 0, loanDueDate: 0, hasDefaulted: false,
  }));
  if (!bankRecord || bankRecord.recordType !== RECORD_TYPES.BankAccount) return accounts;
  const data = bankRecord.recordData;
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let pos = 0;
  let count = 0;
  // The guard matches DFU, so a final 13-byte row that ends at the end of the record is never read.
  while (pos + 13 < data.length) {
    if (count >= accounts.length) break;
    accounts[count] = {
      regionIndex: count,
      accountGold: v.getInt32(pos, true),
      loanTotal: v.getInt32(pos + 4, true),
      loanDueDate: v.getUint32(pos + 8, true),
      hasDefaulted: data[pos + 12] !== 0,
    };
    pos += 13;
    count++;
  }
  return accounts;
}

export function classicLycanthropyType(saveTree) {
  /** @type {number} */
  let lycanthropyType = LYCANTHROPY_TYPES.None;
  const character = saveTree.findRecord(RECORD_TYPES.Character);
  if (!character) return lycanthropyType;
  for (const record of saveTree.findRecords(RECORD_TYPES.DiseaseOrPoison, character)) {
    const id = record.parsedData?.id ?? 0;
    // Disease ids under 100 import as nothing, as in DFU; only 101 and 102 mark lycanthropy.
    if (id === 101) lycanthropyType = LYCANTHROPY_TYPES.Werewolf;
    else if (id === 102) lycanthropyType = LYCANTHROPY_TYPES.Wereboar;
  }
  return lycanthropyType;
}

export function classicItemFromRecord(record) {
  const d = record.parsedData;
  const group = ITEM_GROUP_BY_ID[d.group] ?? null;
  const template = group ? templateFor(group, d.index) : null;
  const templateIndex = group ? (GROUP_TEMPLATE_INDICES[group]?.[d.index] ?? null) : null;
  const item = {
    group,
    templateIndex,
    name: d.name,
    material: d.material,
    value: d.value,
    flags: d.flags,
    currentCondition: d.currentCondition,
    maxCondition: d.maxCondition,
    typeDependentData: d.typeDependentData,
    enchantmentPoints: d.enchantmentPoints,
    message: d.message,
    artifact: (d.flags & ITEM_ARTIFACT_MASK) > 0,
    isIdentified: (d.flags & ITEM_IDENTIFIED_MASK) > 0,
    playerTextureArchive: d.image1 >> 7,
    playerTextureRecord: d.image1 & 0x7f,
    worldTextureArchive: d.image2 >> 7,
    worldTextureRecord: d.image2 & 0x7f,
  };
  // Arrows keep their stack count in typeDependentData.
  item.stackCount = (d.group === 3 && d.index === 18) ? d.typeDependentData : 1;
  if ((isPotion(item) || isPotionRecipe(item)) && d.typeDependentData < CLASSIC_RECIPE_KEYS.length) {
    item.potionRecipeKey = CLASSIC_RECIPE_KEYS[d.typeDependentData];
  }
  // A classic record has no artifact index bitfield, so this call is what gives an artifact its index.
  legacyArtifactIndexBitfieldCheck(item);
  if (group === 'MensClothing' || group === 'WomensClothing') {
    item.dye = d.color;
    if (template?.variants > 0) {
      const playerRecord = d.image1 & 0x7f;
      // For these cloaks the player texture record is one above the template record, so the variant subtracts 1.
      const CLOAK_INDICES = new Set([147, 148, 152, 153]);
      item.variant = playerRecord - template.playerTextureRecord - (CLOAK_INDICES.has(templateIndex) ? 1 : 0);
    }
  } else if (template?.variants > 0) {
    item.variant = (d.image1 & 0x7f) - template.playerTextureRecord;
  }
  // The empty-slot sentinel is ENCHANTMENT_TYPES.None (-1), not 0, which is a real enchantment.
  const enchantments = (d.magic ?? []).map((m) => ({ type: m.type, param: m.param }));
  if (enchantments.some((e) => e.type !== ENCHANTMENT_TYPES.None)) item.enchantments = enchantments;
  return item;
}

export function classicSpellsFromContainer(containerRecord, spellsByIndex = null) {
  const spells = [];
  const book = containerRecord?.children?.[0];
  if (!book || !(book.children?.length)) return spells;
  for (const spellRecord of book.children) {
    const rec = spellRecord.parsedData;
    if (!rec) continue;
    const stock = spellsByIndex?.get?.(rec.index) ?? null;
    if (stock && stock.name === rec.name) spells.push(rec.index);
    else spells.push({ ...rec, effects: rec.effects.map((e) => ({ ...e })), custom: true });
  }
  return spells;
}

/** @returns {{items: object[], wagonItems: object[], spells: any[], goldPieces: number, scratch: Record<string, any>}} */
export function classicItemsAndSpells(saveTree, { spellsByIndex = null } = {}) {
  /** @type {Record<string, any>} */
  const scratch = { items: [], wagonItems: [], spells: [] };
  const character = saveTree.findRecord(RECORD_TYPES.Character);
  if (!character) return { items: [], wagonItems: [], spells: [], goldPieces: 0, scratch };

  const itemRecords = saveTree.findRecords(RECORD_TYPES.Item, character);
  const filtered = saveTree.filterRecordsByParentType(itemRecords, RECORD_TYPES.Container);
  const equippedIds = new Set(character.parsedData?.equippedItems ?? []);

  let spells = [];
  for (const record of filtered) {
    const containerRecord = record.parent;
    const d = record.parsedData;
    // Hacked records can hold image 0 or 65535; they are skipped so bad data cannot crash the import.
    if (d.image1 === 0 || d.image1 === 0xffff) continue;

    const item = classicItemFromRecord(record);

    if (item.group === 'MiscItems' && d.index === 0) {
      spells = classicSpellsFromContainer(containerRecord, spellsByIndex);
    }

    if (item.group === 'MiscItems' && d.index === 1 && record.children.length > 0) {
      item.trappedSoulType = record.children[0].recordRoot.spriteIndex;
    }

    if ((d.flags & 0x1000) !== 0) item.timeForItemToDisappear = record.recordRoot.time;

    if (isWagonRecord(containerRecord)) scratch.wagonItems.push(item);
    else scratch.items.push(item);

    // The equip check covers wagon-held records too, as in DFU.
    if (equippedIds.has(record.recordRoot.recordId)) {
      equipItem(scratch, item);
    }
  }

  const goldPieces = character.parsedData?.physicalGold ?? 0;

  return { items: scratch.items, wagonItems: scratch.wagonItems, spells, goldPieces, scratch };
}

export function classicGuildMemberships(saveTree, factionDict, vampire = false) {
  const character = saveTree.findRecord(RECORD_TYPES.Character);
  const store = { mortal: {}, vampire: {} };
  if (!character) return store;
  const buildBook = (records) => {
    const book = {};
    for (const record of records) {
      const d = record.parsedData;
      const group = guildGroupOfFaction(factionDict, d.factionId);
      if (group == null || group < 0) continue;
      // The slot holds the guild name from createGuildForGroup, not the FACTION.TXT record name.
      const guild = createGuildForGroup(group, d.factionId, factionDict);
      if (!guild) continue;
      book[membershipKey(guild)] = {
        guild: guild.name,
        rank: d.rank,
        lastRankChange: daySinceZero(dateFromClassicMinutes(d.timeOfLastRankChange)),
      };
    }
    return book;
  };
  const live = buildBook(saveTree.findRecords(RECORD_TYPES.GuildMembership, character));
  const old = buildBook(saveTree.findRecords(RECORD_TYPES.OldGuild, character));
  if (vampire) { store.vampire = live; store.mortal = old; }
  else { store.mortal = live; store.vampire = old; }
  return store;
}

export function classicFactionRep(saveVars, store) {
  if (!store?.dict) return null;
  const repById = new Map();
  for (const f of saveVars.factions ?? []) repById.set(f.id, f.rep);
  const ids = [...store.dict.keys()].sort((a, b) => a - b);
  const rep = [], flags = [], power = [];
  for (const id of ids) {
    const f = store.dict.get(id);
    rep.push(repById.has(id) ? repById.get(id) : f.rep);
    flags.push(f.flags);
    power.push(f.power);
  }
  return { ids, rep, flags, power };
}

export function classicRegionData(saveVars) {
  const legalRep = {};
  const regionPrices = {};
  const regionConditions = [];
  (saveVars.regionData ?? []).forEach((r, i) => {
    if (r.legalRep !== 0) legalRep[i] = r.legalRep;
    regionPrices[i] = r.priceAdjustment;
    regionConditions.push({
      v: [...r.values],
      f: r.flags.map((b) => (b ? 1 : 0)).join(''),
      g: r.flags2.map((b) => (b ? 1 : 0)).join(''),
      p: r.precipitationOverride,
      s: r.severePunishmentFlags,
      t: r.idOfPersecutedTemple,
    });
  });
  return { legalRep, regionPrices, regionConditions };
}

const EFFECT_FLAG_PARALYSIS = 1;
const EFFECT_FLAG_DISEASE = 64;
const TOLERANCE_FLAG_FIELDS = ['resistanceFlags', 'immunityFlags', 'lowToleranceFlags', 'criticalWeaknessFlags'];

export function restoreOldClassSpecials(saveTree, career, classicTransformedRace, lycanthropyType) {
  try {
    const oldClassRecord = saveTree.findRecord(RECORD_TYPES.OldClass);
    if (!oldClassRecord) return false;
    const classFile = new ClassFile();
    classFile.load(oldClassRecord.recordData);
    const old = classFile.career;

    const copyBit = (field, mask) => {
      career[field] = (career[field] & ~mask) | (old[field] & mask);
    };
    const copyTolerance = (mask) => {
      for (const field of TOLERANCE_FLAG_FIELDS) copyBit(field, mask);
    };
    if (classicTransformedRace === TRANSFORMED_RACES.Vampire) {
      copyBit('abilityFlagsAndSpellPointsBitfield', SPECIAL_ABILITY_BITS.sunDamage);
      copyBit('abilityFlagsAndSpellPointsBitfield', SPECIAL_ABILITY_BITS.holyDamage);
      copyTolerance(EFFECT_FLAG_PARALYSIS);
      copyTolerance(EFFECT_FLAG_DISEASE);
    } else if (lycanthropyType !== LYCANTHROPY_TYPES.None) {
      copyTolerance(EFFECT_FLAG_DISEASE);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {import('../formats/saveGames.js').SaveGames} saveGames
 * @param {object} [deps]
 * @param {Map} [deps.spellsByIndex]
 * @param {{dict?: object}|null} [deps.factionStore]
 * @param {Function} [deps.resolveLocation]
 * @param {number[]} [deps.regionLocationCounts]
 * @param {boolean} [deps.online]
 */
export function classicSaveToSnapshot(saveGames, {
  spellsByIndex = null, factionStore = null,
  resolveLocation = null, regionLocationCounts = null,
  online = false,
} = {}) {
  const saveTree = saveGames.saveTree;
  const saveVars = saveGames.saveVars;

  const characterRecords = saveTree.findRecords(RECORD_TYPES.Character);
  if (characterRecords.length !== 1) throw new Error('SaveTree CharacterRecord not found.');
  const characterRecord = characterRecords[0];
  const parsed = characterRecord.parsedData;

  const lycanthropyType = classicLycanthropyType(saveTree);
  const doc = toCharacterDocument(parsed, lycanthropyType);
  const vampire = doc.classicTransformedRace === TRANSFORMED_RACES.Vampire;

  const name = doc.name.trim();
  const career = { ...doc.career, name: doc.career.name.trim() };
  restoreOldClassSpecials(saveTree, career, doc.classicTransformedRace, lycanthropyType);

  const { items, wagonItems, spells, goldPieces, scratch } = classicItemsAndSpells(saveTree, { spellsByIndex });

  const stats = {};
  STAT_KEYS_ORDER.forEach((k, i) => { stats[k] = doc.workingStats[i]; });

  scratch.stats = stats;
  scratch.skills = doc.workingSkills;
  scratch.spells = spells;
  scratch.activeEffects = [];
  if (vampire) {
    createVampirismCurse(scratch, doc.vampireClan, { now: saveVars.gameTime });
  } else if (lycanthropyType !== LYCANTHROPY_TYPES.None) {
    createLycanthropyCurse(scratch, lycanthropyType, { now: saveVars.gameTime });
  }

  const { legalRep, regionPrices, regionConditions } = classicRegionData(saveVars);

  const sGroupReputations = new Array(SOCIAL_GROUP_COUNT).fill(0);
  sGroupReputations[0] = doc.reputationCommoners;
  sGroupReputations[1] = doc.reputationMerchants;
  sGroupReputations[2] = doc.reputationScholars;
  sGroupReputations[3] = doc.reputationNobility;
  sGroupReputations[4] = doc.reputationUnderworld;

  const snap = {
    v: SAVE_VERSION,
    classicMinutes: saveVars.gameTime,
    position: null,
    pose: {
      yaw: classicYawDegrees(0),
      pitch: 0,
      crouching: false,
      weaponDrawn: saveVars.weaponDrawn,
      usingRightHand: usingRightHandFromSaveVars(saveVars),
    },
    readiedSpellIndex: null,
    world: null, locationKey: null, quest: null, talk: null,
    weather: null,

    name,
    gender: doc.gender === 1 ? 'female' : 'male',
    race: doc.raceTemplate?.key ?? 'Breton',
    raceId: doc.raceTemplate?.id ?? 1,
    faceIndex: doc.faceIndex,
    careerIndex: -1,
    career,
    level: parsed.level,
    reflexes: doc.reflexes,
    health: doc.currentHealth,
    maxHealth: doc.maxHealth,
    magicka: doc.currentSpellPoints,
    maxMagicka: spellPoints(stats.intelligence, spellPointMultiplier(career.abilityFlagsAndSpellPointsBitfield ?? 0x1000)),
    fatigue: doc.currentFatigue,
    currentBreath: saveVars.breathRemaining,
    stats,
    skills: [...doc.workingSkills],
    skillUses: [...doc.skillUses],
    startingLevelUpSkillSum: doc.startingLevelUpSkillSum,
    currentLevelUpSkillSum: levelUpSkillSum({ career, skills: doc.workingSkills }),
    readyToLevelUp: false, pendingLevel: null, pendingBonusPool: null,
    chargenDone: true,
    characterId: mintCharacterId(),
    levelingSystem: newCharacterLevelingSystem(LEVELING_CLASSIC, { online }), levelProgress: 0, levelRollUp: 0,

    biographyResistDiseaseMod: saveVars.biographyResistDiseaseMod,
    biographyResistMagicMod: saveVars.biographyResistMagicMod,
    biographyAvoidHitMod: saveVars.biographyAvoidHitMod,
    biographyResistPoisonMod: saveVars.biographyResistPoisonMod,
    biographyFatigueMod: saveVars.biographyFatigueMod,
    biographyReactionMod: doc.biographyReactionMod,

    lastSkillCheckTime: saveVars.lastSkillCheckTime,
    timeOfLastSkillTraining: doc.lastTimePlayerBoughtTraining,
    lastTimePlayerAteOrDrankAtTavern: doc.lastTimePlayerAteOrDrankAtTavern,
    timeForThievesGuildLetter: doc.timeForThievesGuildLetter,
    timeForDarkBrotherhoodLetter: doc.timeForDarkBrotherhoodLetter,
    darkBrotherhoodRequirementTally: doc.darkBrotherhoodRequirementTally,
    thievesGuildRequirementTally: doc.thievesGuildRequirementTally,
    timeToBecomeVampireOrWerebeast: doc.timeToBecomeVampireOrWerebeast,
    minMetalToHit: doc.minMetalToHit,
    skillsRecentlyRaised: [doc.skillsRaisedThisLevel1, doc.skillsRaisedThisLevel2],

    items, wagonItems,
    goldPieces,
    otherItems: [],
    spells: scratch.spells
      .filter((sp) => sp != null)
      .map((sp) => (typeof sp === 'number' ? sp : (sp.custom ? sp : sp.index))),
    activeEffects: scratch.activeEffects,
    lightSourceIndex: -1,

    sGroupReputations,
    crimeCommitted: saveVars.crimeCommitted,
    haveShownSurrenderDialogue: false,
    legalRep,
    regionPrices,
    regionConditions,
    pendingFactionRep: [],
    factionRep: classicFactionRep(saveVars, factionStore),
    guildMemberships: classicGuildMemberships(
      saveTree, factionStore?.dict ?? null, vampire),

    bankAccounts: classicBankAccounts(saveTree.findRecord(RECORD_TYPES.BankAccount)),
    ownedShip: saveVars.playerOwnedShip ?? SHIP_TYPES.None,
    houses: [], rentedRooms: [],
    anchorPosition: null,
    racialOverridePending: null,

    backStory: [...(saveGames.bioFile?.lines ?? [])],
    sceneCache: null,
    automap: null,
    discovery: null,
  };

  if (resolveLocation && saveGames.mapSave && regionLocationCounts) {
    const perRegion = readMapSaveDiscovery(saveGames.mapSave, regionLocationCounts);
    if (perRegion) {
      const locations = {};
      perRegion.forEach((hits, regionIndex) => {
        for (const locationIndex of hits) {
          const info = resolveLocation(regionIndex, locationIndex);
          if (info?.mapId != null) {
            locations[info.mapId & 0xfffff] = {
              regionName: info.regionName ?? '', locationName: info.locationName ?? '',
            };
          }
        }
      });
      // buildings stays empty because DFU's map import discovers locations only.
      snap.discovery = { buildings: {}, locations };
    }
  }

  // The position record, not the header, places the player, and the import always lands in the exterior world.
  const positionRecord = saveTree.findRecord(RECORD_TYPES.CharacterPositionRecord);
  const root = positionRecord?.recordRoot ?? null;
  if (root) {
    snap.pose.pitch = classicPitchDegrees(root.pitch);
    snap.pose.yaw = classicYawDegrees(root.yaw);
  }

  return {
    snap,
    position: root ? { worldX: root.position.worldX, worldY: root.position.worldY, worldZ: root.position.worldZ } : null,
    environment: saveTree.header?.environment ?? ENVIRONMENTS.Outside,
    climateWeathers: convertClassicClimateWeathers(saveVars.climateWeathers),
    globalVars: classicGlobalVars(saveVars),
    lycanthropyType,
    classicTransformedRace: doc.classicTransformedRace,
    vampireClan: doc.vampireClan,
    saveName: saveGames.saveName,
  };
}

// Taking the pending save clears it, so a second boot cannot replay a consumed import.
let _pendingClassicSave = null;
export const setPendingClassicSave = (saveGames) => { _pendingClassicSave = saveGames; };
export const peekPendingClassicSave = () => _pendingClassicSave;
export function takePendingClassicSave() {
  const s = _pendingClassicSave;
  _pendingClassicSave = null;
  return s;
}
