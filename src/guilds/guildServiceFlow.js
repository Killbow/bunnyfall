// The law half of the guild service popup, ported from Daggerfall Unity; the window is ui/guildServiceWindow.js.
import { GUILD_GROUPS, SOCIAL_GROUPS, FACTION_TYPES } from '../formats/factionFile.js';
import { hasGuildService, npcServiceKind, canAccessService } from './guildServices.js';
import { isMember, joinedGuildOfGroup, updateRank, rankNeeds, getTitle, membershipOf, reviewDaysLeft, reviewedRank, numHighLowSkills, underworldRuleOf,
  isJoinableByApplication, membershipKey,
  GUILD_EXPEL_BELOW, DAYS_BETWEEN_RANK_CHANGES, RANK_REQ_REPUTATION, RANK_REQ_SKILL_HIGH, RANK_REQ_SKILL_LOW } from './guilds.js';
import { QUEST_SUCCESS_REP } from '../systems/quest/questRepute.js';
import { RECOVERY_INTERVAL_MINUTES } from '../justice/court.js';
import { MINUTES_PER_DAY } from '../world/gameDate.js';
import { getReputation } from './factionRep.js';
import { standingOwedOf } from '../justice/standingOwed.js';
import { SKILL_NAMES } from '../characters/skills.js';
import { isDivine } from './guildVariants.js';
import { localizedText, localizedTable, t } from '../ui/textManager.js';
import { SEAT_RANK, SEAT_MERIT_WEEKS, SEAT_TENURE_S, SEAT_ACCOUNT_AGE_S, ROLL_GAIN_DAY_MAX, HALL_WRIT_REP } from '../net/npcChapterLaw.js';

export const NO_POTION_INGREDIENTS = 34;
export const SORCEROR_MAGICKA_RECHARGE = 465;
export const TEMPLE_RESET_STATS = 403;
export const INSUFFICIENT_RANK_ID = 3100;
export const YOU_ARE_HEALED_ID = 350;
export const SPYMASTER_GREETING_ID = 402;
export const SERVICE_MEMBERS_ONLY = 'My services are reserved for members only.';

export const SERVICE_LABEL = localizedTable({
  Training: ['serviceTraining', 'Training'],
  Quests: ['serviceQuests', 'Get Quest'],
  Repair: ['serviceRepairs', 'Repairs'],
  Identify: ['serviceIdentify', 'Identify'],
  Donate: ['serviceDonate', 'Make Donation'],
  CureDisease: ['serviceCure', 'Cure Disease'],
  BuyPotions: ['serviceBuyPotions', 'Buy Potions'],
  MakePotions: ['serviceMakePotions', 'Make Potions'],
  BuySpells: ['serviceBuySpells', 'Buy Spells'],
  BuySpellsMages: ['serviceBuySpells', 'Buy Spells'],
  MakeSpells: ['serviceMakeSpells', 'Make Spells'],
  BuyMagicItems: ['serviceBuyMagicItems', 'Buy Magic Items'],
  MakeMagicItems: ['serviceMakeMagicItems', 'Make Magic Items'],
  SellMagicItems: ['serviceSellMagicItems', 'Sell Magic Items'],
  Teleport: ['serviceTeleport', 'Teleportation'],
  DaedraSummoning: ['serviceDaedraSummon', 'Daedra Summoning'],
  Spymaster: ['serviceSpymaster', 'Spymaster'],
  BuySoulgems: ['serviceBuySoulgems', 'Buy Soulgems'],
  ReceiveArmor: ['serviceReceiveArmor', 'Receive Armor'],
  ReceiveHouse: ['serviceReceiveHouse', 'Receive House'],
});
export const serviceLabel = (service) => SERVICE_LABEL[service] ?? '?';

export const TG_SPYMASTER_FACTION_ID = 806;

