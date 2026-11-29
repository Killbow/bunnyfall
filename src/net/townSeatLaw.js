// @ts-check
import { ONLINE_EPOCH_MS } from './wire.js';
import { KINGDOMS, MARCHES, kingdomOf, isMarch, isFreeLand } from './kingdomLaw.js';
import { TIDE_EFFECTS } from './tideLaw.js';
import { HERALDRY_COLOURS } from './heraldryLaw.js';
import { marksText } from './marksLaw.js';
import { fortWork, revoltDue, REVOLT, marketHallTitheCap } from './fortLaw.js';

const heraldryHex = (key) => HERALDRY_COLOURS.find((c) => c.key === key)?.hex ?? null;
const amountOf = (x) => { const n = Number(x); return Number.isFinite(n) && n > 0 ? n : 0; };

export const SEAT_TIERS = Object.freeze(['palace', 'crown']);
export const CROWN_SEAT_REGIONS = Object.freeze({ 17: 'daggerfall', 23: 'wayrest', 20: 'sentinel' });

export const SEAT_WITNESS_UNMATCHED_MAX = 3;
export const SEAT_WITNESSES_AUDIT = 3;
export const SEAT_WITNESS_IGNORED_S = 7 * 86400;
export const SEAT_WITNESS_REPORTS_HOUR = 24;
export const SEAT_REPORT_EVERY_S = 86400;

export const SEATS_SWITCH = Object.freeze(['off', 'dev', 'on']);
export const seatsSwitchOf = (v) => (SEATS_SWITCH.includes(v) ? v : 'off');

export const seatKeyOk = (k) => Number.isSafeInteger(k) && k >= 0 && k <= 0xffffffff;
export const seatRegionOk = (r) => Number.isSafeInteger(r) && r >= 0 && r <= 61;
const pixelOk = (p) => Array.isArray(p) && p.length === 2 && Number.isSafeInteger(p[0]) && Number.isSafeInteger(p[1])
  && p[0] >= 0 && p[0] < 1000 && p[1] >= 0 && p[1] < 500;
const nameOk = (n) => typeof n === 'string' && n.length >= 1 && n.length <= 48 && /^[\x20-\x7e]+$/.test(n) && n.trim() === n;

// The report is canonical, with keys in the order key, name, region, tier, pixel, so witnesses send the same bytes.
/** @param {any} raw */
export function seatReportOf(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { key, name, region, tier, pixel } = raw;
  if (!seatKeyOk(key) || !nameOk(name) || !seatRegionOk(region) || !SEAT_TIERS.includes(tier) || !pixelOk(pixel)) return null;
  if (tier === 'crown' && (!Object.prototype.hasOwnProperty.call(CROWN_SEAT_REGIONS, region) || name !== KINGDOMS[CROWN_SEAT_REGIONS[region]]?.name)) return null;
  return { key, name, region, tier, pixel: [pixel[0], pixel[1]] };
}
// Three witnesses must agree on these bytes exactly.
export const seatReportText = (seat) => JSON.stringify([seat.key, seat.name, seat.region, seat.tier, seat.pixel[0], seat.pixel[1]]);

export function parseSeatReport(text) {
  let a;
  try { a = JSON.parse(text); } catch { return null; }
  if (!Array.isArray(a) || a.length !== 6) return null;
  const seat = seatReportOf({ key: a[0], name: a[1], region: a[2], tier: a[3], pixel: [a[4], a[5]] });
  return seat && seatReportText(seat) === text ? { seat } : null;
}

/**
 * @param {{ key: string, account: string, report: string, at: number }[]} rows
 * @param {Map<string, string>} confirmed
 * @param {number} nowS
 */
export function seatIgnoredAccounts(rows, confirmed, nowS) {
  const givers = new Map();
  for (const r of rows ?? []) {
    const k = `${r.key}\n${r.report}`;
    const set = givers.get(k) ?? new Set();
    set.add(r.account);
    givers.set(k, set);
  }
  const unmatched = new Map();
  for (const r of rows ?? []) {
    const c = confirmed.get(r.key);
    if (c == null || r.report === c || r.at > nowS) continue;
    if ((givers.get(`${r.key}\n${r.report}`)?.size ?? 0) > 1) continue;
    const ts = unmatched.get(r.account) ?? [];
    ts.push(r.at);
    unmatched.set(r.account, ts);
  }
  // Ignored for a week from the third unmatched answer inside a week, not from the first.
  const n = SEAT_WITNESS_UNMATCHED_MAX;
  const out = new Set();
  for (const [a, ts] of unmatched) {
    ts.sort((x, y) => x - y);
    for (let i = n - 1; i < ts.length; i++) {
      if (ts[i] - ts[i - n + 1] <= SEAT_WITNESS_IGNORED_S && nowS < ts[i] + SEAT_WITNESS_IGNORED_S) { out.add(a); break; }
    }
  }
  return out;
}

export const kingdomName = (id) => KINGDOMS[id]?.name ?? null;

export function charterName(seat) {
  if (seat?.tier === 'crown') return `the Crown Charter of ${kingdomName(CROWN_SEAT_REGIONS[seat.region]) ?? seat.name}`;
  return `the Charter of ${seat?.name ?? 'the town'}`;
}
export const guildWords = (g) => `${/^the /i.test(g.name) ? `the ${g.name.slice(4)}` : g.name} <${g.tag}>`;
const GuildWords = (g) => { const w = guildWords(g); return `${w[0].toUpperCase()}${w.slice(1)}`; };
/**
 * @param {{ name: string, tier: string, region: number, holder?: any, battle?: any }} seat
 * @param {{ name: string, tag: string }|null} [holder]
 */
export function seatArrivalLine(seat, holder = seat?.holder?.guild ?? null, nowMs = Date.now()) {
  const siege = siegeCalledClause(seat?.battle, nowMs);
  if (seat.tier === 'crown') {
    const k = kingdomName(CROWN_SEAT_REGIONS[seat.region]) ?? seat.name;
    return (holder ? `${seat.name}, capital of the Kingdom of ${k}, held by ${guildWords(holder)}.` : `${seat.name}, capital of the Kingdom of ${k}. Its Crown Charter is unheld.`) + siege;
  }
  return (holder ? `${seat.name}, held by ${guildWords(holder)}.` : `${seat.name}. Its Charter is unheld.`) + siege;
}
export function siegeCalledClause(battle, nowMs) {
  if (battle?.kind !== 'siege' || !Number.isFinite(battle.startsAt) || battle.state === 'void') return '';
  if (Number.isFinite(battle.endsAt) && nowMs >= battle.endsAt * 1000) return '';
  return ` A siege is called for ${battleWhenText(battle.startsAt * 1000)}.`;
}

export function seatInfoLine(seat, holder = null) {
  const c = charterName(seat);
  return `${c[0].toUpperCase()}${c.slice(1)}: ${holder ? `held by ${guildWords(holder)}` : 'unheld'}`;
}

export const SEAT_RING_UNHELD = heraldryHex('ash');
export const KINGDOM_METALS = Object.freeze({ daggerfall: heraldryHex('azure'), wayrest: heraldryHex('crimson'), sentinel: heraldryHex('gold') });
export const FREE_LAND_RING = heraldryHex('vert');
export const KINGDOM_BANNER_COLOURS = Object.freeze({ daggerfall: 'azure', wayrest: 'crimson', sentinel: 'gold' });
/** @param {{ tier: string, region: number, holder?: any, battle?: any }} seat */
export function seatMapMark(seat) {
  const crown = seat.tier === 'crown' ? KINGDOM_METALS[CROWN_SEAT_REGIONS[seat.region]] ?? null : null;
  const second = isMarch(seat.region) ? MARCHES[seat.region].map((k) => KINGDOM_METALS[k])
    : isFreeLand(seat.region) ? [FREE_LAND_RING] : null;
  const h = seat.holder?.guild?.heraldry ?? null;
  const fill = h ? heraldryHex(h.field) : null;
  const ring = h ? heraldryHex(h.border) ?? SEAT_RING_UNHELD : SEAT_RING_UNHELD;
  const b = seat.battle ?? null;
  const split = !seat.holder && b?.kind === 'tourney' ? [heraldryHex(b.guild?.heraldry?.field) ?? SEAT_RING_UNHELD, heraldryHex(b.against?.heraldry?.field) ?? SEAT_RING_UNHELD] : null;
  return { ring, crown, second, fill, split, siege: b?.kind === 'siege' };
}
export const SEAT_RING_SIEGE = '#d9532b';
/** @param {{ region: number, holder?: any }} seat */
export const seatBannerOf = (seat) => seat?.holder?.guild?.heraldry ?? seatPlainBanner(seat);
/** @param {{ region: number }} seat */
export function seatPlainBanner(seat) {
  if (isFreeLand(seat.region)) return null;
  if (isMarch(seat.region)) {
    const [a, b] = MARCHES[seat.region];
    return { field: KINGDOM_BANNER_COLOURS[a], border: KINGDOM_BANNER_COLOURS[b], device: null };
  }
  const k = kingdomOf(seat.region);
  return k ? { field: KINGDOM_BANNER_COLOURS[k], border: KINGDOM_BANNER_COLOURS[k], device: null } : null;
}
export const SEAT_BANNERS_MAX = 8;

