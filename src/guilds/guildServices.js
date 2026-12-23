// Guild services and rank gates from Daggerfall Unity's Services.cs and the Guild.cs subclasses.
import { SKILLS } from '../characters/skills.js';
import { isMember } from './guilds.js';
import { localizedText, localizedTable } from '../ui/textManager.js';
import { NPC_SERVICE } from './guildNpcServices.js';

export const GUILD_SERVICES = Object.freeze([
  'Training', 'Quests', 'Repair', 'Identify', 'Donate', 'CureDisease',
  'BuyPotions', 'MakePotions', 'BuySpells', 'BuySpellsMages', 'MakeSpells',
  'BuyMagicItems', 'MakeMagicItems', 'SellMagicItems', 'Teleport',
  'DaedraSummoning', 'Spymaster', 'BuySoulgems', 'ReceiveArmor', 'ReceiveHouse',
]);

export { NPC_SERVICE };

export const hasGuildService = (npcFactionId) => Object.hasOwn(NPC_SERVICE, npcFactionId);
export const npcServiceKind = (npcFactionId) => NPC_SERVICE[npcFactionId] ?? null;

export const TRAINING_SKILLS = Object.freeze({
  FightersGuild: [SKILLS.Archery, SKILLS.Axe, SKILLS.BluntWeapon, SKILLS.CriticalStrike,
    SKILLS.Giantish, SKILLS.HandToHand, SKILLS.Jumping, SKILLS.LongBlade, SKILLS.Orcish,
    SKILLS.Running, SKILLS.ShortBlade, SKILLS.Swimming],
  MagesGuild: [SKILLS.Alteration, SKILLS.Daedric, SKILLS.Destruction, SKILLS.Dragonish,
    SKILLS.Harpy, SKILLS.Illusion, SKILLS.Impish, SKILLS.Mysticism, SKILLS.Orcish,
    SKILLS.Restoration, SKILLS.Spriggan, SKILLS.Thaumaturgy],
  ThievesGuild: [SKILLS.Backstabbing, SKILLS.BluntWeapon, SKILLS.Climbing, SKILLS.Dodging,
    SKILLS.Jumping, SKILLS.Lockpicking, SKILLS.Pickpocket, SKILLS.ShortBlade,
    SKILLS.Stealth, SKILLS.Streetwise, SKILLS.Swimming],
  DarkBrotherhood: [SKILLS.Archery, SKILLS.Backstabbing, SKILLS.Climbing, SKILLS.CriticalStrike,
    SKILLS.Daedric, SKILLS.Destruction, SKILLS.Dodging, SKILLS.Running, SKILLS.ShortBlade,
    SKILLS.Stealth, SKILLS.Streetwise, SKILLS.Swimming],
});

