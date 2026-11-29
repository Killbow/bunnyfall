import { SKILLS } from '../characters/skills.js';
import { GUILDS, activeMemberships } from './guilds.js';
import { GUILD_GROUPS } from '../formats/factionFile.js';
import { localizedText, localizedStrings, localizedTable, splitTextList } from '../ui/textManager.js';
import { DIVINES, ORDERS } from './guildFactions.js';

// All eight temples share one rank-title list and all ten orders share the other; the title belongs to the group.
const TEMPLE_RANKS = 'Novice\nInitiate\nAcolyte\nAdept\nCurate\nDisciple\nBrother\nDiviner\nMaster\nPatriarch';
const KNIGHTLY_RANKS = 'Aspirant\nSquire\nGallant\nChevalier\nKeeper\nKnight Brother\nCommander\nMarshall\nSeneschal\nPaladin';
export const TEMPLE_RANK_TITLES = Object.freeze(splitTextList(TEMPLE_RANKS));
export const KNIGHTLY_RANK_TITLES = Object.freeze(splitTextList(KNIGHTLY_RANKS));
const shownRankTitles = (text, en, titles) => (text === en ? titles : splitTextList(text));

export { DIVINES, ORDERS };

const TEMPLE_SKILLS = Object.freeze({
  Akatosh: [SKILLS.Alteration, SKILLS.Daedric, SKILLS.Destruction, SKILLS.Dragonish,
    SKILLS.LongBlade, SKILLS.Running, SKILLS.Stealth],
  Arkay: [SKILLS.Axe, SKILLS.Backstabbing, SKILLS.Daedric, SKILLS.Destruction,
    SKILLS.Medical, SKILLS.Restoration, SKILLS.ShortBlade],
  Dibella: [SKILLS.Daedric, SKILLS.Etiquette, SKILLS.Illusion, SKILLS.Lockpicking,
    SKILLS.LongBlade, SKILLS.Nymph, SKILLS.Orcish, SKILLS.Restoration],
  Julianos: [SKILLS.Alteration, SKILLS.Daedric, SKILLS.Impish, SKILLS.Lockpicking,
    SKILLS.Mysticism, SKILLS.ShortBlade, SKILLS.Thaumaturgy],
  Kynareth: [SKILLS.Archery, SKILLS.Climbing, SKILLS.Daedric, SKILLS.Destruction,
    SKILLS.Dodging, SKILLS.Dragonish, SKILLS.Harpy, SKILLS.Illusion,
    SKILLS.Jumping, SKILLS.Running, SKILLS.Stealth],
  Mara: [SKILLS.Archery, SKILLS.CriticalStrike, SKILLS.Daedric, SKILLS.Etiquette,
    SKILLS.Harpy, SKILLS.Illusion, SKILLS.Medical, SKILLS.Nymph,
    SKILLS.Restoration, SKILLS.Streetwise],
  Stendarr: [SKILLS.Axe, SKILLS.BluntWeapon, SKILLS.CriticalStrike, SKILLS.Daedric,
    SKILLS.Dodging, SKILLS.Medical, SKILLS.Restoration],
  Zenithar: [SKILLS.BluntWeapon, SKILLS.Centaurian, SKILLS.Daedric, SKILLS.Etiquette,
    SKILLS.Giantish, SKILLS.Harpy, SKILLS.Mercantile, SKILLS.Orcish,
    SKILLS.Pickpocket, SKILLS.Spriggan, SKILLS.Streetwise, SKILLS.Thaumaturgy],
});