// Routing order: guild service, merchant social group, witches coven, then talk. A holy-order NPC in a non-divine
// building, and the Thieves Guild spymaster in a building with no faction, fall back to talk.
export function staticNpcRoute({
  npcFactionId, npcFaction, buildingFaction = null, buildingType = -1,
  insideBuilding = true, isShop = () => false, isRepairShop = () => false,
  isBank = () => false, isTavern = () => false, hasCustomMerchantService = () => false,
} = {}) {
  if (!npcFaction) return { kind: 'talk', spymaster: false };
  const buildingGroup = (insideBuilding && buildingFaction)
    ? buildingFaction.ggroup : GUILD_GROUPS.None;
  const buildingFactionId = (insideBuilding && buildingFaction) ? buildingFaction.id : 0;

  if (hasGuildService(npcFactionId)) {
    let guildGroup = buildingGroup;
    if (guildGroup === GUILD_GROUPS.None) {
      guildGroup = npcFaction.ggroup;
      if ((guildGroup === GUILD_GROUPS.HolyOrder && !isDivine(buildingFactionId))
        || (npcFactionId === TG_SPYMASTER_FACTION_ID && buildingFactionId === 0)) {
        return { kind: 'talk', spymaster: npcFactionId === TG_SPYMASTER_FACTION_ID };
      }
    }
    return { kind: 'guildService', guildGroup, buildingFactionId };
  }
  if (npcFaction.sgroup === SOCIAL_GROUPS.Merchants) {
    if (hasCustomMerchantService(npcFactionId)) return { kind: 'merchant', service: 'sell' };
    if (isShop(buildingType)) {
      return { kind: 'merchant', service: isRepairShop(buildingType) ? 'repair' : 'sell' };
    }
    if (isBank(buildingType)) return { kind: 'merchant', service: 'banking' };
    if (isTavern(buildingType)) return { kind: 'merchant', service: 'tavern' };
    return { kind: 'talk', spymaster: false };
  }
  if (npcFaction.type === FACTION_TYPES.WitchesCoven) return { kind: 'witchesCoven' };
  return { kind: 'talk', spymaster: false };
}

// Decides whether the join button shows. The Dark Brotherhood and general populace groups never show it, and the
// check reads the group's membership, so a member of another temple hides it, as in Daggerfall Unity.
export function showsJoinButton(memberships, guildGroup) {
  if (guildGroup === GUILD_GROUPS.DarkBrotherHood || guildGroup === GUILD_GROUPS.GeneralPopulace) return false;
  return !isMember(joinedGuildOfGroup(memberships, guildGroup));
}

// A member of too low a rank gets the insufficient-rank text; a non-member gets the members-only string.
export function serviceAccess(guild, membership, service, ctx = null) {
  if (canAccessService(guild, membership, service)) return { allowed: true };
  if (!isMember(membership)) return { allowed: false, text: localizedText('serviceMembersOnly', SERVICE_MEMBERS_ONLY) };
  const ceiling = ctx?.rankCeiling;
  if (Number.isInteger(ceiling) && !canAccessService(guild, { ...membership, rank: ceiling }, service)) {
    for (let rank = ceiling + 1; rank <= SEAT_RANK.master; rank++) {
      if (canAccessService(guild, { ...membership, rank }, service)) {
        return { allowed: false, text: t('guild.seatService', 'Rank {rank} offers this. Online, ranks {officer} and {master} are chapter chairs won by Merit, and a chair\'s services are at its own chapter\'s halls, for a member at rank {cap}. A notice board explains chapters.', { rank, officer: SEAT_RANK.officer, master: SEAT_RANK.master, cap: ceiling }) };
      }
    }
  }
  return { allowed: false, textId: INSUFFICIENT_RANK_ID };
}

export function hasDamagedAttributes(entity) {
  for (const a of entity?.activeEffects ?? []) {
    if (a.kind === 'drainAttribute' || a.kind === 'transferAttribute') {
      if ((a.magnitude ?? 0) > 0) return true;
      continue;
    }
    if (a.kind === 'disease' || a.kind === 'poison') {
      for (const v of Object.values(a.statMods ?? {})) if (v < 0) return true;
    }
  }
  return false;
}

// A cured drain or transfer ends, as a healed-out one does, so no spell lingers as a debuff that does nothing.
export function cureAllAttributes(entity) {
  let n = 0;
  for (const a of entity?.activeEffects ?? []) {
    if (a.kind === 'drainAttribute' || a.kind === 'transferAttribute') {
      if ((a.magnitude ?? 0) > 0) { a.magnitude = 0; n++; }
      a.ended = true;
      continue;
    }
    if (a.kind === 'disease' || a.kind === 'poison') {
      for (const [k, v] of Object.entries(a.statMods ?? {})) if (v < 0) { a.statMods[k] = 0; n++; }
    }
  }
  return n;
}

