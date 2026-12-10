// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the Engine Fall in the world. At the omen each client proposes a site near
// itself (`call`) and asks the hub for the chosen one (`site?`); once the relay names it, a red streak falls there,
// the crater lands with its red star circle, stepping inside enrols (`in`, `here`, `out`), and the relay's owner
// stands the four waves (engineWaves.js). A tracker plate and an event-board row show where it stands. The Heart,
// shards, blows and music are engineHeartHost.js; the cinders (Task 10) build on this host. One worldAddons line in
// scenes/world.js wires it: `exteriorSim` ticks, `exteriorDraw` draws the crater, `translucentDraw` the sky and circle,
// `indoorFrame` hides the plate, says the omen's words (so calls go out indoors), claims receipts; `dispose` says bye.
import { engineFallRuns, engineFallN, engineTimes, EF_CIRCLE_R, EF_LEVEL_MAX, EF_LOST_MS } from '../../net/engineFall/engineFallLaw.js';
import { engineCandidateNear, engineSpot, engineSpotRise, EF_CALL_MS } from '../../net/engineFall/engineSiteLaw.js';
import { worldRoom } from '../../net/wire.js';
import { REGION_NAMES } from '../../formats/mapsFile.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { audio as defaultAudio } from '../../audio/audio.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { eventNotice } from '../../worldEvents/eventNotices.js';
import { setEventGround } from '../../worldEvents/eventGround.js';
import {
  StarfallPassRenderer, STARFALL_PROGRAMS, streakAt, skyClamp, shockRingAt, STAR_TRAIL_M, STAR_HEAD_W, STAR_FLASH_W, STAR_FLASH_MS,
  STAR_RING_WIDTH_M,
} from '../../render/starfall/starfallPass.js';
import { warmPrograms } from '../../render/warmPrograms.js';
import { startPrograms } from '../../render/glProgram.js';
import { playStarSound, starHeardAfterMs } from '../starfall/starSounds.js';
import { drawEngineTracker, destroyEngineTracker } from '../../ui/engineFall/engineTracker.js';
import { createEngineCrater } from './engineCrater.js';
import { createEngineWaves } from './engineWaves.js';
import { createEngineHeart } from './engineHeartHost.js';
import { createEngineRewards } from './engineRewards.js';
import { noteAct } from '../questlines/qlActs.js';
import {
  engineSiteId, engineFallKey, engineLocalPhase, engineFinished, engineCircleLook, engineSkyAt, engineBearing, engineWordNow,
  engineTrackerModel, engineTimerRows, engineMapMarks, engineShiftOf, engineReady, sendEngine, enginePhaseName, engineOpen, engineRejoins, engineOmenAsks, EF_TEXT,
  EF_ASK_MS, EF_OUT_SLACK_M, EF_WATCH_M, EF_RING_W, EF_EDGE_GRACE_MS, EF_LEFT_HOLD_MS,
} from './engineFallClient.js';

// The exterior magic meets the Heart through these (scenes/world.js createPlayerMagic bossMark, castAtBoss).
export { engineBossMark, engineBossSpell } from './engineBossHits.js';

export const EF_RED = Object.freeze([1.0, 0.2, 0.08]);
export const EF_BUILD_M = 1500; // the crater is laid and made solid within this
export const EF_DEV_SITE_MS = 5000; // dev shift only: past the call minute and this, a client with no site shows its own call
export const EF_CASTS_KEPT_MS = 60_000;
export const EF_CAND_RETRY_MS = 3000;
export const EF_SAID_MS = 60_000; // the plate stays this long after a fall is decided

const NONE = Object.freeze([]);
// @ts-ignore -- Vite fills import.meta.env; only a dev build reads the shift (`?efShift=<ms>`) or offers the debug handle
const EF_DEV = !!import.meta.env?.DEV;
const dist2 = (a, x, z) => Math.hypot(a[0] - x, a[2] - z);

// The live host, for the two places the world asks without holding it: its rock clearing and its board rows.
/** @type {any} */ let liveHost = null;
/** The star clearings with the engine's added (scenes/world.js `_gateClearNow`); the same list while nothing changed. */
export const engineStarClears = (/** @type {any} */ stars) => (liveHost ? liveHost.clearsWith(stars) : stars);
/** The event board's Engine Fall rows (worldEvents/eventTimers.js `engine`). */
export const engineBoardRows = () => liveHost?.timerRows() ?? null;
/** The fall's mark on both maps (scenes/world.js buildTravelMapWindow `engines`). */
export const engineMapMarksNow = () => liveHost?.mapMarks() ?? NONE;