export const TEMPLE_TRAINING_SKILLS = Object.freeze({
  Akatosh: [SKILLS.Alteration, SKILLS.Archery, SKILLS.Daedric, SKILLS.Destruction,
    SKILLS.Dragonish, SKILLS.LongBlade, SKILLS.Running, SKILLS.Stealth, SKILLS.Swimming],
  Arkay: [SKILLS.Axe, SKILLS.Backstabbing, SKILLS.Climbing, SKILLS.CriticalStrike,
    SKILLS.Daedric, SKILLS.Destruction, SKILLS.Medical, SKILLS.Restoration, SKILLS.ShortBlade],
  Dibella: [SKILLS.Daedric, SKILLS.Etiquette, SKILLS.Harpy, SKILLS.Illusion, SKILLS.Lockpicking,
    SKILLS.LongBlade, SKILLS.Nymph, SKILLS.Orcish, SKILLS.Restoration, SKILLS.Streetwise],
  Julianos: [SKILLS.Alteration, SKILLS.CriticalStrike, SKILLS.Daedric, SKILLS.Impish,
    SKILLS.Lockpicking, SKILLS.Mercantile, SKILLS.Mysticism, SKILLS.ShortBlade, SKILLS.Thaumaturgy],
  Kynareth: [SKILLS.Archery, SKILLS.Climbing, SKILLS.Daedric, SKILLS.Destruction, SKILLS.Dodging,
    SKILLS.Dragonish, SKILLS.Harpy, SKILLS.Illusion, SKILLS.Jumping, SKILLS.Running, SKILLS.Stealth],
  Mara: [SKILLS.Archery, SKILLS.CriticalStrike, SKILLS.Daedric, SKILLS.Etiquette, SKILLS.Harpy,
    SKILLS.Illusion, SKILLS.Medical, SKILLS.Nymph, SKILLS.Restoration, SKILLS.Streetwise],
  Stendarr: [SKILLS.Axe, SKILLS.BluntWeapon, SKILLS.CriticalStrike, SKILLS.Daedric,
    SKILLS.Dodging, SKILLS.Medical, SKILLS.Orcish, SKILLS.Restoration, SKILLS.Spriggan],
  Zenithar: [SKILLS.BluntWeapon, SKILLS.Centaurian, SKILLS.Daedric, SKILLS.Etiquette,
    SKILLS.Giantish, SKILLS.Harpy, SKILLS.Mercantile, SKILLS.Orcish, SKILLS.Pickpocket,
    SKILLS.Spriggan, SKILLS.Streetwise, SKILLS.Thaumaturgy],
});

export const DEITY_DESCRIPTIONS = localizedTable({
  Akatosh: ['akatoshDesc', 'God of Time'], Arkay: ['arkayDesc', 'God of Birth and Death'],
  Dibella: ['dibellaDesc', 'Goddess of Beauty'], Julianos: ['julianosDesc', 'God of Logic'],
  Kynareth: ['kynarethDesc', 'Goddess of Air'], Mara: ['maraDesc', 'Goddess of Love'],
  Stendarr: ['stendarDesc', 'God of Mercy'], Zenithar: ['zenDesc', 'God of Work and Commerce'],
});

export function trainingSkills(guild) {
  if (guild.divine) return TEMPLE_TRAINING_SKILLS[guild.divine];
  if (guild.order) return null;
  return TRAINING_SKILLS[guild.name] ?? null;
}

// How far a trainer teaches. Daggerfall Unity stops every trainer at 50; here the cap rises with the member's rank:
// 50 below rank 5, 70 at ranks 5 and 6, 90 from rank 7. Rank 7 is the top rank a player can earn online (8 and 9 are
// seats), so 90 does not need a seat. A non-member (only possible at a temple) is taught to 50. The last stretch to
// 100 is earned by use.
export const TRAINING_CAP_BY_RANK = Object.freeze([
  Object.freeze({ rank: 7, max: 90 }),
  Object.freeze({ rank: 5, max: 70 }),
  Object.freeze({ rank: 0, max: 50 }),
]);
export const TRAINING_CAP_NON_MEMBER = 50;
export function trainingMax(membership = null) {
  if (!isMember(membership)) return TRAINING_CAP_NON_MEMBER;
  const rank = Number.isInteger(membership?.rank) ? membership.rank : 0;
  for (const row of TRAINING_CAP_BY_RANK) if (rank >= row.rank) return row.max;
  return TRAINING_CAP_NON_MEMBER;
}

// One session buys one point, priced by the skill's current permanent value, never by character level.
// Placeholder numbers awaiting playtest: 25 x skill + skill^2 / 2 for a member, four times that for a non-member.
export const TRAINING_PRICE_LINEAR = 25;
export const TRAINING_PRICE_NON_MEMBER_FACTOR = 4;
export function trainingPrice(membership, skillValue) {
  const s = Math.max(0, Math.floor(Number.isFinite(skillValue) ? skillValue : 0));
  const member = Math.round(TRAINING_PRICE_LINEAR * s + (s * s) / 2);
  return Math.max(1, isMember(membership) ? member : member * TRAINING_PRICE_NON_MEMBER_FACTOR);
}

