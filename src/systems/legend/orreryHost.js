// @ts-check
// CORVIN'S ORRERY, the host's half (Legend chapter 3, src/quests/files/LG03.js). The quest's orrery stage says
// `legend arena orrery`, which takes the player out of wherever they stand and into the made level
// (world/legendStage/legendStageLevel.js, world/orrery/orreryModel.js). The rings turn by the wall clock, so a party
// sees one orrery; everything else (joins struck, rings cracked, the watch, the shards) is this client's own, as James's
// chase is, and party credit on the quest shares the win. The rules are orreryLaw.js.
import { legendStageBlock, legendStageExitDoor, legendStageHit, legendStagePixel, isLegendStage, standStageMesh } from '../../world/legendStage/legendStageLevel.js';
import {
  ORRERY_ART, orreryPictures, buildOrreryFloor, buildOrreryArm, buildOrreryHoop, buildOrreryJoin, buildOrreryTell,
  buildOrreryShard, ringMatrixInto, placeMatrixInto,
} from '../../world/orrery/orreryModel.js';
import { identity } from '../../world/mat4.js';
import { audio } from '../../audio/audio.js';
import { SOUND } from '../../audio/soundClips.js';
import { queueBlowEffect } from '../../combat/blowEffects.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { createOrreryPlate } from '../../ui/legend/orreryPlate.js';
import { t } from '../../ui/textManager.js';
import { createOrreryDressing } from './orreryShow.js';
import {
  ORRERY_IDS, ORRERY_CENTRE, ORRERY_R, ORRERY_ARRIVE, ORRERY_ARRIVE_YAW, ORRERY_EXIT_AT, ORRERY_EXIT, ORRERY_RINGS,
  RING_R, RING_LIFT, RING_TUBE, RING_FALL_S, HUB_H, AXLE_TOP, SLICE_HURT, SLICE_COOL_S, DIM_EASE, SHARD_FIRST_S,
  SHARD_TELL_S, SHARD_R, SHARD_HURT, SHARD_FALL_S, SHARD_FALL_Y, SHARD_LIE_S, CORVIN_LINES_AT, LOOK_UP_AT_S,
  RISE_S, DONE_HOLD_S, ORRERY_TEXT, ringAngle, ringJoins, ringSlices, joinsStruck, strikeJoin, watchStep, shardEvery,
  shardSpot, shardHits,
} from './orreryLaw.js';