/** @param {any} host */
export function createEngineFallHost(host) {
  const renderer = host.renderer ?? null;
  // The dev shift, from the host or the page's `?efShift=`, and never in a production build
  const shift = !EF_DEV ? 0 : Number.isFinite(host.efShift) ? Math.trunc(host.efShift) : engineShiftOf(globalThis.location?.search ?? '', true);
  const now = () => Date.now() + (host._sharedOffsetMs ?? 0) + shift;
  const session = () => host.online ?? null;
  const social = () => host.socialLink?.() ?? null;
  const feet = () => (host.walkMode && host.playerSpawned ? host.player?.feetAt?.() ?? null : null);
  const alive = () => (host.alive ? !!host.alive() : playerEntity.health > 0);
  const hudHidden = () => !!host.gamePaused?.() || !!host.townTalk?.hudHidden;
  const audio = host.audio ?? defaultAudio;
  const say = (text, id = null) => (host.eventNotice ?? eventNotice)('engine', text, id);
  const scanNow = () => { try { const s = host.gateScanOf?.(() => false) ?? null; if (!s) host.warmGateScan?.(); return s; } catch { return null; } };
  const fogOf = () => (renderer ? { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, focus: renderer._focus, haze: renderer._haze } : null);
  const crater = createEngineCrater({
    renderer, collider: () => host.collider ?? null, groundAt: (x, z) => host.surfaceAt?.(x, z) ?? NaN,
    coarseGround: host.gateGroundAt ? (px, py, x, z) => host.gateGroundAt(px, py, x, z) : null,
    pixelTranslation: (px, py, out) => host.state.pixelTranslation(px, py, out),
  });
  const waves = createEngineWaves({
    foes: host.exteriorFoes ?? null, now, grantOk: () => !!session()?.starGrantOk, standOn: (x, z) => crater.standOn(x, z),
    camp: {
      peerSprang: (s) => !!host._wodPeerSprung?.has(s), peerHeldAgo: (s) => host.wodPeerHeldAgo?.(s) ?? 0,
      forgetPeer: (s) => host.wodForgetPeer?.(s), sprang: (s) => host.wodSprang?.(s), unsprang: (s) => host.wodUnsprang?.(s),
    },
    say: (w) => !!F?.site && sendEngine(session(), { ...w, n: F.site.n, px: F.site.px, py: F.site.py }, F.site.cell),
  });
  const heart = createEngineHeart({
    renderer, groundAt: (x, z) => host.surfaceAt?.(x, z) ?? NaN, audio, player: () => host.player ?? null, collider: () => host.collider ?? null,
    hitEffects: () => host.hitEffects ?? null, session, hidden: hudHidden, now, allies: () => host.exteriorFoes?.foes ?? null,
  });
  /** @type {Map<number, { n: number, px: number, py: number }>} */ const heardSites = new Map();
  const rewards = createEngineRewards(host, { say: (text) => (host.chatNotice ? host.chatNotice(text) : (host.eventNotice ?? eventNotice)('engine', text)), nowS: () => Math.floor((Date.now() + (host._sharedOffsetMs ?? 0)) / 1000) });
  /** @type {any} */ let F = null; // the fall this client follows
  let pass = null, passTried = false, passWarming = false, trackerUp = false;
  const sky = { beacons: [], glows: [], trails: [], rings: [] };
  const sounds = [];
  let clearMemo = { stars: /** @type {any} */ (undefined), key: '', list: /** @type {any} */ (null) };

  function ensurePass() {
    if (pass || passTried || !renderer?.gl) return;
    passTried = true;
    try { pass = new StarfallPassRenderer(renderer.gl); } catch (e) { console.warn('[ef] the sky pass would not build', e?.message ?? e); }
  }
  function warmPass() {
    if (pass || passTried || passWarming || !renderer?.gl) return;
    if (!globalThis.requestIdleCallback) { ensurePass(); return; }
    passWarming = true;
    void warmPrograms([{ start: () => startPrograms(renderer.gl, STARFALL_PROGRAMS), run: ensurePass, need: () => !pass && !passTried }]);
  }

  const newFall = (n) => ({
    n, T: engineTimes(n), site: null, cand: null, candAt: -Infinity, called: false, askAt: -Infinity, st: null, said: new Set(),
    inAt: -Infinity, hereAt: -Infinity, out: false, wasIn: false, wasInOnce: false, casts: new Map(), rc: [], fellSaid: false, plungeSaid: false,
    edgeAt: NaN, leftAt: -Infinity,
  });
  // In, as this client knows it: the relay's word, unless it went out for the fall, or has just said `out` and the
  // relay's state has not caught up (before the first wave an out is not for the fall, so `F.out` stays false then).
  const meNow = (t) => F?.st?.me === 1 && !F.out && !(t - F.leftAt < EF_LEFT_HOLD_MS);
  function leaveFall() {
    if (!F) return;
    goodbye();
    crater.drop(); waves.drop(); heart.drop();
    F = null;
  }
  function goodbye() {
    if (F?.site && F.st?.me === 1 && !F.out) {
      sendEngine(session(), { k: 'out', n: F.site.n, px: F.site.px, py: F.site.py }, F.site.cell);
      F.out = !engineRejoins(engineLocalPhase(F.n, F.st, now()));
      F.leftAt = now();
    }
  }

  function nearName(px, py) {
    const sc = scanNow(), town = sc?.towns?.[sc?.townAt?.[py * 1000 + px] ?? -1] ?? null;
    return town?.name || (town ? REGION_NAMES[town.region] ?? '' : '');
  }
  function setSite(s) {
    const sp = engineSpot(s.n, s.px, s.py);
    F.site = Object.freeze({ n: s.n, px: s.px, py: s.py, spot: Object.freeze([sp.x, sp.z]), near: nearName(s.px, s.py), id: engineSiteId(s.n, s.px, s.py), cell: worldRoom(s.px, s.py), key: engineFallKey(s) });
    const t = now(), place = F.site.near;
    if (t < F.T.fallAt) {
      const mins = Math.max(1, Math.ceil((F.T.fallAt - t) / 60_000));
      say(place ? EF_TEXT.omen(place, mins) : EF_TEXT.omenNoPlace(mins), `engine:${s.n}`);
    } else if (t < F.T.closeAt) say(EF_TEXT.fell(place || EF_TEXT.wilds()), `engine:${s.n}`);
    warmPass();
  }
  function avoidList() {
    const out = [];
    try { for (const s of host.starfall?.starClears?.() ?? NONE) out.push({ px: s.px, py: s.py }); } catch { }
    const sp = host.serpentSite?.() ?? null;
    if (sp && Number.isFinite(sp.px) && Number.isFinite(sp.py)) out.push({ px: sp.px, py: sp.py });
    return out;
  }
  // BUNNYFALL (2026-12-06, flat engine sites): how much the ground rises across the circle at a pixel's spot, read from
  // the map's own heights (gateGroundAt), so pixels not built yet are judged too; NaN while the map is not read.
  const _riseT = [0, 0, 0];
  const spotRise = host.gateGroundAt ? (/** @type {number} */ px, /** @type {number} */ py) => {
    const t = host.state.pixelTranslation(px, py, _riseT), tx = t[0], tz = t[2];
    return engineSpotRise(F.n, px, py, (x, z) => host.gateGroundAt(px, py, tx + x, tz + z));
  } : null;
  // Kept once found; a miss (no wild pixel in reach yet, a star site in the way) is tried again every few seconds,
  // since the player may still ride into reach during the call minute.
  function candidate() {
    if (F.cand) return F.cand;
    const t = now(), sc = scanNow(), here = host.state?.current;
    if (!sc || !here || t - F.candAt < EF_CAND_RETRY_MS) return null;
    F.candAt = t;
    F.cand = engineCandidateNear(sc, here.x, here.y, F.n, avoidList(), spotRise);
    return F.cand;
  }

  // The hub: say `site?` (which also makes the relay tell this socket the tally) and, signed in, `call` once in the
  // first minute; ask again while no site is known.
  function omenWords(t) {
    const link = social();
    if (!engineReady(link)) return;
    if (t - F.askAt >= EF_ASK_MS && sendEngine(link, { k: 'site?', n: F.n }, null)) F.askAt = t;
    if (!F.called && link.acct && t < F.T.omenAt + EF_CALL_MS) {
      const c = candidate();
      if (c && sendEngine(link, { k: 'call', n: F.n, px: c.px, py: c.py }, null)) F.called = true;
    }
  }

  function sayNear(id, text, d) {
    if (!text || F.said.has(id) || !(d <= EF_WATCH_M || F.st?.me === 1)) return;
    F.said.add(id);
    setMidScreenText(text, 4);
  }
  function heardSt(prev, st) {
    const d = (() => { const f = feet(); return f ? dist2(crater.heart, f[0], f[2]) : Infinity; })();
    if (st.me === 1 && prev?.me !== 1) sayNear('in', EF_TEXT.inSay(), d);
    if (!prev) return; // a first state is taken quietly, so a page arriving mid-fight never calls past moves
    const a = enginePhaseName(prev.p), b = enginePhaseName(st.p);
    if (b === 'gather' && a !== 'gather') sayNear('gather', EF_TEXT.gatherSay(), d);
    if (b === 'wave' && (a !== 'wave' || prev.w !== st.w)) sayNear(`wave${st.w}`, EF_TEXT.waveSay(st.w), d);
    if (b === 'break' && a === 'wave') sayNear(`break${st.w}`, EF_TEXT.breakSay(), d);
    if (b === 'boss' && a !== 'boss') sayNear('boss', EF_TEXT.bossSay(), d);
    if (b === 'held' && a !== 'held') sayNear('held', EF_TEXT.heldSay(), d);
    if (b === 'held' && a !== 'held' && st.me === 1) noteAct('engine-held');   // Legend chapter 3: a fall held by a fighter in its circle
    if (b === 'lost' && a !== 'lost') sayNear('lost', EF_TEXT.lostSay(), d);
  }
  /** A relay word (`session.onEngine`): the hub's site, a cell's state, casts and my receipt. */
  function heard(w) {
    if (!w) return;
    if (w.k === 'rc') { if (F && !F.rc.includes(w.r)) F.rc.push(w.r); rewards.receipt(w.r); return; }
    if (w.k === 'site') {
      heardSites.set(w.n, { n: w.n, px: w.px, py: w.py });
      for (const k of [...heardSites.keys()]) if (k < w.n - 2) heardSites.delete(k);
      if (F && F.n === w.n && !F.site) setSite(w);
      return;
    }
    if (!F || w.n !== F.n) return;
    if (!F.site) setSite(w); // the cell named the site before the hub did
    if (engineFallKey(w) !== F.site.key) return;
    if (w.k === 'cast') {
      const t = now();
      for (const c of w.casts) F.casts.set(`${c.key}:${c.at}:${c.seed}:${c.node}`, c);
      for (const [k, c] of F.casts) if (c.at < t - EF_CASTS_KEPT_MS) F.casts.delete(k);
      return;
    }
    if (w.k === 'st') {
      const prev = F.st;
      F.st = w;
      // Put out by the relay (silence, a word lost): for the fall once the waves have begun, not before.
      if (w.me === 1) F.wasIn = true;
      else if (F.wasIn) { F.wasIn = false; F.out = !engineRejoins(enginePhaseName(w.p)); }
      heardSt(prev, w);
    }
  }
  function hook() {
    for (const s of [session(), social()]) {
      if (!s) continue;
      if (s.onEngine !== heard) s.onEngine = heard;
      // Receipts heard before the hook (net/onlineFrames/cells.js efFrame holds them)
      if (s._efRcHeld?.length) for (const r of s._efRcHeld.splice(0)) heard({ k: 'rc', r });
    }
  }

  // The cell: enrol, stay, leave, or (a watcher near the circle) hear the fall's state.
  function cellWords(t, d) {
    const S = F.site, s = session();
    const phase = engineLocalPhase(S.n, F.st, t), live = alive();
    const me = meNow(t);
    const inside = d <= EF_CIRCLE_R, held = d <= EF_CIRCLE_R + EF_OUT_SLACK_M;
    // The edge grace: how long an enrolled fighter has stood past the line (engineWordNow says `out` after EF_EDGE_GRACE_MS)
    if (me && !held) { if (!Number.isFinite(F.edgeAt)) F.edgeAt = t; } else F.edgeAt = NaN;
    if (inside && live && !me && !F.out && (phase === 'wave' || phase === 'boss')) sayNear(`shut${F.st?.w ?? 0}${phase}`, EF_TEXT.shutSay(), d);
    if (F.out && !F.said.has('out') && F.wasInOnce) sayNear('out', EF_TEXT.outSay(), d);
    if (t < F.T.fallAt || !engineReady(s, S.cell)) return;
    const word = engineWordNow({ phase, inside, held, near: d <= EF_WATCH_M, alive: live, me, out: F.out, now: t, inAt: F.inAt, hereAt: F.hereAt, edgeAt: F.edgeAt });
    if (!word) return;
    const lv = Math.max(1, Math.min(EF_LEVEL_MAX, Math.floor(Number(playerEntity.level) || 1)));
    const sent = sendEngine(s, word === 'in' ? { k: 'in', n: S.n, px: S.px, py: S.py, lv } : { k: word, n: S.n, px: S.px, py: S.py }, S.cell);
    if (!sent) return;
    if (word === 'in') { F.inAt = t; F.hereAt = t; F.wasInOnce = true; F.leftAt = -Infinity; }
    else if (word === 'here') F.hereAt = t;
    else { F.out = !engineRejoins(phase); F.wasIn = false; F.leftAt = t; F.edgeAt = NaN; }
  }

  function moments(t, d) {
    const T = F.T;
    if (!F.plungeSaid && t >= T.fallAt - 8000 && t < T.fallAt) { F.plungeSaid = true; if (d <= 6000) playStarSound(audio, 'fall', null, 0.5 + 0.5 * Math.max(0, 1 - d / 6000)); }
    if (!F.fellSaid && t >= T.fallAt) {
      F.fellSaid = true;
      if (t - T.fallAt < 4000 && d <= 2000) sounds.push({ due: T.fallAt + starHeardAfterMs(d) });
    }
    for (let i = 0; i < sounds.length;) {
      if (sounds[i].due > t) { i++; continue; }
      const [s] = sounds.splice(i, 1);
      if (t - s.due < 1000) playStarSound(audio, 'impact', crater.heart);
    }
  }

  function trackerOf(t, d) {
    const S = F?.site;
    if (!S || t < F.T.fallAt || !crater.known) return null;
    const phase = engineLocalPhase(S.n, F.st, t);
    if (engineFinished(phase) && t - (F.st?.at ?? F.T.closeAt) > EF_SAID_MS) return null;
    if (!(d <= EF_WATCH_M) && F.st?.me !== 1) return null;
    const bal = rewards.balance();
    const edge = meNow(t) && Number.isFinite(F.edgeAt) ? Math.max(0, F.edgeAt + EF_EDGE_GRACE_MS - t) : null;
    return engineTrackerModel(S, F.st, t, { out: F.out, cinders: bal?.cinders ?? null, hearts: bal?.hearts ?? 0, edge });
  }

  /** The fall this client follows now: the current one, or one still fought past its close by `by` (in or near it). */
  function follow(t, by) {
    const n = engineFallN(t);
    if (F && F.n !== n) {
      // A fight that runs past its close is followed to its end, by its fighters and those watching it, never longer
      // than the ledger law lets it run.
      const ph = engineLocalPhase(F.n, F.st, t);
      if (!F.st || engineFinished(ph) || ph === 'waiting' || !by || t >= F.T.closeAt + EF_LOST_MS + EF_SAID_MS) leaveFall();
    }
    if (!F) F = newFall(n);
  }
  /** The site from the hub, or the omen's words to it while none is known. */
  function omen(t) {
    if (!F.site && heardSites.has(F.n)) setSite(heardSites.get(F.n));
    if (engineOmenAsks(F.T, t, !!F.site)) omenWords(t);
  }

  function step(t) {
    if (!engineFallRuns(t) || !session()) { teardown(); return; }
    hook();
    const f0 = feet();
    follow(t, F?.st?.me === 1 || (!!F && !!f0 && dist2(crater.heart, f0[0], f0[2]) <= EF_WATCH_M));
    if (t < F.T.omenAt) { showTracker(null); return; }
    omen(t);
    if (!F.site && t < F.T.closeAt) {
      const own = shift && t >= F.T.omenAt + EF_CALL_MS + EF_DEV_SITE_MS ? candidate() : null;
      if (own) { console.info('[ef] dev shift: the relay named no site; showing this client\'s own call'); setSite({ n: F.n, ...own }); }
    }
    if (!F.site) { showTracker(null); return; }
    const f = feet(), S = F.site;
    const d0 = f ? dist2(crater.heart, f[0], f[2]) : Infinity;
    crater.place(S, t >= F.T.fallAt && d0 <= EF_BUILD_M);
    const d = f ? dist2(crater.heart, f[0], f[2]) : Infinity;
    moments(t, d);
    cellWords(t, d);
    const st = F.st, me = meNow(t);
    // The relay's `ow`, `out` and death let the wave go at once; a frame that cannot act (a socket reconnecting, a
    // halo not yet welcomed, the ground not read) only pauses it, for up to EF_AWAY_MS.
    const owner = !!st && st.ow === 1 && me && alive();
    const able = d <= EF_CIRCLE_R + EF_OUT_SLACK_M && crater.known && engineReady(session(), S.cell);
    waves.tick(S.id, crater.heart, st, owner, able);
    heart.step({ t, site: S, st, phase: engineLocalPhase(S.n, st, t), casts: [...F.casts.values()], heart: crater.known ? crater.heart : null, feet: f, me, alive: alive(), yaw: 0 });
    showTracker(trackerOf(t, d));
  }
  function showTracker(model) {
    if (model || trackerUp) { drawEngineTracker(model, { hidden: hudHidden() }); trackerUp = !!model; }
  }
  function teardown() {
    leaveFall();
    if (trackerUp) { drawEngineTracker(null); trackerUp = false; }
    sounds.length = 0;
  }

  function skyLists(eye, t) {
    sky.glows.length = 0; sky.trails.length = 0; sky.rings.length = 0;
    const S = F?.site;
    if (!S || !eye) return sky;
    const heart = crater.heart, at = engineSkyAt(S.n, t);
    if (at.sky === 'omen' || at.sky === 'streak') {
      const s = streakAt(heart, engineBearing(S.n, S.px, S.py), at.k), c = skyClamp(eye, s.head), omen = at.sky === 'omen';
      sky.trails.push({ head: c.at, dir: s.dir, len: STAR_TRAIL_M * (omen ? 0.6 : 1) * c.s, w: STAR_HEAD_W * (omen ? 0.3 : 0.5) * c.s, color: EF_RED, light: omen ? 0.8 : 1 });
      sky.glows.push({ at: c.at, w: STAR_HEAD_W * (omen ? 0.6 : 1) * c.s, color: EF_RED, light: omen ? 0.9 : 1.2 });
      return sky;
    }
    if (at.sky !== 'fallen' || !crater.known) return sky;
    const since = t - F.T.fallAt, f = feet(), d = f ? dist2(heart, f[0], f[2]) : Infinity;
    if (since < STAR_FLASH_MS) {
      const c = skyClamp(eye, [heart[0], heart[1] + 6, heart[2]]);
      sky.glows.push({ at: c.at, w: STAR_FLASH_W * c.s * (1 - (since / STAR_FLASH_MS) * 0.5), color: EF_RED, light: 2 * (1 - since / STAR_FLASH_MS) });
    }
    const ring = shockRingAt(since);
    if (ring.fade > 0) sky.rings.push({ at: heart, r: ring.r, fade: ring.fade, color: EF_RED, ground: crater.ringGround(ring.r, STAR_RING_WIDTH_M, 1) });
    const phase = engineLocalPhase(S.n, F.st, t), look = engineCircleLook(phase);
    if (look.fade > 0 && d <= EF_BUILD_M) {
      const fade = look.open ? 0.85 + 0.15 * Math.sin(t / 300) : look.fade;
      sky.rings.push({ at: heart, r: EF_CIRCLE_R, width: EF_RING_W, fade, color: EF_RED, ground: crater.ringGround(EF_CIRCLE_R, EF_RING_W, 0) });
      const c = skyClamp(eye, [heart[0], heart[1] + 5, heart[2]]);
      sky.glows.push({ at: c.at, w: 9 * c.s, color: EF_RED, light: engineOpen(phase) ? 0.7 : 0.4 });
    }
    return sky;
  }

  const api = {
    /** One frame (the world's `exteriorSim`). */
    tick(/** @type {number} */ _dt = 0, /** @type {number} */ _now = 0) {
      try { step(now()); } catch (e) { console.warn('[ef] host', e?.message ?? e); }
      try { rewards.tick(); } catch (e) { console.warn('[ef] claims', e?.message ?? e); }
    },
    exteriorSim(/** @type {number} */ nowMs, /** @type {number} */ dt) { api.tick(dt, nowMs); },
    exteriorDraw(r = renderer) {
      if (!F?.site || now() < F.T.fallAt) return;
      try { crater.draw(r); } catch (e) { console.warn('[ef] crater', e?.message ?? e); }
    },
    translucentDraw(proj, view, eye, _nowMs) {
      if (!F?.site) return;
      try { if (heart.draw(proj, view, eye, now())) renderer?.markForeignPass?.(); } catch (e) { console.warn('[ef] heart', e?.message ?? e); }
      ensurePass();
      if (!pass || !eye) return;
      try { if (pass.draw(skyLists(eye, now()), proj, view, eye, performance.now() / 1000, fogOf())) renderer?.markForeignPass?.(); } catch (e) { console.warn('[ef] sky', e?.message ?? e); }
    },
    indoorFrame() {
      if (trackerUp) { drawEngineTracker(null); trackerUp = false; }
      heart.pause();
      // Indoors the omen's words still go out (the map pixel is valid), so a call is made while everyone is inside.
      try {
        const t = now();
        if (engineFallRuns(t) && session()) { hook(); follow(t, F?.st?.me === 1); if (t >= F.T.omenAt) omen(t); }
      } catch (e) { console.warn('[ef] host indoors', e?.message ?? e); }
      try { rewards.tick(); } catch (e) { console.warn('[ef] claims', e?.message ?? e); }
    },
    dispose() {
      goodbye();
      teardown();
      heart.dispose();
      destroyEngineTracker();
      globalThis.removeEventListener?.('pagehide', goodbye);
      for (const s of [session(), social()]) if (s && s.onEngine === heard) s.onEngine = null;
      setEventGround('engine', null);
      if (liveHost === api) liveHost = null;
    },
    /** The clearing list the world's rock sweep reads: the stars' with the engine's spot added while it stands. */
    clearsWith(stars) {
      const S = F?.site, key = S ? `ef.${S.n}` : '';
      if (!key) return stars;
      if (clearMemo.stars === stars && clearMemo.key === key) return clearMemo.list;
      const list = Object.freeze([...(stars ?? NONE), Object.freeze({ s: key, px: S.px, py: S.py, x: S.spot[0], z: S.spot[1] })]);
      clearMemo = { stars, key, list };
      return list;
    },
    mapMarks() {
      const t = now();
      return engineFallRuns(t) && F ? engineMapMarks(t, F.site ?? null, F.st ?? null) : NONE;
    },
    timerRows() {
      const t = now();
      if (!engineFallRuns(t)) return null;
      return engineTimerRows(t, F?.site ?? null, F ? engineLocalPhase(F.n, F.st, t) : 'none');
    },
    /** The relay's casts for the fall followed (Task 9 draws them). */
    casts: () => (F ? [...F.casts.values()] : NONE),
    /** The receipts handed to this client this fall (Task 10 claims them). */
    receipts: () => (F ? [...F.rc] : NONE),
    rewards,
    fallState: () => F?.st ?? null,
    site: () => F?.site ?? null,
    heart: () => (F?.site && crater.known ? crater.heart : null),
    state: () => (F ? {
      n: F.n, site: F.site, cand: F.cand ?? null, called: F.called, st: F.st, out: F.out, phase: engineLocalPhase(F.n, F.st, now()), shift,
      crater: crater.state(), waves: waves.state(), heart: heart.state(), casts: F.casts.size, rc: F.rc.length,
    } : { n: null, shift }),
  };
  setEventGround('engine', () => (F?.site && crater.known && now() >= F.T.fallAt && !engineFinished(engineLocalPhase(F.n, F.st, now())) ? [crater.heart] : null));
  globalThis.addEventListener?.('pagehide', goodbye);
  liveHost = api;
  if (EF_DEV) /** @type {any} */ (globalThis).__engineFall = api;
  return api;
}