function baseCanAccessService(membership, service) {
  switch (service) {
    case 'Training': return isMember(membership);
    case 'Quests': return true;
    case 'Repair': return isMember(membership);
    case 'Identify': return true;
    case 'BuySpells': return false;
    case 'BuySpellsMages': return true;
    case 'Donate': return true;
    case 'CureDisease': return true;
    default: return false;
  }
}

// Gated on the divine's service-rank columns, where -1 passes at every rank (serviceRank <= rank): a service reads
// as never offered only because the temple has no NPC for it.
function templeCanAccessService(guild, membership, service) {
  const d = guild.services, rank = membership?.rank ?? -1;
  switch (service) {
    case 'Training': return true;
    case 'Quests': return true;
    case 'Donate': return true;
    case 'CureDisease': return true;
    case 'BuyPotions': return d.buyPotions <= rank;
    case 'MakePotions': return d.makePotions <= rank;
    case 'BuySpells': return d.buySpells <= rank;
    case 'MakeSpells': return d.makeSpells <= rank;
    case 'BuyMagicItems': return d.buyMagic <= rank;
    case 'MakeMagicItems': return d.makeMagic <= rank;
    case 'DaedraSummoning': return d.summoning <= rank;
    case 'BuySoulgems': return d.soulGems <= rank;
    default: return false;
  }
}

// Each subclass override replaces the base switch entirely instead of falling through to it.
function magesCanAccessService(membership, service) {
  const rank = membership?.rank ?? -1;
  switch (service) {
    case 'Training': return isMember(membership);
    case 'Quests': return true;
    case 'Identify': return true;
    case 'BuySpellsMages': return true;
    case 'MakeSpells': return isMember(membership);
    case 'BuyMagicItems': return rank >= 3;
    case 'MakeMagicItems': return rank >= 5;
    case 'Teleport': return rank >= 8;
    case 'DaedraSummoning': return rank >= 6;
    case 'BuySoulgems': return rank >= 4;
    default: return false;
  }
}
function thievesCanAccessService(membership, service) {
  const rank = membership?.rank ?? -1;
  switch (service) {
    case 'Training': return isMember(membership);
    case 'Quests': return true;
    case 'SellMagicItems': return rank >= 2;
    case 'Spymaster': return rank >= 4;
    default: return false;
  }
}
function brotherhoodCanAccessService(membership, service) {
  const rank = membership?.rank ?? -1;
  switch (service) {
    case 'Training': return isMember(membership);
    case 'Quests': return true;
    case 'BuyPotions': return rank >= 1;
    case 'MakePotions': return rank >= 3;
    case 'BuySoulgems': return rank >= 5;
    case 'Spymaster': return rank >= 7;
    default: return false;
  }
}
function knightlyCanAccessService(membership, service) {
  switch (service) {
    case 'Quests': return true;
    case 'ReceiveArmor': return isMember(membership);
    case 'ReceiveHouse': return true;
    default: return false;
  }
}

const _customGuilds = new Map();
// Registers or retires a guild's service override by guild name. An arm returns undefined to decline, so the stock
// rules apply.
export function registerCustomGuild(name, fn) { if (fn) _customGuilds.set(name, fn); else _customGuilds.delete(name); }

export function canAccessService(guild, membership, service) {
  // A non-member gets the base switch, with Training open only at a temple. A registered override applies
  // to members of other guilds, before the guild's own switch.
  if (!isMember(membership)) {
    if (service === 'Training') return !!guild.divine;
    return baseCanAccessService(membership, service);
  }
  if (guild.divine) return templeCanAccessService(guild, membership, service);
  if (guild.order) return knightlyCanAccessService(membership, service);
  const custom = _customGuilds.get(guild.name);
  if (custom) { const r = custom(membership, service); if (r !== undefined) return r; }
  switch (guild.name) {
    case 'MagesGuild': return magesCanAccessService(membership, service);
    case 'ThievesGuild': return thievesCanAccessService(membership, service);
    case 'DarkBrotherhood': return brotherhoodCanAccessService(membership, service);
    default: return baseCanAccessService(membership, service);
  }
}

