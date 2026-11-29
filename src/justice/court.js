import { rand } from '../formats/dfRandom.js';
import { skillValue, tallySkill, SKILLS } from '../characters/skills.js';
import { goldPiecesOf, addGoldPieces, LETTER_OF_CREDIT_TEMPLATE, addItem } from '../items/inventory.js';
import { hasBag } from '../net/bagLaw.js';
import { getPeopleOfCurrentRegion } from '../talk/talk.js';
import { changeReputation } from '../guilds/factionRep.js';
import { isEquipped, unequipItem } from '../characters/equip.js';
import { setLightSource } from '../items/lightSource.js';
import { isStolen } from './stolenGoods.js';

import { racialSuppressCrime } from '../afflictions/lycanthropy.js';
import { liveStat } from '../characters/statMods.js';
export function setCrimeCommitted(entity, crime) {
  entity.crimeCommitted = racialSuppressCrime(entity) ? 0 : crime;
  return entity.crimeCommitted;
}

export { CRIMES } from './crimes.js';
import { CRIMES } from './crimes.js';
export const CRIME_IDS = Object.freeze({ Pickpocketing: 12 });

export const CRIME_NAMES = localizedTable({
  1: ['Attempted_Breaking_And_Entering', 'Attempted Breaking and Entering'], 2: ['Trespassing', 'Trespassing'],
  3: ['Breaking_And_Entering', 'Breaking and Entering'], 4: ['Assault', 'Assault'], 5: ['Murder', 'Murder'], 6: ['Tax_Evasion', 'Tax Evasion'],
  7: ['Criminal_Conspiracy', 'Criminal Conspiracy'], 8: ['Vagrancy', 'Vagrancy'], 9: ['Smuggling', 'Smuggling'], 10: ['Piracy', 'Piracy'],
  11: ['High_Treason', 'High Treason'], 12: ['Pickpocketing', 'Pickpocketing'], 13: ['Theft', 'Theft'], 14: ['Treason', 'Treason'],
  15: ['Loan_Default', 'Loan Default'],
});

export function penaltyText(court) {
  if (court.punishmentType === 2) {
    return localizedText('Regular_Punishment_String', '%gtp gold pieces in fines and %dip days in prison')
      .replaceAll('%gtp', String(court.fine)).replaceAll('%dip', String(court.daysInPrison));
  }
  if (court.punishmentType === 1) return localizedText('Execution', 'Execution');
  return localizedText('Banishment', 'Banishment');
}

export const REPUTATION_LOSS_PER_CRIME = Object.freeze(
  [0x00, 0x0A, 0x05, 0x0A, 0x08, 0x14, 0x0A, 0x02, 0x01, 0x02, 0x02, 0x4B, 0x02, 0x08, 0x24, 0x0A]);

export const PENALTY_PER_LEGAL_REP_POINT = Object.freeze([0x05, 0x05, 0x06, 0x06, 0x0A, 0x05, 0x05, 0x03, 0x08, 0x08, 0x09, 0x06, 0x00, 0x08, 0x00]);
export const BASE_PENALTY = Object.freeze([0x12C, 0xC8, 0x258, 0x3E8, 0x2710, 0xC8, 0x1F4, 0x64, 0x1F4, 0x1F4, 0x4B0, 0xC8, 0xC8, 0x3E8, 0x64]);
export const MIN_PENALTY = Object.freeze([0x32, 0x0A, 0x50, 0x0A, 0x2328, 0x0A, 0x0A, 0x02, 0x0A, 0x0A, 0xA0, 0x05, 0x05, 0x0A, 0x04]);
export const MAX_PENALTY = Object.freeze([0x3E8, 0x320, 0x4B0, 0x5DC, 0x2EE0, 0x2EE0, 0x5DC, 0x2BC, 0x5DC, 0x5DC, 0x7D0, 0x3E8, 0x3E8, 0x5DC, 0x2BC]);

export const TEXT_SURRENDER = 15;
export const TEXT_COURT_START = 8050;
export const TEXT_FOUND_GUILTY = 8055;
export const TEXT_FREE_TO_GO = 8062;
export const TEXT_BANISHED = 8063;
export const TEXT_HOW_CONVINCE = 8064;
export const TEXT_RESCUE_TG = 550;
export const TEXT_RESCUE_DB = 551;
import { THIEVES_GUILD_FACTION_ID, DARK_BROTHERHOOD_FACTION_ID } from '../guilds/crimeGuilds.js';
import { localizedText, localizedTable } from '../ui/textManager.js';
export { THIEVES_GUILD_FACTION_ID, DARK_BROTHERHOOD_FACTION_ID };