const BUCKET = 'legend:orrery';
const SHARD_POOL = 4;
// Corvin's picture: an old scholar in a robe with a staff.
export const CORVIN_FLAT = Object.freeze({ archive: 182, record: 40, h: 1.95 });
const AWAY = Object.freeze([0, -500, 0]);
const LOOK = Object.freeze({ ambient: Object.freeze([0.3, 0.3, 0.4]), fog: Object.freeze({ mode: 'exp', density: 0.012, color: Object.freeze([0.02, 0.025, 0.06]) }), night: true, sky: true, gazing: true });
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.orrery.${key.slice('legend.orrery.'.length)}`, en);
const ease = (/** @type {number} */ u) => { const e = Math.max(0, Math.min(1, u)); return e * e * (3 - 2 * e); };

/** The made block: lights round the rim and over the hub, and the start marker. */
export function orreryBlock() {
  /** @type {Array<{ at: number[], range: number }>} */
  const lights = [{ at: [ORRERY_CENTRE[0], AXLE_TOP + 1, ORRERY_CENTRE[2]], range: 30 }];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    lights.push({ at: [ORRERY_CENTRE[0] + Math.cos(a) * (ORRERY_R - 3), 4, ORRERY_CENTRE[2] + Math.sin(a) * (ORRERY_R - 3)], range: 18 });
  }
  return legendStageBlock(ORRERY_IDS.block, { lights, start: ORRERY_ARRIVE });
}

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc?: () => any,
 *   hurt?: (share: number) => void, now?: () => number, clock?: () => number,
 *   note?: (act: string) => void, rand?: () => number, lowPass?: (hz: number) => void, sound?: (id: number) => void, plate?: () => any,
 *   shake?: (k: number) => void, hidden?: () => boolean, dress?: () => any }} deps
 */
export function createOrreryHost({
  renderer, say, enter, leave, loc = () => null, hurt = () => {}, now = () => performance.now(), clock = () => Date.now(),
  note = (act) => { noteAct(act); }, rand = Math.random, lowPass = (hz) => { audio.setListenerLowPass(hz); }, sound = (id) => { try { audio.playOneShot(id, 1); } catch { } },
  plate = () => createOrreryPlate(), shake = () => {}, hidden = () => false, dress = () => createOrreryDressing({ shake, hidden }),
}) {
  /** @type {any} */ let here = null;
  /** @type {any} */ let hud = null;
  let cut = 0;
  const isHere = (/** @type {any} */ l) => isLegendStage(ORRERY_IDS, l);
  const setCut = (/** @type {number} */ hz) => { const v = Math.round(hz / 50) * 50; if (v !== cut) { cut = v; lowPass(v); } };
  const quiet = () => { setCut(0); hud?.set(null); hud?.dim(0); };

  /** How deep a landed shard's point goes into the floor, in metres. */
  const SHARD_SINK = 0.55;

  /** A GPU mesh made once and drawn as many movers. */
  const movers = (/** @type {any} */ ctx, /** @type {any} */ model, /** @type {number} */ n) => {
    let gpu = null;
    try { gpu = renderer?.createMesh?.(model) ?? null; } catch (e) { console.warn('[orrery] a mover would not build', /** @type {any} */ (e)?.message ?? e); }
    if (gpu) ctx.addTeardown?.(() => { try { renderer?.destroyMesh?.(gpu); } catch { } });
    return Array.from({ length: n }, () => {
      const d = { gpu, object: { matrix: identity() }, hidden: !gpu, noShadow: true, texRemap: null };
      if (gpu) ctx.dynamicDraws?.push(d);
      return d;
    });
  };

  /** Ring k cracks and falls; the last one ends the fight. */
  const crack = (/** @type {any} */ st, /** @type {number} */ k, /** @type {number} */ s, /** @type {number} */ wall) => {
    st.broken[k] = true;
    st.fallAt[k] = s;
    st.frozen[k] = ringAngle(k, wall);
    sound(SOUND.FallHard);
    say(word(ORRERY_TEXT.cracked));
    st.dress?.ringFalls(now(), k, st.frozen[k], st.broken.filter((/** @type {boolean} */ b) => !b).length);
    if (st.broken.every(Boolean)) {
      st.phase = 'settling';
      st.endAt = s;
      st.falls.length = 0;
      for (const d of [...st.tells, ...st.shards]) d.hidden = true;
      say(word(ORRERY_TEXT.settle));
      note('corvin-orrery');
    }
  };

  /** @type {import('./legendStages.js').LegendStageHost} */
  const api = {
    name: ORRERY_IDS.stage,
    isHere,
    hit: (r, blocks) => legendStageHit(ORRERY_IDS, r, blocks, orreryBlock),
    arriveYaw: ORRERY_ARRIVE_YAW,
    look: LOOK,
    /** Into the orrery; inside, the probe can crack the next ring as a swing would (`crack`). */
    ask(ask) {
      if (here && isHere(loc())) {
        const k = here.broken.indexOf(false);
        if (ask?.part === 'crack' && k >= 0 && here.phase === 'turning') crack(here, k, now() / 1000, clock() / 1000);
        return true;
      }
      const key = legendRoomKey() ?? 'solo';
      enter({ stage: ORRERY_IDS.stage, key, ...legendStagePixel(key) });
      return true;
    },
    stand(ctx, where) {
      if (!ctx || !isHere(where)) return;
      standStageMesh(ctx, renderer, { art: ORRERY_ART, pictures: orreryPictures(), model: buildOrreryFloor(), bucket: BUCKET, label: 'orrery' });
      if (Array.isArray(ctx.exitDoors)) ctx.exitDoors.length = 0;
      ctx.exitDoors?.push(legendStageExitDoor(ORRERY_EXIT_AT, ORRERY_EXIT, { x: 0, y: 0, z: -1 }));
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(ORRERY_TEXT.wayOut) } : null));
      const n = ORRERY_RINGS.length;
      const arms = ORRERY_RINGS.map((_, k) => movers(ctx, buildOrreryArm(k), 1)[0]);
      const hoops = movers(ctx, buildOrreryHoop(), n);
      const lit = movers(ctx, buildOrreryJoin(false), n * 2), hot = movers(ctx, buildOrreryJoin(true), n * 2);
      const tells = movers(ctx, buildOrreryTell(), SHARD_POOL), shards = movers(ctx, buildOrreryShard(), SHARD_POOL);
      for (const d of [...tells, ...shards, ...hot]) d.hidden = true;
      const t0 = now() / 1000;
      const st = {
        ctx, arms, hoops, lit, hot, tells, shards, corvin: null,
        broken: Array(n).fill(false), fallAt: Array(n).fill(NaN), frozen: Array(n).fill(0),
        struckAt: Array.from({ length: n }, () => [-Infinity, -Infinity]),
        watch: { watch: 0, marks: 0 }, dim: 0, veil: 0, saidWatched: false, sliceUntil: 0, struckSaid: 0,
        /** @type {Array<{ spot: number[], land: number, hit: boolean, slot: number }>} */ falls: [], nextShard: t0 + SHARD_FIRST_S,
        phase: /** @type {'turning'|'settling'|'done'} */ ('turning'), endAt: 0, said: 0, rose: false, left: false, last: now(),
        dress: dress(), opening: true,
      };
      here = st;
      st.dress?.open(now());
      hud ??= plate();
      void Promise.resolve(ctx.standProfFlats?.(CORVIN_FLAT.archive, CORVIN_FLAT.record, 1, [[ORRERY_CENTRE[0], HUB_H + CORVIN_FLAT.h / 2, ORRERY_CENTRE[2] + 1.2]], { dynamic: true }))
        .then((b) => { if (here === st) st.corvin = b ?? null; }, () => {});
      say(word(ORRERY_TEXT.enter));
      say(word(ORRERY_TEXT.hint));
      ctx.addTeardown?.(() => { if (here !== st) return; here = null; st.dress?.close(); quiet(); });
    },
    frame(where, at, view) {
      const st = here;
      if (!st || !isHere(where)) { if (cut) setCut(0); return; }
      const ms = now(), dt = Math.min(0.25, Math.max(0, (ms - st.last) / 1000)), s = ms / 1000, wall = clock() / 1000;
      st.last = ms;
      const brokenN = st.broken.filter(Boolean).length;
      // The title card first: no shard and no watch until the opening ends.
      if (st.opening && !st.dress?.show.opening(ms)) { st.opening = false; st.nextShard = s + SHARD_FIRST_S; }
      // The rings: turning by the wall clock, or falling flat where they cracked.
      ORRERY_RINGS.forEach((r, k) => {
        const a = st.broken[k] ? st.frozen[k] : ringAngle(k, wall), cy = RING_R + RING_LIFT;
        ringMatrixInto(st.arms[k].object.matrix, a);
        const u = st.broken[k] ? ease((s - st.fallAt[k]) / RING_FALL_S) : 0;
        ringMatrixInto(st.hoops[k].object.matrix, a, r.orbit, cy + (RING_TUBE + 0.05 - cy) * u, (-Math.PI / 2) * u);
        ringJoins(k, a).forEach((j, i) => {
          const hotNow = !st.broken[k] && s - st.struckAt[k][i] < 2.5;
          placeMatrixInto(st.lit[k * 2 + i].object.matrix, j, a);
          placeMatrixInto(st.hot[k * 2 + i].object.matrix, j, a);
          st.lit[k * 2 + i].hidden = st.broken[k] || hotNow || !st.lit[k * 2 + i].gpu;
          st.hot[k * 2 + i].hidden = !hotNow || !st.hot[k * 2 + i].gpu;
        });
        if (st.phase === 'turning' && !st.broken[k] && at && s >= st.sliceUntil) {
          const push = ringSlices(k, a, at);
          if (push) {
            st.sliceUntil = s + SLICE_COOL_S;
            hurt(SLICE_HURT);
            queueBlowEffect({ push: 5, rattle: true, bleed: false, knockdown: false }, 0, push, null);
            say(word(ORRERY_TEXT.sliced));
          }
        }
      });
      // Eyes down: the watch, the dimming and the sound going away.
      let dimTo = 0;
      if (st.phase === 'turning' && !st.opening) {
        const w = watchStep(st.watch, dt, view?.pitch ?? 0, brokenN);
        st.watch = { watch: w.watch, marks: w.marks };
        if (w.up && !st.saidWatched) { st.saidWatched = true; say(word(ORRERY_TEXT.watched)); }
        if (w.mark) { hurt(w.hurt); say(word(ORRERY_TEXT.mark)); st.dress?.marked(); }
        dimTo = w.up ? 1 : 0;
      } else if (st.phase === 'settling') dimTo = s - st.endAt < LOOK_UP_AT_S ? 1 : 0;
      st.dim += (dimTo - st.dim) * Math.min(1, dt * DIM_EASE);
      st.veil = st.phase === 'turning' ? Math.min(1, 0.3 * st.dim + 0.7 * st.watch.watch) : st.dim * 0.85;
      setCut(st.dim > 0.02 ? 300 + 12000 * (1 - st.dim) * (1 - st.dim) : 0);
      // Shards: a mark on the floor, then the shard.
      if (st.phase === 'turning' && !st.opening && at && s >= st.nextShard) {
        const free = [...Array(SHARD_POOL).keys()].find((i) => !st.falls.some((f) => f.slot === i));
        if (free !== undefined) { const spot = shardSpot(at, rand(), rand()); st.falls.push({ spot, land: s + SHARD_TELL_S, hit: false, slot: free }); st.dress?.shardTell(spot); }
        st.nextShard = s + shardEvery(brokenN);
      }
      for (const f of st.falls) {
        const tell = st.tells[f.slot], shard = st.shards[f.slot];
        const left = f.land - s;
        tell.hidden = left <= 0 || !tell.gpu;
        if (left > 0) placeMatrixInto(tell.object.matrix, f.spot, 0, 0.3 + (SHARD_R - 0.3) * (1 - left / SHARD_TELL_S));
        shard.hidden = left > SHARD_FALL_S || !shard.gpu;
        placeMatrixInto(shard.object.matrix, [f.spot[0], left > 0 ? SHARD_FALL_Y * (left / SHARD_FALL_S) : -SHARD_SINK, f.spot[2]], f.slot);   // landed: its point in the floor
        if (left <= 0 && !f.hit) {
          f.hit = true;
          sound(SOUND.Hit2);
          st.dress?.shardLands(f.spot, at);
          if (at && st.phase === 'turning' && shardHits(f.spot, at)) hurt(SHARD_HURT);
        }
      }
      st.falls = st.falls.filter((f) => { const keep = s < f.land + SHARD_LIE_S; if (!keep) { st.tells[f.slot].hidden = true; st.shards[f.slot].hidden = true; } return keep; });
      // The end: Corvin's words, his look up, and the way home.
      if (st.phase !== 'turning') {
        const since = s - st.endAt;
        while (st.said < CORVIN_LINES_AT.length && since >= CORVIN_LINES_AT[st.said]) { say(word([ORRERY_TEXT.corvin1, ORRERY_TEXT.corvin2, ORRERY_TEXT.corvin3][st.said])); st.said++; }
        const rise = Math.max(0, Math.min(1, (since - LOOK_UP_AT_S) / RISE_S));
        if (st.corvin) renderer?.moveBillboardBatch?.(st.corvin, [rise >= 1 ? AWAY : [ORRERY_CENTRE[0], HUB_H + CORVIN_FLAT.h / 2 + rise * rise * 9, ORRERY_CENTRE[2] + 1.2]]);
        if (rise >= 1 && !st.rose) { st.rose = true; st.phase = 'done'; say(word(ORRERY_TEXT.gone)); }
        if (since >= DONE_HOLD_S && !st.left) { st.left = true; quiet(); leave(); }
      }
      hud?.set(st.opening ? null : { left: ORRERY_RINGS.length - brokenN, of: ORRERY_RINGS.length, marks: st.watch.marks });
      hud?.dim(st.veil);
      st.dress?.frame(st, ms, s, wall, ringAngle);
    },
    swing(eye, fwd) {
      const st = here;
      if (!st || st.phase !== 'turning' || !isHere(loc())) return;
      const s = now() / 1000, wall = clock() / 1000;
      for (const [k, i] of joinsStruck(eye, fwd, st.broken, wall)) {
        if (st.broken[k]) continue;
        sound(SOUND.Parry6);
        const joins = ringJoins(k, ringAngle(k, wall));
        if (!strikeJoin(st.struckAt, k, i, s)) {
          st.dress?.joinStruck(joins[i], joins[1 - i]);
          if (s - st.struckSaid > 4) { st.struckSaid = s; say(word(ORRERY_TEXT.struck)); }
          continue;
        }
        st.dress?.joinStruck(joins[i], null);
        crack(st, k, s, wall);
      }
    },
    /** For tests and the probe: the rings, the watch and the phase. */
    state: () => (here ? {
      phase: here.phase, broken: [...here.broken], rings: ORRERY_RINGS.map((_, k) => (here.broken[k] ? here.frozen[k] : ringAngle(k, clock() / 1000))),
      joins: ORRERY_RINGS.map((_, k) => ringJoins(k, here.broken[k] ? here.frozen[k] : ringAngle(k, clock() / 1000))),
      watch: here.watch.watch, marks: here.watch.marks, dim: here.dim, veil: here.veil, shards: here.falls.map((/** @type {any} */ f) => ({ spot: f.spot, land: f.land - now() / 1000, tell: !here.tells[f.slot].hidden, shard: !here.shards[f.slot].hidden })), cut,
    } : null),
  };
  setLegendArena(ORRERY_IDS.stage, (ask) => api.ask(ask));
  return api;
}
