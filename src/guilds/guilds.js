// Guild membership and rank, ported from Daggerfall Unity's Guild.cs and its per-guild subclasses.
import { SKILLS, permanentSkillValue } from '../characters/skills.js';
import { getReputation, setReputation } from './factionRep.js';
import { GUILD_GROUPS, FACTION_TYPES } from '../formats/factionFile.js';
import { dayOfYear } from '../world/gameDate.js';
import { localizedText, localizedTextList, localizedTable } from '../ui/textManager.js';
import { GUILD_FACTION_IDS, RANK_REQ_REPUTATION } from './guildFactions.js';

export const NON_MEMBER_TITLE = 'non-member';

export { RANK_REQ_REPUTATION };
export const RANK_REQ_SKILL_HIGH = Object.freeze([22, 23, 31, 39, 47, 55, 63, 71, 79, 87]);
export const RANK_REQ_SKILL_LOW = Object.freeze([4, 5, 9, 13, 17, 21, 25, 29, 33, 37]);

export const DEFAULT_TRAINING_MAX = 50;
export const MEMBER_TRAINING_COST = 100;
export const NON_MEMBER_TRAINING_COST = 400;
export const DEMOTION_TEXT_ID = 667;
export const EXPULSION_TEXT_ID = 668;

import { DAYS_PER_YEAR } from '../world/gameDate.js';

export { DAYS_PER_YEAR };
export const DAYS_BETWEEN_RANK_CHANGES = 28;
export const GUILD_EXPEL_BELOW = -10;
export const PROBATION_LINES = Object.freeze([
  'Your standing with us has fallen below what we accept of a member.',
  'You are on probation. Mend your reputation before your next review,',
  'or you will be expelled.',
]);

export const GUILDS = Object.freeze({
  FightersGuild: {
    name: 'FightersGuild',
    guildGroup: GUILD_GROUPS.FightersGuild,
    factionId: GUILD_FACTION_IDS.FightersGuild,
    skills: [SKILLS.Archery, SKILLS.Axe, SKILLS.BluntWeapon, SKILLS.Giantish,
      SKILLS.HandToHand, SKILLS.LongBlade, SKILLS.Orcish, SKILLS.ShortBlade],
    get rankTitles() {
      return localizedTextList('fightersRanks', ['Apprentice', 'Journeyman', 'Swordsman', 'Protector', 'Defender',
        'Warder', 'Guardian', 'Champion', 'Warrior', 'Master']);
    },
    text: { ineligibleBadRep: 679, ineligibleLowSkill: 680, eligible: 681, welcome: 684, promotion: 686 },
  },
  MagesGuild: {
    name: 'MagesGuild',
    guildGroup: GUILD_GROUPS.MagesGuild,
    factionId: GUILD_FACTION_IDS.MagesGuild,
    skills: [SKILLS.Alteration, SKILLS.Destruction, SKILLS.Illusion,
      SKILLS.Mysticism, SKILLS.Restoration, SKILLS.Thaumaturgy],
    get rankTitles() {
      return localizedTextList('magesRanks', ['Apprentice', 'Journeyman', 'Evoker', 'Conjurer', 'Magician',
        'Enchanter', 'Warlock', 'Wizard', 'Master Wizard', 'Archmage']);
    },
    questReqByLevel: true,
    text: { ineligibleBadRep: 612, ineligibleLowSkill: 611, eligible: 606, welcome: 5293, promotion: 5236 },
    promotionByRank: { 2: 5230, 3: 5231, 6: 5233, 8: 5234 },
  },
  ThievesGuild: {
    name: 'ThievesGuild',
    neverExpels: true,
    guildGroup: GUILD_GROUPS.GeneralPopulace,
    factionId: GUILD_FACTION_IDS.ThievesGuild,
    skills: [SKILLS.Backstabbing, SKILLS.Climbing, SKILLS.Lockpicking, SKILLS.Pickpocket,
      SKILLS.ShortBlade, SKILLS.Stealth, SKILLS.Streetwise],
    get rankTitles() {
      return localizedTextList('thievesRanks', ['Apprentice', 'Journeyman', 'Filcher', 'Crook', 'Robber',
        'Bandit', 'Thief', 'Ringleader', 'Mastermind', 'Master Thief']);
    },
    text: { welcome: 5225, promotion: 5235, bribesJudge: 550 },
    initiationQuest: 'O0A0AL00',
    promotionByRank: { 2: 5226, 4: 5227 },
    promotionReveal: { mapIds: { 6: 5228, 8: 5229 }, noteKey: 'readMapTG' },
  },
  DarkBrotherhood: {
    name: 'DarkBrotherhood',
    neverExpels: true,
    guildGroup: GUILD_GROUPS.DarkBrotherHood,
    factionId: GUILD_FACTION_IDS.DarkBrotherhood,
    skills: [SKILLS.Archery, SKILLS.Backstabbing, SKILLS.Climbing, SKILLS.CriticalStrike,
      SKILLS.Daedric, SKILLS.Destruction, SKILLS.ShortBlade, SKILLS.Stealth, SKILLS.Streetwise],
    get rankTitles() {
      return localizedTextList('darkBrotherhoodRanks', ['Apprentice', 'Journeyman', 'Operator', 'Slayer', 'Executioner',
        'Punisher', 'Terminator', 'Assassin', 'Dark Brother', 'Master Assassin']);
    },
    text: { welcome: 5292, promotion: 666, bribesJudge: 551 },
    initiationQuest: 'L0A01L00',
    nonMemberTitle: 'nonMember',
    femaleTitleRanks: [8],
    femaleRankTitles: localizedTable({ 8: ['darkSister', 'Dark Sister'] }),
    promotionByRank: { 1: 6611, 3: 6612, 5: 6613, 7: 6614 },
    promotionReveal: { always: true, noteKey: 'readMapDB' },
  },
});