// The rank move, heal, and recharge happen before the boxes show, as in Daggerfall Unity.
export function onPushEffects(entity, guild, memberships, store, now, {
  freeHealing = false, freeMagickaRecharge = false, revealLocation = null,
  ownsHouse = null, rankCeiling = null, promoteWhenEarned = false,
} = {}) {
  const steps = [];
  const moved = updateRank(memberships, guild, entity, store, now, { revealLocation, ownsHouse, rankCeiling, promoteWhenEarned, owed: standingOwedOf(guild.factionId) });
  if (moved) {
    const rows = moved.lines ? moved.lines.map((t) => ({ text: t.replaceAll('%pcn', entity?.name ?? ''), center: true })) : undefined;
    steps.push({ textId: moved.textId, ...(rows ? { rows } : {}), clickAnywhere: true, rankChange: moved });
  }
  if (freeHealing) {
    if ((entity.health ?? 0) < (entity.maxHealth ?? 0)) {
      entity.health = entity.maxHealth;
      steps.push({ textId: YOU_ARE_HEALED_ID, clickAnywhere: true });
    }
    if (hasDamagedAttributes(entity)) {
      steps.push({ textId: TEMPLE_RESET_STATS, buttons: 'YesNo', onYes: () => cureAllAttributes(entity) });
    }
  }
  if (freeMagickaRecharge && (entity.magicka ?? 0) < (entity.maxMagicka ?? 0)) {
    steps.push({ textId: SORCEROR_MAGICKA_RECHARGE, clickAnywhere: true });
    // Daggerfall Unity refills magicka after showing the box.
    entity.magicka = entity.maxMagicka;
  }
  return steps;
}

const daysOf = (days) => (Number.isSafeInteger(days) && days > 0 ? days : 0);

export function probationWords(days, kind = 'expel', online = false) {
  if (kind === 'ends') return t('guild.probation.ends', 'On probation: it ends at your next review, at the guild\'s hall.');
  if (kind === 'skills') {
    return t('guild.probation.skills', 'On probation: your guild skills are below a member’s. Your review is {days, plural, =0 {at your next visit to the guild\'s hall} one {at the guild\'s hall in # day or later} other {at the guild\'s hall in # days or later}}. If your standing is below {expel}, you’re expelled. Probation only ends once one skill reaches {high}, a second reaches {low}, and your standing is 0 or more.',
      { days: daysOf(days), high: RANK_REQ_SKILL_HIGH[0], low: RANK_REQ_SKILL_LOW[0], expel: GUILD_EXPEL_BELOW });
  }
  return daysOf(days) > 0
    ? t('guild.probation.in', 'On probation. Your review is at the guild’s hall in {days, plural, one {# day} other {# days}} or later{online, select, yes {, or sooner if you earn the next rank} other {}}. If your standing is below {expel} then, you’re expelled; below 0, probation lasts {renew} more days; at 0 or more, it ends.', { days, online: online ? 'yes' : 'no', expel: GUILD_EXPEL_BELOW, renew: DAYS_BETWEEN_RANK_CHANGES })
    : t('guild.probation.due', 'On probation. Your review is at your next visit to the guild’s hall. If your standing is below {expel} then, you’re expelled; below 0, probation lasts {renew} more days; at 0 or more, it ends.', { expel: GUILD_EXPEL_BELOW, renew: DAYS_BETWEEN_RANK_CHANGES });
}

export function reviewWarnings(entity, guild, book, store, ctx = null) {
  const m = membershipOf(book, guild);
  if (!isMember(m) || !store) return [];
  const out = [];
  const ruled = reviewedRank(m, guild, entity, store, ctx);
  const days = ctx?.now ? reviewDaysLeft(m, ctx.now) : 0;
  const { high, low } = numHighLowSkills(entity, guild, 0);
  const skillsShort = high < 1 || high + low < 2;
  if (m.probation) {
    const kind = guild.neverExpels && !underworldRuleOf(guild) ? 'ends' : skillsShort ? 'skills' : 'expel';
    out.push(probationWords(days, kind, !!ctx?.online));
  } else if (ruled < 0) {
    out.push(getReputation(store, guild.factionId) < 0
      ? t('guild.probation.comingRep', 'Your review {days, plural, =0 {at your next visit to the guild\'s hall} one {at the guild\'s hall in # day or later} other {at the guild\'s hall in # days or later}} puts you on probation: your standing is below 0.', { days: daysOf(days) })
      : t('guild.probation.comingSkills', 'Your review {days, plural, =0 {at your next visit to the guild\'s hall} one {at the guild\'s hall in # day or later} other {at the guild\'s hall in # days or later}} puts you on probation: your guild skills are below a member’s.', { days: daysOf(days) }));
  }
  if (ruled >= 0 && ruled < m.rank) {
    const title = getTitle({ rank: ruled }, entity, guild);
    const need = RANK_REQ_REPUTATION[m.rank];
    out.push(getReputation(store, guild.factionId) < need
      ? t('guild.rankNeeds.fallsRep', 'Your review {days, plural, =0 {at your next visit to the guild\'s hall} one {at the guild\'s hall in # day or later} other {at the guild\'s hall in # days or later}} lowers you to {title}: {current} needs reputation {need}.', { days: daysOf(days), title, current: getTitle({ rank: m.rank }, entity, guild), need })
      : t('guild.rankNeeds.falls', 'Your review {days, plural, =0 {at your next visit to the guild\'s hall} one {at the guild\'s hall in # day or later} other {at the guild\'s hall in # days or later}} lowers you to {title}.', { days: daysOf(days), title }));
  }
  return out;
}

