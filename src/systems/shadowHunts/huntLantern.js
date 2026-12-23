// @ts-check
// The Hooded Lantern on the shadow hunts: while it is the player's lit light it counts as used for the hunters'
// waking (bestiary/bossWiring.js noteBossUse); lighting it tells which way the flame leans, toward the nearest
// hunter's spot tonight, and how far; and by night, close to a spot, it shows the hunter's tracks on the ground,
// leading in to where it waits. Created by the boss wiring, so no host grows. Card: tools/codex/cards/shadow-hunts.md.
import { registry } from '../../bestiary/registry.js';
import { bossSiteNow, bossRoams, roamDay } from '../../bestiary/roams.js';
import { hourIn } from '../../bestiary/waking.js';
import { HUNT_SPOTS } from '../../bestiary/huntSpots.js';
import { isHoodedLantern, HOODED_LANTERN_KEY } from '../../items/hoodedLantern.js';
import { addKitDraw } from '../../bestiary/kitDraws.js';
import { t } from '../../ui/textManager.js';

export const HUNT_NIGHT = Object.freeze([20, 4]);     // the hours the hunters come out (huntSpots.js HUNT_WAKING)
export const NATIVE_PER_M = 40;
export const TRACKS_SEEN_M = 160;     // by night, within this of a spot, the lantern shows the tracks
export const TRACKS_LONG_M = 140;     // the trail starts this far out and ends at the spot
export const TRACKS_STEP_M = 7;
export const TRACK_SIZE = 0.3;
export const CLOSE_M = 400;           // the lantern's words: close
export const NEAR_M = 2000;           // near; past it, far
const TRACK_ARCHIVE = 9947;           // the kit's orb (bestiary/kitShots.js KIT_SHOT_ARCHIVE), a dark mote on the ground

const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const DIR_TEXT = Object.freeze({
  north: () => t('hunt.dir.n', 'north'), 'north-east': () => t('hunt.dir.ne', 'north-east'), east: () => t('hunt.dir.e', 'east'),
  'south-east': () => t('hunt.dir.se', 'south-east'), south: () => t('hunt.dir.s', 'south'), 'south-west': () => t('hunt.dir.sw', 'south-west'),
  west: () => t('hunt.dir.w', 'west'), 'north-west': () => t('hunt.dir.nw', 'north-west'),
});
const dirText = (d) => (/** @type {any} */ (DIR_TEXT)[d]?.() ?? d);

export const HUNT_TEXT = Object.freeze({
  day: () => t('hunt.lantern.day', 'The flame burns straight. The hunters only come out after dark.'),
  none: () => t('hunt.lantern.none', 'The flame burns straight. No hunter walks the roads tonight.'),
  far: (dir, side, near) => t('hunt.lantern.far', 'The flame leans {dir}. A hunter waits far off, on the road {side} of {near}.', { dir: dirText(dir), side: dirText(side), near }),
  near: (dir, side, near) => t('hunt.lantern.near', 'The flame leans hard {dir}. A hunter is near, on the road {side} of {near}.', { dir: dirText(dir), side: dirText(side), near }),
  close: (dir) => t('hunt.lantern.close', 'The flame pulls {dir}. The hunter is close. Look for its tracks.', { dir: dirText(dir) }),
  tracks: () => t('hunt.lantern.tracks', 'Dark tracks show on the ground in the lantern light.'),
});