export const daySinceZero = (date) =>
  (date.year * DAYS_PER_YEAR) + (date.dayOfYear ?? dayOfYear(date));

export function numHighLowSkills(entity, guild, rank) {
  let high = 0, low = 0;
  for (const skill of guild?.skills ?? []) {
    const v = permanentSkillValue(entity, skill);
    if (v >= RANK_REQ_SKILL_HIGH[rank]) high++;
    else if (v >= RANK_REQ_SKILL_LOW[rank]) low++;
  }
  return { high, low };
}

let _underworldRule = null;
export function setUnderworldRule(fn) { _underworldRule = typeof fn === 'function' ? fn : null; }
export const underworldRuleOf = (guild) => _underworldRule?.(guild?.name) ?? null;
let _onExpelled = null;
export function setGuildExpelledHook(fn) { _onExpelled = typeof fn === 'function' ? fn : null; }

export function calculateNewRank(entity, guild, store) {
  const newRank = baseCalculateNewRank(entity, guild, store);
  return guild?.neverExpels && !underworldRuleOf(guild) && newRank < 0 ? 0 : newRank;
}

// Walks the rank rows in order, stops at the first one the player fails, and returns the row before it, so failing
// row 0 gives -1 and expels.
function baseCalculateNewRank(entity, guild, store) {
  const rep = getReputation(store, guild.factionId);
  if (rep < 0) return -1;
  let r = 0;
  for (; r < RANK_REQ_REPUTATION.length; r++) {
    const { high, low } = numHighLowSkills(entity, guild, r);
    if (rep < RANK_REQ_REPUTATION[r] || high < 1 || low + high < 2) break;
  }
  return r - 1;
}

