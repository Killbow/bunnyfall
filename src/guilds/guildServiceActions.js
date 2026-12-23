// Guild training, donation, and cure-disease rules from Daggerfall Unity; the windows are
// ui/guildServiceWindows.js.
// trainSkill returns the minutes the host must advance instead of reaching for a clock it does not own.
import { SKILLS, skillValue, permanentSkillValue } from '../characters/skills.js';
import { SKILL_ADVANCEMENT_MULTIPLIER, skillUsesForAdvancement } from '../characters/advancement.js';
import { earnedLevel } from '../characters/earnedLevel.js';
import { FATIGUE_LOSS, liveStat } from '../characters/statMods.js';
// All three gate on gold plus letters of credit, not coins alone, and spend through deductGold.
import { totalGoldAmount, deductGold } from '../justice/court.js';
import { getReputation, changeReputation } from './factionRep.js';
import { curableDiseaseCount } from '../afflictions/diseases.js';
import { cureDiseasesInfectionsLast } from '../magic/effects.js';
import { calculateCost, calculateTradePrice, essentialPrice } from '../trade/shopStock.js';
import { trainingPrice, trainingMax, trainingSkills, reducedCureCost } from './guildServices.js';
import { getHolidayId, FREE_CURE_HOLIDAYS, HALF_PRICE_CURE_HOLIDAY } from '../world/holidays.js';
import { firstName } from '../talk/talkSession.js';
import { expandMacroValues } from '../systems/quest/questMacros.js';

export function expandGuildMacros(text, { amount = null, gold = null, god = null, godDesc = null, guildTitle = null, dungeon = null, roomHours = null, race = null, honorific = null, shopName = null, factionName = null, playerName = '', cityName = '' } = {}) {
  // A null value leaves its token verbatim; an empty name or city is passed as null.
  const known = (v) => (v == null || v === '' ? null : v);
  return expandMacroValues(text ?? '', {
    pcf: known(playerName) && firstName(playerName), pcn: known(playerName), cn: known(cityName), oth: '',
    ra: race, hnr: honorific,
    a: amount == null ? null : String(amount),
    gii: gold == null ? null : String(gold),
    god,
    gdd: godDesc,
    // %lev and %pct are one MacroHelper row, the guild title.
    pct: guildTitle, lev: guildTitle,
    dng: dungeon,
    dwr: roomHours == null ? null : String(roomHours),
    cpn: shopName,
    fon: factionName, kno: factionName,
  });
}

export function expandGuildRows(rows, ctx) {
  return (rows ?? []).map((r) => (typeof r === 'string' ? expandGuildMacros(r, ctx) : r && typeof r === 'object' ? { ...r, text: expandGuildMacros(r.text ?? '', ctx) } : r));
}

export const TRADE_MESSAGE_BASE_ID = 260;
export const NOT_ENOUGH_GOLD_ID = 454;

export const TRAINING_OFFER_ID = 8;
export const TRAINING_TOO_SKILLED_ID = 4022;
export const TRAINING_TOO_SOON_ID = 4023;
export const TRAIN_SKILL_ID = 5221;
export const TRAINING_COOLDOWN_MINUTES = 720;
export const TRAINING_HOURS = 3;
// 180 is the minutes in three hours: the per-minute drain charged for the whole session at once.
export const TRAINING_FATIGUE_LOSS = FATIGUE_LOSS.Default * 180;

export function trainingTooSoon(entity, nowClassicMinutes) {
  return (nowClassicMinutes - (entity?.timeOfLastSkillTraining ?? 0)) < TRAINING_COOLDOWN_MINUTES;
}

// A session always adds one point, so a skill at the cap is refused: the cap is the highest value training reaches.
export function tooSkilledToTrain(entity, guild, skill, membership = null) {
  return permanentSkillValue(entity, skill) >= trainingMax(membership);
}

// The uses that make the next skill check raise this skill by one: what raiseSkills in characters/advancement.js
// needs, with the same reflexes scaling, less what the skill already holds. Character level and class change how
// many uses that is, not how many points a session buys.
export function usesToNextPoint(entity, skill) {
  const value = entity?.skills?.[skill] ?? 0;
  const needed = skillUsesForAdvancement(value, SKILL_ADVANCEMENT_MULTIPLIER[skill] ?? 1, entity?.career?.advancementMultiplier ?? 1, earnedLevel(entity));
  const reflexesMod = 0x10000 - (((entity?.reflexes ?? 2) - 2) << 13);
  const raw = reflexesMod > 0 ? Math.ceil((needed * 0x10000) / reflexesMod) : needed;
  // The shift in raiseSkills truncates, so step up until the scaled count reaches the need.
  let uses = raw;
  while (((uses * reflexesMod) >> 16) < needed) uses++;
  return Math.max(0, uses - (entity?.skillUses?.[skill] ?? 0));
}

// Returns what the host must apply: the clock advance and the fatigue drain live on its ticker. Daggerfall Unity
// rolls 10 to 20 uses times the skill's multiplier, which bought less than a point per session at high character
// levels; here the tally is exactly what the next skill check needs for one point.
export function trainSkill(entity, skill, nowClassicMinutes) {
  entity.timeOfLastSkillTraining = nowClassicMinutes;
  const tally = usesToNextPoint(entity, skill);
  return {
    skill, tally,
    advanceMinutes: TRAINING_HOURS * 60,
    fatigueLoss: TRAINING_FATIGUE_LOSS,
    textId: TRAIN_SKILL_ID,
  };
}

export const trainableSkills = (guild) => trainingSkills(guild) ?? [];

