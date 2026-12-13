// @ts-check
// Hold-ups on dangerous roads, the runtime. While the owner drives or leads a wagon loaded with trade goods, each new
// map pixel rolls rollHoldUp (roadDanger.js). A hold-up names the local outlaw band and asks: hand over the crates, or
// fight. Beat the band and nothing is lost; hand over, flee or die and they take a share of the crates, which wait in
// the band's camp chest (hideouts.js bandChest, through createCampCrates below) to be won back.
import { t } from '../../ui/textManager.js';
import { worldMinutes, skyMinutes } from '../../world/worldTick.js';
import { blightHere, cromwarkPeace } from '../../world/wild/cromwark.js';
import { wildHere, wildZoneKind } from '../../world/wildZone.js';
import { roadsDataPoint, dataPoint, PATH_TRACKS } from '../../world/pathData.js';
import { OUTLAW_REACH_PX } from '../../systems/livingWorld/outlaws.js';
import { NATIVE_PER_M } from '../../systems/livingWorld/trips.js';
import { YARD_TOWN_TYPES } from '../../world/merchantYards/merchantYards.js';
import { isLandGood } from './landGoods.js';
import { wagonHasTradeGoods } from './cargoLock.js';
import { tradeBook } from './tradeBook.js';
import {
  dangerAt, rollHoldUp, takeShare, fightStep, HOLDUP_TAKE, RIDERS_M, TOWN_SAFE_PX, FLEE_M, BAND_AHEAD_M, HOLDUP_FOES,
} from './roadDanger.js';

const BAND_RING_M = 3;
/** A band rides out this far from its hideout (map pixels, Chebyshev) to stop a wagon; farther, no hold-up. */
export const BAND_REACH_PX = 2 * OUTLAW_REACH_PX;