const H = 3600_000;
export const SEAT_WEEK_MS = 7 * 24 * H;
export const SEAT_WEEK0_MS = ONLINE_EPOCH_MS + 6 * 24 * H + 18 * H;
export const SEAT_RECKONING_MS = 2 * 24 * H;
export const seatWeekOf = (ms) => Math.floor((ms - SEAT_WEEK0_MS) / SEAT_WEEK_MS);
export const seatWeekStartMs = (n) => SEAT_WEEK0_MS + n * SEAT_WEEK_MS;
export const seatPhaseOf = (ms) => (ms - seatWeekStartMs(seatWeekOf(ms)) >= SEAT_WEEK_MS - SEAT_RECKONING_MS ? 'reckoning' : 'muster');

export const SEAT_PLEDGE_REGIONS_MAX = 5;
export const SEAT_POWERS = Object.freeze({ pledge: Object.freeze([0, 1]), tribute: Object.freeze([0]) });
export const seatMay = (rank, power) => (SEAT_POWERS[power] ?? []).includes(rank);
// The tick rhythm lives in watchReceipt.js so the relay bundle holds the Watch law and none of the seat law.
export { WATCH_TICK_MS, WATCH_MOVED_MS, watchDue } from './watchReceipt.js';
export const WATCH_INFLUENCE = 1;
export const WATCH_DAY_CAP = 60;
export const GATE_INFLUENCE = 300;
export const GATE_WEEK_CAP = 900;
export const GATE_REGION_AGREE = 3;
export const GATE_WEEK_RECEIPTS = GATE_WEEK_CAP / GATE_INFLUENCE;
export const HOME_INFLUENCE_DAY = 25;
export const HOMES_SEAT_MAX = 5;
export const RENOWN_XP_PER_INFLUENCE = 20;
export const RENOWN_WEEK_CAP = 400;
export const RENOWN_WEEK_XP = RENOWN_WEEK_CAP * RENOWN_XP_PER_INFLUENCE;
export const WRIT_INFLUENCE_PER_MARK = 1;
export const TRIBUTE_MARKS_PER_INFLUENCE = 10;
export const TRIBUTE_SHARE_MAX = 0.2;
export const HUNT_INFLUENCE = 25;
export const HUNT_WEEK_CAP = 250;
export const ACCOUNT_SEAT_WEEK_CAP = 2000;
export const SEAT_MEMBER_WAIT_S = 7 * 86400;
export const SEAT_LEGACY_SHARE = 0.1;

/**
 * @param {number} others
 * @param {number} tributeSoFar
 */
export function tributeRoom(others, tributeSoFar = 0) {
  const cap = Math.floor((amountOf(others) * TRIBUTE_SHARE_MAX) / (1 - TRIBUTE_SHARE_MAX) + 1e-9);
  return Math.max(0, cap - amountOf(tributeSoFar));
}

/**
 * @param {{ watch?: number, gates?: number, renownXp?: number, writ?: number, homeDays?: number, raid?: number, hunt?: number }} a
 * @param {number} [watchBonus]
 */
export function accountSeatInfluence({ watch = 0, gates = 0, renownXp = 0, writ = 0, homeDays = 0, raid = 0, hunt = 0 } = {}, watchBonus = 0, tide = 'calm') {
  const w = Math.floor(amountOf(watch) * WATCH_INFLUENCE * (1 + amountOf(watchBonus)) * (tide === 'plague' ? TIDE_EFFECTS.plagueWatch : 1) + 1e-9);
  const g = Math.min(GATE_WEEK_CAP, amountOf(gates) * GATE_INFLUENCE) * (tide === 'daedra' ? TIDE_EFFECTS.daedraGates : 1);
  const r = Math.min(RENOWN_WEEK_CAP, Math.floor(amountOf(renownXp) / RENOWN_XP_PER_INFLUENCE));
  const h = amountOf(homeDays) * HOME_INFLUENCE_DAY;
  const m = amountOf(writ) * WRIT_INFLUENCE_PER_MARK;
  const o = Math.min(TIDE_EFFECTS.orcsInfluenceWeek, amountOf(raid));
  const b = Math.min(HUNT_WEEK_CAP, amountOf(hunt));
  return Math.min(ACCOUNT_SEAT_WEEK_CAP, w + g + r + h + m + o + b);
}

/**
 * @param {number[]} accounts
 * @param {number} tributeMarks
 */