/** The bearing from one native point to another, as one of eight words (native z grows north). @param {number[]} from @param {number[]} to */
export function bearingWord(from, to) {
  const a = Math.atan2(to[0] - from[0], to[1] - from[1]);   // 0 north, clockwise
  return DIRS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

/** The switched-on roaming hunters. */
export const huntFiles = () => registry.all().filter((f) => registry.bossOn(f) && bossRoams(f));

/** Tonight's spots: each hunter's site and its spot's words. @param {number} nowMs @param {() => readonly any[]} [files] */
export function huntSpotsTonight(nowMs, files = huntFiles) {
  return files().map((f) => {
    const site = bossSiteNow(f, nowMs), at = site.wild.at;
    const spot = HUNT_SPOTS.find((s) => s.at[0] === at[0] && s.at[1] === at[1]) ?? null;
    return { slug: f.slug, at, r: site.wild.r, near: spot?.near ?? '', side: spot?.side ?? '' };
  });
}

/** The nearest of tonight's spots to a native point, with its distance in metres. @param {number[]} me @param {ReturnType<typeof huntSpotsTonight>} spots */
export function nearestSpot(me, spots) {
  let best = null, bestM = Infinity;
  for (const s of spots) { const m = Math.hypot(s.at[0] - me[0], s.at[1] - me[1]) / NATIVE_PER_M; if (m < bestM) { best = s; bestM = m; } }
  return best ? { ...best, m: bestM } : null;
}

/** What the flame says when lit. @param {{ me: number[], hour: number, nowMs: number, files?: () => readonly any[] }} o */
export function lanternWords({ me, hour, nowMs, files }) {
  if (!hourIn(/** @type {[number, number]} */ ([...HUNT_NIGHT]), hour)) return HUNT_TEXT.day();
  const s = nearestSpot(me, huntSpotsTonight(nowMs, files));
  if (!s) return HUNT_TEXT.none();
  const dir = bearingWord(me, s.at);
  return s.m <= CLOSE_M ? HUNT_TEXT.close(dir) : s.m <= NEAR_M ? HUNT_TEXT.near(dir, s.side, s.near) : HUNT_TEXT.far(dir, s.side, s.near);
}

/**
 * A spot's trail on a day: native points from TRACKS_LONG_M out to the spot, on a bearing seeded by the day and the
 * hunter, so each night's trail comes in from its own side. @param {number[]} at @param {number} day @param {string} slug
 */
export function trailOf(at, day, slug) {
  let h = 0x811c9dc5 ^ (day | 0);
  for (const c of slug) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  const a = ((h >>> 0) / 4294967296) * Math.PI * 2;
  const out = [];
  for (let m = TRACKS_LONG_M; m >= TRACKS_STEP_M; m -= TRACKS_STEP_M) {
    const wob = Math.sin(m * 0.09 + a * 3) * 4;   // the steps wander a little either side of the line
    out.push([at[0] + (Math.sin(a) * m + Math.cos(a) * wob) * NATIVE_PER_M, at[1] + (Math.cos(a) * m - Math.sin(a) * wob) * NATIVE_PER_M]);
  }
  return out;
}

/**
 * @param {{ player: any, here: () => number[]|null, hour: () => number, outdoors: () => boolean, say: (text: string) => void,
 *   use: (key: string) => void, toScene: (at: number[]) => number[]|null, renderer?: any, now?: () => number,
 *   addListener?: (fn: (entity: any, now: any, was: any) => void) => () => void }} deps
 */
export function createHuntLantern(deps) {
  const now = deps.now ?? (() => Date.now());
  const lit = () => isHoodedLantern(deps.player?.lightSource);
  let saidTracks = '';
  const speak = () => {
    const me = deps.here();
    if (me) deps.say(lanternWords({ me, hour: deps.hour(), nowMs: now() }));
  };
  const unlisten = deps.addListener?.((entity, item) => { if (entity === deps.player && isHoodedLantern(item) && deps.outdoors()) speak(); }) ?? (() => {});

  /** The trails to draw now: by night, lit, outdoors, within TRACKS_SEEN_M of a spot. */
  function trailsHere() {
    if (!lit() || !deps.outdoors() || !hourIn(/** @type {[number, number]} */ ([...HUNT_NIGHT]), deps.hour())) return [];
    const me = deps.here();
    if (!me) return [];
    const day = roamDay(now()), out = [];
    for (const s of huntSpotsTonight(now())) {
      if (Math.hypot(s.at[0] - me[0], s.at[1] - me[1]) / NATIVE_PER_M > TRACKS_SEEN_M + TRACKS_LONG_M) continue;
      out.push({ slug: s.slug, day, points: trailOf(s.at, day, s.slug) });
    }
    return out;
  }

  const marks = [];
  const undraw = addKitDraw(() => {
    const r = deps.renderer;
    if (!r?.createBillboardBatch) return [];
    const out = [];
    for (const trail of trailsHere()) {
      const key = `${trail.slug}:${trail.day}`;
      if (saidTracks !== key) { saidTracks = key; deps.say(HUNT_TEXT.tracks()); }
      for (const p of trail.points) {
        const q = deps.toScene(p);
        if (!q) continue;
        const b = marks[out.length] ?? (marks[out.length] = Object.assign(r.createBillboardBatch(TRACK_ARCHIVE, '0#0', { w: TRACK_SIZE, h: TRACK_SIZE * 0.6 }, [[0, 0, 0]]), { noShadow: true }));
        b.origin = [q[0], q[1] + 0.08, q[2]];
        out.push(b);
      }
    }
    return out;
  });

  return {
    /** Each tick: a lit Hooded Lantern counts toward the hunters' waking. */
    tick() { if (lit()) deps.use(HOODED_LANTERN_KEY); },
    /** Tests: what lighting it would say now. */
    words: () => { const me = deps.here(); return me ? lanternWords({ me, hour: deps.hour(), nowMs: now() }) : null; },
    trails: trailsHere,
    dispose() { unlisten(); undraw(); for (const b of marks) deps.renderer?.destroyBatch?.(b); marks.length = 0; },
  };
}
