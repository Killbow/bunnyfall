// @ts-check
import { sharedClassicMinutes, wallMsForClassicMinutes } from './wire.js';
import { contentOn } from '../mods/contentOff.js';
import { GATE_COURTS_MAX } from './gateCourts.js';
import { GATE_ASPECTS, GATE_TRIALS, readGateMods, GATE_DIRE, gateDireLine, CAPTIVE_NAMES, validGatePortents, portentOf } from './gateMods.js';

// Every gate instant is a function of the shared clock alone, so clients and the relay compute the same ones.
// Equal to MINUTES_PER_DAY in src/world/gameDate.js, which this file does not import.
export const GATE_DAY_MINUTES = 1440;
export const GATE_OMEN_MINUTE = 17 * 60;
export const GATE_RISE_MINUTE = 19 * 60;
export const GATE_OPEN_MINUTE = 20 * 60;
export const GATE_SEAL_MINUTE = 22 * 60;
export const GATE_WRATH_MINUTE = 24 * 60;
export const GATE_EVERY_DAYS = 1;
export const GATE_RISE_MS = 20_000;
export const GATE_COLLAPSE_MS = 10_000;
export const GATE_SALT = 0x6a7e;

export const gameDayAt = (nowMs) => Math.floor(sharedClassicMinutes(nowMs) / GATE_DAY_MINUTES);
export const isGateDay = (day) => contentOn('dagonBreaches') && Number.isSafeInteger(day) && day >= 0 && day % GATE_EVERY_DAYS === 0;

/** @param {number} day */
export function gateTimes(day) {
  let t = _gateTimesOf.get(day);
  if (t) return t;
  const base = day * GATE_DAY_MINUTES;
  const at = (minute) => Math.round(wallMsForClassicMinutes(base + minute));
  t = Object.freeze({ day, omenAt: at(GATE_OMEN_MINUTE), riseAt: at(GATE_RISE_MINUTE), openAt: at(GATE_OPEN_MINUTE), sealAt: at(GATE_SEAL_MINUTE), wrathAt: at(GATE_WRATH_MINUTE) });
  if (_gateTimesOf.size >= 8) _gateTimesOf.delete(_gateTimesOf.keys().next().value);
  _gateTimesOf.set(day, t);
  return t;
}
const _gateTimesOf = new Map();

export const EVENT_OFF_DAYS = 100_000;
/** @type {ReturnType<typeof gateTimes>|null} */
let OFF_GATE_TIMES = null;

/** @param {number} nowMs */
export function gateAt(nowMs) {
  let day = gameDayAt(nowMs);
  if (!contentOn('dagonBreaches')) return (OFF_GATE_TIMES ??= gateTimes(EVENT_OFF_DAYS));
  if (isGateDay(day - 1) && nowMs < gateTimes(day - 1).wrathAt + GATE_COLLAPSE_MS) return gateTimes(day - 1);
  while (!isGateDay(day)) day++;
  return gateTimes(day);
}

export const GATE_PHASES = Object.freeze(['quiet', 'omen', 'rising', 'sealed', 'open', 'closed', 'collapsing', 'gone']);

/**
 * @param {{omenAt:number, riseAt:number, openAt:number, sealAt:number, wrathAt:number}|null} t
 * @param {number} nowMs
 * @param {number|null} [fellAt]
 */
export function gatePhase(t, nowMs, fellAt = null) {
  if (!t || !Number.isFinite(nowMs)) return 'quiet';
  const end = Number.isFinite(fellAt) && /** @type {number} */ (fellAt) >= t.openAt ? Math.min(/** @type {number} */ (fellAt), t.wrathAt) : t.wrathAt;
  if (nowMs >= end + GATE_COLLAPSE_MS) return 'gone';
  if (nowMs >= end) return 'collapsing';
  if (nowMs >= t.sealAt) return 'closed';
  if (nowMs >= t.openAt) return 'open';
  if (nowMs >= t.riseAt + GATE_RISE_MS) return 'sealed';
  if (nowMs >= t.riseAt) return 'rising';
  if (nowMs >= t.omenAt) return 'omen';
  return 'quiet';
}

export const gateStands = (phase) => phase === 'rising' || phase === 'sealed' || phase === 'open' || phase === 'closed' || phase === 'collapsing';
export const gateMarked = (phase) => phase !== 'quiet' && phase !== 'gone';

export function gateCountdown(t, nowMs, phase = gatePhase(t, nowMs)) {
  if (!t) return null;
  if (phase === 'omen' || phase === 'rising' || phase === 'sealed') return { to: 'open', ms: Math.max(0, t.openAt - nowMs) };
  if (phase === 'open') return { to: 'seal', ms: Math.max(0, t.sealAt - nowMs) };
  if (phase === 'closed') return { to: 'collapse', ms: Math.max(0, t.wrathAt - nowMs) };
  return null;
}

export const countdownWords = (cd) => (cd ? `${cd.to === 'open' ? 'opens' : cd.to === 'seal' ? 'seals' : 'collapses'} in ${countdownText(cd.ms)}` : null);