// Arkay's blessing id is 0, as in Daggerfall Unity.
// A -1 service rank passes the rank gate at every rank but is never offered, because that temple has no NPC for it.
export const TEMPLE_DATA = Object.freeze({
  Akatosh: { library: 2, healing: 1, buyPotions: 4, makePotions: 5, buyMagic: -1, makeMagic: -1, buySpells: -1, makeSpells: -1, soulGems: -1, summoning: 7, welcome: 5290, promotion: 5245, templeName: 4058, blessing: 709 },
  Arkay: { library: 3, healing: 0, buyPotions: 1, makePotions: 4, buyMagic: -1, makeMagic: -1, buySpells: -1, makeSpells: -1, soulGems: 4, summoning: 7, welcome: 5287, promotion: 5242, templeName: 4055, blessing: 0 },
  Dibella: { library: 4, healing: 2, buyPotions: 1, makePotions: 5, buyMagic: -1, makeMagic: -1, buySpells: -1, makeSpells: -1, soulGems: -1, summoning: 7, welcome: 5290, promotion: 5247, templeName: 4059, blessing: 712 },
  Julianos: { library: 0, healing: 2, buyPotions: -1, makePotions: -1, buyMagic: 3, makeMagic: 5, buySpells: -1, makeSpells: -1, soulGems: -1, summoning: 6, welcome: 6610, promotion: 5246, templeName: 4060, blessing: 710 },
  Kynareth: { library: 4, healing: 1, buyPotions: -1, makePotions: -1, buyMagic: -1, makeMagic: -1, buySpells: 3, makeSpells: 6, soulGems: -1, summoning: 7, welcome: 5290, promotion: 5249, templeName: 4062, blessing: 717 },
  Mara: { library: 4, healing: 1, buyPotions: 2, makePotions: 5, buyMagic: -1, makeMagic: -1, buySpells: -1, makeSpells: -1, soulGems: -1, summoning: 7, welcome: 5289, promotion: 5244, templeName: 4057, blessing: 707 },
  Stendarr: { library: 4, healing: 0, buyPotions: 2, makePotions: 5, buyMagic: -1, makeMagic: -1, buySpells: -1, makeSpells: -1, soulGems: -1, summoning: 7, welcome: 5289, promotion: 5248, templeName: 4061, blessing: 716 },
  Zenithar: { library: 4, healing: 1, buyPotions: 1, makePotions: 6, buyMagic: -1, makeMagic: -1, buySpells: -1, makeSpells: -1, soulGems: -1, summoning: 8, welcome: 5288, promotion: 5243, templeName: 4056, blessing: 705 },
});

export const TEMPLE_TEXT = Object.freeze({ ineligibleBadRep: 745, ineligibleLowSkill: 744, eligible: 740 });

export const TEMPLE_PROMOTION = Object.freeze({
  buyPotions: 6600, library: 6601, makePotions: 6602, soulGems: 6603, summoning: 6604,
  healing: 6605, buySpells: 6606, makeSpells: 6607, buyMagic: 6608, makeMagic: 6609,
  highest: 5241,
});
const TEMPLE_SERVICE_ORDER = ['library', 'healing', 'buyPotions', 'makePotions',
  'buyMagic', 'makeMagic', 'buySpells', 'makeSpells', 'soulGems', 'summoning'];
// The order is Daggerfall Unity's: rank 9 first, then the services in the list order, then the divine's default.
export function templePromotionId(data, rank) {
  if (rank === 9) return TEMPLE_PROMOTION.highest;
  for (const svc of TEMPLE_SERVICE_ORDER) {
    if (data[svc] === rank) return TEMPLE_PROMOTION[svc];
  }
  return data.promotion;
}

const KNIGHTLY_SKILLS = Object.freeze([
  SKILLS.Archery, SKILLS.CriticalStrike, SKILLS.Dragonish, SKILLS.Etiquette,
  SKILLS.Giantish, SKILLS.LongBlade, SKILLS.Medical,
]);
export const KNIGHTLY_TEXT = Object.freeze({
  ineligibleBadRep: 751, ineligibleLowSkill: 750, eligible: 752, welcome: 5291, promotion: 5237,
});

export function templeOf(divine) {
  const factionId = DIVINES[divine];
  if (factionId == null) return null;
  const d = TEMPLE_DATA[divine];
  return {
    name: `Temple:${divine}`,
    // All eight temples share the HolyOrder membership slot, so a player belongs to at most one.
    guildGroup: GUILD_GROUPS.HolyOrder,
    divine,
    factionId,
    skills: TEMPLE_SKILLS[divine],
    text: { ...TEMPLE_TEXT, welcome: d.welcome, promotion: d.promotion },
    get rankTitles() { return shownRankTitles(localizedText('templeRanks', TEMPLE_RANKS), TEMPLE_RANKS, TEMPLE_RANK_TITLES); },
    // A non-member reads "nonMember" instead of a name, and ranks 9 and 6 swap by gender, as in Daggerfall Unity.
    nonMemberTitle: 'nonMember',
    femaleTitleRanks: [9, 6],
    femaleRankTitles: localizedTable({ 9: ['matriarch', 'Matriarch'], 6: ['sister', 'Sister'] }),
    promotionForRank: (rank) => templePromotionId(d, rank),
    services: d,
  };
}