// The price depends on the skill, so the offer carries none until a skill is picked: see trainingCost.
export function trainingOffer(entity, guild, membership, nowClassicMinutes) {
  if (trainingTooSoon(entity, nowClassicMinutes)) return { kind: 'tooSoon', textId: TRAINING_TOO_SOON_ID };
  return { kind: 'offer', textId: TRAINING_OFFER_ID };
}
export const trainingCost = (entity, membership, skill, priceFactor = 1) =>
  factored(trainingPrice(membership, permanentSkillValue(entity, skill)), priceFactor);
const factored = (/** @type {number} */ price, /** @type {number} */ f) => (f === 1 || !(price > 0) ? price : Math.max(1, Math.round(price * f)));

// The gold check comes before the skill picker opens, so a player who cannot pay never sees the list.
export function canAffordTraining(entity, membership, skill, priceFactor = 1) {
  return totalGoldAmount(entity) >= trainingCost(entity, membership, skill, priceFactor);
}

export const TOO_GENEROUS_ID = 702;
export const DONATION_THANKS_ID = 703;
export const DONATION_DEFAULT = '1000';
export const DONATION_MAX_CHARACTERS = 8;

// The reputation read is absolute, and the chance uses integer division that truncates before the +1. The change
// does not propagate. A donation larger than the purse buys nothing.
export function donate(entity, store, divineFactionId, amount, rolls = Math.random) {
  if (!Number.isInteger(amount)) return { kind: 'invalid' };
  if (totalGoldAmount(entity) < amount) return { kind: 'tooGenerous', textId: TOO_GENEROUS_ID };
  deductGold(entity, amount);
  const rep = Math.abs(getReputation(store, divineFactionId));
  const chance = Math.trunc((2 * amount) / Math.max(rep, 1)) + 1;
  const raised = Math.floor(rolls() * 100) < chance;
  if (raised) changeReputation(store, divineFactionId, 1, false);
  return { kind: 'thanks', textId: DONATION_THANKS_ID, amount, chance, raised };
}

export const NO_DISEASE_ID = 30;
export const CURE_BASE_COST_PER_DISEASE = 250;

// The disease count is one higher while the player is turning into a vampire or werebeast. Free holidays are
// checked before anything is priced and cure whether or not the player could have paid.
export const becomingVampireOrWerebeast = (entity) =>
  (entity?.timeToBecomeVampireOrWerebeast ?? 0) !== 0;

export function cureDiseaseOffer(entity, guild, membership, {
  quality = 0, regionIndex = 0, nowClassicMinutes = 0,
  priceAdjustment = 1000, online = undefined,
} = {}) {
  let numberOfDiseases = curableDiseaseCount(entity);
  if (becomingVampireOrWerebeast(entity)) numberOfDiseases++;
  const holidayId = getHolidayId(nowClassicMinutes, regionIndex);

  if (numberOfDiseases > 0 && FREE_CURE_HOLIDAYS.includes(holidayId)) {
    return { kind: 'freeHoliday', holidayId, diseases: numberOfDiseases };
  }
  if (numberOfDiseases === 0) return { kind: 'noDisease', textId: NO_DISEASE_ID };

  let baseCost = CURE_BASE_COST_PER_DISEASE * numberOfDiseases;
  baseCost = reducedCureCost(guild, membership, baseCost);
  // calculateCost always applies the regional price adjustment, so a cure scales by region like any shelf price.
  let costBeforeBargaining = calculateCost(baseCost, quality, priceAdjustment);
  // Daggerfall Unity's comment names the wrong holiday; its code tests North Winds Festival, and so does this.
  if (holidayId === HALF_PRICE_CURE_HOLIDAY) costBeforeBargaining = Math.trunc(costBeforeBargaining / 2);
  // The price reads live Personality, as Daggerfall Unity does, because a disease's damage lives in the mod
  // channel.
  const haggled = calculateTradePrice(costBeforeBargaining, quality, {
    mercantile: skillValue(entity, SKILLS.Mercantile),
    personality: entity.stats?.personality == null ? 50 : liveStat(entity, 'personality'),
  }, false);
  // Online the cure costs half (essentialPrice); the haggle message still reads the haggle itself, not the half.
  const cost = essentialPrice(haggled, { online });
  return {
    kind: 'offer', diseases: numberOfDiseases, cost, holidayId,
    textId: TRADE_MESSAGE_BASE_ID + cureOfferMessageOffset(costBeforeBargaining, haggled),
  };
}

// The bands use division rather than shifts, because a trade lot past 2^31 would wrap int32 under >> and name the
// wrong haggle.
export function cureOfferMessageOffset(costBeforeBargaining, cost) {
  if (Math.floor(costBeforeBargaining / 2) <= cost) {
    return (costBeforeBargaining - Math.floor(costBeforeBargaining / 4)) <= cost ? 2 : 1;
  }
  return 0;
}

// The gold check is inside the Yes arm, so a player who says yes and cannot pay gets the not-enough-gold message.
export function payForCure(entity, cost) {
  if (totalGoldAmount(entity) < cost) return { kind: 'notEnoughGold', textId: NOT_ENOUGH_GOLD_ID };
  deductGold(entity, cost);
  cureDiseasesInfectionsLast(entity);
  entity.timeToBecomeVampireOrWerebeast = 0;
  return { kind: 'cured', cost };
}

export function cureForFree(entity) {
  cureDiseasesInfectionsLast(entity);
  entity.timeToBecomeVampireOrWerebeast = 0;
  return { kind: 'cured', cost: 0 };
}