export function countdownText(ms) {
  const s = Math.max(0, Math.ceil((Number.isFinite(ms) ? ms : 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const GATE_ROOM = new RegExp(`^gate:(?:0|[1-9]\\d{0,8})(?:\\.(?:${Array.from({ length: GATE_COURTS_MAX - 1 }, (_, i) => i + 1).join('|')}))?$`);
/**
 * @param {number} day
 * @param {number} [court]
 */
export const gateRoomKey = (day, court = 0) => (court > 0 ? `gate:${day}.${court}` : `gate:${day}`);
export const isGateRoom = (key) => GATE_ROOM.test(String(key ?? ''));
export const gateDayOfRoom = (key) => (isGateRoom(key) ? Number(String(key).slice(5).split('.')[0]) : null);
export const gateCourtOfRoom = (key) => (isGateRoom(key) ? Number(String(key).split('.')[1] ?? 0) : null);
export const gateAdmits = (day, nowMs) => { const t = gateTimes(day); return isGateDay(day) && nowMs >= t.openAt && nowMs < t.sealAt; };
export const gateHolds = (day, nowMs) => { const t = gateTimes(day); return isGateDay(day) && nowMs >= t.openAt && nowMs < t.wrathAt + GATE_COLLAPSE_MS; };

// The same mix as hash32 in src/world/spawnedDungeons.js, which this file does not import.
export function gateHash(...ns) {
  let h = 0x811c9dc5;
  for (const n of ns) {
    h ^= n >>> 0;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12;
  }
  return h >>> 0;
}
export const gateRoll = (day, k) => gateHash(GATE_SALT, day, k);
const unit = (day, k) => gateRoll(day, k) / 4294967296;

export const gateIndex = (day) => Math.floor(day / GATE_EVERY_DAYS);

function bagRound(round, n) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = gateHash(GATE_SALT, round, 11, i) % (i + 1);
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

/**
 * @param {number} day
 * @param {number[]} regions
 */
export function pickGateRegion(day, regions) {
  const n = regions?.length ?? 0;
  if (!n) return null;
  const g = gateIndex(day);
  if (n <= 2) return regions[((g % n) + n) % n];
  const round = Math.floor(g / n), at = g - round * n;
  const bag = bagRound(round, n);
  if (bag[0] === bagRound(round - 1, n)[n - 1]) { const tmp = bag[0]; bag[0] = bag[1]; bag[1] = tmp; }
  return regions[bag[at]];
}
export const pickGatePixel = (day, pixels) => (pixels?.length ? pixels[gateRoll(day, 2) % pixels.length] : null);

// A map pixel's side in meters, equal to TERRAIN_SIZE in src/world/terrainSampler.js.
export const PIXEL_M = 819.2;
export const GATE_SPOT_SPREAD_M = 200;
export function gateSpotLocal(day) {
  const a = unit(day, 3) * 2 * Math.PI, r = Math.sqrt(unit(day, 4)) * GATE_SPOT_SPREAD_M;
  return [PIXEL_M / 2 + Math.cos(a) * r, PIXEL_M / 2 + Math.sin(a) * r];
}

export const gateYaw = (day) => unit(day, 8) * 2 * Math.PI;

export const OMEN_RING_PIXELS = 2;
export const OMEN_RING_SHIFT_PIXELS = 1.2;
/**
 * @param {number} day
 * @param {number} px
 * @param {number} py
 * @param {number[]} [spot]
 */
export function omenRing(day, px, py, spot = gateSpotLocal(day)) {
  const gx = px + spot[0] / PIXEL_M, gy = py + 1 - spot[1] / PIXEL_M;
  const a = unit(day, 6) * 2 * Math.PI, r = Math.sqrt(unit(day, 7)) * OMEN_RING_SHIFT_PIXELS;
  return { cx: gx + Math.cos(a) * r, cy: gy + Math.sin(a) * r, r: OMEN_RING_PIXELS, gx, gy };
}

export const GATE_BOSSES = Object.freeze([
  Object.freeze({ id: 'ruhn', name: 'Valkynaz Ruhn', title: 'Warden of the Burning Gate' }),
]);
/** @param {number} day */
export const gateBossOf = (day) => GATE_BOSSES[gateRoll(day, 5) % GATE_BOSSES.length];

const ASPECT_BAG = 12, TRIAL_BAG = 13, ROUND_BAG = 14, GATE_BAG = 15;
function shuffledRound(round, key, n) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = gateHash(GATE_SALT, round, key, i) % (i + 1);
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}
const marksApart = (x, y) => x.a !== y.a && !x.t.some((k) => y.t.includes(k));

/** @returns {ReadonlyArray<ReadonlyArray<string>>} */
function marksCycle() {
  if (_marksCycle) return _marksCycle;
  const nA = GATE_ASPECTS.length, nT = GATE_TRIALS.length;
  const nS = nT + (nT % 2);
  if (Math.floor(nT / 2) !== nA) throw new Error('gateLaw: the marks need two trials an aspect, or one over');
  const pi = shuffledRound(0, TRIAL_BAG, nT), sig = shuffledRound(0, ASPECT_BAG, nA), fo = shuffledRound(0, ROUND_BAG, nS - 1);
  const matchings = fo.map((i) => {
    const pairs = [[i, nS - 1]];
    for (let j = 1; j < nS / 2; j++) pairs.push([(i + j) % (nS - 1), (i - j + nS - 1) % (nS - 1)]);
    return pairs.filter((q) => q[0] < nT && q[1] < nT).map(([x, y]) => [pi[x], pi[y]].sort((u, v) => u - v));
  });
  const rounds = [];
  for (let s = 0; s < nA; s++) for (const m of matchings) rounds.push(m.map((t, j) => ({ a: sig[(j + s) % nA], t })));
  const seq = [];
  const place = (p, last) => {
    if (p === rounds.length) return marksApart(last, seq[0][0]);
    const R = shuffledRound(p, GATE_BAG, rounds[p].length).map((k) => rounds[p][k]);
    for (let f = 0; f < R.length; f++) {
      if (last && !marksApart(last, R[f])) continue;
      for (let l = R.length - 1; l >= 0; l--) {
        if (l === f) continue;
        seq[p] = [R[f], ...R.filter((_, k) => k !== f && k !== l), R[l]];
        if (place(p + 1, R[l])) return true;
      }
    }
    return false;
  };
  if (!place(0, null)) throw new Error('gateLaw: the marks have no cycle');
  _marksCycle = Object.freeze(seq.flat().map((g) => Object.freeze([GATE_ASPECTS[g.a].id, ...g.t.map((k) => GATE_TRIALS[k].id)])));
  return _marksCycle;
}
/** @type {ReadonlyArray<ReadonlyArray<string>>|null} */
let _marksCycle = null;
export const gateMarksCycleLength = () => marksCycle().length;

/**
 * @param {number} day
 * @returns {ReadonlyArray<string>}
 */
export function gateModsOf(day) {
  const c = marksCycle(), g = gateIndex(day);
  return c[((g % c.length) + c.length) % c.length];
}

export const PORTENT_BAG_KEY = 16;
export const PORTENT_BAG = Object.freeze(['vanguard', 'vanguard', 'sunder', 'sunder', 'captive', 'dire']);
export const marksCarryPortent = (md) => !(Array.isArray(md) && md.includes('legion'));
/** @type {number[]|null} */
let _carriers = null;
function carriersBefore() {
  if (_carriers) return _carriers;
  const c = marksCycle(), pre = [0];
  for (let i = 0; i < c.length; i++) pre.push(pre[i] + (marksCarryPortent(c[i]) ? 1 : 0));
  return (_carriers = pre);
}
/**
 * @param {number} day
 * @returns {ReadonlyArray<string>|null}
 */
export function gatePortentsOf(day) {
  if (!isGateDay(day)) return null;
  const c = marksCycle(), L = c.length, g = gateIndex(day), pos = ((g % L) + L) % L, q = Math.floor(g / L);
  if (!marksCarryPortent(c[pos])) return null;
  const pre = carriersBefore(), n = q * pre[L] + pre[pos];
  if (((n % 2) + 2) % 2 === 1) return null;
  const k = n / 2, round = Math.floor(k / PORTENT_BAG.length), at = k - round * PORTENT_BAG.length;
  const id = PORTENT_BAG[shuffledRound(round, PORTENT_BAG_KEY, PORTENT_BAG.length)[at]];
  return id === 'dire' ? GATE_DIRE : _portentOne(id);
}
const _onePortent = new Map();
const _portentOne = (id) => { let a = _onePortent.get(id); if (!a) { a = Object.freeze([id]); _onePortent.set(id, a); } return a; };

export const TITHE_ONE_IN = 5;
export const TITHE_AFTER_MS = 50_000;
export const TITHE_SPREAD_MS = 100_000;
export const gateTitheOf = (day) => (isGateDay(day) && gateRoll(day, 21) % TITHE_ONE_IN === 0 ? TITHE_AFTER_MS + (gateRoll(day, 22) % (TITHE_SPREAD_MS / 1000)) * 1000 : null);
export const captiveIndexOf = (day) => gateRoll(day, 23) % CAPTIVE_NAMES.length;
export const captiveNameOf = (day) => CAPTIVE_NAMES[captiveIndexOf(day)]();
export const portentsLine = (pt) => {
  const ok = validGatePortents(pt);
  if (!ok) return '';
  const lines = ok.map((id) => portentOf(id).line);
  return (ok.length > 1 ? [gateDireLine(), ...lines] : lines).join(' ');
};

export const riseLine = ({ near, left }) => `Dagon's Breach rises near ${near}. It opens in ${left}.`;
export const wrathLine = ({ near, boss }) => `The Covenant tears Dagon's Breach near ${near} shut. ${boss} is cast back into the Deadlands.`;
export const marksLine = ({ boss, md }) => {
  const { aspect, trials } = readGateMods(md);
  const names = trials.map((t) => t.name);
  const said = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '';
  return `${boss} comes ${aspect.epithet} tonight${said ? `, ${said}` : ''}.`;
};