const reputationLine = (n, owed) => (owed > 0
  ? t('guild.rankNeeds.reputationOwed', 'Reputation {have} of {need} ({owed} more already earned, arriving at most {max} a real day)', { have: n.reputation, need: n.reputationNeed, owed, max: ROLL_GAIN_DAY_MAX })
  : t('guild.rankNeeds.reputation', 'Reputation {have} of {need}', { have: n.reputation, need: n.reputationNeed }));

export function rankNeedsLines(entity, guild, memberships, store, ctx = null) {
  const warnings = reviewWarnings(entity, guild, ctx?.book ?? memberships, store, ctx && { ...ctx, online: !!ctx.pace });
  const n = rankNeeds(memberships, guild, entity, store, ctx);
  if (!n) return warnings.length ? warnings : null;
  const owed = standingOwedOf(guild.factionId);
  const next = t('guild.rankNeeds.next', 'Next rank: {title}', { title: getTitle({ rank: n.rank }, entity, guild) });
  if (n.seat) {
    return [
      ...warnings,
      next,
      t('guild.rankNeeds.seat', "Ranks {officer} and {master} are each chapter's council and Master, won only by Merit",
        { officer: SEAT_RANK.officer, master: SEAT_RANK.master }),
      ...(n.reputation < n.reputationNeed ? [reputationLine(n, owed)] : []),
      t('guild.rankNeeds.seatMerit', 'At each Sunday\'s Turning, the chairs go to the members with the most Merit over the last {weeks} weeks. A member needs {days} real days in the guild and an account {age} real days old',
        { weeks: SEAT_MERIT_WEEKS, days: SEAT_TENURE_S / 86_400, age: SEAT_ACCOUNT_AGE_S / 86_400 }),
    ];
  }
  const lines = [];
  if (n.reputation < n.reputationNeed) lines.push(reputationLine(n, owed));
  if (n.high < 1) {
    lines.push(n.best
      ? t('guild.rankNeeds.highBest', 'A guild skill at {bar} (your best, {skill}, is {value})', { bar: n.skillHigh, skill: SKILL_NAMES[n.best.skill], value: n.best.value })
      : t('guild.rankNeeds.high', 'A guild skill at {bar}', { bar: n.skillHigh }));
  }
  if (n.high + n.low < 2) lines.push(t('guild.rankNeeds.second', 'A second guild skill at {bar}', { bar: n.skillLow }));
  if (n.high < 1 || n.high + n.low < 2) lines.push(t('guild.rankNeeds.skills', 'Guild skills: {skills}', { skills: guild.skills.map((s) => SKILL_NAMES[s]).join(', ') }));
  const wait = n.rank > (ctx?.pace?.ceiling ?? Infinity) ? ctx.pace.wait(n.rank) : null;
  if (wait > 0) lines.push(t('guild.rankNeeds.paced', '{days, plural, =1 {Earliest promotion: tomorrow} other {Earliest promotion: in # days}}', { days: wait }));
  if (!lines.length) return warnings.length ? warnings : null;
  return [...warnings, next, ...lines];
}

function wayBackOf(guild, memberships, store) {
  if (!guild || !store || !isJoinableByApplication(guild) || isMember(joinedGuildOfGroup(memberships, membershipKey(guild)))) return null;
  const rep = getReputation(store, guild.factionId), need = RANK_REQ_REPUTATION[0];
  if (rep >= need) return null;
  const owed = standingOwedOf(guild.factionId);
  return { rep, need, owed, quests: Math.ceil(Math.max(0, need - rep - owed) / QUEST_SUCCESS_REP) };
}

const questsLine = (w) => t('guild.wayBack.quests', 'As a stranger you can still ask its quest-giver for work. Each quest you finish raises your standing by {per}{n, plural, =0 {} one { (# more quest reaches {need})} other { (# more quests reach {need})}}.',
  { per: QUEST_SUCCESS_REP, n: w.quests, need: w.need });
export function wayBackQuestLine(guild, memberships, store) {
  const w = wayBackOf(guild, memberships, store);
  return w ? questsLine(w) : null;
}