// The rank roll is drawn only for a member, so a non-member consumes nothing from the stream.
export function guildRescue(court, { guildRankOf = () => null, roll = Math.random } = {}) {
  const crimeType = court.crime - 1;
  if (crimeType === 4 || crimeType === 3) {
    const rank = guildRankOf(DARK_BROTHERHOOD_FACTION_ID);
    if (rank != null && rank >= Math.floor(roll() * 20)) {
      return { guild: 'DarkBrotherhood', textId: TEXT_RESCUE_DB };
    }
  }
  if (crimeType <= 2 || crimeType === 11) {
    const rank = guildRankOf(THIEVES_GUILD_FACTION_ID);
    if (rank != null && rank >= Math.floor(roll() * 20)) {
      return { guild: 'ThievesGuild', textId: TEXT_RESCUE_TG };
    }
  }
  return null;
}

export const legalRepOf = (player, regionIndex) => player.legalRep?.[regionIndex] ?? 0;
export const LEGAL_REP_MIN = -100;
export const LEGAL_REP_MAX = 100;

export const NORMALIZE_INTERVAL_MINUTES = 161280;
export const RECOVERY_INTERVAL_MINUTES = 10080;

let _legalRepNotifier = null;
export function setLegalRepNotifier(fn) { _legalRepNotifier = typeof fn === 'function' ? fn : null; }

export function changeLegalRep(player, regionIndex, delta, cause = null) {
  if (!player.legalRep) player.legalRep = {};
  const before = player.legalRep[regionIndex] ?? 0;
  player.legalRep[regionIndex] = before + delta;
  if (delta && _legalRepNotifier) {
    try { _legalRepNotifier({ player, regionIndex, before, after: before + delta, delta, cause }); } catch (e) { console.error('[standing]', e); }
  }
}

export function clampLegalReputations(player) {
  if (!player.legalRep) return;
  for (const key of Object.keys(player.legalRep)) {
    const v = player.legalRep[key];
    if (v < LEGAL_REP_MIN) player.legalRep[key] = LEGAL_REP_MIN;
    else if (v > LEGAL_REP_MAX) player.legalRep[key] = LEGAL_REP_MAX;
  }
}

// With recoveryOnly (an absence), a standing below zero drifts up one point and a standing above zero stays.
export function normalizeReputations(player, store, { recoveryOnly = false } = {}) {
  clampLegalReputations(player);
  for (const key of Object.keys(player.legalRep ?? {})) {
    const v = player.legalRep[key];
    if (v < 0) player.legalRep[key] = v + 1;
    else if (v > 0 && !recoveryOnly) player.legalRep[key] = v - 1;
  }
  if (!store?.dict) return;
  for (const id of [...store.dict.keys()]) {
    const f = store.dict.get(id);
    if (!f) continue;
    if (f.rep < 0) changeReputation(store, f.id, 1);
    else if (f.rep > 0 && !recoveryOnly) changeReputation(store, f.id, -1);
  }
}

let _crimeFactor = () => 1;
export function setCrimeRepFactor(fn) { _crimeFactor = typeof fn === 'function' ? fn : () => 1; }
export function lowerRepForCrime(player, regionIndex, crime, { curfew = false } = {}) {
  const f = curfew ? Math.max(1, Math.trunc(Number(_crimeFactor()) || 1)) : 1;
  changeLegalRep(player, regionIndex, -REPUTATION_LOSS_PER_CRIME[crime] * f, { kind: 'crime', crime });
  const store = player?.factionRep;
  if (!store) return f;
  const people = getPeopleOfCurrentRegion(store.dict, regionIndex);
  if (people) {
    // The People lose half the loss, truncated toward zero, so an odd loss rounds toward the player.
    changeReputation(store, people.id, -Math.trunc(REPUTATION_LOSS_PER_CRIME[crime] / 2), true);
  }
  return f;
}

