import { CRIMES } from './crimes.js';
import {
  legalRepOf, changeLegalRep, LEGAL_REP_MAX, BASE_PENALTY, PENALTY_PER_LEGAL_REP_POINT, MIN_PENALTY, MAX_PENALTY,
  raisePeopleForAnswer,
} from './court.js';
import { SEVERE_PUNISHMENT_BANISHED } from '../characters/encounters.js';
import { skyMinuteOfEvent, eventMinuteOfSky } from '../weather/skyCalendar.js';

export const KNOWN_CRIMINAL_BELOW = -10;
export const CHALLENGE_COOLDOWN_MINUTES = 120;
export const CHALLENGE_GRACE_MINUTES = 1440;
export const BANISHMENT_MINUTES = 30 * 1440;
export const banishmentEnd = (worldNow) => eventMinuteOfSky(skyMinuteOfEvent(worldNow) + BANISHMENT_MINUTES);
// Float rounding must not read a banishment's last day as one more.
const CALENDAR_EPSILON_MINUTES = 1e-3;
export const PENANCE_POINTS = 5;
export const PENANCE_BASE_PRICE = 200;
export const PARDON_BASE_PRICE = 2500;
export const CONTRACT_LEGAL_GAIN = 2;

export function standingOf(player) {
  if (!player.standing || typeof player.standing !== 'object') player.standing = {};
  const s = player.standing;
  for (const k of ['challengeAt', 'graceUntil', 'penance', 'pardons', 'warned']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  return s;
}
export function snapshotStanding(player) {
  const s = standingOf(player);
  return { challengeAt: { ...s.challengeAt }, graceUntil: { ...s.graceUntil }, penance: { ...s.penance }, pardons: { ...s.pardons }, warned: { ...s.warned } };
}
export function restoreStanding(player, snap) {
  player.standing = {};
  const s = standingOf(player);
  const num = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => Number.isFinite(v)));
  Object.assign(s.challengeAt, num(snap?.challengeAt));
  Object.assign(s.graceUntil, num(snap?.graceUntil));
  Object.assign(s.penance, num(snap?.penance));
  Object.assign(s.pardons, num(snap?.pardons));
  Object.assign(s.warned, num(snap?.warned));
  return s;
}

export function banish(player, regionIndex, worldNow) {
  const r = player.regionConditions?.[regionIndex];
  if (!r) return false;
  r.severePunishmentFlags |= SEVERE_PUNISHMENT_BANISHED;
  r.banishedUntil = Number.isFinite(worldNow) ? banishmentEnd(worldNow) : null;
  return true;
}
export function liftBanishment(player, regionIndex) {
  const r = player.regionConditions?.[regionIndex];
  if (!r) return;
  r.severePunishmentFlags &= ~SEVERE_PUNISHMENT_BANISHED;
  r.banishedUntil = null;
}
export function isBanished(player, regionIndex, worldNow) {
  const r = player.regionConditions?.[regionIndex];
  if (!r || (r.severePunishmentFlags & SEVERE_PUNISHMENT_BANISHED) === 0) return false;
  // While the world clock is untrusted, a banished character stays banished and nothing is stamped or lifted.
  if (!Number.isFinite(worldNow)) return true;
  // A banishment saved before timed terms carries no end, so it gets thirty days from its first read.
  if (!Number.isFinite(r.banishedUntil)) r.banishedUntil = banishmentEnd(worldNow);
  if (worldNow >= r.banishedUntil) { liftBanishment(player, regionIndex); return false; }
  return true;
}
export function banishmentLeft(player, regionIndex, worldNow) {
  if (!isBanished(player, regionIndex, worldNow)) return 0;
  if (!Number.isFinite(worldNow)) return NaN;
  return player.regionConditions[regionIndex].banishedUntil - worldNow;
}
export function banishmentDaysLeft(player, regionIndex, worldNow) {
  const left = banishmentLeft(player, regionIndex, worldNow);
  if (!Number.isFinite(left) || left <= 0) return left;
  const span = skyMinuteOfEvent(worldNow + left) - skyMinuteOfEvent(worldNow);
  return Math.max(1, Math.ceil((span - CALENDAR_EPSILON_MINUTES) / 1440));
}
export function pardonPrice(player, regionIndex) {
  return PARDON_BASE_PRICE * ((standingOf(player).pardons[regionIndex] ?? 0) + 1);
}
export function grantPardon(player, regionIndex, ownNow) {
  liftBanishment(player, regionIndex);
  const s = standingOf(player);
  s.pardons[regionIndex] = (s.pardons[regionIndex] ?? 0) + 1;
  grantGrace(player, regionIndex, ownNow);
}