// Rank moves only after 28 days; it takes the memberships map because expulsion removes the membership.
export function updateRank(memberships, guild, entity, store, now, ctx = null) {
  const m = membershipOf(memberships, guild);
  if (!m) return null;
  const today = daySinceZero(now);
  // Online, a promotion does not wait the 28 days; demotion, probation, and expulsion keep the wait.
  const waited = !(today < m.lastRankChange + DAYS_BETWEEN_RANK_CHANGES);
  if (!waited && !ctx?.promoteWhenEarned) return null;

  // Online, ranks 8 and 9 are seats: a review never promotes past the ceiling or demotes a rank above it.
  const newRank = reviewedRank(m, guild, entity, store, ctx);
  if (!waited && !(newRank > m.rank)) return null;
  // A member below zero goes on probation for another 28 days instead of being expelled. Expulsion needs a review
  // that finds them on probation and below -10, and a review that earns rank 0 or higher ends it.
  // What the Roll still owes counts against expulsion only: it renews the probation and never ends it or buys a
  // rank.
  const owed = Math.max(0, Number(ctx?.owed) || 0);
  if (newRank < 0 && (!m.probation || getReputation(store, guild.factionId) + owed >= GUILD_EXPEL_BELOW)) {
    m.probation = true;
    m.lastRankChange = today;
    return { outcome: 'probation', rank: m.rank, textId: null, lines: PROBATION_LINES };
  }
  if (newRank >= 0) m.probation = false;
  if (newRank === m.rank) return null;

  const outcome = newRank > m.rank ? 'promotion'
    : newRank < 0 ? 'expulsion'
      : 'demotion';
  m.rank = newRank;
  m.lastRankChange = today;
  if (outcome === 'expulsion') {
    leaveGuild(memberships, guild);
    _onExpelled?.(guild, entity, ctx);
  }
  const rule = outcome === 'expulsion' ? underworldRuleOf(guild) : null;
  return { outcome, rank: newRank, textId: textIdFor(guild, outcome, newRank, ctx), lines: rule?.expulsion ?? null };
}

export function reviewedRank(m, guild, entity, store, ctx = null) {
  const ruled = calculateNewRank(entity, guild, store);
  const ceiling = ctx?.rankCeiling;
  return Number.isInteger(ceiling) && ruled > ceiling ? Math.max(ceiling, Math.min(ruled, m.rank)) : ruled;
}

export function reviewDaysLeft(m, now) {
  const due = Number(m?.lastRankChange) + DAYS_BETWEEN_RANK_CHANGES - daySinceZero(now);
  return Number.isFinite(due) ? Math.max(0, due) : 0;
}

export function rankNeeds(memberships, guild, entity, store, ctx = null) {
  const m = membershipOf(memberships, guild);
  if (!isMember(m) || !store) return null;
  const top = Number.isInteger(ctx?.rankCeiling) ? ctx.rankCeiling : RANK_REQ_REPUTATION.length - 1;
  const rank = m.rank + 1;
  if (rank >= RANK_REQ_REPUTATION.length) return null;
  if (rank > top) {
    return m.rank === top
      ? { rank, seat: true, reputation: getReputation(store, guild.factionId), reputationNeed: RANK_REQ_REPUTATION[rank] }
      : null;
  }
  let best = null;
  for (const skill of guild?.skills ?? []) {
    const value = permanentSkillValue(entity, skill);
    if (!best || value > best.value) best = { skill, value };
  }
  return {
    rank,
    reputation: getReputation(store, guild.factionId), reputationNeed: RANK_REQ_REPUTATION[rank],
    skillHigh: RANK_REQ_SKILL_HIGH[rank], skillLow: RANK_REQ_SKILL_LOW[rank],
    ...numHighLowSkills(entity, guild, rank), best,
  };
}

export function promotionTextId(guild, rank, ctx = null) {
  const pr = guild.promotionReveal;
  if (pr?.always) ctx?.revealLocation?.(pr.noteKey);
  if (pr?.mapIds?.[rank] != null) {
    return ctx?.revealLocation?.(pr.noteKey) ? pr.mapIds[rank] : guild.text.promotion;
  }
  if (guild.promotionForRank) {
    const id = guild.promotionForRank(rank, ctx);
    if (id != null) return id;
  }
  return guild.promotionByRank?.[rank] ?? guild.text.promotion;
}