export function goldAmount(player) {
  return goldPiecesOf(player);
}
export function creditAmount(player) {
  return (player.items ?? []).reduce(
    (sum, it) => (it.templateIndex === LETTER_OF_CREDIT_TEMPLATE ? sum + (it.value ?? 0) : sum), 0);
}
export function totalGoldAmount(player) {
  return goldAmount(player) + creditAmount(player);
}
export function deductGoldPieces(player, amount) {
  if (!player) return;
  player.goldPieces = Math.max(0, goldPiecesOf(player) - amount);
}
// The purse pays alone only when it covers the amount; otherwise letters go first (DFU order), then the purse.
// Returns the shortfall the purse and letters could not cover.
export function deductGold(player, amount) {
  // A price that is not a positive number pays nothing, so NaN never spends every letter.
  if (!(amount > 0)) return 0;
  const purse = goldPiecesOf(player);
  if (amount <= purse) {
    player.goldPieces = purse - amount;
    return 0;
  }
  let owed = amount;
  const items = player.items ?? [];
  for (;;) {
    const loc = items.find((it) => it.templateIndex === LETTER_OF_CREDIT_TEMPLATE);
    if (!loc) break;
    if (owed < (loc.value ?? 0)) { loc.value -= owed; owed = 0; break; }
    owed -= loc.value ?? 0;
    items.splice(items.indexOf(loc), 1);
  }
  if (owed > 0) {
    if (owed <= purse) {
      player.goldPieces = purse - owed;
      return 0;
    }
    owed -= purse;
    player.goldPieces = 0;
    return owed;
  }
  return 0;
}
export function deductGoldUndoable(player, amount) {
  const purse = goldPiecesOf(player);
  const items = player.items ?? [];
  const letters = items.filter((it) => it.templateIndex === LETTER_OF_CREDIT_TEMPLATE).map((it) => [it, it.value ?? 0]);
  const owed = deductGold(player, amount);
  const coins = purse - goldPiecesOf(player);
  const spent = letters.filter(([it, v]) => !items.includes(it) || (it.value ?? 0) !== v).map(([it, v]) => [it, v - (items.includes(it) ? (it.value ?? 0) : 0)]);
  let undone = false;
  const undo = () => {
    if (undone) return;
    undone = true;
    if (coins > 0) addGoldPieces(player, coins);
    const pack = (player.items ??= []);
    for (const [it, back] of spent) {
      if (pack.includes(it)) it.value = (it.value ?? 0) + back;
      else { it.value = back; pack.push(it); }
    }
  };
  return { owed, undo };
}
export function payUndoable(player, amount, account = null) {
  const { owed, undo } = deductGoldUndoable(player, amount);
  const fromBank = account && owed > 0 ? owed : 0;
  if (fromBank) account.accountGold -= fromBank;
  let undone = false;
  return () => {
    if (undone) return;
    undone = true;
    undo();
    if (fromBank) account.accountGold += fromBank;
  };
}
export function addGold(player, amount) {
  addGoldPieces(player, amount);
}

export function surrenderToCityGuards(player, regionIndex, voluntary, { setHealth1 = () => { player.health = Math.max(1, Math.min(player.health, 1)); } } = {}) {
  if (player.health <= 0) return false;
  setHealth1();
  if (!voluntary && player.watchSlain) return false;
  return true;
}

export function startCourt(player, regionIndex, crime, { rolls = Math.random, dfRand = rand } = {}) {
  if (!crime) return null;
  const crimeType = crime - 1;
  const legalRep = legalRepOf(player, regionIndex);
  let threshold1 = 0, threshold2 = 0;
  if (legalRep < 0 && BANISHABLE_CRIMES.has(crime)) {
    threshold1 = Math.min(75, -legalRep);
    threshold2 = Math.min(75, Math.trunc(-legalRep / 2));
  }
  // Only banishable crimes roll, and the second roll is drawn only when the first fails.
  const failed2 = !BANISHABLE_CRIMES.has(crime) || Math.floor(rolls() * 100) >= threshold2;
  const punishmentType = failed2 && (!BANISHABLE_CRIMES.has(crime) || Math.floor(rolls() * 100) >= threshold1) ? 2 : 0;

  let penaltyAmount = legalRep >= 0
    ? BASE_PENALTY[crimeType]
    : BASE_PENALTY[crimeType] - PENALTY_PER_LEGAL_REP_POINT[crimeType] * legalRep;
  penaltyAmount = Math.min(MAX_PENALTY[crimeType], Math.max(MIN_PENALTY[crimeType], penaltyAmount));
  penaltyAmount = Math.trunc(penaltyAmount / 40);

  let fine = 0, daysInPrison = 0;
  for (let i = 0; i < penaltyAmount; i++) {
    if ((dfRand() & 1) !== 0) fine += 40;
    else daysInPrison += 3;
  }
  // The fine clamp counts coins plus letters of credit, the same tender deductGold spends.
  const gold = totalGoldAmount(player);
  if (gold < fine) {
    daysInPrison += Math.trunc((fine - gold) / 40);
    fine = gold;
  }
  return { punishmentType, fine, daysInPrison, crime, regionIndex };
}

