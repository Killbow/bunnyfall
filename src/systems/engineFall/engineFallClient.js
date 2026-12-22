// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the client's side of the `ef` frames, and the pure pieces of the Engine Fall
// host (engineFallHost.js): the word to say, how the circle looks, the omen's streak, the wave roster, the tracker
// lines and the board rows. Frames in arrive through net/onlineFrames/cells.js efFrame as `session.onEngine`.
import { validEngineIn, engineRelayGate, isCellRoom, isSocialRoom } from '../../net/wire.js';
import { EF_CIRCLE_R, EF_GATHER_MS, EF_BREAK_MS, EF_WAVES, engineTimes, engineFallN } from '../../net/engineFall/engineFallLaw.js';
import { EF_PHASES } from '../../net/engineFall/engineLedgerLaw.js';
import { EF_SITE_SALT } from '../../net/engineFall/engineSiteLaw.js';
import { gateHash } from '../../net/gateLaw.js';
import { starSiteId } from '../../world/wodShared.js';
import { MOBILE_TYPES as M } from '../../characters/mobileTypes.js';
import { t } from '../../ui/textManager.js';

export const EF_HERE_MS = 5000; // an enrolled fighter's `here`, well inside EF_SILENT_MS
export const EF_ASK_MS = 5000; // `site?` again while no site is known: the relay forgets its listeners on a hub wake
export const EF_IN_RETRY_MS = 2000;
export const EF_OUT_SLACK_M = 1.5; // a fighter is out only this far past the line, so a step on it is not a leave
export const EF_EDGE_GRACE_MS = 3000; // and only after standing past it this long: a stumble or a knock-back is not one
export const EF_LEFT_HOLD_MS = 5000; // a word out is believed this long before the relay's state says so
export const EF_WATCH_M = 150; // within this a watcher says `here`, which makes the relay tell it the fall's state
export const EF_STREAK_MS = 8000; // the last plunge of the omen's streak
export const EF_OMEN_K = 0.35; // how far along its path the streak creeps during the omen, before the plunge
export const EF_RING_W = 0.6; // m, the half width of the star circle's line
export const EF_RING_DIM = 0.3;
// A wave foe's site, written in Starfall's site shape so every client's foe stream carries it (world/wodShared.js
// WOD_SITE_RE), numbered far past any Starfall night so it can never be a star's.
export const EF_SITE_N0 = 1_000_000_000;
export const engineSiteId = (/** @type {number} */ n, /** @type {number} */ px, /** @type {number} */ py) => starSiteId(px, py, EF_SITE_N0 + n, 0);
export const engineFallKey = (/** @type {{ n: number, px: number, py: number }} */ s) => `${s.n}@${s.px},${s.py}`;

const FINISHED = Object.freeze(['held', 'lost', 'faded']);
const OPEN = Object.freeze(['waiting', 'gather', 'break']);
const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

/** @param {number} p */
export const enginePhaseName = (p) => EF_PHASES[p] ?? 'waiting';
export const engineFinished = (/** @type {string} */ phase) => FINISHED.includes(phase);
export const engineOpen = (/** @type {string} */ phase) => OPEN.includes(phase);
/** Before the first wave a step out (or a death, or silence) is not for the fall: the fighter may step back in. */
export const engineRejoins = (/** @type {string} */ phase) => phase === 'waiting' || phase === 'gather';
/**
 * Whether the hub is asked for the site now (`site?`, and the `call` in its first minute): from the omen until the
 * site is known or the fall closes, indoors as well as out.
 * @param {{ omenAt: number, closeAt: number }} T @param {number} now @param {boolean} siteKnown
 */
export const engineOmenAsks = (T, now, siteKnown) => !siteKnown && now >= T.omenAt && now < T.closeAt;

/**
 * The fall's phase as this client sees it: the relay's ledger once it has said one, else the clock's.
 * @param {number} n
 * @param {{ p: number } | null} st
 * @param {number} now
 */
export function engineLocalPhase(n, st, now) {
  if (st) return enginePhaseName(st.p);
  const T = engineTimes(n);
  if (now < T.omenAt) return 'none';
  if (now < T.fallAt) return 'omen';
  return now < T.closeAt ? 'waiting' : 'faded';
}

/**
 * The star circle: bright while it takes fighters, dim while a wave or the boss holds it shut, gone once decided.
 * @param {string} phase
 * @returns {{ open: boolean, fade: number }}
 */
