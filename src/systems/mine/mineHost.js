// @ts-check
import { ladderLampM } from '../../net/mine/mineLadder.js';
import { contentOn } from '../../mods/contentOff.js';
import { MINE_ART_ARCHIVE, loadMineArt } from '../../world/mine/mineArt.js';
import { mineOreDraws } from '../../world/mine/mineOres.js';
import { standMineFoes } from './mineFoes.js';
import { mineTraits, mineTraitKOf } from '../../net/mine/mineTraits.js';
import { mineTraitArrival } from './mineTraitText.js';
import { createMineSounds } from './mineSounds.js';
import {
  mineDrillFrameModel, mineDrillShaftModel, mineDrillPictures, mineLampModels, mineFloorRingModel,
  mineWallMarkerModel, mineWallMarkerPictures, MINE_DRILL_SIZE, MINE_DRILL_RECORDS, MINE_LAMP_MARK_RECORD, MINE_WALL_MARK_RECORD,
} from '../../world/mine/mineDrillModel.js';
import { drillRunning, oreRunsLeft } from '../../net/mine/mineDrill.js';
import { transformPoint, trs } from '../../world/mat4.js';
import { mineWayOutModel, mineWayOutPicture, MINE_WAY_OUT_RECORD } from '../../world/mine/mineWayOut.js';
import { identity } from '../../world/mat4.js';
import { mineLayout } from '../../net/mine/mineLayout.js';
import { MINE_CAVERN_PLAN } from '../../net/mine/mineWire.js';
import { buildMineModel } from '../../world/mine/mineModel.js';
import { buildCavern } from '../../world/mine/cavernBuild.js';
import { createMineRocksHost } from './mineRocksHost.js';
import { mineRockCentre } from '../../world/mine/mineRockModel.js';
import { createMineLeash, mineNavReach } from './mineLeash.js';
import { createMineRopes, MINE_ROPE_TEXT } from './mineRopes.js';
import { mineRopeModel, mineRopeLineModel, mineRopePicture, MINE_ROPE_RECORD, MINE_ROPE_LINE_UP_M } from '../../world/mine/mineRopeModel.js';
import { mineSurfacePictures, mineTextures } from '../../world/mine/mineSurfaces.js';
import { isMine, MINE_LAMP_M } from '../../world/mine/mineLocation.js';
import { createMineDrillReadout } from '../../ui/mineDrillReadout.js';
import { t } from '../../ui/textManager.js';
import { createMineClient, mineKey, mineSurveyLine } from './mineClient.js';
import { SURVEYOR } from '../../net/professionLaw.js';
import { noteMineState } from './mineMouths.js';
import { RAY_DISTANCE, DEFAULT_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { createWidowStand, WIDOW_KEY } from './widowStand.js';
import { createMineTraitStand } from './mineTraitStand.js';
import { createMineSituationStand, SIT_KEY } from './mineSituationStand.js';
import { createMineBigStand } from './mineBigStand.js';
import { createMineWaterStand } from './mineWaterStand.js';
import { MINE_WOOD_STRENGTH } from '../../net/mine/mineBrain.js';
import { standMineTrack } from './mineTrackStand.js';

export const MINE_BUCKET = 'mine:cave';
export const MINE_EXIT = Object.freeze({ w: 3, h: 3 });
// BUNNYFALL (2026-12-03, deep caverns): how far a melee swing reaches a rock wall
export const MINE_SMASH_REACH_M = 2.6;
const ROCK_KEY = 'mine:rock:', ROPE_KEY = 'mine:rope:';
export const MINE_TEXT = Object.freeze({
  wayOut: () => t('mine.wayOut', 'The way out'),
  shifted: () => t('mine.shifted', 'The mine has shifted since you last came. Walk back in to find its new ways.'),
  // BUNNYFALL (2026-12-03, deep caverns): a rock wall across a cavern tunnel
  rock: () => t('mine.rock', 'Loose rock'),
  rockHint: () => t('mine.rockHint', 'Break it with a melee weapon'),
  // BUNNYFALL (2026-12-12, depth tiers): a Society seal into the Deep workings or the Abyss (mineTiers.js)
  seal: (/** @type {number} */ tier) => (tier >= 2 ? t('mine.sealAbyssTitle', 'Society seal: the Abyss') : t('mine.sealDeepTitle', 'Society seal: the Deep workings')),
  sealHint: (/** @type {number} */ tier) => (tier >= 2
    ? t('mine.sealAbyssHint', 'Opens for a miner with the Rockbreaker upgrade')
    : t('mine.sealDeepHint', 'Opens for a miner with the Iron braces upgrade')),
  // BUNNYFALL (2026-12-03, deep caverns): rope shortcuts (mineRopes.js)
  ropeDown: MINE_ROPE_TEXT.ropeDown,
  ropeUp: MINE_ROPE_TEXT.ropeUp,
});

/** @param {{ at: number[], facing: number }} mouth */
export function mineExitDoor(mouth) {
  const [x, y, z] = mouth.at;
  return {
    matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    centre: { x: 0, y: MINE_EXIT.h / 2, z: 0 }, size: { x: MINE_EXIT.w, y: MINE_EXIT.h, z: MINE_EXIT.w },
    normal: { x: Math.cos(mouth.facing), y: 0, z: Math.sin(mouth.facing) },
    mine: true,
  };
}

const RIG_SHAFT_UP_M = 0.35;
const LAMP_OFF_M = 1.2;
// BUNNYFALL (2026-12-03, cavern shapes): a cavern hall's lamp stands where its kit puts it (the main floor, clear of its
// holes and ramps); a dome room's beside its middle.
const lampSpot = (/** @type {any} */ ch) => ch.lamp ?? [ch.c[0] + LAMP_OFF_M, ch.c[1], ch.c[2]];
const LAMP_COLOR = Object.freeze([1, 0.76, 0.47]);
const WALL_MARK_INSET_M = 0.85;
const WALL_MARK_LIFT_M = 0.2;
const HI_RETRY_MS = 1000;
const boxAt = (/** @type {number[]} */ p, /** @type {number} */ w, /** @type {number} */ y0, /** @type {number} */ h) => ({ min: [p[0] - w / 2, p[1] + y0, p[2] - w / 2], max: [p[0] + w / 2, p[1] + y0 + h, p[2] + w / 2] });

function fadeSheet() {
  if (typeof document === 'undefined') return () => {};
  let el = /** @type {HTMLDivElement|null} */ (null);
  return (/** @type {boolean} */ on) => {
    if (!el) { el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity 0.8s;z-index:50'; document.body.appendChild(el); }
    el.style.opacity = on ? '1' : '0';
  };
}

/**
 * @param {{ renderer: any, link?: (() => any) | null, say?: ((text: string) => void) | null, shake?: ((k: number) => void) | null, leave?: (() => void) | null, audio?: any, build?: (layout: any) => Promise<import('../../world/mine/cavernBuild.js').CavernBuilt>, moveTo?: ((feet: number[]) => boolean) | null, clock?: () => number, widow?: { hurt?: any, pickHeld?: any, input?: any, dollDeps?: any } | null, bossOn?: boolean, art?: { getTexture?: any, uploadRecordFrame?: any } | null }} deps
 *   build: how a cavern is built (cavernBuild.js; a test hands in its own); moveTo: stand the body at feet in the mine;
 *   clock: milliseconds, for the leash's frame seconds (a test hands in its own)
 *   (a rope shortcut); widow: what Vaskarra's fight needs of the world (widowStand.js): hurt, pickHeld, input, dollDeps
 */
export function createMineHost({ renderer, link = null, say = null, shake = null, leave = null, audio = null, build = buildCavern, moveTo = null, clock = () => performance.now(), widow = null, bossOn = contentOn('cavernBoss'), art = null }) {
  const sounds = createMineSounds({ audio });
  /** @type {any} */
  const rigs = new Map();
  const drillReadout = createMineDrillReadout();
  let drillMeshes = /** @type {any} */ (null);
  let kitHeld = /** @type {any} */ (null);
  /** @type {any[]} */
  let meshes = [];
  let wayOut = null, standCtx = null, layout = null, client = null, mine = null, hiAt = -Infinity, heard = false;
  // BUNNYFALL (2026-12-03, deep caverns): the cavern build in flight, so a build that lands after a newer stand or a
  // teardown is dropped.
  let building = /** @type {object|null} */ (null);
  let rocksHost = /** @type {ReturnType<typeof createMineRocksHost>|null} */ (null);
  let ropes = /** @type {ReturnType<typeof createMineRopes>|null} */ (null);
  let ropeMesh = /** @type {any} */ (null), ropeLineMesh = /** @type {any} */ (null);
  // BUNNYFALL (2026-12-03, cavern shapes): the stood mine's foes, backing off from a player they cannot reach (mineLeash.js)
  let leash = /** @type {ReturnType<typeof createMineLeash>|null} */ (null);
  let leashAt = -1;
  /** @type {any[]} */
  let ropeDraws = [];
  // BUNNYFALL (2026-12-03, cavern boss): Vaskarra, stood at the first state that carries her (widowStand.js)
  let widowStand = /** @type {ReturnType<typeof createWidowStand>|null} */ (null), bossPh = /** @type {string|null} */ (null);
  // BUNNYFALL (2026-12-12, mine traits batch B): the stood cavern's gas, vents, piles and ectoplasm (mineTraitStand.js)
  let traitStand = /** @type {ReturnType<typeof createMineTraitStand>|null} */ (null);
  // BUNNYFALL (2026-12-12, mine situations): the stood cavern's situation (mineSituationStand.js)
  let sitStand = /** @type {ReturnType<typeof createMineSituationStand>} */ (null);
  // BUNNYFALL (2026-12-12, something big wakes): what woke in the deep (mineBigStand.js)
  let bigStand = /** @type {ReturnType<typeof createMineBigStand>|null} */ (null);
  // BUNNYFALL (2026-12-12, frozen and flooded): a Frozen cavern's cold and a Flooded one's water (mineWaterStand.js)
  let waterStand = /** @type {ReturnType<typeof createMineWaterStand>|null} */ (null);
  /** The ropes' draws, again, after the reached halls changed. */
  function standRopes() {
    const ctx = standCtx;
    if (!ctx) return;
    for (const d of ropeDraws) { const k = ctx.dynamicDraws?.indexOf(d) ?? -1; if (k >= 0) ctx.dynamicDraws.splice(k, 1); }
    ropeDraws = [];
    if (!ropes || !renderer?.createMesh) return;
    if (!ropeMesh) {
      try {
        renderer.uploadTexture?.(MINE_ART_ARCHIVE, MINE_ROPE_RECORD, mineRopePicture());
        ropeMesh = renderer.createMesh(mineRopeModel());
        ropeLineMesh = renderer.createMesh(mineRopeLineModel());
      } catch (e) { console.warn('[mine] the rope', /** @type {any} */ (e)?.message ?? e); return; }
    }
    for (const r of ropes.shown()) {
      ropeDraws.push({ gpu: ropeMesh, object: { matrix: trs(r.at[0], r.at[1], r.at[2], 0, (r.h * 53) % 360, 0) }, hidden: false, noShadow: true, texRemap: null });
      // a hall's rope up goes on to the roof (mineRopes.js `up`)
      const more = (r.up ?? 0) - MINE_ROPE_LINE_UP_M;
      if (more > 0 && ropeLineMesh) ropeDraws.push({ gpu: ropeLineMesh, object: { matrix: trs(r.at[0], r.at[1] + MINE_ROPE_LINE_UP_M, r.at[2], 0, (r.h * 53) % 360, 0, 1, more, 1) }, hidden: false, noShadow: true, texRemap: null });
    }
    ctx.dynamicDraws?.push(...ropeDraws);
  }
  const fade = fadeSheet();
  // BUNNYFALL (2026-12-12, depth tiers): a rock's seal tier (0: a plain rock), and its hover plaque
  const sealOf = (/** @type {number} */ i) => Number(layout?.rocks?.[i]?.seal) || 0;
  const rockName = (/** @type {number} */ i) => { const seal = sealOf(i); return seal ? { title: MINE_TEXT.seal(seal), subs: [MINE_TEXT.sealHint(seal)] } : { title: MINE_TEXT.rock(), subs: [MINE_TEXT.rockHint()] }; };
  /** The drill's and the lamp's meshes, made once a stand (a rig, a lamp and the old Society drill share them). */
  function ensureDrillMeshes() {
    if (!drillMeshes && renderer?.createMesh) {
      try {
        const pic = mineDrillPictures();
        renderer.uploadTexture?.(MINE_ART_ARCHIVE, MINE_DRILL_RECORDS.timber, pic.timber);
        renderer.uploadTexture?.(MINE_ART_ARCHIVE, MINE_DRILL_RECORDS.iron, pic.iron);
        renderer.uploadTexture?.(MINE_ART_ARCHIVE, MINE_DRILL_RECORDS.flame, pic.flame);
        renderer.uploadEmissionTexture?.(MINE_ART_ARCHIVE, MINE_DRILL_RECORDS.flame, pic.flame, { white: true });
        const lamp = mineLampModels();
        drillMeshes = { frame: renderer.createMesh(mineDrillFrameModel()), shaft: renderer.createMesh(mineDrillShaftModel()), post: renderer.createMesh(lamp.post), lantern: renderer.createMesh(lamp.lantern) };
      } catch (e) { console.warn('[mine] the drill', /** @type {any} */ (e)?.message ?? e); }
    }
    return drillMeshes;
  }
  function standRigs(/** @type {any[]} */ drills) {
    const ctx = standCtx;
    if (!ctx || !layout || !renderer?.createMesh || !ensureDrillMeshes()) return;
    const want = new Set();
    for (const d of drills) {
      const key = `${d.s}:${d.c}:${d.k}`, hole = layout.sections[d.s]?.chambers[d.c]?.holes[d.k];
      if (!hole) continue;
      want.add(key);
      const old = rigs.get(key);
      if (old) { old.d = d; continue; }
      const at = hole.at, yaw = (d.k * 97) % 360;
      const frame = { gpu: drillMeshes.frame, object: { matrix: trs(at[0], at[1], at[2], 0, yaw, 0) }, hidden: false, noShadow: false, texRemap: null };
      const shaft = { gpu: drillMeshes.shaft, object: { matrix: trs(at[0], at[1] + RIG_SHAFT_UP_M, at[2], 0, 0, 0) }, hidden: false, noShadow: true, texRemap: null };
      const rig = { d, at, ore: hole.ore, readoutAt: [at[0], at[1] + MINE_DRILL_SIZE.tall + 0.25, at[2]], frame, shaft, spin: 0, running: (/** @type {number} */ t) => drillRunning(rig.d, t) };
      ctx.dynamicDraws?.push(frame, shaft);
      rigs.set(key, rig);
    }
    for (const [key, r] of rigs) {
      if (want.has(key)) continue;
      for (const e of [r.frame, r.shaft]) { const i = ctx.dynamicDraws?.indexOf(e) ?? -1; if (i >= 0) ctx.dynamicDraws.splice(i, 1); }
      rigs.delete(key);
      drillReadout.remove(key);
    }
  }

  /** @type {Map<string, { x: number, y: number, z: number, range: number, color: readonly number[] }>} */
  const lampLights = new Map();
  const lampMarkers = new Map();
  /** @type {ReturnType<typeof mineOreDraws>} */
  let oreDraws = [];
  const hideDepletedOre = () => {
    const work = client?.state()?.oreWork;
    for (const draw of oreDraws) draw.hidden = oreRunsLeft(work, draw.oreKey) <= 0;
  };
  function standLamps(/** @type {any[]} */ lamps) {
    const ctx = standCtx;
    if (!ctx || !layout) return;
    for (const l of lamps) {
      const key = `${l.s}:${l.c}`, ch = layout.sections[l.s]?.chambers[l.c];
      if (!ch || lampLights.has(key)) continue;
      const at = lampSpot(ch), m = trs(at[0], at[1], at[2], 0, (l.c * 71) % 360, 0);
      const [x, y, z] = transformPoint(m, 0.36, 1.59, 0);
      lampLights.set(key, { x, y, z, range: MINE_LAMP_M, color: LAMP_COLOR });
      const marker = lampMarkers.get(key);
      if (marker) marker.hidden = true;
      if (!drillMeshes?.post) continue;
      ctx.dynamicDraws?.push({ gpu: drillMeshes.post, object: { matrix: m }, hidden: false, noShadow: false, texRemap: null },
        { gpu: drillMeshes.lantern, object: { matrix: m }, hidden: false, noShadow: true, texRemap: null });
    }
  }

  /**
   * The rock: one draw per model, and one collider bucket of the triangles in `tris` (non-indexed).
   * @param {any} ctx @param {any[]} models @param {Float32Array} tris
   */
  function standRock(ctx, models, tris) {
    meshes = [];
    for (const model of models) {
      let m = null;
      try { m = renderer?.createMesh?.(model) ?? null; } catch (e) { console.warn('[mine] the cave would not build', /** @type {any} */ (e)?.message ?? e); }
      if (!m) continue;
      meshes.push(m);
      ctx.dynamicDraws?.push({ gpu: m, object: { matrix: identity() }, hidden: false, noShadow: false, texRemap: null });
    }
    const idx = new Uint32Array(tris.length / 3);
    for (let k = 0; k < idx.length; k++) idx[k] = k;
    try { ctx.collider?.addMesh?.(MINE_BUCKET, tris, idx, identity()); } catch (e) { console.warn('[mine] the cave\'s collider', /** @type {any} */ (e)?.message ?? e); }
  }

  /** Everything else a stood mine holds: the way out, ores, markers, targets, the client and the teardown. */
  function standRest(/** @type {any} */ ctx, /** @type {any} */ loc) {
    ctx.exitDoors?.push(mineExitDoor(layout.mouth));
    // The ore meshes from `loadMineArt` are shared by every mine, so teardown never destroys them.
    const oresFor = layout;
    void loadMineArt(renderer).then((art) => { if (art?.ores && standCtx === ctx && layout === oresFor) {
      oreDraws = mineOreDraws(layout, art.ores, art.oreMesh);
      hideDepletedOre();
      ctx.dynamicDraws?.push(...oreDraws);
    } }).catch(() => {});
    standMineTrack({ renderer, ctx, layout, live: () => standCtx === ctx && layout === oresFor });
    try {
      const pic = mineWayOutPicture();
      renderer?.uploadTexture?.(MINE_ART_ARCHIVE, MINE_WAY_OUT_RECORD, pic.picture);
      renderer?.uploadEmissionTexture?.(MINE_ART_ARCHIVE, MINE_WAY_OUT_RECORD, pic.glow, { white: true });
      wayOut = renderer?.createMesh ? renderer.createMesh(mineWayOutModel(layout)) : null;
      if (wayOut) ctx.dynamicDraws?.push({ gpu: wayOut, object: { matrix: identity() }, hidden: false, noShadow: true, texRemap: null });
    } catch (e) { console.warn('[mine] the way out', /** @type {any} */ (e)?.message ?? e); wayOut = null; }
    ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: MINE_TEXT.wayOut() } : null));
    mine = { ...loc.mine }; heard = false; hiAt = -Infinity; lampLights.clear(); kitHeld = null;
    leash?.dispose(); leash = createMineLeash({ reach: mineNavReach(() => ctx.navMesh?.() ?? null) }); leashAt = -1;
    void Promise.resolve(link?.()?.kit?.()).then((k) => { if (standCtx === ctx || standCtx === null) kitHeld = k ?? null; }, () => {});
    const doors = link?.() ?? null;
    if (doors?.surveyor?.() === SURVEYOR) { const line = mineSurveyLine(layout); if (line) say?.(line); }
    // BUNNYFALL (2026-12-12, mine traits): what kind of mine this is, said on arrival, and its creatures and warnings -
    // only through a relay that plays the traits (`traitsOk`; offline, always)
    const traitsOn = !doors || typeof doors.traitsOk !== 'function' || doors.traitsOk() === true;
    const traits = traitsOn ? mineTraits(layout.mineId, layout.reset) : [];
    const traitK = traitsOn ? mineTraitKOf(layout.mineId, layout.reset) : null;
    /** One foe stood for a wave, a stray or a situation, kept on the leash. */
    const spawnFoe = (/** @type {number} */ t, /** @type {number[]} */ feet, /** @type {number} */ lo, /** @type {number} */ hi) => {
      const own = leash;
      return Promise.resolve(ctx.spawnFoeNear?.(t, feet, lo, hi)).then((f) => { if (f && own === leash) own?.track(f); return f; }, () => null);
    };
    for (const line of mineTraitArrival(traits)) say?.(line);
    traitStand?.dispose();
    traitStand = traitK && (traitK.hazard || traitK.piles || traitK.camp || traitK.ecto) ? createMineTraitStand({
      ctx, layout, k: traitK, renderer, say: (x) => say?.(x), shake: (k) => shake?.(k), send: (k, f) => doors?.send?.(k, f) === true,
      hurt: (share, dir, kind) => widow?.hurt?.(share, dir, kind), sound: (n) => sounds.say(n),
    }) : null;
    client = createMineClient({
      layout, say: (x) => say?.(x), send: (k, f) => doors?.send?.(k, f) === true, planks: (m) => doors?.planks?.(m) ?? 0,
      spend: async (m) => (await doors?.spend?.(m)) === true, shake: (k) => shake?.(k), fade, closeWindows: () => doors?.closeWindows?.(),
      leave: () => { leave?.(); setTimeout(() => fade(false), 1500); },
      drillOk: () => doors?.drillOk?.() === true, me: () => doors?.me?.() ?? null, claim: (r) => doors?.claim?.(r) ?? Promise.resolve(null), claimWidow: (r) => doors?.claimWidow?.(r) ?? Promise.resolve(null), claimFind: (r) => doors?.claimFind?.(r) ?? Promise.resolve(null),
      kit: (id) => kitHeld?.[id] ?? 0,
      useKit: async (id) => { const ok = (await doors?.useKit?.(id)) === true; if (ok && kitHeld) kitHeld[id] = Math.max(0, (kitHeld[id] ?? 0) - 1); return ok; },
      crew: () => doors?.crew?.() ?? [],
      sound: (n) => { sounds.say(n); },
      warnS: traitK?.warnS ?? 0,
      // a late call (an Echoing wave heard before it comes) after the player left stands nothing
      foes: (kind, s, c, n) => standCtx !== ctx ? 0 : standMineFoes(layout, { s, c, n }, spawnFoe, Math.random, traitK?.foes ?? null),
    });
    // BUNNYFALL (2026-12-12, mine situations): only through a relay that plays them (`sitOk`; offline, always)
    sitStand?.dispose();
    sitStand = !doors || typeof doors.sitOk !== 'function' || doors.sitOk() === true ? createMineSituationStand({
      ctx, layout, say: (x) => say?.(x), send: (k, f) => doors?.send?.(k, f) === true, me: () => doors?.me?.() ?? null,
      sound: (n) => sounds.say(n), meshes: ensureDrillMeshes, renderer, art,
      surveyorOk: () => !doors || typeof doors.surveyorOk !== 'function' || doors.surveyorOk() === true,
      plank: async () => { const p = Object.keys(MINE_WOOD_STRENGTH).map((w) => `plank:${w}`).find((k) => (doors?.planks?.(k) ?? 0) > 0); return !!p && (await doors?.spend?.(p)) === true; },
      foes: (s, c, n) => { if (standCtx === ctx) standMineFoes(layout, { s, c, n }, spawnFoe, Math.random, 'rivals'); },
    }) : null;
    waterStand?.dispose();
    waterStand = traitK && (traitK.hazard === 'cold' || traitK.hazard === 'flood') ? createMineWaterStand({
      ctx, layout, k: traitK, say: (x) => say?.(x), hurt: (share, dir, kind) => widow?.hurt?.(share, dir, kind),
    }) : null;
    bigStand?.dispose();
    bigStand = layout.gen === 'cavern' && (!doors || typeof doors.bigOk !== 'function' || doors.bigOk() === true) ? createMineBigStand({
      ctx, layout, say: (x) => say?.(x), shake: (k) => shake?.(k), send: (k, f) => doors?.send?.(k, f) === true, me: () => doors?.me?.() ?? null, sound: (n) => sounds.say(n),
    }) : null;
    const targets = [];
    const lampPicture = { width: 1, height: 1, colors: new Uint8Array([255, 180, 75, 255]) };
    renderer?.uploadTexture?.(MINE_ART_ARCHIVE, MINE_LAMP_MARK_RECORD, lampPicture);
    renderer?.uploadEmissionTexture?.(MINE_ART_ARCHIVE, MINE_LAMP_MARK_RECORD, lampPicture, { white: true });
    const markerMesh = renderer?.createMesh?.(mineFloorRingModel());
    const wallArt = mineWallMarkerPictures();
    renderer?.uploadTexture?.(MINE_ART_ARCHIVE, MINE_WALL_MARK_RECORD, wallArt.picture, { cutout: true });
    renderer?.uploadEmissionTexture?.(MINE_ART_ARCHIVE, MINE_WALL_MARK_RECORD, wallArt.glow, { white: true });
    const wallMarkerMesh = renderer?.createMesh?.(mineWallMarkerModel());
    layout.sections.forEach((/** @type {any} */ sec, /** @type {number} */ s) => sec.chambers.forEach((/** @type {any} */ ch, /** @type {number} */ c) => {
      ch.holes.forEach((/** @type {any} */ h, /** @type {number} */ k) => targets.push({ key: mineKey('hole', s, c, k), hole: [s, c, k], aabb: boxAt(h.at, 1.4, 0, 1.65), distance: RAY_DISTANCE, reach: DEFAULT_ACTIVATION_DISTANCE }));
      const lampAt = lampSpot(ch);
      targets.push({ key: mineKey('lamp', s, c, 0), aabb: boxAt(lampAt, 1, 0, 2), distance: RAY_DISTANCE, reach: DEFAULT_ACTIVATION_DISTANCE });
      if (markerMesh) {
        const marker = { gpu: markerMesh, object: { matrix: trs(lampAt[0], lampAt[1], lampAt[2], 0, 0, 0) }, hidden: false, noShadow: true, texRemap: null };
        ctx.dynamicDraws?.push(marker);
        lampMarkers.set(`${s}:${c}`, marker);
      }
      ch.walls.forEach((/** @type {any} */ w, /** @type {number} */ k) => {
        // Use the slot's local floor and stand clear of the cavern's raised rim.
        const [nx, , nz] = w.n;
        const at = [w.at[0] + nx * WALL_MARK_INSET_M, w.at[1] - 1, w.at[2] + nz * WALL_MARK_INSET_M];
        targets.push({ key: mineKey('wall', s, c, k), aabb: boxAt(at, 0.9, 0.1, 1.5), distance: RAY_DISTANCE, reach: DEFAULT_ACTIVATION_DISTANCE });
        const yaw = Math.atan2(nx, nz) * 180 / Math.PI;
        if (wallMarkerMesh) ctx.dynamicDraws?.push({ gpu: wallMarkerMesh, object: { matrix: trs(at[0], w.at[1] + WALL_MARK_LIFT_M, at[2], 0, yaw, 0) }, hidden: false, noShadow: true, texRemap: null });
      });
    }));
    // BUNNYFALL (2026-12-03, deep caverns): a cavern's rock walls, named while they stand
    rocksHost = layout.rocks?.length ? createMineRocksHost({ renderer, ctx, layout }) : null;
    for (const rock of layout.rocks ?? []) targets.push({ key: `${ROCK_KEY}${rock.i}`, rock: rock.i, aabb: boxAt(mineRockCentre(rock), rock.r * 2, -rock.r, rock.r * 2), distance: RAY_DISTANCE, reach: DEFAULT_ACTIVATION_DISTANCE });
    // BUNNYFALL (2026-12-03, deep caverns): a cavern's rope shortcuts
    ropes = layout.halls?.length ? createMineRopes({ layout, send: (k, f) => doors?.send?.(k, f) === true, moveTo: (feet) => moveTo?.(feet) === true, widowDead: () => bossPh === 'dead' }) : null;
    ctx.addActivationTargets?.(() => [...targets.filter((target) => (target.rock === undefined || !!rocksHost?.standing(target.rock)) && (!target.hole || client?.holeAvailable(target.hole[0], target.hole[1], target.hole[2]))), ...(ropes?.targets() ?? []), ...(widowStand?.targets() ?? []), ...(sitStand?.targets() ?? [])]);
    ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key !== 'string' || !key.startsWith('mine:') ? null : key.startsWith(ROCK_KEY) ? rockName(Number(key.slice(ROCK_KEY.length))) : key.startsWith(ROPE_KEY) ? ropes?.name(key) ?? null : key.startsWith(WIDOW_KEY) ? widowStand?.name(key) ?? null : key === SIT_KEY ? sitStand?.name() ?? null : client?.name(key) ?? null));
    // BUNNYFALL (2026-12-03, cavern shapes): the enhanced-AI bake leaves the breakable rock walls out of its soup (a wall
    // would end the walking map at the first one) and keeps every hall, where this mine's own foes stand (ai/navHints.js)
    if (layout.gen === 'cavern') {
      const rooms = layout.sections.flatMap((/** @type {any} */ sec) => sec.chambers).map((/** @type {any} */ ch) => [...(ch.spawn ?? ch.c)]);
      ctx.addNavHints?.(() => (standCtx === ctx ? { skip: (/** @type {string} */ key) => key.startsWith(ROCK_KEY), anchors: rooms } : null));
    }
    standCtx = ctx;
    ctx.addTeardown?.(() => {
      if (standCtx !== ctx) return;
      try { for (const m of meshes) renderer?.destroyMesh?.(m); if (wayOut) renderer?.destroyMesh?.(wayOut); if (markerMesh) renderer?.destroyMesh?.(markerMesh); if (wallMarkerMesh) renderer?.destroyMesh?.(wallMarkerMesh); } catch { }
      try { if (drillMeshes) for (const m of Object.values(drillMeshes)) renderer?.destroyMesh?.(m); } catch { }
      drillReadout.dispose();
      lampMarkers.clear();
      oreDraws = [];
      sounds.stop();
      rocksHost?.dispose(); rocksHost = null;
      ropes?.dispose(); ropes = null; ropeDraws = [];
      leash?.dispose(); leash = null;
      widowStand?.dispose(); widowStand = null; bossPh = null;
      traitStand?.dispose(); traitStand = null;
      sitStand?.dispose(); sitStand = null;
      bigStand?.dispose(); bigStand = null;
      waterStand?.dispose(); waterStand = null;
      try { if (ropeMesh) renderer?.destroyMesh?.(ropeMesh); if (ropeLineMesh) renderer?.destroyMesh?.(ropeLineMesh); } catch { }
      ropeMesh = null; ropeLineMesh = null;
      meshes = []; wayOut = null; standCtx = null; layout = null; client = null; mine = null; drillMeshes = null; rigs.clear(); lampLights.clear();
    });
  }

  return {
    // Call this before the built context reads its start marker.
    // A dome mine stands at once; a cavern returns a promise that settles once its build has landed (or been dropped,
    // when the context was torn down or another stand began meanwhile).
    stand(/** @type {any} */ ctx, /** @type {any} */ loc) {
      if (!ctx || !isMine(loc)) return;
      const L = mineLayout(loc.mine.id, loc.mine.reset ?? 0);
      const tex = mineTextures(loc.climate?.worldClimate ?? 0, mineTraitKOf(L.mineId, L.reset).hazard === 'cold');
      for (const picture of mineSurfacePictures(tex)) renderer?.uploadTexture?.(tex.archive, picture.record, picture);
      if (L.gen !== 'cavern') {
        building = null;
        layout = L;
        const model = buildMineModel(L, tex);
        standRock(ctx, [model], model.positions);
        standRest(ctx, loc);
        return;
      }
      const token = {};
      building = token;
      let gone = false;
      ctx.addTeardown?.(() => { gone = true; if (building === token) building = null; });
      // A worker that cannot build (a blocked script, an old browser) falls back to building here, slower.
      return build(L).catch((e) => { console.warn('[mine] the cavern worker', e?.message ?? e); return buildCavern(L, { worker: false }); }).then((built) => {
        if (gone || building !== token) return;
        building = null;
        layout = L;
        const rec = [tex.wall, tex.floor, tex.ceiling];
        const models = built.chunks.map(({ model }) => ({ ...model, subMeshes: model.subMeshes.map((s) => ({ ...s, textureArchive: tex.archive, textureRecord: rec[s.textureRecord] })) }));
        standRock(ctx, models, built.collider);
        standRest(ctx, loc);
      });
    },
    // The body's feet, for the rope shortcuts' halls (mineRopes.js).
    frame(/** @type {number[]|Float32Array|null} */ feet = null) {
      if (!client) return;
      if (feet && ropes) ropes.frame([feet[0], feet[1], feet[2]]);
      const t = clock(), dt = leashAt < 0 ? 0 : Math.min(0.25, Math.max(0, (t - leashAt) / 1000));
      leashAt = t;
      if (feet) leash?.frame([feet[0], feet[1], feet[2]], dt);
      if (feet) widowStand?.frame([feet[0], feet[1], feet[2]], widow?.input?.() ?? null);
      if (feet) traitStand?.frame([feet[0], feet[1], feet[2]]);
      if (feet) sitStand?.frame([feet[0], feet[1], feet[2]]);
      if (feet) bigStand?.frame([feet[0], feet[1], feet[2]]);
      if (feet) waterStand?.frame([feet[0], feet[1], feet[2]]);
      const now = performance.now();
      if (!heard && now - hiAt >= HI_RETRY_MS) { hiAt = now; link?.()?.send?.('hi', { r: mine.reset, cv: MINE_CAVERN_PLAN }); }
      client.frame();
      const nowS = Date.now() / 1000;
      const running = [];
      for (const [key, r] of rigs) if (r.running(nowS)) { r.spin += 0.15; r.shaft.object.matrix = trs(r.at[0], r.at[1] + RIG_SHAFT_UP_M, r.at[2], 0, (r.spin * 180) / Math.PI, 0); running.push({ key, at: [r.at[0], r.at[1] + 1, r.at[2]] }); }
      sounds.drills(running);
    },
    heard(/** @type {any} */ w) {
      if (!client || !mine) return;
      if (w?.k === 'st' && w.st) {
        heard = true;
        noteMineState(mine.px, mine.py, w.st);
        if (w.st.reset !== mine.reset) {
          if (w.st.sealedUntil > 0) { client.heard({ k: 'st', st: w.st }); return; }
          say?.(MINE_TEXT.shifted());
          const out = leave; client = null; mine = null; out?.();
          return;
        }
      }
      client.heard(w);
      if (w?.k === 'st' && w.st) { rocksHost?.state(w.st.rocks); if (ropes) { const before = ropes.shown().length; ropes.state(w.st.reached); if (before || ropes.shown().length) standRopes(); } }
      if (w?.k === 'st' && w.st) { standRigs(w.st.drills ?? []); standLamps(w.st.lamps ?? []); hideDepletedOre(); traitStand?.state(w.st); traitStand?.heard(Array.isArray(w.ev) ? w.ev : []); sitStand?.state(w.st); sitStand?.heard(Array.isArray(w.ev) ? w.ev : []); bigStand?.heard(Array.isArray(w.ev) ? w.ev : []); bigStand?.state(w.st); waterStand?.state(w.st); }
      // `cavernBoss` off: a relay's state may still carry her until its next tick; the page leaves her alone
      if (w?.k === 'st' && w.st?.boss && bossOn && standCtx && layout) {
        const doors = link?.() ?? null;
        widowStand ??= createWidowStand({ renderer, ctx: standCtx, layout, say: (x) => say?.(x), send: (k, f) => doors?.send?.(k, f) === true, hurt: widow?.hurt ?? null, pickHeld: widow?.pickHeld ?? null, dollDeps: widow?.dollDeps ?? null, clock });
        bossPh = w.st.boss.ph;
        widowStand.state(w.st);
        widowStand.heard(Array.isArray(w.ev) ? w.ev : []);
      }
    },
    lampLights(/** @type {number[]} */ eye) {
      const near = [];
      // BUNNYFALL (2026-12-04, kit ladder): Bright lamps (this character's rung, read with its kit) light wider
      const range = ladderLampM(kitHeld?.ladder);
      for (const lamp of lampLights.values()) {
        if (Math.hypot(lamp.x - eye[0], lamp.z - eye[2]) <= range * 2) near.push(lamp.range === range ? lamp : { ...lamp, range });
      }
      if (traitStand) near.push(...traitStand.lights(eye));
      if (sitStand) near.push(...sitStand.lights(eye));
      return near;
    },
    drawDrillReadout: (/** @type {HTMLCanvasElement} */ canvas, /** @type {number[]} */ eye, covered = false) => drillReadout.draw(canvas, renderer, eye, standCtx?.collider, rigs, covered),
    rigs: () => [...rigs.keys()],
    struck: (/** @type {any} */ node) => client?.struck(node),
    press: (/** @type {string} */ key, mode = 'grab') => {
      if (key.startsWith(ROCK_KEY)) { const seal = sealOf(Number(key.slice(ROCK_KEY.length))); say?.(seal ? MINE_TEXT.sealHint(seal) : MINE_TEXT.rockHint()); return !!client; }
      if (key.startsWith(ROPE_KEY)) { ropes?.press(key); return !!client; }
      if (key.startsWith(WIDOW_KEY)) { widowStand?.press(key); return !!client; }
      if (key === SIT_KEY) { void sitStand?.press(); return !!client; }
      void client?.press(key, mode); return !!client;
    },
    // BUNNYFALL (2026-12-03, deep caverns): a melee swing (dungeonContext.js resolvePlayerHit, when it met no foe): a rock
    // wall within reach takes it, the relay judges the damage by the weapon's material.
    smash(/** @type {number[]} */ eye, /** @type {number[]} */ dir, /** @type {any} */ weapon) {
      if (client && widowStand?.glance(eye, dir)) return true;
      if (!client || !rocksHost) return false;
      const r = rocksHost.ray(eye, dir, MINE_SMASH_REACH_M);
      if (r < 0) return false;
      const m = Number.isInteger(weapon?.material) ? weapon.material : 0;
      client.smash(r, m);
      sounds.say('rock-hit');
      return true;
    },
    // BUNNYFALL (2026-12-03, deep caverns): with a ray against the stood cave, for the vein glints (professions/mineHost.js).
    here: () => (mine ? { ...mine, ray: (/** @type {number[]} */ o, /** @type {number[]} */ d, /** @type {number} */ max) => standCtx?.collider?.raycast?.(o, d, max) ?? Infinity } : null),
    layout: () => layout,
    // BUNNYFALL (2026-12-03, cavern boss): Vaskarra's top, for the dungeon's billboard pass
    batches: () => widowStand?.batches() ?? [],
  };
}