export function orderOf(order) {
  const factionId = ORDERS[order];
  if (factionId == null) return null;
  return {
    name: `Order:${order}`,
    guildGroup: GUILD_GROUPS.KnightlyOrder,
    order,
    factionId,
    skills: KNIGHTLY_SKILLS,
    text: KNIGHTLY_TEXT,
    get rankTitles() { return shownRankTitles(localizedText('knightlyOrderRanks', KNIGHTLY_RANKS), KNIGHTLY_RANKS, KNIGHTLY_RANK_TITLES); },
    femaleRankTitles: localizedTable({ 5: ['knightSister', 'Knight Sister'] }),
    // Daggerfall Unity makes the orders satisfy the quest requirement by level, as the Mages Guild does.
    questReqByLevel: true,
    nonMemberTitle: 'nonMember',
    femaleTitleRanks: [5],
    // Rank 9 depends on owning a house in the current region. Daggerfall Unity's ternary reads inverted (owning one
    // gives the no-house message), and this port reproduces it.
    promotionForRank: (rank, ctx) => (
      rank === 4 ? 5238
        : rank === 6 ? 5239
          : rank === 9 ? (ctx?.ownsHouse?.() ? 5241 : 5240)
            : null),
  };
}

const DIVINE_BY_ID = new Map(Object.entries(DIVINES).map(([k, v]) => [v, k]));
const ORDER_BY_ID = new Map(Object.entries(ORDERS).map(([k, v]) => [v, k]));

// Accepts a divine's own faction id or a templar order's, resolved through its parent. It returns null where
// Daggerfall Unity throws.
export function getDivine(factionDict, factionId) {
  const direct = DIVINE_BY_ID.get(factionId);
  if (direct) return direct;
  const f = factionDict?.get(factionId);
  return (f && DIVINE_BY_ID.get(f.parent)) || null;
}

const DIVINE_NAMES = localizedStrings({
  Akatosh: 'Akatosh', Arkay: 'Arkay', Dibella: 'Dibella', Julianos: 'Julianos',
  Kynareth: 'Kynareth', Mara: 'Mara', Stendarr: 'Stendarr', Zenithar: 'Zenithar',
});
export const getDivineLocalized = (divine) => (Object.hasOwn(DIVINE_NAMES, divine) ? DIVINE_NAMES[divine] : divine);

export const getOrder = (factionId) => ORDER_BY_ID.get(factionId) ?? null;

// Only the eight divine halls count, not templar orders, unlike getDivine; the routing escape for holy-order NPCs
// relies on it.
export const isDivine = (factionId) => DIVINE_BY_ID.has(factionId);

// guilds.js cannot import this module without a cycle, so it receives this resolver as `resolveVariant`.
export const resolveVariantGuild = (factionDict) => (factionId) => {
  const order = getOrder(factionId);
  if (order) return orderOf(order);
  const divine = getDivine(factionDict, factionId);
  return divine ? templeOf(divine) : null;
};

export function createGuildForGroup(guildGroup, buildingFactionId = 0, factionDict = null) {
  switch (guildGroup) {
    case GUILD_GROUPS.FightersGuild: return GUILDS.FightersGuild;
    case GUILD_GROUPS.MagesGuild: return GUILDS.MagesGuild;
    case GUILD_GROUPS.GeneralPopulace: return GUILDS.ThievesGuild;
    case GUILD_GROUPS.DarkBrotherHood: return GUILDS.DarkBrotherhood;
    case GUILD_GROUPS.HolyOrder: {
      const divine = getDivine(factionDict, buildingFactionId);
      return divine ? templeOf(divine) : null;
    }
    case GUILD_GROUPS.KnightlyOrder: {
      const order = getOrder(buildingFactionId);
      return order ? orderOf(order) : null;
    }
    default: return null;
  }
}

// Only the Temple of Akatosh shortens a journey: (95 - rank) / 100 of the duration, truncated toward zero.
// Daggerfall Unity applies it before the trip cost is computed, so it cuts the fare as well as the days.
export function guildFastTravel(entity, minutes, { memberships = null } = {}) {
  const book = memberships ?? activeMemberships(entity);
  let out = minutes;
  for (const m of Object.values(book ?? {})) {
    if (m?.guild === templeOf(AKATOSH_DIVINE)?.name) {
      out = Math.trunc(((95 - (m.rank ?? 0)) / 100) * out);
    }
  }
  return out;
}
export const AKATOSH_DIVINE = 'Akatosh';
