// @ts-check
// Engine Fall ledger law: one fall from circle enrolment to held, lost or faded. Pure and JSON-safe, so the relay
// runs it and checkpoints it, and the client reads its state.
import {
  EF_GATHER_MS, EF_BREAK_MS, EF_WAVES, EF_LOST_MS, EF_LEVEL_MAX, engineTimes, medianLevel, engineWaveSize,
} from './engineFallLaw.js';

export const EF_PHASES = Object.freeze(['waiting', 'gather', 'wave', 'break', 'boss', 'held', 'lost', 'faded']);
export const EF_SILENT_MS = 15_000; // no word from an enrolled fighter for this long puts them out

/**
 * @typedef {{ lv: number, in: boolean, said: number, waves: number }} EngineFighter
 * @typedef {{
 *   n: number, px: number, py: number, ph: string, at: number, w: number, wz: number, lv: number,
 *   owner: string, firstWaveAt: number, fighters: Record<string, EngineFighter>, kills: number,
 * }} EngineLedger
 */

/**
 * `at` is when the current phase began. `wz` is the foes in the current wave; at the boss it is the fighters in.
 * @param {{ n: number, px: number, py: number }} fall
 * @param {number} nowMs
 * @returns {EngineLedger}
 */
export function newEngineLedger({ n, px, py }, nowMs) {
  return { n, px, py, ph: 'waiting', at: nowMs, w: 0, wz: 0, lv: 1, owner: '', firstWaveAt: 0, fighters: {}, kills: 0 };
}

/** @param {EngineLedger} led */
export const engineEnrolOpen = (led) => led.ph === 'waiting' || led.ph === 'gather' || led.ph === 'break';

const live = (/** @type {EngineLedger} */ led) => Object.entries(led.fighters).filter(([, f]) => f.in);
const levelsIn = (/** @type {EngineLedger} */ led) => live(led).map(([, f]) => f.lv);
const finished = (/** @type {EngineLedger} */ led) => led.ph === 'held' || led.ph === 'lost' || led.ph === 'faded';

/** @param {EngineLedger} led @param {number} at */
function waveStarts(led, at) {
  led.w++; led.ph = 'wave'; led.at = at; led.kills = 0; // `kills` counts this wave's foes only
  if (!led.firstWaveAt) led.firstWaveAt = at;
  led.lv = medianLevel(levelsIn(led));
  led.wz = engineWaveSize(led.w, live(led).length);
}

/**
 * Before the first wave a fighter who goes out (a step, a death, silence) is only taken off the list and may come
 * back; once none are left the fall waits again for someone to start it. From the first wave on, out is for the fall.
 * @param {EngineLedger} led
 */
const gathering = (led) => led.ph === 'gather' && !led.firstWaveAt;

/** @param {EngineLedger} led @param {number} nowMs */
function regather(led, nowMs) {
  for (const [a, f] of Object.entries(led.fighters)) if (!f.in) delete led.fighters[a];
  handOwner(led);
  if (!live(led).length) { led.ph = 'waiting'; led.at = nowMs; led.owner = ''; }
}

/** @param {EngineLedger} led */
function handOwner(led) {
  const o = led.fighters[led.owner];
  if (o && o.in) return;
  let best = '';
  let said = -1;
  for (const [a, f] of live(led)) if (f.said > said) { said = f.said; best = a; }
  led.owner = best;
}

/**
 * Advance the clock: silent fighters go out, the owner is handed on, phases run on, and the fall goes lost or faded.
 * @param {EngineLedger} led
 * @param {number} nowMs
 * @returns {void}
 */
export function stepEngine(led, nowMs) {
  if (finished(led)) return;
  if (led.ph === 'waiting') {
    if (nowMs >= engineTimes(led.n).closeAt) { led.ph = 'faded'; led.at = nowMs; }
    return;
  }
  for (const f of Object.values(led.fighters)) if (f.in && nowMs - f.said >= EF_SILENT_MS) f.in = false;
  if (gathering(led)) {
    regather(led, nowMs);
    if (led.ph === 'waiting') return;
  }
  handOwner(led);
  if (!live(led).length) { led.ph = 'lost'; led.at = nowMs; return; }
  if (led.firstWaveAt && nowMs >= led.firstWaveAt + EF_LOST_MS) { led.ph = 'lost'; led.at = nowMs; return; }
  for (let i = 0; i < 2 * EF_WAVES + 2; i++) {
    if (led.ph === 'gather' && nowMs >= led.at + EF_GATHER_MS) waveStarts(led, led.at + EF_GATHER_MS);
    else if (led.ph === 'break' && nowMs >= led.at + EF_BREAK_MS) {
      const at = led.at + EF_BREAK_MS;
      if (led.w >= EF_WAVES) { led.ph = 'boss'; led.at = at; led.lv = medianLevel(levelsIn(led)); led.wz = live(led).length; }
      else waveStarts(led, at);
    } else break;
  }
}

/**
 * Fold one word. `acct` is null for the relay itself, the only voice that may say `fell`.
 * @param {EngineLedger} led
 * @param {string | null} acct
 * @param {{ k: string, lv?: unknown, w?: unknown }} word
 * @param {number} nowMs
 * @returns {boolean} whether the word was taken
 */
export function foldEngineWord(led, acct, word, nowMs) {
  if (!word || typeof word !== 'object') return false;
  stepEngine(led, nowMs);
  if (word.k === 'fell') {
    if (acct !== null || led.ph !== 'boss') return false;
    led.ph = 'held'; led.at = nowMs;
    return true;
  }
  if (acct === null || finished(led)) return false;
  const f = Object.prototype.hasOwnProperty.call(led.fighters, acct) ? led.fighters[acct] : undefined;
  if (word.k === 'in') {
    if (!engineEnrolOpen(led)) return false;
    if (typeof word.lv !== 'number' || !Number.isInteger(word.lv)) return false;
    const lv = Math.max(1, Math.min(EF_LEVEL_MAX, word.lv));
    if (f) { // already in: a repeat refreshes; one who went out after the first wave stays out for this fall
      if (!f.in) return false;
      f.lv = lv; f.said = nowMs;
      return true;
    }
    led.fighters[acct] = { lv, in: true, said: nowMs, waves: 0 };
    if (led.ph === 'waiting') { led.ph = 'gather'; led.at = nowMs; }
    if (!led.owner) led.owner = acct;
    return true;
  }
  if (!f || !f.in) return false;
  f.said = nowMs;
  if (word.k === 'here') return true;
  if (word.k === 'out') {
    f.in = false;
    if (gathering(led)) regather(led, nowMs);
    else handOwner(led);
    stepEngine(led, nowMs);
    return true;
  }
  if (acct !== led.owner || led.ph !== 'wave' || word.w !== led.w) return false;
  if (word.k === 'kill') { led.kills++; return true; }
  if (word.k === 'clear') {
    for (const [, g] of live(led)) g.waves++;
    led.ph = 'break'; led.at = nowMs;
    return true;
  }
  return false;
}

/**
 * What each fighter earned: waves cleared while in, and the boss for those still in when it fell.
 * @param {EngineLedger} led
 * @returns {Array<{ acct: string, waves: number, boss: boolean }>}
 */
export function engineEarned(led) {
  return Object.entries(led.fighters).map(([acct, f]) => ({ acct, waves: f.waves, boss: led.ph === 'held' && f.in }));
}
