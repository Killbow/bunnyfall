// @ts-check
import { GATE_SALT, gateHash, gateRoll, gateSpotLocal, gateYaw, gateTimes, isGateDay, PIXEL_M, GATE_COLLAPSE_MS } from './gateLaw.js';

export const RITE_MIN_M = 90;
export const RITE_MAX_M = 180;
export const RITE_OFF_APPROACH_DEG = 50;
export const RITE_REACH_M = 60;
// Equals PIXEL_UNITS over PIXEL_M, the native units in one meter (32768 / 819.2).
export const RITE_UNITS_PER_M = 40;
export const RITE_FAITHFUL_MIN = 6;
export const RITE_FAITHFUL_MAX = 8;
export const RITE_CAREERS = Object.freeze([128, 130, 132, 133]);
export const RITE_SUMMONER_CAREER = 131;
export const RITE_SUMMONER_HEALTH = 3;
export const RITE_HELPERS_MAX = 64;
export const RITE_WORD_MS = 5000;
export const RITE_OMEN_LINE = 'The faithful work their rite nearby. Kill their Summoner before the breach opens.';

const unit = (v) => v / 4294967296;

/** @param {number} day */
export function riteOffset(day) {
  const a = unit(gateRoll(day, 16)) * (90 - RITE_OFF_APPROACH_DEG) * (Math.PI / 180);
  const d = RITE_MIN_M + unit(gateRoll(day, 10)) * (RITE_MAX_M - RITE_MIN_M);
  const [sx, sz] = gateSpotLocal(day), yaw = gateYaw(day), c = Math.cos(yaw), s = Math.sin(yaw);
  const ux = PIXEL_M / 2 - sx, uz = PIXEL_M / 2 - sz;
  const across = c * ux - s * uz >= 0 ? 1 : -1, through = s * ux + c * uz >= 0 ? 1 : -1;
  return [across * d * Math.cos(a), through * d * Math.sin(a)];
}

/** @param {number} day */
export function riteLocalOf(day) {
  const [sx, sz] = gateSpotLocal(day), [lx, lz] = riteOffset(day);
  const yaw = gateYaw(day), c = Math.cos(yaw), s = Math.sin(yaw);
  return [sx + c * lx + s * lz, sz - s * lx + c * lz];
}

/**
 * @param {number} day
 * @param {number} px
 * @param {number} py
 */
export function riteNativeOf(day, px, py) {
  const [e, n] = riteLocalOf(day);
  return [px * PIXEL_M * RITE_UNITS_PER_M + e * RITE_UNITS_PER_M, (499 - py) * PIXEL_M * RITE_UNITS_PER_M + n * RITE_UNITS_PER_M];
}

export function riteNear(day, px, py, x, z) {
  const [cx, cz] = riteNativeOf(day, px, py);
  return Math.hypot(x - cx, z - cz) <= RITE_REACH_M * RITE_UNITS_PER_M;
}

export const riteWindow = (day) => { const t = gateTimes(day); return { from: t.omenAt, to: t.openAt }; };
export const riteHolds = (day, now) => { const w = riteWindow(day); return now >= w.from && now < w.to; };
export const RITE_GRACE_MS = 2000;
export const riteHeard = (day, now) => { const w = riteWindow(day); return now >= w.from && now < w.to + RITE_GRACE_MS; };
export const riteStands = (day, now, fellAt = null) => {
  const t = gateTimes(day);
  const end = Math.min(t.wrathAt, Number.isFinite(fellAt) ? fellAt : Infinity) + GATE_COLLAPSE_MS;
  return isGateDay(day) && now >= t.omenAt && now < end;
};

/** @param {number} day */
export function riteFaithfulOf(day) {
  const n = RITE_FAITHFUL_MIN + (gateRoll(day, 17) % (RITE_FAITHFUL_MAX - RITE_FAITHFUL_MIN + 1));
  const out = [{ career: RITE_SUMMONER_CAREER, summoner: true }];
  for (let i = 0; i < n; i++) out.push({ career: RITE_CAREERS[gateHash(GATE_SALT, day, 18, i) % RITE_CAREERS.length], summoner: false });
  return out;
}

let _rosterDay = null, _roster = [];
export function riteRosterFell(day, slain, fell) {
  if (!fell || !slain || typeof slain !== 'object') return false;
  if (_rosterDay !== day) {
    const want = new Map();
    for (const m of riteFaithfulOf(day)) if (!m.summoner) want.set(m.career, (want.get(m.career) ?? 0) + 1);
    _roster = [...want]; _rosterDay = day;
  }
  for (const [career, n] of _roster) if (!(Number.isSafeInteger(slain[career]) && slain[career] >= n)) return false;
  return true;
}

export const cageStands = (day, now) => { const t = gateTimes(day); return isGateDay(day) && now >= t.omenAt && now < t.wrathAt; };