export function raiseRepForSentence(player, court, { acquitted = false } = {}) {
  const refund = sentenceRefund(court.crime, { acquitted, factor: court.factor });
  changeLegalRep(player, court.regionIndex, refund.legal, { kind: acquitted ? 'acquittal' : 'sentence', crime: court.crime });

  const store = player?.factionRep;
  if (!store) return;
  const people = getPeopleOfCurrentRegion(store.dict, court.regionIndex);
  if (people && refund.people) changeReputation(store, people.id, refund.people, true);
}

const peoplesHalfOwed = (/** @type {number} */ rep) => Math.trunc(Math.max(0, -rep) / 2);
export function raisePeopleForAnswer(player, regionIndex, legalPts) {
  const store = player?.factionRep;
  if (!store || !(legalPts > 0)) return 0;
  const people = getPeopleOfCurrentRegion(store.dict, regionIndex);
  if (!people) return 0;
  const after = player.legalRep?.[regionIndex] ?? 0;
  const pts = Math.min(peoplesHalfOwed(after - legalPts) - peoplesHalfOwed(after), -people.rep);
  if (pts <= 0) return 0;
  changeReputation(store, people.id, pts, true);
  return pts;
}

export const MARKED_CRIMES = Object.freeze(new Set([CRIMES.Assault, CRIMES.Murder, CRIMES.High_Treason, CRIMES.Treason]));
export const BANISHABLE_CRIMES = Object.freeze(new Set([CRIMES.Murder, CRIMES.High_Treason, CRIMES.Treason]));
export function sentenceRefund(crime, { acquitted = false, factor = 1 } = {}) {
  const loss = REPUTATION_LOSS_PER_CRIME[crime] ?? 0;
  const people = Math.trunc(loss / 2);
  const legal = loss * Math.max(1, Math.trunc(Number(factor) || 1));
  // A charge comes back whole, the legal part at the factor it was laid. A marked crime gives back half.
  if (acquitted || !MARKED_CRIMES.has(crime)) return { legal, people };
  return { legal: Math.ceil(legal / 2), people: Math.ceil(people / 2) };
}

export const TEXT_EXECUTED = 8060;

export function pleaGuilty(court, player) {
  if (court.punishmentType === 0) return { outcome: 'banished' };
  // Execution is unreachable in classic and DFU; the arm keeps a type 1 from being halved, charged, and served.
  if (court.punishmentType === 1) return { outcome: 'executed' };
  court.fine >>= 1;
  court.daysInPrison >>= 1;
  deductGold(player, court.fine);
  if (court.daysInPrison > 0) return { outcome: 'prison', days: court.daysInPrison };
  raiseRepForSentence(player, court);
  return { outcome: 'released' };
}

export function pleaNotGuilty(court, player, useDebate, { rolls = Math.random } = {}) {
  const skillId = useDebate ? SKILLS.Etiquette : SKILLS.Streetwise;
  const playerSkill = skillValue(player, skillId);
  tallySkill(player, skillId, 1);
  const legalRep = legalRepOf(player, court.regionIndex);
  const personality = player.stats?.personality == null ? 50 : liveStat(player, 'personality');
  let chance = legalRep + Math.trunc((playerSkill + personality) / 2);
  chance = Math.max(5, Math.min(95, chance));
  if (Math.floor(rolls() * 100) >= chance) {
    if (court.punishmentType === 0) return { outcome: 'banished' };
    if (court.punishmentType === 1) return { outcome: 'executed' };
    const roll = legalRep + (Math.floor(rolls() * 100) + 1);
    if (roll < 25) court.fine *= 2;
    else if (roll > 75) court.fine >>= 1;
    return { outcome: 'guilty' };
  }
  return { outcome: 'free' };
}

// Classic deducts the fine only on a guilty plea, so a failed defense never charges it.
export function resolveGuiltyVerdict(court, player) {
  if (court.daysInPrison > 0) return { outcome: 'prison', days: court.daysInPrison };
  raiseRepForSentence(player, court);
  return { outcome: 'released' };
}

export function confiscateStolen(player) {
  const taken = [];
  for (const list of [player?.items, player?.bagItems]) {
    if (!Array.isArray(list)) continue;
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i];
      if (!isStolen(it)) continue;
      if (isEquipped(it)) unequipItem(player, it);
      if (player.lightSource === it) setLightSource(player, null);
      list.splice(i, 1);
      taken.unshift(it);
    }
  }
  if (Array.isArray(player?.bagItems) && player.bagItems.length && !hasBag(player.items)) {
    if (!Array.isArray(player.items)) player.items = [];
    for (const it of player.bagItems.splice(0)) addItem(player.items, it, 'back');
  }
  return taken;
}

// Leaving the location rect clears the active crime; the host detects the edge and this only clears.
export function clearCrimeOnLocationExit(entity) {
  entity.crimeCommitted = 0;
}