export function canAccessLibrary(guild, membership) {
  if (guild.name === 'MagesGuild') return (membership?.rank ?? -1) >= 2;
  if (!guild.divine) return false;
  return guild.services.library <= (membership?.rank ?? -1);
}

// Fixed-point scale as in C#: the `/ 10` truncates before the multiply, so this is not price * (10 - rank) / 10.
const scaleByRank = (n, price) => (Math.trunc((n << 8) / 10) * price) >> 8;

export const canRest = (guild, m) => guild.name === 'FightersGuild' && isMember(m);

export function hallAccessAnytime(guild, m) {
  switch (guild.name) {
    case 'FightersGuild':
    case 'MagesGuild': return (m?.rank ?? -1) >= 6;
    case 'ThievesGuild':
    case 'DarkBrotherhood': return isMember(m);
    default: return false;
  }
}

export const freeHealing = (guild, m) =>
  !!guild.divine && guild.services.healing <= (m?.rank ?? -1);

export const freeMagickaRecharge = (guild, m, entity) =>
  guild.name === 'MagesGuild' && isMember(m) && !!entity?.career?.noRegenSpellPoints;

export function freeTavernRooms(guild, m, { regionIndex = null, orderRegion = null } = {}) {
  if (!guild.order) return false;
  if ((m?.rank ?? -1) >= 4) return true;
  return regionIndex != null && orderRegion != null && regionIndex === orderRegion;
}

export const freeShipTravel = (guild, m) => !!guild.order && (m?.rank ?? -1) >= 6;

// Only Stendarr's arm answers: not submerged, with Random.Range(0, 50) below the rank. The health restore happens
// at the damage door, not here.
export function avoidDeath(memberships, { submerged = false, rolls = Math.random } = {}) {
  for (const m of Object.values(memberships ?? {})) {
    if (m.guild !== 'Temple:Stendarr') continue;
    if (!submerged && Math.floor(rolls() * 50) < (m.rank ?? 0)) return true;
  }
  return false;
}
export const AVOID_DEATH_TEXT = 'By the mercy of Stendarr, you survive certain death!';
export const avoidDeathText = () => localizedText('avoidDeath', AVOID_DEATH_TEXT);

export const alterReward = (guild, m, reward) =>
  (guild.name === 'FightersGuild' ? scaleByRank(10 + (m?.rank ?? 0), reward) : reward);

export const reducedRepairCost = (guild, m, price) =>
  (guild.name === 'FightersGuild' ? scaleByRank(10 - (m?.rank ?? 0), price) : price);

export const reducedCureCost = (guild, m, price) =>
  (guild.divine === 'Arkay' ? scaleByRank(10 - (m?.rank ?? 0), price) : price);

const _customMerchantServices = new Map();
const _customMerchantServiceNames = new Map();
const _customMerchantServiceGates = new Map();
const serviceOn = (id) => _customMerchantServices.has(id) && (_customMerchantServiceGates.get(id)?.() ?? true);
export const hasCustomMerchantService = (npcFactionId) => serviceOn(npcFactionId);
export function registerMerchantService(npcFactionId, service, serviceName, isOn = null) {
  if (_customMerchantServices.has(npcFactionId)) return false;
  _customMerchantServices.set(npcFactionId, service);
  _customMerchantServiceNames.set(npcFactionId, serviceName);
  if (typeof isOn === 'function') _customMerchantServiceGates.set(npcFactionId, isOn);
  return true;
}
export const getCustomMerchantService = (npcFactionId) => (serviceOn(npcFactionId) ? _customMerchantServices.get(npcFactionId) : null);
export const getCustomMerchantServiceLabel = (npcFactionId) => _customMerchantServiceNames.get(npcFactionId) ?? '?';
export function _resetMerchantServices() { _customMerchantServices.clear(); _customMerchantServiceNames.clear(); _customMerchantServiceGates.clear(); }