export function engineCircleLook(phase) {
  if (engineOpen(phase)) return { open: true, fade: 1 };
  if (phase === 'wave' || phase === 'boss') return { open: false, fade: EF_RING_DIM };
  return { open: false, fade: 0 };
}

/**
 * The omen's sky: the red streak creeps in during the omen and plunges in its last seconds.
 * @param {number} n
 * @param {number} now
 * @returns {{ sky: 'none'|'omen'|'streak'|'fallen', k: number }}
 */
export function engineSkyAt(n, now) {
  const T = engineTimes(n), plunge = T.fallAt - EF_STREAK_MS;
  if (now < T.omenAt) return { sky: 'none', k: 0 };
  if (now < plunge) return { sky: 'omen', k: EF_OMEN_K * clamp01((now - T.omenAt) / (plunge - T.omenAt)) };
  if (now < T.fallAt) return { sky: 'streak', k: EF_OMEN_K + (1 - EF_OMEN_K) * clamp01((now - plunge) / EF_STREAK_MS) };
  return { sky: 'fallen', k: 1 };
}
export const engineBearing = (/** @type {number} */ n, /** @type {number} */ px, /** @type {number} */ py) => (gateHash(EF_SITE_SALT, n, px, py, 3) / 4294967296) * 2 * Math.PI;

/**
 * The one word this client says to the fall now, or null. `inside` is within the circle, `held` within it and
 * its slack; `me` is the relay's word that this account is in, `out` that it left (no second in once waves begin).
 * `edgeAt` is when an enrolled fighter last stepped past the slack (NaN within it): out after EF_EDGE_GRACE_MS, or on death.
 * @param {{ phase: string, inside: boolean, held: boolean, near: boolean, alive: boolean, me: boolean, out: boolean,
 *   now: number, inAt: number, hereAt: number, edgeAt?: number }} s
 * @returns {'in'|'out'|'here'|null}
 */
export function engineWordNow(s) {
  if (s.me) {
    if (engineFinished(s.phase)) return null;
    if (!s.alive) return 'out';
    if (!s.held && Number.isFinite(s.edgeAt) && s.now - /** @type {number} */ (s.edgeAt) >= EF_EDGE_GRACE_MS) return 'out';
    return s.now - s.hereAt >= EF_HERE_MS ? 'here' : null;
  }
  if (engineFinished(s.phase) || s.phase === 'none' || s.phase === 'omen') return null;
  if (s.inside && s.alive && !s.out && engineOpen(s.phase) && s.now - s.inAt >= EF_IN_RETRY_MS) return 'in';
  return s.near && s.now - s.hereAt >= EF_HERE_MS ? 'here' : null;
}

// Classic monsters keep their own levels and some need a metal to hit, so a band spawns only what its fighters hurt.
// Classes stand at the fall's level exactly.
export const ENGINE_ROSTERS = Object.freeze({
  1: Object.freeze([
    Object.freeze([M.Spider, M.GiantBat, M.Imp]),
    Object.freeze([M.Orc, M.Spriggan, M.Spider]),
    Object.freeze([M.Orc, M.Archer, M.Rogue]),
    Object.freeze([M.Barbarian, M.Orc, M.Warrior]),
  ]),
  2: Object.freeze([
    Object.freeze([M.OrcSergeant, M.SkeletalWarrior, M.Harpy]),
    Object.freeze([M.Zombie, M.SkeletalWarrior, M.Battlemage]),
    Object.freeze([M.FireAtronach, M.Spellsword, M.OrcSergeant]),
    Object.freeze([M.FireAtronach, M.OrcWarlord, M.Knight]),
  ]),
  3: Object.freeze([
    Object.freeze([M.Gargoyle, M.FireAtronach, M.OrcWarlord]),
    Object.freeze([M.IronAtronach, M.Daedroth, M.Battlemage]),
    Object.freeze([M.FireDaedra, M.Daedroth, M.Spellsword]),
    Object.freeze([M.FireDaedra, M.IronAtronach, M.Knight, M.Daedroth]),
  ]),
});
export const engineBand = (/** @type {number} */ lv) => (lv >= 15 ? 3 : lv >= 8 ? 2 : 1);
const EF_ROSTER_SALT = 0x4546_7277;

/**
 * Every pick is the fall's own roll, so any owner stands the same foes.
 * @param {number} n
 * @param {number} w
 * @param {number} count
 * @param {number} lv
 * @returns {number[]}
 */
export function engineWaveFoes(n, w, count, lv) {
  const roster = ENGINE_ROSTERS[engineBand(lv)][Math.max(1, Math.min(EF_WAVES, w | 0)) - 1];
  return Array.from({ length: Math.max(0, count | 0) }, (_, i) => roster[gateHash(EF_ROSTER_SALT, n, w, i) % roster.length]);
}