export function guildSeatInfluence(accounts, tributeMarks = 0) {
  const others = (accounts ?? []).reduce((n, v) => n + Math.max(0, v), 0);
  const tribute = Math.min(Math.floor(Math.max(0, tributeMarks) / TRIBUTE_MARKS_PER_INFLUENCE), tributeRoom(others));
  return { total: others + tribute, others, tribute };
}
export const homeDaysIn = (boughtAtS, weekStartS, nowS) => Math.max(0, Math.floor((nowS - Math.max(boughtAtS, weekStartS)) / 86400));
export const SEAT_PLEDGES_HOUR = 30;
// A claim of this many receipts at about 240 characters each stays under the service MAX_BODY_BYTES of 4 KiB.
export const SEAT_WATCH_CLAIM_MAX = 12;

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export function seatSpanWords(s) {
  const t = Math.max(0, Math.floor(s));
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
export function seatWeekLine({ phase, reckoningAt, turningAt }, nowS) {
  return phase === 'reckoning'
    ? `The Reckoning: pledges are locked. The Turning comes Sunday 18:00 UTC, in ${seatSpanWords(turningAt - nowS)}.`
    : `The Muster: pledges close Friday 18:00 UTC, in ${seatSpanWords(reckoningAt - nowS)}.`;
}
export const seatStandingLine = (s, i) => `${i + 1}. ${guildWords(s.guild)} - ${s.influence.toLocaleString('en-US')} influence${s.shrine > 0 ? ` (its Shrine's ${s.shrine.toLocaleString('en-US')})` : ''}`;
export const seatNoStandingsLine = (seat) => `No company has pledged to ${seat.name} this week.`;
/**
 * @param {{ name: string, key: number, region: number }} seat
 * @param {any} mine
 * @param {(key: number) => string|null} nameOf
 */
export function seatMineLines(seat, mine, nameOf = () => null) {
  if (!mine) return ['Join a company to fight for a seat.'];
  const out = [];
  const here = mine.pledges.find((p) => p.region === seat.region);
  if (!here) out.push('Your company has not pledged in this region this week.');
  else if (here.held && here.key === seat.key) out.push('Your company holds this Charter, and is pledged to it.');
  else if (here.held) out.push(`Your company holds ${nameOf(here.key) ?? 'another seat'} in this region, and is pledged to it.`);
  else if (here.key === seat.key) out.push(`Your company is pledged to ${seat.name}.`);
  else out.push(`Your company is pledged to ${nameOf(here.key) ?? 'another seat'} in this region.`);
  if (!mine.seasoned) out.push('You count for your company after 7 days in it.');
  else if (mine.bound && mine.bound !== mine.guild) out.push('Your account fights for another company this week.');
  else if (here?.key === seat.key) out.push(`Your influence here this week: ${mine.influence.toLocaleString('en-US')} of ${ACCOUNT_SEAT_WEEK_CAP.toLocaleString('en-US')}.`);
  return out;
}
export const SEAT_PLEDGE_WORDS = Object.freeze({
  pledge: (seat) => `Pledge to ${seat.name}`,
  move: (seat) => `Move the pledge to ${seat.name}`,
  drop: 'Take the pledge down',
  full: `Your company has pledged in ${SEAT_PLEDGE_REGIONS_MAX} regions this week.`,
});
export const seatTributeLine = (room) => (room > 0
  ? `Tribute: up to ${room.toLocaleString('en-US')} Imperial Argents more this week, 1 influence per ${TRIBUTE_MARKS_PER_INFLUENCE} Imperial Argents (the Imperial Argents are spent).`
  : 'Tribute: no room left this week. It may be no more than a fifth of your company\'s influence here.');

// The week settles the first time anything asks about a seat after its boundary, in one transaction per week.

export const CLAIM_THRESHOLD = Object.freeze({ palace: 1200, crown: 5000 });
export const CLAIM_FEE = Object.freeze({ palace: 8000, crown: 80000 });
export const CONTESTED_MARGIN = 0.1;
export const STANDING_START = 50;
export const STANDING_MAX = 100;
export const STANDING_UNCHALLENGED = 5;
export const standingModifier = (s) => (s >= STANDING_START ? (s - STANDING_START) * 0.005 : (s - STANDING_START) * 0.01);
export const claimTotal = (g) => amountOf(g.influence) + amountOf(g.legacy);
export const bySeatStanding = (a, b) => claimTotal(b) - claimTotal(a) || (b.legacy ?? 0) - (a.legacy ?? 0)
  || (a.pledgedAt ?? Infinity) - (b.pledgedAt ?? Infinity) || (a.guild < b.guild ? -1 : a.guild > b.guild ? 1 : 0);
export const seatDefence = (own, standing, extra = 0, held = false, liegeReach = 0) => Math.floor(Math.max(0, own?.influence ?? 0) * (1 + standingModifier(standing)) * overreachDefence(extra) * (held ? SIEGE_DEFENCE_BONUS : 1) + 1e-9)
  + Math.floor(Math.max(0, own?.influence ?? 0) * Math.max(0, liegeReach) * FEALTY.reachShare + 1e-9)
  + Math.max(0, own?.legacy ?? 0);

/** @param {{ week: number, seats: any[], treasuries: Map<string, number>, active?: number }} o */
export function turningPlan({ week, seats, treasuries, active = CROWN_SCALE.per }) {
  const purse = new Map(treasuries);
  const claims = [], contested = [], rights = [], held = [], legacy = [], upkeep = [], edicts = [], standings = [], revolts = [];
  const sorted = [...seats].sort((a, b) => a.key - b.key);
  for (const s of sorted) {
    for (const g of s.guilds) {
      const amount = Math.floor(Math.max(0, g.influence) * SEAT_LEGACY_SHARE);
      if (amount > 0) legacy.push({ key: s.key, guild: g.guild, amount });
    }
  }
  for (const s of sorted) {
    if (s.holder) continue;
    const passed = s.guilds.filter((g) => claimTotal(g) >= CLAIM_THRESHOLD[s.tier]).sort(bySeatStanding);
    if (!passed.length) continue;
    if (passed.length > 1 && claimTotal(passed[1]) >= claimTotal(passed[0]) * (1 - CONTESTED_MARGIN)) {
      contested.push({ key: s.key, a: passed[0].guild, b: passed[1].guild });
      continue;
    }
    const fee = CLAIM_FEE[s.tier];
    const taker = passed.find((g) => (purse.get(g.guild) ?? 0) >= fee);
    if (!taker) continue;
    purse.set(taker.guild, (purse.get(taker.guild) ?? 0) - fee);
    claims.push({ key: s.key, guild: taker.guild, fee, total: claimTotal(taker) });
  }
  // Upkeep is reckoned before the Rights, so a Charter that lapses is granted no siege.
  const tiersOf = new Map();
  for (const s of sorted) if (s.holder) tiersOf.set(s.holder.guild, [...(tiersOf.get(s.holder.guild) ?? []), s.tier]);
  const extraOf = (guild) => overreachOf(tiersOf.get(guild) ?? []);
  const stateOf = new Map();
  for (const s of sorted) {
    if (!s.holder) continue;
    const g = s.holder.guild, owed = Math.max(0, s.holder.owed ?? 0);
    if (s.holder.revolted) { stateOf.set(s.key, 'revolt'); upkeep.push({ key: s.key, guild: g, amount: 0, paid: 0, owed: 0, state: 'revolt' }); continue; }
    const amount = seatUpkeep(s.tier, extraOf(g), active), due = amount + owed, has = purse.get(g) ?? 0;
    const state = has >= due ? (owed > 0 ? 'late' : 'paid') : owed > 0 ? 'lapse' : 'neglect';
    if (state === 'paid' || state === 'late') purse.set(g, has - due);
    stateOf.set(s.key, state);
    upkeep.push({ key: s.key, guild: g, amount, paid: state === 'paid' || state === 'late' ? due : 0, owed: state === 'neglect' ? amount : 0, state });
  }
  const keeps = (s) => s.holder && stateOf.get(s.key) !== 'lapse' && stateOf.get(s.key) !== 'revolt';
  const seatTaken = new Set(), guildTaken = new Set();
  for (const s of sorted) {
    if (!keeps(s) || !s.carried) continue;
    seatTaken.add(s.key); guildTaken.add(s.carried.guild);
    rights.push({ key: s.key, guild: s.carried.guild, total: s.carried.total, defence: s.carried.defence, carried: true });
  }
  const candidates = [];
  for (const s of sorted) {
    if (!keeps(s) || s.holder.truceWeek === week) continue;
    const defence = seatDefence(s.guilds.find((g) => g.guild === s.holder.guild), s.holder.standing, extraOf(s.holder.guild), !!s.holder.bonus, s.holder.liegeReach ?? 0);
    for (const g of s.guilds) {
      if (g.guild === s.holder.guild || (s.barred ?? []).includes(g.guild)) continue;
      const risen = { ...g, influence: unrestInfluence(g.influence, s.holder.standing) }, total = claimTotal(risen);
      if (total >= CLAIM_THRESHOLD[s.tier] && total > defence) candidates.push({ ...risen, key: s.key, total, defence });
    }
  }
  candidates.sort((a, b) => bySeatStanding(a, b) || a.key - b.key);
  for (const c of candidates) {
    if (seatTaken.has(c.key) || guildTaken.has(c.guild)) continue;
    seatTaken.add(c.key); guildTaken.add(c.guild);
    rights.push({ key: c.key, guild: c.guild, total: c.total, defence: c.defence });
  }
  for (const s of sorted) {
    if (!keeps(s)) continue;
    const e = s.holder.edict ?? null;
    let law = null;
    if (e && edictOk(e)) {
      const cost = e === 'bounty' ? Math.max(0, s.holder.setAside ?? 0) : edictCost(e, s.tier, s.holder.tideNext), has = purse.get(s.holder.guild) ?? 0;
      law = has >= cost ? e : null;
      if (law) purse.set(s.holder.guild, has - cost);
      edicts.push({ key: s.key, guild: s.holder.guild, edict: e, cost, state: law ? 'law' : 'unpaid' });
    }
    const unchallenged = !seatTaken.has(s.key);
    const w = standingWeek({
      tier: s.tier, titheCap: s.holder.titheCap ?? null, standing: s.holder.standing, tithe: s.holder.tithe ?? 0, watched: s.holder.watched ?? true, gates: s.holder.gates ?? 0,
      writs: s.holder.writs ?? 0, unchallenged, upkeep: stateOf.get(s.key), edict: law, conscripted: !!s.holder.conscripted, brokeFealty: !!s.holder.brokeFealty,
      tide: s.holder.tide ?? 'calm', shrine: s.holder.shrine ?? 0,
    });
    standings.push({ key: s.key, guild: s.holder.guild, standing: w.standing, changes: w.changes });
    if (unchallenged) held.push({ key: s.key, guild: s.holder.guild, standing: w.standing });
    if (unchallenged && revoltDue(w.standing)) revolts.push({ key: s.key, guild: s.holder.guild });
  }
  return { claims, contested, upkeep, rights, edicts, standings, held, legacy, revolts };
}

export const SEAT_CHRONICLE_SHOWN = 8;
export const seatWeekName = (n) => `week ${n}`;
export function chronicleLine(row, seat, zero = null) {
  const d = row?.data ?? {};
  const c = charterName(seat);
  const when = chronicleWhen(row?.week ?? 0, zero);
  switch (row?.kind) {
    case 'claim': return `${when}, ${guildWords(d.guild)} took ${c} with ${Number(d.total ?? 0).toLocaleString('en-US')} influence.`;
    case 'contested': return `${when}, ${c} was Contested between ${guildWords(d.a)} and ${guildWords(d.b)}. A Tourney decides it.`;
    case 'right': return `${when}, ${guildWords(d.guild)} won a Right of Siege against ${guildWords(d.holder)} at ${seat.name}.`;
    case 'held': return `${when}, ${guildWords(d.guild)} held ${seat.name} unchallenged.`;
    case 'season-end': return `At the end of ${seatSeasonName(Number(d.season)) ?? 'the Season'}, ${guildWords(d.guild)} held ${seat.name}${d.kept ? ', as it had the whole Season through' : ''}.`;
    case 'relinquish': return `${when}, ${guildWords(d.guild)} gave up ${c}.`;
    case 'strike': return d.guild
      ? `${when}, ${seat.name} was struck from the registry, and ${guildWords(d.guild)}'s Charter with it${Number(d.refund) > 0 ? `, with its claim fee of ${marksText(Number(d.refund))} refunded` : ''}.`
      : `${when}, ${seat.name} was struck from the registry.`;
    case 'unregistered': return `${when}, ${c} lapsed because ${seat.name} is no longer confirmed in the registry.`;
    case 'neglect': return `${when}, ${guildWords(d.guild)} could not pay the upkeep of ${c}. ${seat.name} is in Neglect.`;
    case 'late': return `${when}, ${guildWords(d.guild)} paid the upkeep it owed for ${c}.`;
    case 'lapse': return `${when}, ${c} lapsed because ${guildWords(d.guild)} couldn’t pay its upkeep two weeks running.`;
    case 'edict': return `${when}, ${guildWords(d.guild)} proclaimed ${edictWords(d.edict) ?? 'an Edict'} at ${seat.name}.`;
    case 'edict-unpaid': return `${when}, ${guildWords(d.guild)} could not pay for the ${EDICTS[d.edict]?.name ?? 'Edict'} it proclaimed at ${seat.name}.`;
    case 'battle-moved': return `${when}, the battle for ${seat.name} was moved to ${battleWhenText(Number(d.at ?? 0) * 1000)}, so that no company fights twice at once.`;
    case 'battle-void': return `${when}, no hour of the week could hold the battle for ${seat.name}, so it’s void.`;
    case 'siege-taken': return Number.isSafeInteger(d.minutes) && d.minutes > 0
      ? `${when}, ${guildWords(d.guild)} stormed the gates of ${seat.name} and took its Charter from ${guildWords(d.from)} after ${countWords(d.minutes)} ${d.minutes === 1 ? 'minute' : 'minutes'}.`
      : `${when}, ${guildWords(d.guild)} took ${c} by siege from ${guildWords(d.from)}.`;
    case 'siege-held': return `${when}, ${guildWords(d.guild)} held ${seat.name} against the siege of ${guildWords(d.against)}${d.throne === 1 ? ', though its Throne was reached' : ''}.${d.throne === 0 ? ' The Throne was never reached.' : ''}`;
    case 'siege-forfeit': return `${when}, ${guildWords(d.against)} never came to the siege of ${seat.name}, so ${guildWords(d.guild)} holds it by forfeit.`;
    case 'siege-absent': return `${when}, neither side came to the siege of ${seat.name}, so ${guildWords(d.guild)} keeps it.`;
    case 'tourney-won': return `${when}, ${guildWords(d.guild)} won the Tourney for ${c}.`;
    case 'tourney-unheld': return `${when}, the Tourney for ${seat.name} was fought, but neither company could pay for ${c}.`;
    case 'revolt': return `${when}, ${seat.name}'s Standing under ${guildWords(d.guild)} fell to nothing, and the town rose in revolt.`;
    case 'revolt-down': return `${when}, ${seat.name} rose against ${guildWords(d.guild)}. The rebel captain fell at the palace door, and the Charter held.`;
    case 'revolt-stood': return `${when}, ${seat.name} rose against ${guildWords(d.guild)}, and the rebel captain held the palace door. ${c} lapsed.`;
    case 'siege-void': return d.battle === 'tourney'
      ? `${when}, no result came for the Tourney of ${seat.name}. It’s void, and ${c} stays unheld.`
      : d.carried
        ? `${when}, no result came for the siege of ${seat.name}. It’s void, ${guildWords(d.holder)} keeps it for now, and ${guildWords(d.guild)}'s Right of Siege carries to the next week.`
        : `${when}, no result came for the siege of ${seat.name}. It’s void, and ${guildWords(d.holder)} keeps it.`;
    case 'siege-voided': return `${when}, ${d.battle === 'tourney' ? `the Tourney for ${seat.name}` : d.battle === 'revolt' ? `the revolt at ${seat.name}` : `the siege of ${seat.name}`} was voided by the Moderators${d.restored ? `, and ${c} went back to ${guildWords(d.holder)}` : ''}.`;
    case 'conscription': return `${when}, the crown's Conscription brought ${guildWords(d.guild)} ${marksText(Number(d.marks ?? 0))} of its kingdom's Tithe.`;
    case 'conscripted': return `${when}, ${guildWords(d.guild)} paid ${marksText(Number(d.marks ?? 0))} of its Tithe to ${guildWords(d.crown)}'s Conscription.`;
    case 'royal-champion': return `${when}, ${d.name || 'a contender'} won the Royal Tourney at ${seat.name} with ${plural(Number(d.wins ?? 0), 'bout')}. Now Champion of ${kingdomName(d.kingdom) ?? seat.name}.`;
    case 'royal-none': return `${when}, no bout of the Royal Tourney at ${seat.name} was won, so its prize went home.`;
    case 'fealty-sworn': return `${when}, ${guildWords(d.vassal)} swore fealty to ${guildWords(d.liege)}.`;
    case 'fealty-broken': return `${when}, ${guildWords(d.breaker)} broke the fealty between ${guildWords(d.vassal)} and ${guildWords(d.liege)}.`;
    case 'fealty-tribute': return `${when}, ${guildWords(d.vassal)} paid ${marksText(Number(d.marks ?? 0))} in fealty to ${guildWords(d.liege)}.`;
    case 'fealty-lapsed': return `${when}, the fealty between ${guildWords(d.vassal)} and ${guildWords(d.liege)} lapsed.`;
    case 'fort-begun': return `${when}, ${guildWords(d.guild)} began raising ${seat.name}'s ${fortWork(d.work)?.name ?? 'works'} to ${theirOf(d.work)} ${TIER_WORDS[d.tier] ?? 'next'} tier.`;
    case 'walls-kept': return `${when}, a Fortifier's work kept ${seat.name}'s Walls standing as the seat was taken.`;
    case 'fort-raised': return `${when}, ${seat.name}'s ${fortWork(d.work)?.name ?? 'works'} stood at ${theirOf(d.work)} ${TIER_WORDS[d.tier] ?? 'next'} tier.`;
    default: return null;
  }
}
const ONES = Object.freeze(['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']);
const TENS = Object.freeze(['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']);
const TIER_WORDS = Object.freeze({ 1: 'first', 2: 'second', 3: 'third' });
const theirOf = (work) => (work === 'walls' || work === 'watchtowers' || !fortWork(work) ? 'their' : 'its');
export function countWords(n) {
  if (!Number.isSafeInteger(n) || n < 0) return String(n);
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  return n.toLocaleString('en-US');
}
export const siegeMinutes = (startS, endS) => (Number.isFinite(startS) && Number.isFinite(endS) && endS >= startS ? Math.max(1, Math.round((endS - startS) / 60)) : null);

const WEEK_ORDINALS = Object.freeze(['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth']);
export function chronicleWhen(week, zero = null) {
  const s = seasonOf(week, zero);
  const nth = s ? WEEK_ORDINALS[week - s.start] : null;
  return nth ? `In the ${nth} week of ${seatSeasonName(s.n)}` : `In ${seatWeekName(week)}`;
}
export const HALL_OF_RECORDS_ROWS = 400;
export const hallOfRecordsTitle = (seat) => `The Hall of Records of ${seat?.name ?? 'the seat'}`;
export const HALL_OF_RECORDS_EMPTY = 'Nothing is written here yet.';
export function hallOfRecordsChapters(rows, seat, zero = null) {
  const out = [];
  for (const r of rows ?? []) {
    const line = chronicleLine(r, seat, zero);
    if (!line) continue;
    const s = seasonOf(Number(r?.week), zero);
    const heading = s ? seatSeasonName(s.n) : null;
    const last = out.at(-1);
    if (last && last.heading === heading) last.lines.push(line);
    else out.push({ heading, lines: [line] });
  }
  return out;
}

export function standingTrend(holder) {
  const now = Number(holder?.standing), was = holder?.was;
  return typeof was === 'number' && Number.isFinite(was) && Number.isFinite(now) ? now - was : null;
}
export function standingTrendWords(trend) {
  if (trend == null) return '';
  return `, ${trend > 0 ? `up ${trend}` : trend < 0 ? `down ${0 - trend}` : 'steady'} since the last Turning`;
}
export const seatHolderLine = (holder) => (holder
  ? `Held by ${guildWords(holder.guild)} since ${seatWeekName(holder.since)}. Standing ${holder.standing}${standingTrendWords(standingTrend(holder))}.`
  : 'No company holds this Charter.');
export function seatBattleLine(battle) {
  if (!battle) return null;
  if (battle.kind === 'revolt') return `The town rises against ${guildWords(battle.against)} this week. A Rebel Captain holds the palace door.`;
  if (battle.kind === 'tourney') return `${GuildWords(battle.guild)} and ${guildWords(battle.against)} meet in a Tourney for the Charter this week.`;
  return `${GuildWords(battle.guild)} has won a Right of Siege against ${guildWords(battle.against)} this week.`;
}
export function seatTipOf(seat, nowMs = Date.now()) {
  if (!seat?.name) return null;
  const holder = seat.holder ?? null;
  const lines = [seatInfoLine(seat, holder?.guild ?? null)];
  if (holder?.guild) lines.push(seatHolderLine(holder));
  const rule = seatRuleLine(seat, holder);
  if (rule) lines.push(rule);
  const battle = seatBattleLine(seat.battle ?? null);
  if (battle) lines.push(battle);
  const siege = siegeCalledClause(seat.battle, nowMs).trim();
  if (siege) lines.push(siege);
  return { title: seat.name, lines };
}
export const SEAT_RELINQUISH_WORDS = Object.freeze({ arm: 'Give up the Charter', sure: 'Press again to give up the Charter' });
export const seatClaimLine = (seat, defence = null) => (defence == null
  ? `To claim it at the Turning: ${CLAIM_THRESHOLD[seat.tier].toLocaleString('en-US')} influence, and ${CLAIM_FEE[seat.tier].toLocaleString('en-US')} Imperial Argents from the company's treasury.`
  : `To win a Right of Siege: more than the holder's defense of ${defence.toLocaleString('en-US')}, and at least ${CLAIM_THRESHOLD[seat.tier].toLocaleString('en-US')} influence.`);

export const SEAT_CROWN_GLYPHS = Object.freeze({ daggerfall: 'crownDF', wayrest: 'crownWR', sentinel: 'crownSN' });
export function seatGlyphsOf(holds) {
  const out = new Set();
  for (const h of holds ?? []) {
    if (h.tier === 'crown') { const g = SEAT_CROWN_GLYPHS[CROWN_SEAT_REGIONS[h.region]]; if (g) out.add(g); } else out.add('tower');
  }
  return ['tower', 'crownDF', 'crownWR', 'crownSN'].filter((g) => out.has(g));
}
export function seatTitleOf(holds, season = 0) {
  const by = (tier) => (holds ?? []).filter((h) => h.tier === tier).sort((a, b) => a.key - b.key)[0] ?? null;
  const crown = by('crown');
  if (crown) return { title: 'protector', ts: [crown.key, season] };
  const palace = by('palace');
  return palace ? { title: 'warden', ts: [palace.key, season] } : null;
}
const seasonTail = (n) => (Number.isSafeInteger(n) && n >= 1 ? `, Season ${n}` : '');
export function seatTitleText(title, ts, place) {
  if (!Array.isArray(ts)) return null;
  const seat = place?.(ts[0]) ?? null;
  const kingdom = seat ? kingdomName(CROWN_SEAT_REGIONS[seat.region] ?? kingdomOf(seat.region)) : null;
  switch (title) {
    case 'warden': return seat ? `Warden of ${seat.name}` : null;
    case 'protector': return kingdom ? `Protector of ${kingdom}` : null;
    case 'crowned': return `Crowned in Season ${ts[1]}`;
    case 'keeper': return seat ? `Keeper of ${seat.name}${seasonTail(ts[1])}` : null;
    case 'champion': return kingdom ? `Champion of ${kingdom}${seasonTail(ts[1])}` : null;
    default: return null;
  }
}

export const SEAT_UPKEEP = Object.freeze({ palace: 2500, crown: 15000 });
export const CROWN_SCALE = Object.freeze({ least: 0.4, most: 1.5, per: 100 });
export const crownScale = (active) => Math.min(CROWN_SCALE.most, Math.max(CROWN_SCALE.least, Math.max(0, Number(active) || 0) / CROWN_SCALE.per));
export const SEAT_WEIGHT = Object.freeze({ palace: 1, crown: 3 });
export const OVERREACH = Object.freeze({ upkeep: 0.25, defence: 0.05 });
export function overreachOf(tiers) {
  const w = (tiers ?? []).map((t) => SEAT_WEIGHT[t] ?? 0);
  return w.length ? w.reduce((a, b) => a + b, 0) - Math.max(...w) : 0;
}
export const overreachDefence = (extra) => Math.max(0, 1 - OVERREACH.defence * Math.max(0, extra));
/**
 * @param {string} tier
 * @param {number} [extra]
 * @param {number} [active]
 */
export const seatUpkeep = (tier, extra = 0, active = CROWN_SCALE.per) =>
  Math.floor(SEAT_UPKEEP[tier] * (tier === 'crown' ? crownScale(active) : 1) * (1 + OVERREACH.upkeep * Math.max(0, extra)) + 1e-9);

export const TITHE_CAP = Object.freeze({ palace: 10, crown: 15 });
export const titheOk = (tier, pct) => Number.isSafeInteger(pct) && pct >= 0 && pct <= (TITHE_CAP[tier] ?? -1);
// Same rule as saleTithe in marketLaw.js.
export const titheOf = (amount, pct) => Math.floor((Math.max(0, amount) * Math.max(0, pct)) / 100);
/**
 * @param {Iterable<{ key: number, region: number, pixel: number[] }>} seats
 * @param {number} region
 * @param {number[]|null} [pixel]
 */
export function bailiwickOf(seats, region, pixel = null) {
  let best = null, bestD = Infinity;
  for (const s of seats) {
    if (s.region !== region) continue;
    const d = pixel ? (s.pixel[0] - pixel[0]) ** 2 + (s.pixel[1] - pixel[1]) ** 2 : 0;
    if (d < bestD || (d === bestD && s.key < best.key)) { best = s; bestD = d; }
  }
  return best;
}

export const MEMBER_DISCOUNT = Object.freeze({ palace: 0.10, crown: 0.15 });
export const STANDING_LOVED = 80;
export const LOVED_DISCOUNT = 0.05;
export const MARKET_DAY_DISCOUNT = 0.10;
export function seatShopFactor(seat, guildId = null) {
  const h = seat?.holder;
  if (!h) return 1;
  const member = guildId != null && h.guild?.id === guildId;
  const off = (member ? (MEMBER_DISCOUNT[seat.tier] ?? 0) + (h.standing >= STANDING_LOVED ? LOVED_DISCOUNT : 0) : 0)
    + (h.edict === 'market-day' ? MARKET_DAY_DISCOUNT : 0);
  return Math.max(0, 1 - off);
}

export const STANDING_CHANGES = Object.freeze({
  titheLow: 2, titheHigh: -3, unchallenged: STANDING_UNCHALLENGED, gate: 2, gateWeekMax: 6, noWatch: -5,
  siegeHeld: 15, throneReached: -5, festival: 10, neglect: -10, writ: 1, writWeekMax: 5, paidLate: -5,
  revoltTo: 20, curfew: -2, levy: -2, openGates: 3,
  conscripted: -5,
  fealtyBroken: -10,
  wedding: TIDE_EFFECTS.weddingStanding, taxRevolt: TIDE_EFFECTS.revoltStanding,
});
export const STANDING_UNREST = 20;
export const UNREST_BONUS = 0.25;
export const seatInUnrest = (standing) => standing != null && standing < STANDING_UNREST;
export const unrestInfluence = (influence, standing) => (seatInUnrest(standing) ? Math.floor(Math.max(0, influence) * (1 + UNREST_BONUS) + 1e-9) : influence);
export function titheStanding(tier, pct, cap = TITHE_CAP[tier] ?? 0) {
  if (pct <= cap / 2) return STANDING_CHANGES.titheLow;
  if (pct > (cap * 3) / 4) return STANDING_CHANGES.titheHigh;
  return 0;
}

export const EDICTS = Object.freeze({
  'market-day': Object.freeze({ name: 'Market Day', standing: 0, cost: null, repeat: true }),
  'open-gates': Object.freeze({ name: 'Open Gates', standing: STANDING_CHANGES.openGates, cost: null, repeat: false }),
  curfew: Object.freeze({ name: 'Curfew', standing: STANDING_CHANGES.curfew, cost: null, repeat: false }),
  festival: Object.freeze({ name: 'Festival', standing: STANDING_CHANGES.festival, cost: Object.freeze({ palace: 2500, crown: 10000 }), repeat: false }),
  levy: Object.freeze({ name: 'Levy', standing: STANDING_CHANGES.levy, cost: null, repeat: false }),
  bounty: Object.freeze({ name: 'Bounty', standing: 0, cost: null, repeat: false }),
  conscription: Object.freeze({ name: 'Conscription', standing: 0, cost: null, repeat: false, crown: true }),
  'royal-tourney': Object.freeze({ name: 'Royal Tourney', standing: 0, cost: Object.freeze({ crown: 5000 }), repeat: false, crown: true }),
});
export const edictOk = (e) => typeof e === 'string' && Object.hasOwn(EDICTS, e);
export const edictWords = (e) => (edictOk(e) ? (e === 'market-day' || e === 'open-gates' ? EDICTS[e].name : `a ${EDICTS[e].name}`) : null);
const edictWordsCap = (e) => { const w = edictWords(e); return w && w[0].toUpperCase() + w.slice(1); };
export const edictForTier = (edict, tier) => edictOk(edict) && (!EDICTS[edict].crown || tier === 'crown');
export const edictMayFollow = (edict, last) => edictOk(edict) && (edict !== last || EDICTS[edict].repeat);
export const edictCost = (edict, tier, tide = 'calm') => Math.floor((EDICTS[edict]?.cost?.[tier] ?? 0)
  * (edict === 'festival' ? (tide === 'plague' ? TIDE_EFFECTS.plagueFestival : tide === 'wedding' ? TIDE_EFFECTS.weddingFestival : 1) : 1));
export const LEVY_SHARE = 0.1;
export const BOUNTY_MARKS = 20;
export const BOUNTY_CAMPS_DAY = 5;
export const FESTIVE = Object.freeze({ attributes: 5, gameDays: 1 });
export const festivalRules = (seat) => seat?.holder?.edict === 'festival';
export const SEAT_EDICTS_HOUR = 5;
export const SEAT_LEVER_RANKS = Object.freeze([0, 1]);

export const SEAT_HALL_DECOR_CAP = 100;
export const SEAT_HALL_CLEAR_M = 2;
export const seatHallOf = (seat, guildId) => !!seat && !!guildId && seat.holder?.guild?.id === guildId;
export const SEAT_HALL_TEXT = Object.freeze({
  where: 'The Charter Room',
  clear: 'Too close to someone of the court. Keep two meters from every person and every quest mark.',
  room: 'The Charter Room is the palace\'s largest room. Set the piece down there.',
});

export function standingWeek({ tier, titheCap = null, standing, tithe = 0, watched = true, gates = 0, writs = 0, unchallenged = false, upkeep = 'paid', edict = null, conscripted = false, brokeFealty = false, tide = 'calm', shrine = 0 }) {
  const changes = [];
  const add = (row, d) => { if (d) changes.push([row, d]); };
  const t = titheCap == null ? titheStanding(tier, tithe) : titheStanding(tier, tithe, titheCap);
  add(t > 0 ? 'titheLow' : 'titheHigh', t);
  if (unchallenged) add('unchallenged', STANDING_CHANGES.unchallenged);
  add('gate', Math.min(STANDING_CHANGES.gateWeekMax, STANDING_CHANGES.gate * Math.max(0, gates)));
  if (!watched) add('noWatch', STANDING_CHANGES.noWatch);
  add('writ', Math.min(STANDING_CHANGES.writWeekMax, STANDING_CHANGES.writ * Math.max(0, writs)));
  if (upkeep === 'neglect') add('neglect', STANDING_CHANGES.neglect);
  if (upkeep === 'late') add('paidLate', STANDING_CHANGES.paidLate);
  if (edict && EDICTS[edict]?.standing) add(edict, EDICTS[edict].standing);
  if (conscripted) add('conscripted', STANDING_CHANGES.conscripted);
  if (brokeFealty) add('fealtyBroken', STANDING_CHANGES.fealtyBroken);
  if (tide === 'wedding') add('wedding', STANDING_CHANGES.wedding);
  if (tide === 'revolt' && tithe > TIDE_EFFECTS.revoltTithe) add('taxRevolt', STANDING_CHANGES.taxRevolt);
  add('shrine', Math.max(0, Math.trunc(Number(shrine) || 0)));
  const sum = changes.reduce((a, [, d]) => a + d, 0);
  return { standing: Math.max(0, Math.min(STANDING_MAX, standing + sum)), changes };
}

export const CURFEW = Object.freeze({ guardLevels: 5, crimeFactor: 2 });

export const EDICT_WORDS = Object.freeze({
  'market-day': 'The town\'s shops ask a tenth less of everyone.',
  'open-gates': 'Every home in the town stands open to all. Standing +3.',
  curfew: 'The guards are stronger at night and every crime costs twice the reputation. Standing -2.',
  festival: 'Music and banners. Everyone in the town is Festive, +5 to every attribute for a day. Standing +10.',
  levy: 'A tenth of what is gathered near the town goes to its stockpile. Standing -2.',
  bounty: 'Camps near the town yield double, and the treasury pays 20 Imperial Argents a camp cleared, from what is set aside.',
  conscription: 'The kingdom\'s palace seats held by other companies pay the crown 2% of their week\'s Tithe, a March\'s 1%. Standing -5 at every seat that pays.',
  'royal-tourney': 'A refereed duel ladder runs all week in the castle’s square. The week’s champion takes the prize and keeps the title Champion of the kingdom for good.',
});
export function edictLine(edict, tier, tide = 'calm') {
  const e = EDICTS[edict];
  if (!e) return null;
  const cost = edictCost(edict, tier, tide);
  return `${e.name}: ${EDICT_WORDS[edict]}${cost ? ` Costs ${cost.toLocaleString('en-US')} Imperial Argents.` : ''}`;
}
export const seatTitheCap = (seat) => marketHallTitheCap(TITHE_CAP[seat?.tier] ?? 0, seat?.forts?.market ?? 0);
export function boardTithePct(seats, region, pixel = null) {
  const seat = bailiwickOf(seats ?? [], region, pixel);
  const pct = Number(seat?.holder?.tithe ?? 0);
  return seat?.holder && pct > 0 ? Math.min(Math.trunc(pct), seatTitheCap(seat)) : 0;
}
export function seatHoldingLines(seat, h) {
  if (!h) return [];
  const out = [h.next ? `Proclaimed for next week: ${EDICTS[h.next]?.name ?? h.next}.` : 'No Edict is proclaimed for next week.'];
  if (seatInUnrest(h.standing)) out.push(`Unrest: challengers earn a quarter more influence at ${seat.name}.`);
  out.push(`Upkeep at the Turning: ${Number(h.upkeep ?? 0).toLocaleString('en-US')} Imperial Argents from the treasury (the Tithe at most ${seatTitheCap(seat)}%).`);
  if (h.owed > 0) out.push(`Neglect: ${Number(h.owed).toLocaleString('en-US')} Imperial Argents of upkeep is owed with it, or the Charter lapses.`);
  return out;
}
export function seatRuleLine(seat, holder) {
  if (!holder) return null;
  const e = holder.edict && EDICTS[holder.edict] ? `${edictWordsCap(holder.edict)} is proclaimed.` : 'No Edict rules this week.';
  return `Tithe ${holder.tithe ?? 0}%. ${e}${seatInUnrest(holder.standing) ? ` ${seat.name} is in Unrest.` : ''}`;
}
export function seatArrivalNews(seat) {
  const h = seat?.holder;
  if (!h) return null;
  const parts = [];
  if (seatInUnrest(h.standing)) parts.push('The town is in Unrest.');
  if (h.edict && EDICTS[h.edict]) parts.push(`${edictWordsCap(h.edict)} is proclaimed.`);
  return parts.length ? parts.join(' ') : null;
}

export function bountySitePixel(site) {
  const m = /^(\d{1,3}),(\d{1,3}):(?:\d{1,10}(?:\.\d{1,3})?|hold)$/.exec(typeof site === 'string' ? site : '');
  if (!m) return null;
  const x = Number(m[1]), y = Number(m[2]);
  return x < 1000 && y < 500 ? [x, y] : null;
}

export const levyOf = (qty, roll) => {
  // Rounding to six places keeps 3 x 0.1 from landing at 0.30000000000000004.
  const whole = Math.round(Math.max(0, qty) * LEVY_SHARE * 1e6) / 1e6;
  const n = Math.floor(whole + 1e-9);
  return n + (roll < whole - n ? 1 : 0);
};

export const SIEGE_WINDOW_DAYS = Object.freeze(['Wednesday', 'Thursday', 'Friday', 'Saturday']);
export const SIEGE_WINDOW_HOURS = Object.freeze([16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 2]);
export const SIEGE_WINDOW_DEFAULT = Object.freeze({ day: 0, hour: 20 });
export const siegeWindowOk = (day, hour) => Number.isSafeInteger(day) && day >= 0 && day < SIEGE_WINDOW_DAYS.length
  && Number.isSafeInteger(hour) && SIEGE_WINDOW_HOURS.includes(hour);
const WEDNESDAY_MS = 54 * H;
export const siegeStartMs = (week, day, hour) => seatWeekStartMs(week) + WEDNESDAY_MS + day * 24 * H + hour * H + (hour < 16 ? 24 * H : 0);
export const CROWN_SIEGE_SLOT = Object.freeze({
  daggerfall: Object.freeze({ day: 3, hour: 20 }), wayrest: Object.freeze({ day: 3, hour: 21 }), sentinel: Object.freeze({ day: 3, hour: 22 }),
});
export const BATTLE_LENGTH_MS = Object.freeze({ palace: 30 * 60_000, crown: 45 * 60_000, tourney: 20 * 60_000, revolt: 2 * 3600 * 1000 });
export const battleLengthMs = (b) => (b.kind === 'tourney' || b.kind === 'revolt' ? BATTLE_LENGTH_MS[b.kind] : BATTLE_LENGTH_MS[b.tier] ?? BATTLE_LENGTH_MS.palace);
export const atSiegeWindow = (b) => b?.kind === 'siege' || b?.kind === 'revolt';
export const BATTLE_BLOCK_MS = 2 * H;
export const battleSpanMs = (b) => (b.kind === 'siege' && b.tier === 'crown' ? H : BATTLE_BLOCK_MS);
export function battlePreferredMs(week, b) {
  if (atSiegeWindow(b) && b.tier === 'crown' && CROWN_SIEGE_SLOT[b.kingdom]) { const s = CROWN_SIEGE_SLOT[b.kingdom]; return siegeStartMs(week, s.day, s.hour); }
  const w = atSiegeWindow(b) && b.window && siegeWindowOk(b.window.day, b.window.hour) ? b.window : SIEGE_WINDOW_DEFAULT;
  return siegeStartMs(week, w.day, w.hour);
}
export function battleStarts(week) {
  const out = [];
  for (let d = 0; d < SIEGE_WINDOW_DAYS.length; d++) for (const h of SIEGE_WINDOW_HOURS) out.push(siegeStartMs(week, d, h));
  return out.sort((a, b) => a - b);
}
export function placeBattles(week, battles) {
  const allowed = new Set(battleStarts(week));
  const last = Math.max(...allowed);
  const placed = [], unplaced = [];
  const guildsOf = (b) => [b.attacker, b.defender].filter(Boolean);
  const clashes = (b, at) => placed.some((p) => guildsOf(p).some((g) => guildsOf(b).includes(g))
    && at < p.startsAt + battleSpanMs(p) && p.startsAt < at + battleSpanMs(b));
  const crownFirst = (b) => (atSiegeWindow(b) && b.tier === 'crown' && CROWN_SIEGE_SLOT[b.kingdom] ? 0 : 1);
  for (const b of [...battles].sort((x, y) => crownFirst(x) - crownFirst(y) || x.key - y.key)) {
    const want = battlePreferredMs(week, b);
    let at = null;
    for (let t = want; t <= last; t += BATTLE_BLOCK_MS) if (allowed.has(t) && !clashes(b, t)) { at = t; break; }
    if (at == null) { unplaced.push(b); continue; }
    placed.push({ ...b, startsAt: at, endsAt: at + battleLengthMs(b), moved: at !== want });
  }
  return { placed, unplaced };
}

export const SIEGE_SIDE_MAX = Object.freeze({ palace: 10, crown: 20 });
export const SELLSWORDS_MAX = Object.freeze({ palace: 2, crown: 4 });
export const SIGN_CLOSES_MS = 10 * 60_000;
export const signOpen = (startsAtMs, nowMs) => nowMs < startsAtMs - SIGN_CLOSES_MS;
export const SELLSWORD_COOL_WEEKS = 4;
export const SELLSWORD_FEE_MAX = 5000;
export const sellswordFeeOk = (n) => Number.isSafeInteger(n) && n >= 0 && n <= SELLSWORD_FEE_MAX;
export const sideOf = (battle, guild) => (battle?.attacker === guild ? 'attack' : battle?.defender === guild ? 'defend' : null);

const two = (n) => String(n).padStart(2, '0');
export function battleWhenText(ms) {
  const d = new Date(ms);
  return `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getUTCDay()]} at ${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
}
export const siegeWindowText = (w) => (w && siegeWindowOk(w.day, w.hour)
  ? `${SIEGE_WINDOW_DAYS[w.day]} ${two(w.hour)}:00 UTC${w.hour < 16 ? ' (the night after)' : ''}` : null);
export function battleAnnouncement(b, seatName) {
  if (!b) return null;
  const when = battleWhenText(b.startsAt);
  const moved = b.moved ? ' (moved, so that no company fights twice at once)' : '';
  if (b.kind === 'tourney') return `${GuildWords(b.attackerGuild)} and ${guildWords(b.defenderGuild)} meet in a Tourney for ${seatName}. Battle is joined ${when}${moved}.`;
  if (b.kind === 'revolt') return `${seatName} rises against ${guildWords(b.defenderGuild)}: a Rebel Captain and ${countWords(REVOLT.rebels)} rebels hold its palace door. The revolt begins ${when}${moved}: fell the Captain within two hours, or the Charter lapses.`;
  return `${GuildWords(b.attackerGuild)} has won the Right of Siege at ${seatName}. ${GuildWords(b.defenderGuild)} holds its Charter. Battle is joined ${when}${moved}.`;
}
export const sideLine = (label, n, max, swords) => `${label}: ${n} of ${max} signed${swords ? ` (${swords} Sellsword${swords === 1 ? '' : 's'})` : ''}.`;
export const SIGN_WHY = Object.freeze({
  'battle-none': 'No battle is named here this week.',
  'battle-not-side': 'Your company fights on neither side of this battle.',
  'sign-closed': 'The rosters closed ten minutes before the battle.',
  'sign-new-member': 'Only members of seven days at the Turning may sign.',
  'sign-unbound': 'Only members whose account counted for the company in the week that won the Right may sign.',
  'sign-bound-elsewhere': 'Your account fights for another company this week.',
  'side-full': 'This side is full.',
  'sellswords-full': 'This side has hired all the Sellswords it may.',
  'sellsword-member': 'A Sellsword may belong to neither company.',
  'sellsword-cooling': 'This Sellsword fought for the other side in the last four weeks.',
  'sign-twice': 'You are signed already.',
  'window-reckoning': 'The window is locked from the Reckoning until the Turning, Sunday 18:00 UTC.',
});

export function settleField(rows, joined, kind = 'siege') {
  const seen = new Map();
  for (const r of rows ?? []) {
    const k = String(r.field);
    let v = seen.get(k);
    if (!v) seen.set(k, v = { field: k, attack: false, defend: false, n: 0, at: r.at });
    if (r.side === 'attack') v.attack = true; else if (r.side === 'defend') v.defend = true;
    v.n++;
    if (v.attack && v.defend) return k;
    if (kind === 'revolt' && v.defend) return k;
  }
  if (!joined || !seen.size) return null;
  return [...seen.values()].sort((a, b) => b.n - a.n || a.at - b.at)[0].field;
}
export const passWindowEnds = (b) => b.starts_at + battleSpanMs({ kind: b.kind, tier: b.tier }) / 1000;
// Equals SIEGE_OPENS_MS in siegeRef.js: the pass door opens as the rosters close.
export const passOpens = (b) => b.starts_at - SIGN_CLOSES_MS / 1000;

export const SIEGE_STANDING = Object.freeze({ held: STANDING_CHANGES.siegeHeld, forfeit: 10 });
export const SIEGE_DEFENCE_BONUS = 1.2;
export const SIEGE_HONOURS = Object.freeze({ win: Object.freeze({ marks: 50, xp: 2000 }), lose: Object.freeze({ marks: 25, xp: 1000 }) });
export const SIEGE_SPOILS = Object.freeze(['ingot:warforged', 'cloth:standard', 'gem:siege']);
export function spoilsOf(week, key, account) {
  let h = 0x811c9dc5;
  for (const ch of `${week}:${key}:${account}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return SIEGE_SPOILS[h % SIEGE_SPOILS.length];
}
export const SIEGE_PAIR_WEEKS = 8;

export function siegeWinner(result, higher = null) {
  if (result === 'attack') return 'attack';
  if (result === 'defend' || result === 'forfeit' || result === 'absent') return 'defend';
  if (result === 'tie') return higher === 'attack' || higher === 'defend' ? higher : null;
  return null;
}
export function siegeAftermath(kind, result, raised, { forfeitPaid = false, throne = false } = {}) {
  if (kind !== 'siege') return { bonus: false, barred: false, standing: 0, taken: false };
  if (result === 'attack') return { bonus: false, barred: false, standing: 0, taken: true };
  if (result === 'defend') return { bonus: !!raised, barred: true, standing: raised ? SIEGE_STANDING.held + (throne ? STANDING_CHANGES.throneReached : 0) : 0, taken: false };
  if (result === 'forfeit') return { bonus: true, barred: true, standing: forfeitPaid ? 0 : SIEGE_STANDING.forfeit, taken: false };
  return { bonus: false, barred: false, standing: 0, taken: false };
}
export const SIEGE_WHY = Object.freeze({
  'pass-early': 'The field opens ten minutes before the battle.',
  'pass-late': 'The battle\'s window has closed.',
  'field-bad': 'Your game could not load this town\'s battlefield.',
  'field-unsettled': 'Waiting for the other side\'s scouts to agree on the field. Try again in a moment.',
  'honours-character': 'Honors go to the character who signed for this battle. Play that character to claim them.',
  'honours-twice': 'Your Honors from this battle are claimed already.',
  'battle-void': 'That battle is void, at its Turning or by the Moderators, and its result does not count.',
  'battle-settled': 'That battle\'s week is settled and can no longer be voided.',
  'heraldry-siege': 'Your company fights a battle for a seat this week. Its heraldry may change after the Turning.',
});

export const KINGDOM_REACH = 0.25;
export const MARCH_REACH = 0.125;
export const FREE_LAND_WATCH_BONUS = 0.1;
export const crownsHeld = (holds) => new Set((holds ?? []).filter((h) => h.tier === 'crown').map((h) => CROWN_SEAT_REGIONS[h.region]).filter(Boolean));
export function seatReach(seat, crowns) {
  if (seat?.tier !== 'palace' || !crowns?.size) return 0;
  if (isMarch(seat.region)) return MARCHES[seat.region].filter((k) => crowns.has(k)).length * MARCH_REACH;
  const k = kingdomOf(seat.region);
  return k && crowns.has(k) ? KINGDOM_REACH : 0;
}
export const withReach = (st, reach) => (reach > 0 ? { ...st, total: Math.floor(st.others * (1 + reach) + 1e-9) + st.tribute, reach } : { ...st, reach: 0 });

export const CONSCRIPTION = Object.freeze({ kingdom: 0.02, march: 0.01, standing: STANDING_CHANGES.conscripted });
export function conscriptionDue({ kingdom, crownGuild, holds, tithes, vassals = new Set() }) {
  const by = new Map();
  for (const h of holds ?? []) { let l = by.get(h.guild); if (!l) by.set(h.guild, l = []); l.push(h); }
  const out = [];
  for (const [guild, seats] of by) {
    if (guild === crownGuild || vassals.has(guild)) continue;
    const here = seats.filter((h) => h.tier === 'palace' && (isMarch(h.region) ? MARCHES[h.region].includes(kingdom) : kingdomOf(h.region) === kingdom));
    if (!here.length) continue;
    const rate = here.reduce((n, h) => n + (isMarch(h.region) ? CONSCRIPTION.march : CONSCRIPTION.kingdom), 0);
    const amount = Math.floor((Math.max(0, tithes?.get(guild) ?? 0) * rate) / seats.length + 1e-9);
    out.push({ guild, keys: here.map((h) => h.key).sort((a, b) => a - b), amount });
  }
  return out.sort((a, b) => (a.guild < b.guild ? -1 : a.guild > b.guild ? 1 : 0));
}

// Equals ROYAL_PAIR_DAY_MAX in siegeRef.js.
export const ROYAL_PAIR_DAY = 3;
export const ROYAL_LADDER_ROWS = 10;
export const ROYAL_WHY = Object.freeze({
  'royal-none': 'No Royal Tourney is proclaimed here this week.',
  'royal-over': 'That week\'s Royal Tourney has its champion already.',
  'ring-unsettled': 'Waiting for another contender\'s scouts to agree on the ring. Try again in a moment.',
});
export function settleRing(rows) {
  const seen = new Map();
  for (const r of rows ?? []) {
    const by = seen.get(r.field);
    if (by && by !== r.account) return r.field;
    seen.set(r.field, r.account);
  }
  return null;
}
export function royalStandings(bouts) {
  const by = new Map();
  const row = (a) => { let r = by.get(a); if (!r) by.set(a, r = { account: a, wins: 0, losses: 0, last: 0 }); return r; };
  for (const b of bouts ?? []) {
    const w = row(b.winner);
    w.wins++; w.last = Math.max(w.last, Number(b.at) || 0);
    row(b.loser).losses++;
  }
  return [...by.values()].filter((r) => r.wins > 0 || r.losses > 0)
    .sort((x, y) => y.wins - x.wins || x.losses - y.losses || x.last - y.last || (x.account < y.account ? -1 : 1));
}
export function royalTourneyLines(r) {
  if (!r) return [];
  const out = [`A Royal Tourney is proclaimed: a duel ladder all week at the castle's square, every blow refereed. The week's champion takes ${Number(r.prize ?? 0).toLocaleString('en-US')} Imperial Argents and the title for good.`];
  const rows = (r.ladder ?? []).map((x, i) => `${i + 1}. ${x.name || 'Someone'} - ${x.wins} won, ${x.losses} lost`);
  return [...out, ...(rows.length ? rows : ['No bout has been won yet.'])];
}

export const FEALTY = Object.freeze({ tribute: 0.05, reachShare: 0.5, breakStanding: STANDING_CHANGES.fealtyBroken });
export function fealtyKingdom(vassalHolds, liegeHolds) {
  if ((vassalHolds ?? []).some((h) => h.tier === 'crown')) return null;
  for (const k of crownsHeld(liegeHolds)) {
    if ((vassalHolds ?? []).some((h) => (isMarch(h.region) ? MARCHES[h.region].includes(k) : kingdomOf(h.region) === k))) return k;
  }
  return null;
}
export function fealtyReckoning(rows, charters) {
  const chartersOf = (g) => (charters ?? []).filter((h) => h.guild === g);
  const fealties = (rows ?? []).map((f) => ({ vassal: f.vassal, liege: f.liege, broken: f.state === 'breaking' ? f.broken_by : null, fits: !!fealtyKingdom(chartersOf(f.vassal), chartersOf(f.liege)) }));
  const liegeOf = new Map(fealties.filter((f) => f.fits && !f.broken).map((f) => [f.vassal, f.liege]));
  return {
    fealties,
    breakers: new Set(fealties.filter((f) => f.broken).map((f) => f.broken)),
    liegeReach: (guild, seat) => (liegeOf.has(guild) ? seatReach(seat, crownsHeld(chartersOf(liegeOf.get(guild)))) : 0),
  };
}
export const fealtyTribute = (tithe) => Math.floor(Math.max(0, Number(tithe) || 0) * FEALTY.tribute + 1e-9);
export const SEASON_WEEKS = 8;
export const pactUntil = (week, zero = null) => seasonOf(week, zero)?.end ?? (Math.floor(Math.max(0, week) / SEASON_WEEKS) + 1) * SEASON_WEEKS;
export function pledgeBarred(g, holder, { liege = null, vassals = [], pacts = [] } = {}) {
  if (!holder || holder === g) return null;
  if (holder === liege || vassals.includes(holder)) return 'fealty-pledge';
  if (pacts.includes(holder)) return 'pact-pledge';
  return null;
}
export const pactBrokenText = (breaker, other) => `${GuildWords(breaker)} has broken its Pact of non-aggression with ${guildWords(other)}.`;
export const SEAT_RED_S = 24 * 3600;
export const FEALTY_WHY = Object.freeze({
  'fealty-unfit': 'Fealty is sworn by a company holding a palace of a crown\'s kingdom (or a March it claims) to that crown\'s holder.',
  'fealty-none': 'There is no such offer of fealty.',
  'fealty-sworn': 'Your company is sworn already.',
  'fealty-pledged': 'One of you is pledged against the other\'s seat this week.',
  'fealty-pledge': 'Your company may not pledge against its liege\'s or its vassal\'s seat.',
  'pact-none': 'There is no such Pact.',
  'pact-signed': 'A Pact stands between your companies already.',
  'pact-self': 'A company makes no Pact with itself.',
  'pact-pledged': 'One of you is pledged against the other\'s seat this week.',
  'pact-pledge': 'Your company may not pledge against a seat its Pact partner holds.',
  'guild-unknown': 'There is no company by that tag.',
});
export const POLITICS_ACTS = Object.freeze({
  'fealty-accept': 'Accept', 'fealty-withdraw': 'Withdraw', 'fealty-break': 'Break fealty',
  'pact-accept': 'Sign', 'pact-withdraw': 'Withdraw', 'pact-break': 'Break the Pact',
  'fealty-decline': 'Decline', 'pact-decline': 'Decline',
});
export function politicsRows(p) {
  const rows = [];
  for (const f of p?.fealty ?? []) {
    const other = f.asVassal ? f.liege : f.vassal;
    if (f.state === 'sworn') {
      rows.push({ text: f.asVassal ? `Your company is sworn to ${guildWords(f.liege)}.` : `${GuildWords(f.vassal)} is sworn to your company.`, act: 'fealty-break', tag: other.tag });
    } else if (f.state === 'breaking') {
      rows.push({ text: `The fealty between ${guildWords(f.vassal)} and ${guildWords(f.liege)} ends at the Turning.`, act: null, tag: other.tag });
    } else if (f.mine) {
      rows.push({ text: f.asVassal ? `Your company offers to swear fealty to ${guildWords(f.liege)}.` : `Your company offers to take ${guildWords(f.vassal)} as its vassal.`, act: 'fealty-withdraw', tag: other.tag });
    } else {
      rows.push({ text: f.asVassal ? `${GuildWords(f.liege)} offers to take your company as its vassal.` : `${GuildWords(f.vassal)} offers to swear fealty to your company.`, act: 'fealty-accept', alt: 'fealty-decline', tag: other.tag });
    }
  }
  for (const c of p?.pacts ?? []) {
    if (c.state === 'signed') rows.push({ text: `A Pact of non-aggression with ${guildWords(c.with)}, until week ${c.until}. Breaking it early is announced to everyone.`, act: 'pact-break', tag: c.with.tag });
    else if (c.mine) rows.push({ text: `Your company offers ${guildWords(c.with)} a Pact of non-aggression.`, act: 'pact-withdraw', tag: c.with.tag });
    else rows.push({ text: `${GuildWords(c.with)} offers your company a Pact of non-aggression, until week ${c.until}.`, act: 'pact-accept', alt: 'pact-decline', tag: c.with.tag });
  }
  return rows;
}

export const SEASON_ZERO_WEEKS = 4;
export const SEASON_MONTHS = Object.freeze(['Morning Star', 'Sun\'s Dawn', 'First Seed', 'Rain\'s Hand', 'Second Seed', 'Midyear', 'Sun\'s Height', 'Last Seed', 'Hearthfire', 'Frostfall', 'Sun\'s Dusk', 'Evening Star']);
export const seasonZeroOf = (v) => (/^\d{1,7}$/.test(String(v ?? '').trim()) ? Number(String(v).trim()) : null);
export function seasonOf(week, zero) {
  if (zero == null || !Number.isSafeInteger(week) || week < zero) return null;
  if (week < zero + SEASON_ZERO_WEEKS) return { n: 0, start: zero, end: zero + SEASON_ZERO_WEEKS };
  const n = 1 + Math.floor((week - zero - SEASON_ZERO_WEEKS) / SEASON_WEEKS);
  const start = zero + SEASON_ZERO_WEEKS + (n - 1) * SEASON_WEEKS;
  return { n, start, end: start + SEASON_WEEKS };
}
/** @type {Array<[number, string]>} */
const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const roman = (k) => { let out = ''; for (const [v, s] of ROMAN) while (k >= v) { out += s; k -= v; } return out; };
export function seatSeasonName(n) {
  if (!Number.isSafeInteger(n) || n < 0) return null;
  if (n === 0) return 'Season 0';
  const round = Math.floor((n - 1) / SEASON_MONTHS.length) + 1;
  return `the Season of ${SEASON_MONTHS[(n - 1) % SEASON_MONTHS.length]}${round > 1 ? ` ${roman(round)}` : ''}`;
}
export const seasonEndingAt = (week, zero) => { const s = seasonOf(week, zero); return s && s.end === week + 1 ? s : null; };
export const seasonFloor = (week, zero) => seasonOf(week, zero)?.start ?? week - SIEGE_PAIR_WEEKS + 1;
export const seasonStanding = (standing) => STANDING_START + Math.trunc((Number(standing) - STANDING_START) / 2);
export function seasonTitles(season, holds) {
  if (!season || season.n < 1) return [];
  const out = [];
  for (const h of [...(holds ?? [])].sort((a, b) => a.key - b.key)) {
    if (h.tier === 'crown') out.push({ guild: h.guild, title: 'crowned', key: h.key });
    if (keptWholeSeason(season, h.since)) out.push({ guild: h.guild, title: 'keeper', key: h.key });
  }
  return out;
}
export const keptWholeSeason = (season, since) => !!season && Number(since) <= season.start + (season.n === 1 ? 1 : 0);
export const seasonRibbons = (titles) => [...new Set((titles ?? []).filter((t) => t.title === 'keeper').map((t) => t.guild))];
export const ribbonSeasonOf = (season) => (season && season.n >= 1 ? season.n - 1 : null);
export const seasonLine = (week, s) => (s ? `Week ${week - s.start + 1} of ${s.end - s.start} of ${seatSeasonName(s.n)}.` : null);