const textIdFor = (guild, outcome, rank, ctx = null) => (
  outcome === 'promotion' ? promotionTextId(guild, rank, ctx)
    : outcome === 'demotion' ? DEMOTION_TEXT_ID
      : EXPULSION_TEXT_ID
);

export const isMember = (membership) => (membership?.rank ?? -1) >= 0;

// A non-member reads the player's name, except for the Temple, the knightly orders, and the Dark Brotherhood, which
// return the "nonMember" text. femaleTitleRanks lists the ranks that swap by gender.
export function getTitle(membership, entity, guild = null) {
  if (!isMember(membership)) {
    return guild?.nonMemberTitle === 'nonMember' ? localizedText('nonMember', NON_MEMBER_TITLE) : (entity?.name ?? '');
  }
  const rank = membership.rank;
  if (entity?.gender === 'female' && guild?.femaleTitleRanks?.includes(rank)) {
    const t = guild.femaleRankTitles?.[rank];
    if (t) return t;
  }
  return guild?.rankTitles?.[rank] ?? entity?.name ?? '';
}

export function questRankFor(guild, rank, playerLevel) {
  return guild?.questReqByLevel && playerLevel > rank ? playerLevel : rank;
}

const GUILD_FACTION_BY_GROUP = new Map(Object.values(GUILDS).map((g) => [g.guildGroup, g.factionId]));
export function guildFactionIdOfGroup(guildGroup) {
  if (guildGroup === GUILD_GROUPS.HolyOrder || guildGroup === GUILD_GROUPS.KnightlyOrder) return 0;
  return GUILD_FACTION_BY_GROUP.get(guildGroup) ?? 0;
}

export function guildOfFaction(factionId, resolveVariant = null, factionDict = null) {
  for (const g of Object.values(GUILDS)) if (g.factionId === factionId) return g;

  if (factionDict) {
    const group = guildGroupOfFaction(factionDict, factionId);
    if (group !== GUILD_GROUPS.None) {
      for (const g of Object.values(GUILDS)) if (g.guildGroup === group) return g;
    }
  }
  return resolveVariant ? resolveVariant(factionId) : null;
}

// Daggerfall Unity's hardcoded 510 exception: merchants carry the Fighters Guild group, so shops would read as
// halls.
export const MERCHANTS_FACTION_ID = 510;
export function guildGroupOfFaction(factionDict, factionId) {
  if (factionId === MERCHANTS_FACTION_ID) return GUILD_GROUPS.None;
  const f = factionDict?.get(factionId);
  if (!f) return GUILD_GROUPS.None;
  if (f.type === FACTION_TYPES.God && f.ggroup === GUILD_GROUPS.None && f.children?.length) {
    const first = factionDict.get(f.children[0]);
    if (first) return first.ggroup;
  }
  return f.ggroup;
}

export const newMembershipStore = () => ({ mortal: {}, vampire: {} });
export function membershipsFor(store, hasVampirism = false) {
  if (!store) return {};
  if (!Object.hasOwn(store, 'mortal') || !Object.hasOwn(store, 'vampire')) return store;
  return hasVampirism ? store.vampire : store.mortal;
}
export function activeMemberships(entity) {
  if (!entity) return {};
  const cur = entity.guildMemberships;
  if (!cur) entity.guildMemberships = newMembershipStore();
  else if (!isMembershipStore(cur)) entity.guildMemberships = { mortal: cur, vampire: {} };
  const vamp = !!(entity.racialOverride && !entity.racialOverride.ended
    && entity.racialOverride.racial === 'vampirism');
  carryInvitationOnly(entity.guildMemberships, vamp);
  return membershipsFor(entity.guildMemberships, vamp);
}
// The Thieves Guild and Dark Brotherhood follow the player across the vampirism swap, because neither can be joined
// by asking. Where the active book lacks one and the other holds it, the record moves.
export function carryInvitationOnly(store, vampire) {
  if (!isMembershipStore(store) || !store.mortal || !store.vampire) return;
  const from = vampire ? store.mortal : store.vampire;
  const to = vampire ? store.vampire : store.mortal;
  for (const name of INVITATION_ONLY) {
    const key = membershipKey(GUILDS[name]);
    if (Object.hasOwn(to, key) || !Object.hasOwn(from, key)) continue;
    to[key] = from[key];
    delete from[key];
  }
}
export const isMembershipStore = (v) => !!v && Object.hasOwn(v, 'mortal') && Object.hasOwn(v, 'vampire');
export function clearMembershipData(store) {
  if (!store) return;
  if (Object.hasOwn(store, 'mortal') && Object.hasOwn(store, 'vampire')) {
    store.mortal = {};
    store.vampire = {};
    return;
  }
  for (const k of Object.keys(store)) delete store[k];
}