/**
 * Where a wave's foes land: spread around the crater, inside the circle.
 * @param {number} n
 * @param {number} w
 * @param {number} count
 * @returns {Array<[number, number, number]>} [dx, dz, yaw] about the circle's centre
 */
export function engineStandPlaces(n, w, count) {
  const a0 = (gateHash(EF_ROSTER_SALT, n, w, 0x51a) / 4294967296) * 2 * Math.PI, out = [];
  for (let i = 0; i < count; i++) {
    const a = a0 + (i / Math.max(1, count)) * 2 * Math.PI, r = EF_CIRCLE_R * (0.55 + 0.3 * ((gateHash(EF_ROSTER_SALT, n, w, i, 7) % 1000) / 1000));
    out.push(/** @type {[number, number, number]} */ ([Math.sin(a) * r, Math.cos(a) * r, a + Math.PI]));
  }
  return out;
}

const two = (v) => String(v).padStart(2, '0');
export const engineClock = (/** @type {number} */ ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${two(s % 60)}`; };

export const EF_TEXT = Object.freeze({
  title: () => t('engineFall.tracker.title', 'Engine Fall'),
  near: (place) => t('engineFall.tracker.near', 'Near {place}', { place }),
  falls: (time) => t('engineFall.phase.omen', 'Falls in {time}', { time }),
  waiting: () => t('engineFall.phase.waiting', 'Step into the red circle to start'),
  gather: (time) => t('engineFall.phase.gather', 'Gathering. The first wave comes in {time}', { time }),
  wave: (w, n, lv) => t('engineFall.phase.wave', 'Wave {w} of {n}, level {lv}', { w, n, lv }),
  slain: (k, of) => t('engineFall.phase.slain', '{k} of {of} slain', { k, of }),
  rest: (w, time) => t('engineFall.phase.break', 'Break. Wave {w} comes in {time}', { w, time }),
  boss: () => t('engineFall.phase.boss', 'The Orrery Heart wakes'),
  bossHp: (pct) => t('engineFall.phase.bossHp', 'The Orrery Heart: {pct}%', { pct }),
  held: () => t('engineFall.phase.held', 'The engine is held'),
  lost: () => t('engineFall.phase.lost', 'The engine is lost'),
  faded: () => t('engineFall.phase.faded', 'The engine has gone cold'),
  fighters: (n) => t('engineFall.tracker.fighters', '{n, plural, =0 {Nobody in the circle} one {1 fighter in the circle} other {# fighters in the circle}}', { n }),
  youIn: () => t('engineFall.tracker.youIn', 'You are in the circle'),
  youOut: () => t('engineFall.tracker.youOut', 'You are out for this fall'),
  edge: (time) => t('engineFall.tracker.edge', 'Back into the circle! Out in {time}', { time }),
  stepIn: () => t('engineFall.tracker.stepIn', 'Step in to fight'),
  shut: () => t('engineFall.tracker.shut', 'The circle is closed until the break'),
  left: (time) => t('engineFall.tracker.left', 'Goes cold in {time}', { time }),
  cinders: (n) => t('engineFall.tracker.cinders', 'Star Cinders: {n}', { n }),
  cindersHearts: (n, hearts) => t('engineFall.tracker.cindersHearts', 'Star Cinders: {n}, Heart Cinders: {hearts}', { n, hearts }),
  // Said once, in the world
  omen: (place, mins) => t('engineFall.say.omen', 'A red star is falling near {place}. It lands in {mins, plural, one {1 minute} other {# minutes}}.', { place, mins }),
  omenNoPlace: (mins) => t('engineFall.say.omenNoPlace', 'A red star is falling. It lands in {mins, plural, one {1 minute} other {# minutes}}.', { mins }),
  fell: (place) => t('engineFall.say.fell', 'An engine has fallen near {place}. Its circle is open.', { place }),
  gatherSay: () => t('engineFall.say.gather', 'The circle gathers. The first wave comes in a minute.'),
  waveSay: (w) => t('engineFall.say.wave', 'Wave {w}! The circle is closed.', { w }),
  breakSay: () => t('engineFall.say.break', 'The wave is broken. The circle opens.'),
  bossSay: () => t('engineFall.say.boss', 'The Orrery Heart wakes!'),
  heldSay: () => t('engineFall.say.held', 'The engine is held.'),
  lostSay: () => t('engineFall.say.lost', 'The engine is lost.'),
  inSay: () => t('engineFall.say.in', 'You step into the star circle.'),
  outSay: () => t('engineFall.say.out', 'You left the circle and cannot rejoin this fall.'),
  shutSay: () => t('engineFall.say.shut', 'The circle is closed. Wait for the break.'),
  // The event board
  comes: () => t('engineFall.board.comes', 'An engine falls'),
  comesSub: () => t('engineFall.board.comesSub', 'A red star crosses the sky ten minutes before'),
  falling: () => t('engineFall.board.falling', 'A red star is falling. Its circle opens where it lands'),
  burns: () => t('engineFall.board.burns', 'An engine burns'),
  burnsSub: () => t('engineFall.board.burnsSub', 'Step into its red circle to fight. It goes cold when this runs out'),
  wilds: () => t('engineFall.board.wilds', 'In the wilds'),
});

/**
 * The tracker's lines for the fall near the player. `edge` is the grace left (ms) while an enrolled fighter stands
 * past the line, else null.
 * @param {{ n: number, near: string }} site
 * @param {any} st the relay's last `st` for this fall, or null
 * @param {number} now
 * @param {{ out?: boolean, cinders?: number | null, hearts?: number, edge?: number | null }} [o]
 */
export function engineTrackerModel(site, st, now, { out = false, cinders = null, hearts = 0, edge = null } = {}) {
  const phase = engineLocalPhase(site.n, st, now), T = engineTimes(site.n);
  const me = st?.me === 1, nf = st?.nf ?? 0;
  let line = '', sub = '';
  if (phase === 'omen') line = EF_TEXT.falls(engineClock(T.fallAt - now));
  else if (phase === 'waiting') line = EF_TEXT.waiting();
  else if (phase === 'gather') line = EF_TEXT.gather(engineClock(st.at + EF_GATHER_MS - now));
  else if (phase === 'wave') { line = EF_TEXT.wave(st.w, EF_WAVES, st.lv); sub = EF_TEXT.slain(Math.min(st.kn, st.wz), st.wz); }
  else if (phase === 'break') line = EF_TEXT.rest(Math.min(EF_WAVES, st.w + 1), engineClock(st.at + EF_BREAK_MS - now));
  else if (phase === 'boss') line = Number.isFinite(st?.hp) && st?.mx > 0 ? EF_TEXT.bossHp(Math.ceil((st.hp / st.mx) * 100)) : EF_TEXT.boss();
  else if (phase === 'held') line = EF_TEXT.held();
  else if (phase === 'lost') line = EF_TEXT.lost();
  else if (phase === 'faded') line = EF_TEXT.faded();
  const done = engineFinished(phase);
  const atEdge = !done && me && Number.isFinite(edge);
  const you = done || phase === 'omen' ? '' : atEdge ? EF_TEXT.edge(engineClock(/** @type {number} */ (edge))) : me ? EF_TEXT.youIn() : out ? EF_TEXT.youOut() : engineOpen(phase) ? EF_TEXT.stepIn() : EF_TEXT.shut();
  return {
    title: EF_TEXT.title(),
    near: site.near ? EF_TEXT.near(site.near) : '',
    phase: line,
    wave: sub,
    fighters: done || phase === 'omen' || phase === 'waiting' ? '' : EF_TEXT.fighters(nf),
    you,
    left: phase === 'waiting' ? EF_TEXT.left(engineClock(T.closeAt - now)) : '',
    cinders: Number.isSafeInteger(cinders) && cinders >= 0 ? (hearts > 0 ? EF_TEXT.cindersHearts(cinders, hearts) : EF_TEXT.cinders(cinders)) : '',
    open: engineOpen(phase), held: phase === 'held', lost: phase === 'lost' || phase === 'faded', me, edge: atEdge,
  };
}

/**
 * The event board's rows: the next fall, named with its place once the relay has said the site, and the live one.
 * @param {number} now
 * @param {{ n: number, px: number, py: number, near: string } | null} site the current fall's site, if known
 * @param {string} phase the current fall's phase (engineLocalPhase)
 */
export function engineTimerRows(now, site, phase) {
  const rows = [];
  const n = site?.n ?? engineFallN(now), T = engineTimes(n);
  const where = site ? (site.near ? EF_TEXT.near(site.near) : EF_TEXT.wilds()) : null;
  const at = site ? { px: site.px, py: site.py } : {};
  const coming = (k, sub, w, a) => ({ id: `engine:${k}`, kind: 'engine', title: EF_TEXT.comes(), where: w, detail: sub, live: false, at: engineTimes(k).fallAt, until: null, since: engineTimes(k).omenAt, ...a });
  if (now < T.fallAt) rows.push(coming(n, site ? EF_TEXT.falling() : EF_TEXT.comesSub(), where, at));
  else {
    if (site && !engineFinished(phase) && (now < T.closeAt || phase !== 'waiting')) {
      const until = Math.max(T.closeAt, now + 1000);
      rows.push({ id: `engine:${n}`, kind: 'engine', title: EF_TEXT.burns(), where, detail: EF_TEXT.burnsSub(), live: true, at: until, until, since: T.fallAt, ...at });
    }
    rows.push(coming(n + 1, EF_TEXT.comesSub(), null, {}));
  }
  return rows;
}

/**
 * BUNNYFALL (2026-12-02, the owner: the fall needs a marker): the fall's mark on both maps (the parchment map's
 * `engines`, the World Map's Engine Falls layer), in eventMapMarks' shape. It stands from the omen, once the relay has
 * said the site, until the fall is held, lost or goes cold, as the event board's live row does.
 * @param {number} now
 * @param {{ n: number, px: number, py: number, near: string } | null} site the current fall's site, if known
 * @param {any} st the relay's last `st` for this fall, or null
 * @returns {{ key: string, px: number, py: number, label: string, tip: { title: string, lines: string[] } }[]}
 */
export function engineMapMarks(now, site, st) {
  if (!site) return [];
  const phase = engineLocalPhase(site.n, st, now), T = engineTimes(site.n);
  if (phase === 'none' || engineFinished(phase) || (phase === 'waiting' && now >= T.closeAt)) return [];
  const m = engineTrackerModel(site, st, now), where = site.near ? EF_TEXT.near(site.near) : EF_TEXT.wilds();
  const lines = [where, m.phase, m.fighters, m.left].filter(Boolean);
  return [{ key: `engine:${engineFallKey(site)}`, px: site.px, py: site.py, label: `${m.title}, ${where}`, tip: { title: m.title, lines } }];
}

/** The dev clock shift (`?efShift=<ms>`), read only in a dev build. */
export function engineShiftOf(/** @type {string} */ search, /** @type {boolean} */ dev) {
  if (!dev || typeof search !== 'string') return 0;
  let v = NaN;
  try { v = Number(new URLSearchParams(search).get('efShift')); } catch { v = NaN; }
  return Number.isFinite(v) ? Math.trunc(v) : 0;
}

/**
 * The socket an `ef` word leaves on: the social room's own (cell null), or the one of the cell the site stands in
 * (my own cell's or a halo's, as sendStar finds it).
 * @param {any} s an OnlineSession
 * @param {string|null} cell
 */
function engineSocket(s, cell) {
  if (!s?.engineOk) return null;
  if (cell == null) return isSocialRoom(s.room) && s.status === 'open' ? s._ws ?? null : null;
  if (!isCellRoom(cell)) return null;
  if (s._mine?.(cell)) return s.status === 'open' ? s._ws ?? null : null;
  const h = s._haloFor?.(cell);
  return h?.status === 'open' ? h.ws ?? null : null;
}
/** Whether an `ef` word to `cell` (null: the social room) would leave a socket now. */
export const engineReady = (/** @type {any} */ s, /** @type {string|null} */ cell = null) => {
  const ws = engineSocket(s, cell);
  return !!ws && !!s._welcomed?.has?.(ws);
};

/**
 * My `ef` word, through the wire's own law, on the relay's bucket (net/wire.js engineRelayGate), never to a relay
 * that would close the socket for it. A cell word first brings that socket my current pose, which the relay checks.
 * TRUE MEANS THE WORD LEFT THE SOCKET.
 * @param {any} s an OnlineSession
 * @param {Record<string, unknown>} word
 * @param {string|null} [cell]
 */
export function sendEngine(s, word, cell = null) {
  const w = validEngineIn(word);
  const ws = w ? engineSocket(s, cell) : null;
  if (!w || !ws || !s._welcomed?.has?.(ws)) return false;
  const now = typeof s._now === 'function' ? s._now() : Date.now();
  const gate = engineRelayGate(s._efBucket ?? null, now);
  if (!gate.pass) return false;
  if (cell != null) s._haloCurrent?.(ws);
  try { ws.send(JSON.stringify({ t: 'ef', ...w })); } catch { return false; }
  s._efBucket = gate.bucket;
  if (s.stats) s.stats.sent++;
  return true;
}