export function knownCriminal(player, regionIndex, { ownNow = 0, worldNow = ownNow } = {}) {
  return legalRepOf(player, regionIndex) < KNOWN_CRIMINAL_BELOW || isBanished(player, regionIndex, worldNow);
}
export function challengeDue(player, regionIndex, { ownNow, worldNow = ownNow }) {
  if (!knownCriminal(player, regionIndex, { ownNow, worldNow })) return false;
  const s = standingOf(player);
  if (ownNow < (s.challengeAt[regionIndex] ?? -Infinity) + CHALLENGE_COOLDOWN_MINUTES) return false;
  return ownNow >= (s.graceUntil[regionIndex] ?? -Infinity);
}
export function noteChallenge(player, regionIndex, ownNow) { standingOf(player).challengeAt[regionIndex] = ownNow; }
export function grantGrace(player, regionIndex, ownNow) { standingOf(player).graceUntil[regionIndex] = ownNow + CHALLENGE_GRACE_MINUTES; }
export function patrolHalts(player, regionIndex, { ownNow, worldNow = ownNow }) {
  return knownCriminal(player, regionIndex, { ownNow, worldNow }) && ownNow >= (standingOf(player).graceUntil[regionIndex] ?? -Infinity);
}
export function settleChallenge(player, regionIndex) { return mendToLine(player, regionIndex, 'fine'); }
/**
 * @param {any} player
 * @param {number} regionIndex
 * @param {{ from?: number | null, ownNow?: number | null }} [at]
 */
export function sentenceMends(player, regionIndex, { from = null, ownNow = null } = {}) {
  if (ownNow != null && ownNow < (standingOf(player).graceUntil[regionIndex] ?? -Infinity)) return 0;
  return mendToLine(player, regionIndex, 'served', from == null ? Infinity : Math.max(0, KNOWN_CRIMINAL_BELOW - from));
}
function mendToLine(player, regionIndex, kind, most = Infinity) {
  const rep = legalRepOf(player, regionIndex);
  const pts = rep < KNOWN_CRIMINAL_BELOW ? Math.min(PENANCE_POINTS, KNOWN_CRIMINAL_BELOW - rep, most) : 0;
  if (pts) { changeLegalRep(player, regionIndex, pts, { kind }); raisePeopleForAnswer(player, regionIndex, pts); }
  return pts;
}
export function challengeFine(player, regionIndex, { ownNow = 0, worldNow = ownNow } = {}) {
  const t = CRIMES.Criminal_Conspiracy - 1;
  const rep = Math.min(0, legalRepOf(player, regionIndex));
  const amount = Math.min(MAX_PENALTY[t], Math.max(MIN_PENALTY[t], BASE_PENALTY[t] - PENALTY_PER_LEGAL_REP_POINT[t] * rep));
  const fine = 40 * Math.trunc(amount / 40);
  return isBanished(player, regionIndex, worldNow) ? fine * 2 : fine;
}

export const WARNABLE_CRIMES = Object.freeze([CRIMES.Attempted_Breaking_And_Entering, CRIMES.Trespassing, CRIMES.Vagrancy, CRIMES.Pickpocketing]);
export function warningDue(player, regionIndex, crime, { ownNow = 0, worldNow = ownNow } = {}) {
  if (!WARNABLE_CRIMES.includes(crime)) return false;
  if (knownCriminal(player, regionIndex, { ownNow, worldNow })) return false;
  return !Number.isFinite(standingOf(player).warned[regionIndex]);
}
export function noteWarning(player, regionIndex, ownNow) { standingOf(player).warned[regionIndex] = ownNow; }

export function penancePrice(player, regionIndex) {
  return PENANCE_BASE_PRICE * ((standingOf(player).penance[regionIndex] ?? 0) + 1);
}
export const penanceHelps = (player, regionIndex) => legalRepOf(player, regionIndex) < 0;
export function doPenance(player, regionIndex) {
  const rep = legalRepOf(player, regionIndex);
  const points = rep < 0 ? Math.min(PENANCE_POINTS, -rep) : 0;
  if (points) { changeLegalRep(player, regionIndex, points, { kind: 'penance' }); raisePeopleForAnswer(player, regionIndex, points); }
  const s = standingOf(player);
  s.penance[regionIndex] = (s.penance[regionIndex] ?? 0) + 1;
  return points;
}
export function rewardContract(player, regionIndex) {
  const rep = legalRepOf(player, regionIndex);
  const points = Math.max(0, Math.min(CONTRACT_LEGAL_GAIN, LEGAL_REP_MAX - rep));
  if (points) changeLegalRep(player, regionIndex, points, { kind: 'contract' });
  return points;
}