export const membershipKey = (guild) => guild.guildGroup;

export function joinGuild(memberships, guild, now, store = null) {
  const m = { guild: guild.name, rank: 0, lastRankChange: daySinceZero(now) };
  memberships[membershipKey(guild)] = m;
  const floor = underworldRuleOf(guild)?.joinReputationFloor;
  if (store && floor != null && getReputation(store, guild.factionId) < floor) setReputation(store, guild.factionId, floor);
  return m;
}

export function alterReward(guildGroup, rank, reward) {
  if (guildGroup === GUILD_GROUPS.FightersGuild) {
    return (Math.trunc(((10 + rank) << 8) / 10) * reward) >> 8;
  }
  return reward;
}

export function leaveGuild(memberships, guild) {
  const k = membershipKey(guild);
  if (!memberships[k]) return false;
  delete memberships[k];
  return true;
}

export const hasJoinedGroup = (memberships, guildGroup) => Object.hasOwn(memberships ?? {}, guildGroup);

export const joinedGuildOfGroup = (memberships, guildGroup) => (memberships ?? {})[guildGroup] ?? null;

export function membershipOf(memberships, guild) {
  const m = joinedGuildOfGroup(memberships, membershipKey(guild));
  return m && m.guild === guild.name ? m : null;
}
export const hasJoined = (memberships, guild) => membershipOf(memberships, guild) !== null;

export function isEligibleToJoin(entity, guild, store) {
  const rep = getReputation(store, guild.factionId);
  const { high, low } = numHighLowSkills(entity, guild, 0);
  return rep >= RANK_REQ_REPUTATION[0] && high > 0 && low + high > 1;
}

export const INVITATION_ONLY = Object.freeze(['ThievesGuild', 'DarkBrotherhood']);
export const isJoinableByApplication = (guild) => !INVITATION_ONLY.includes(guild.name);

// The only door into the Thieves Guild and Dark Brotherhood: it requires quest success and joins at rank 0.
export function guildInitiationQuestEnded(memberships, questName, questSuccess, now, store = null) {
  if (!questSuccess) return [];
  const joined = [];
  for (const guild of [GUILDS.ThievesGuild, GUILDS.DarkBrotherhood]) {
    if (questName !== guild.initiationQuest) continue;
    joinGuild(memberships, guild, now, store);
    joined.push(guild);
  }
  return joined;
}

export function joinDecision(entity, guild, store, memberships = null) {
  // A member never sees a join dialogue: the group slot already holds their guild, and joinGuild assigns into the
  // slot, so offering it would reset their rank. Callers driving a real join must pass `memberships`.
  if (memberships && joinedGuildOfGroup(memberships, membershipKey(guild))) return null;
  if (!isJoinableByApplication(guild)) return null;
  const rep = getReputation(store, guild.factionId);
  if (isEligibleToJoin(entity, guild, store)) {
    return { eligible: true, textId: guild.text.eligible };
  }
  return {
    eligible: false,
    reason: rep < 0 ? 'reputation' : 'skill',
    textId: rep < 0 ? guild.text.ineligibleBadRep : guild.text.ineligibleLowSkill,
  };
}