export const HOLDUP_TEXT = Object.freeze({
  stop: (/** @type {string} */ band) => t('trade.holdup.stop', '{band} block the road and want your crates.', { band: capital(band) }),
  ask: (/** @type {string} */ band) => t('trade.holdup.ask', '{band} block the road. Hand over a share of your crates, or fight?', { band: capital(band) }),
  get handOver() { return t('trade.holdup.handOver', 'H: Hand over the crates'); },
  get fight() { return t('trade.holdup.fight', 'F: Fight'); },
  handedOver: (/** @type {string} */ band, /** @type {number} */ n) => (n === 1
    ? t('trade.holdup.handedOverOne', 'You hand over 1 crate. {band} make off with it.', { band: capital(band) })
    : t('trade.holdup.handedOver', 'You hand over {n} crates. {band} make off with them.', { n, band: capital(band) })),
  won: (/** @type {string} */ band) => t('trade.holdup.won', 'You have beaten off {band}. Your cargo is safe.', { band }),
  fled: (/** @type {string} */ band, /** @type {number} */ n) => (n === 1
    ? t('trade.holdup.fledOne', 'You left your wagon to {band}. They took 1 crate.', { band })
    : t('trade.holdup.fled', 'You left your wagon to {band}. They took {n} crates.', { band, n })),
  died: (/** @type {string} */ band, /** @type {number} */ n) => (n === 1
    ? t('trade.holdup.diedOne', 'While you lay dead, {band} took 1 crate from your wagon.', { band })
    : t('trade.holdup.died', 'While you lay dead, {band} took {n} crates from your wagon.', { band, n })),
});
function capital(/** @type {string} */ s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

const crateCount = (/** @type {any[] | undefined} */ list) => (Array.isArray(list) ? list.filter(isLandGood).reduce((a, it) => a + Math.max(1, it.stackCount ?? 1), 0) : 0);
const cheb = (/** @type {{ px: number, py: number }} */ h, /** @type {{ x: number, y: number }} */ p) => Math.max(Math.abs(h.px - p.x), Math.abs(h.py - p.y));

/** @type {{ died: () => void } | null} */
let live = null;
/** The world's death presenter calls this: a hold-up under way when the owner dies takes its share. */
export const holdUpDied = () => { live?.died(); };

/**
 * @typedef {{ x: number, z: number }} Native
 * @param {{
 *   entity: () => any,
 *   ready: () => boolean,
 *   living: () => boolean,
 *   view: () => string,
 *   lowerView: () => void,
 *   driving: () => boolean,
 *   pixel: () => { x: number, y: number },
 *   here: () => (Native | null),
 *   roads: () => any,
 *   towns: () => Map<number, { px: number, py: number, type: number }>,
 *   hideoutsNear: (x: number, z: number) => any[],
 *   bandAt: (h: any, t: number) => any,
 *   peers: () => ({ feet: number[] }[] | null),
 *   scenePos: () => number[],
 *   forward: () => number[],
 *   feetAt: (x: number, z: number) => number[],
 *   spawn: (type: number, feet: number[], o: { yaw: number, level: number, gender: string }) => Promise<any>,
 *   remove: (rec: any) => void,
 *   inPool: (rec: any) => boolean,
 *   busy: () => boolean,
 *   ask: (lines: string[], options: { code: string, label: string, action: () => void }[]) => void,
 *   say: (text: string) => void,
 *   stopTravel: () => void,
 *   blight?: () => boolean,
 *   cromwark?: () => boolean,
 *   minutes?: () => number,
 *   sky?: () => number,
 *   book?: () => ReturnType<typeof tradeBook>,
 *   now?: () => number,
 *   rand?: () => number,
 * }} deps
 */
export function createHoldUpHost(deps) {
  const blight = deps.blight ?? blightHere;
  const cromwark = deps.cromwark ?? (() => wildHere() && cromwarkPeace(wildZoneKind()));
  const minutes = deps.minutes ?? worldMinutes;
  const sky = deps.sky ?? skyMinutes;
  const book = deps.book ?? tradeBook;
  const now = deps.now ?? (() => performance.now());
  const rand = deps.rand ?? Math.random;
  /** @type {Set<number> | null} */
  let townPixels = null;
  /** @type {number | null} */
  let lastPixel = null;
  let lastAt = -Infinity;
  /** The book the gap belongs to: a load or a new character starts the gap afresh. */
  let lastBook = /** @type {any} */ (null);
  /** @type {number | null} */
  let lastMs = null;
  /** @type {any} */
  let phase = null;

  function nearTown(/** @type {{ x: number, y: number }} */ p) {
    if (!townPixels?.size) {
      townPixels = new Set();
      for (const tw of deps.towns().values()) if (/** @type {readonly number[]} */ (YARD_TOWN_TYPES).includes(tw.type)) townPixels.add(tw.py * 1000 + tw.px);
    }
    for (let dy = -TOWN_SAFE_PX; dy <= TOWN_SAFE_PX; dy++) for (let dx = -TOWN_SAFE_PX; dx <= TOWN_SAFE_PX; dx++) if (townPixels.has((p.y + dy) * 1000 + p.x + dx)) return true;
    return false;
  }

  function riders() {
    const me = deps.scenePos();
    return (deps.peers() ?? []).some((q) => !(/** @type {any} */ (q).vn) && Math.hypot(q.feet[0] - me[0], q.feet[2] - me[2]) <= RIDERS_M);
  }

  /** The nearest hideout to `p`, within BAND_REACH_PX, whose band is about now, or null. */
  function bandNear(/** @type {any[]} */ hs, /** @type {{ x: number, y: number }} */ p, /** @type {number} */ tSky) {
    for (const h of hs.filter((x) => cheb(x, p) <= BAND_REACH_PX).sort((a, b) => cheb(a, p) - cheb(b, p))) {
      const band = deps.bandAt(h, tSky);
      if (band) return { h, band };
    }
    return null;
  }

  /** @param {{ x: number, y: number }} p */
  function maybeStart(p) {
    const entity = deps.entity();
    if (!deps.driving() || !wagonHasTradeGoods(entity)) return;
    const here = deps.here();
    if (!here) return;
    const tSky = sky();
    const hs = deps.hideoutsNear(here.x, here.z) ?? [];
    const net = deps.roads();
    const danger = dangerAt({
      px: p.x, py: p.y,
      onRoad: !!net && roadsDataPoint(net, p.x, p.y) !== 0,
      onTrack: !!net && dataPoint(net, PATH_TRACKS, p.x, p.y) !== 0,
      nearTown: nearTown(p),
      hideoutNear: hs.some((h) => cheb(h, p) <= OUTLAW_REACH_PX),
      blight: blight() || cromwark(),
    });
    if (!rollHoldUp({ danger, riders: riders(), sinceLastMin: minutes() - lastAt, crates: crateCount(entity.wagonItems), rand })) return;
    const found = bandNear(hs, p, tSky);
    if (!found) return;
    start(found.h, found.band, here);
  }

  function start(/** @type {any} */ h, /** @type {any} */ band, /** @type {Native} */ here) {
    lastAt = minutes();
    lastBook = book();
    phase = { step: 'ask', hideout: String(h.key), band, spot: { x: here.x, z: here.z }, book: book(), answered: false, foes: [], spawning: 0, awayS: 0 };
    try { deps.stopTravel(); } catch (e) { console.warn('[holdUp] the journey did not stop', /** @type {any} */ (e)?.message ?? e); }
    lowerView();
    deps.say(HOLDUP_TEXT.stop(band.name));
  }

  function askNow(/** @type {any} */ ph) {
    deps.ask([HOLDUP_TEXT.ask(ph.band.name)], [
      { code: 'KeyH', label: HOLDUP_TEXT.handOver, action: () => answer(ph, 'hand') },
      { code: 'KeyF', label: HOLDUP_TEXT.fight, action: () => answer(ph, 'fight') },
    ]);
  }

  function answer(/** @type {any} */ ph, /** @type {'hand'|'fight'} */ how) {
    if (phase !== ph || ph.answered) return;
    ph.answered = true;
    if (how === 'hand') { take('handedOver'); return; }
    ph.step = 'fight';
    fight(ph);
  }

  function fight(/** @type {any} */ ph) {
    const n = Math.min(HOLDUP_FOES[1], Math.max(HOLDUP_FOES[0], ph.band.people.length));
    const people = Array.from({ length: n }, (_, i) => ph.band.people[i % ph.band.people.length]);
    const me = deps.scenePos(), f = deps.forward();
    const cx = me[0] + f[0] * BAND_AHEAD_M, cz = me[2] + f[2] * BAND_AHEAD_M;
    const yaw = Math.atan2(-f[0], -f[2]);
    people.forEach((p, i) => {
      const a = (i / n) * Math.PI * 2;
      const feet = deps.feetAt(cx + Math.sin(a) * BAND_RING_M, cz + Math.cos(a) * BAND_RING_M);
      ph.spawning++;
      deps.spawn(p.cls, feet, { yaw, level: p.level, gender: p.sex }).then((rec) => {
        ph.spawning--;
        if (!rec) return;
        if (phase !== ph) { takeOut(rec); return; }
        if (rec.entity) rec.entity.name = p.name;
        ph.foes.push(rec);
      }).catch(() => { ph.spawning--; });
    });
  }

  function takeOut(/** @type {any} */ rec) {
    try { if (!rec.dead && deps.inPool(rec)) deps.remove(rec); } catch (e) { console.warn('[holdUp] a foe would not leave', /** @type {any} */ (e)?.message ?? e); }
  }

  /** The band takes its share from the wagon into the book, then the hold-up is over. @param {'handedOver'|'fled'|'died'} why */
  function take(why) {
    const ph = phase;
    phase = null;
    if (!ph) return;
    for (const rec of ph.foes) takeOut(rec);
    if (book() !== ph.book) return;
    // The day is worked out first: noteStolen refuses a bad day, and crates taken but not noted would be lost.
    const d = Math.floor(minutes() / 1440);
    const day = Number.isSafeInteger(d) && d >= 0 ? d : 0;
    const taken = takeShare(deps.entity()?.wagonItems, HOLDUP_TAKE, rand);
    ph.book.noteStolen(ph.hideout, taken, day);
    const n = crateCount(taken);
    deps.say(why === 'handedOver' ? HOLDUP_TEXT.handedOver(ph.band.name, n) : why === 'fled' ? HOLDUP_TEXT.fled(ph.band.name, n) : HOLDUP_TEXT.died(ph.band.name, n));
  }

  function step(/** @type {number} */ dt) {
    const ph = phase;
    // A load or a new game replaced the book (and the wagon with it): this hold-up belongs to the old game.
    if (book() !== ph.book) { phase = null; for (const rec of ph.foes) takeOut(rec); return; }
    // The band is not met at the Overworld view's pace: the view comes down first, and the box waits for it.
    if (!lowerView()) return;
    if (ph.step === 'ask') {
      if (!ph.answered && !deps.busy()) askNow(ph);
      return;
    }
    const here = deps.ready() ? deps.here() : null;
    const away = !here || Math.hypot(here.x - ph.spot.x, here.z - ph.spot.z) / NATIVE_PER_M > FLEE_M;
    const r = fightStep({ foes: ph.foes, spawning: ph.spawning, away, awayS: ph.awayS, dt });
    ph.awayS = r.awayS;
    if (r.end === 'fled') take('fled');
    else if (r.end === 'won') { phase = null; deps.say(HOLDUP_TEXT.won(ph.band.name)); }
  }

  /** Lowers the Overworld travel view if it is up; true once it is down. */
  function lowerView() {
    const v = deps.view();
    if (v === 'up' || v === 'rising') {
      try { deps.lowerView(); } catch (e) { console.warn('[holdUp] the travel view did not lower', /** @type {any} */ (e)?.message ?? e); }
      return false;
    }
    return !v || v === 'off';
  }

  const host = {
    /** Runs every frame, outdoors (postMotor) and indoors (indoorFrame); indoors counts as away from the wagon. */
    tick() {
      const ms = now();
      const dt = lastMs == null ? 0 : Math.max(0, (ms - lastMs) / 1000);
      lastMs = ms;
      if (phase) { step(dt); return; }
      if (book() !== lastBook) { lastBook = book(); lastAt = -Infinity; }
      // Hold-ups belong to the Living World: with it off no camp stands to win crates back from.
      if (!deps.ready() || !deps.living()) { lastPixel = null; return; }
      const p = deps.pixel();
      const key = p.y * 1000 + p.x;
      const prev = lastPixel;
      lastPixel = key;
      if (prev == null || prev === key) return;
      maybeStart(p);
    },
    died() { if (phase) take('died'); },
    get active() { return phase ? phase.step : null; },
    postMotor() { host.tick(); },
    indoorFrame() { host.tick(); },
    dispose() { if (live === host) live = null; },
  };
  live = host;
  return host;
}

/**
 * The camp chest's stolen crates. The book keeps every crate until it leaves the chest's pile, so a crate is never lost
 * to a save made while the camp stands, nor left behind when the camp is let go; `claimed` takes from the book only
 * what left the pile (whole stacks or part of one).
 * @param {() => ReturnType<typeof tradeBook>} [bookOf]
 */
export function createCampCrates(bookOf = tradeBook) {
  /** @type {WeakMap<object, { book: any, n: number, snap: string }>} */
  const laid = new WeakMap();
  const n = (/** @type {any} */ it) => Math.max(0, Math.floor(it?.stackCount ?? 1));
  return {
    /** The hideout's stolen crates, as copies to lay in its chest. @param {string} hideout @returns {object[]} */
    lay(hideout) {
      const b = bookOf();
      return b.stolen().filter((s) => s.hideout === hideout).map((s) => {
        laid.set(s.item, { book: b, n: n(s.item), snap: JSON.stringify(s.item) });
        return s.item;
      });
    },
    /**
     * Takes from the book the crates that left the pile since the last call.
     * @param {string} hideout @param {object[]} crates the laid crates @param {any[]} pileItems what the pile holds now
     */
    claimed(hideout, crates, pileItems) {
      const b = bookOf();
      /** @type {[{ book: any, n: number, snap: string }, number][]} */
      const gone = [];
      for (const it of crates) {
        const l = laid.get(it);
        if (!l || l.book !== b) continue;
        const left = pileItems.includes(it) ? n(it) : 0;
        if (left < l.n) gone.push([l, left]);
      }
      if (!gone.length) return;
      const rows = b.stolen().filter((s) => s.hideout === hideout).map((s) => ({ ...s, used: false }));
      b.takeStolen(hideout);
      for (const [l, left] of gone) {
        const row = rows.find((r) => !r.used && JSON.stringify(r.item) === l.snap);
        l.n = left;
        if (!row) continue;
        row.used = true;
        /** @type {any} */ (row.item).stackCount = left;
        l.snap = JSON.stringify(row.item);
      }
      for (const r of rows) if (n(r.item) > 0) b.noteStolen(hideout, [r.item], r.day);
    },
  };
}

/** The one camp-crate keeper for the running game (hideouts' chest deps in livingWorldHost.js). */
export const campCrates = createCampCrates();