export function wayBackLines(guild, entity, memberships, store, ctx = null) {
  const w = wayBackOf(guild, memberships, store);
  if (!w) return null;
  const { high, low } = numHighLowSkills(entity, guild, 0);
  return [
    t('guild.wayBack.standing', 'Your standing here is {rep}. Members need {need} or more.', { rep: w.rep, need: w.need }),
    ...(high < 1 || high + low < 2 ? [t('guild.wayBack.skills', 'It also requires one of its guild skills at {high} and a second at {low}: {skills}.',
      { high: RANK_REQ_SKILL_HIGH[0], low: RANK_REQ_SKILL_LOW[0], skills: guild.skills.map((s) => SKILL_NAMES[s]).join(', ') })] : []),
    questsLine(w),
    ...(ctx?.shut ? [t('guild.wayBack.shut', 'This hall is shut this Season. The guild\'s halls in other regions still give work.')] : []),
    t('guild.wayBack.drift', 'Below 0 your standing also recovers a point {days, plural, one {every day} other {every # days}} of your own time. Rests and journeys count{online, select, yes {, and so does time logged off} other {}}.',
      { days: RECOVERY_INTERVAL_MINUTES / MINUTES_PER_DAY, online: ctx?.online ? 'yes' : 'no' }),
    ...(ctx?.paced ? [t('guild.wayBack.paced', 'Online, quests and recovery raise it by at most {max} per real day (days start at midnight UTC){owed, plural, =0 {} other {, with # more standing to come}}. On top of that, a guild chapter writ from a notice board adds {writ}.',
      { max: ROLL_GAIN_DAY_MAX, owed: w.owed, writ: HALL_WRIT_REP })] : []),
  ];
}

export const SERVICE_DESTINATION = Object.freeze({
  Training: 'guildServiceTraining',
  Donate: 'guildServiceDonation',
  CureDisease: 'guildServiceCureDisease',
  Quests: 'questOffer',
  Identify: 'guildServiceIdentify',
  Repair: 'guildServiceRepair',
  BuyPotions: 'guildServiceBuyPotions',
  MakePotions: 'guildServicePotionMaker',
  // Both arms are one destination: Daggerfall Unity's switch falls from one case into the other, so BuySpells and
  // BuySpellsMages push the same window and only who may ask differs.
  BuySpells: 'guildServiceSpellbook',
  BuySpellsMages: 'guildServiceSpellbook',
  MakeSpells: 'guildServiceSpellMaker',
  BuyMagicItems: 'guildServiceBuyMagicItems',
  MakeMagicItems: 'guildServiceItemMaker',
  SellMagicItems: 'guildServiceSellMagicItems',
  BuySoulgems: 'guildServiceBuySoulgems',
  Teleport: 'guildServiceTeleport',
  DaedraSummoning: 'guildServiceDaedraSummoning',
  Spymaster: 'guildServiceSpymaster',
  ReceiveArmor: 'guildServiceReceiveArmor',
  ReceiveHouse: 'guildServiceReceiveHouse',
});
export const serviceDestination = (service) => SERVICE_DESTINATION[service] ?? null;

// An answer is a box only when its rows are a list. The spell maker gets the TEXT.RSC reader as rows,
// and the maker arms hand their window back.
export const isServiceBox = (answer) => Array.isArray(answer?.rows);

// A second switch over the same enum that does not track the label table: Quests maps to GuildsGetQuest and
// CureDisease to GuildsCure, and the default has no accelerator.
export const SERVICE_SHORTCUT = Object.freeze({
  Training: 'GuildsTraining',
  Quests: 'GuildsGetQuest',
  Repair: 'GuildsRepair',
  Identify: 'GuildsIdentify',
  Donate: 'GuildsDonate',
  CureDisease: 'GuildsCure',
  BuyPotions: 'GuildsBuyPotions',
  MakePotions: 'GuildsMakePotions',
  BuySpells: 'GuildsBuySpells',
  BuySpellsMages: 'GuildsBuySpells',
  MakeSpells: 'GuildsMakeSpells',
  BuyMagicItems: 'GuildsBuyMagicItems',
  MakeMagicItems: 'GuildsMakeMagicItems',
  SellMagicItems: 'GuildsSellMagicItems',
  Teleport: 'GuildsTeleport',
  DaedraSummoning: 'GuildsDaedraSummon',
  Spymaster: 'GuildsSpymaster',
  BuySoulgems: 'GuildsBuySoulgems',
  ReceiveArmor: 'GuildsReceiveArmor',
  ReceiveHouse: 'GuildsReceiveHouse',
});
export const serviceShortcutButton = (service) => SERVICE_SHORTCUT[service] ?? null;

export { hasGuildService, npcServiceKind };
