// @ts-check
// INSIDE THE VEIL, the host's half (Legend chapter 8, src/quests/files/LG08.js). The quest's veil stage says
// `legend arena ysmay`. The made level is world/legendStage/legendStageLevel.js and world/ysmay/ysmayModel.js. The fight
// is this client's own, as the other chapters' are, and party credit on the quest shares it. The rules are ysmayLaw.js;
// the look and sound of each turn are ysmayShow.js; the plate is ui/legend/ysmayPlate.js.
import { legendStageBlock, legendStageExitDoor, legendStageHit, legendStagePixel, isLegendStage, standStageMesh } from '../../world/legendStage/legendStageLevel.js';
import {
  YSMAY_ART, YSMAY_PIC, ysmayPictures, buildYsmayFloor, buildYsmayDressing, buildYsmayCage, buildYsmayOrb, buildYsmayThread, buildYsmayCover, buildYsmayTower,
  placeInto, beamInto, RIM_R,
} from '../../world/ysmay/ysmayModel.js';
import { identity } from '../../world/mat4.js';
import { audio } from '../../audio/audio.js';
import { SOUND } from '../../audio/soundClips.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { createLegendZones } from './legendZones.js';
import { createYsmayPlate } from '../../ui/legend/ysmayPlate.js';
import { t } from '../../ui/textManager.js';
import { createYsmayDressing } from './ysmayShow.js';
import {
  YSMAY_IDS, YSMAY_CENTRE, YSMAY_ARRIVE, YSMAY_ARRIVE_YAW, YSMAY_EXIT_AT, YSMAY_EXIT, ANCHORS, THREADS, COVERS, ORBS_MAX, ORB_Y,
  MENDERS_MAX, LANES, VERDICT, FLOOD, ARENA_R, REMEMBER_LINES_AT, YSMAY_TEXT,
  newVeil, veilStep, swing, skipTo, cutCount, exposed,
} from './ysmayLaw.js';

const BUCKET = 'legend:ysmay';
// The figures: Ysmay a robed mage from the game's own art, held in the light; the menders imps.
export const YSMAY_FLATS = Object.freeze({
  ysmay: Object.freeze({ archive: 485, record: 0, scale: 1.05, h: 2.375 * 1.05 }),
  mender: Object.freeze({ archive: 256, record: 0, scale: 0.9, h: 1.625 * 0.9 }),
});
const AWAY = Object.freeze([0, -500, 0]);
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.ysmay.${key.slice('legend.ysmay.'.length)}`, en);
const ease = (/** @type {number} */ u) => { const e = Math.max(0, Math.min(1, u)); return e * e * (3 - 2 * e); };
const mix = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b, /** @type {number} */ u) => a.map((x, i) => x + (b[i] - x) * u);
const C = YSMAY_CENTRE;
const AMBIENT_VEIL = Object.freeze([0.42, 0.34, 0.56]);
const AMBIENT_DOOR = Object.freeze([0.62, 0.56, 0.6]);
const FOG_VEIL = Object.freeze([0.3, 0.18, 0.42]);
const FOG_DOOR = Object.freeze([0.5, 0.42, 0.5]);
const LAMP = Object.freeze([0.9, 0.7, 1.1]);
const GOLD = Object.freeze([1, 0.82, 0.4]);
const LIE = Object.freeze([0.75, 0.35, 1]);
const CUT_LINES = Object.freeze([YSMAY_TEXT.cut1, YSMAY_TEXT.cut2, YSMAY_TEXT.cut3, YSMAY_TEXT.cut4, YSMAY_TEXT.cut5]);
const REMEMBER_LINES = Object.freeze([YSMAY_TEXT.remember1, YSMAY_TEXT.remember2, YSMAY_TEXT.remember3, YSMAY_TEXT.remember4, YSMAY_TEXT.remember5]);
/** Where the towers the staff keeps raising and dropping stand, just past the rim. */
const DRIFT_TOWERS = Object.freeze([20, 75, 130, 200, 250, 320].map((d, i) => { const a = (d * Math.PI) / 180, r = RIM_R + 2.5 + (i % 2) * 2; return Object.freeze([C[0] + Math.cos(a) * r, 0, C[2] + Math.sin(a) * r]); }));

/** The made block: a light over her ring and four round the floor, and the start marker. */
export function ysmayBlock() {
  /** @type {Array<{ at: number[], range: number }>} */
  const lights = [{ at: [C[0], 5, C[2]], range: 16 }];
  for (const d of [0, 90, 180, 270]) { const a = (d * Math.PI) / 180; lights.push({ at: [C[0] + Math.cos(a) * 10, 4, C[2] + Math.sin(a) * 10], range: 12 }); }
  return legendStageBlock(YSMAY_IDS.block, { lights, start: YSMAY_ARRIVE });
}

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc?: () => any,
 *   hurt?: (share: number) => void, now?: () => number, note?: (act: string) => void, rand?: () => number,
 *   sound?: (id: number, vol?: number) => void, plate?: () => any, shake?: (k: number) => void, hidden?: () => boolean,
 *   dress?: () => any, zones?: () => any }} deps
 */
export function createYsmayHost({
  renderer, say, enter, leave, loc = () => null, hurt = () => {}, now = () => performance.now(),
  note = (act) => { noteAct(act); }, rand = Math.random, sound = (id, vol = 1) => { try { audio.playOneShot(id, vol); } catch { } },
  plate = () => createYsmayPlate(), shake = () => {}, hidden = () => false, dress = () => createYsmayDressing({ shake, hidden }),
  zones = () => createLegendZones(),
}) {
  /** @type {any} */ let here = null;
  /** @type {any} */ let hud = null;
  const isHere = (/** @type {any} */ l) => isLegendStage(YSMAY_IDS, l);
  /** @type {number[]} */ const ambient = [...AMBIENT_VEIL];
  const fog = { mode: 'exp', density: 0.03, color: [...FOG_VEIL] };

  const movers = (/** @type {any} */ ctx, /** @type {any} */ model, /** @type {number} */ n) => {
    let gpu = null;
    try { gpu = renderer?.createMesh?.(model) ?? null; } catch (e) { console.warn('[ysmay] a mover would not build', /** @type {any} */ (e)?.message ?? e); }
    if (gpu) ctx.addTeardown?.(() => { try { renderer?.destroyMesh?.(gpu); } catch { } });
    return Array.from({ length: n }, () => {
      const d = { gpu, object: { matrix: identity() }, hidden: true, noShadow: true, texRemap: null };
      if (gpu) ctx.dynamicDraws?.push(d);
      return d;
    });
  };

  /** Shows what the veil's events mean: words, sounds, zones, the dressing's set pieces and this player's hurts. */
  const play = (/** @type {any} */ st, /** @type {any[]} */ ev, /** @type {number} */ ms) => {
    const f = st.v;
    for (const e of ev) {
      if (e.kind === 'pattern') st.dress?.pattern(e.name);
      else if (e.kind === 'orbHit') { hurt(e.hurt); sound(SOUND.SpellImpactMagic, 0.6); st.dress?.orbHit(); }
      else if (e.kind === 'lanes') {
        e.lanes.forEach((/** @type {any} */ l, /** @type {number} */ i) => {
          const ux = Math.sin(l.yaw), uz = Math.cos(l.yaw), len = ARENA_R * 2 + 4;
          st.zones?.add({ id: `ysmay-lane-${Math.round(f.at * 10)}-${i}`, shape: 'line', at: [l.at[0] - ux * len / 2, l.at[2] - uz * len / 2], yaw: l.yaw, len, halfW: LANES.halfW, color: [...LIE], show: 0, land: l.land - f.t }, 0.05);
        });
      } else if (e.kind === 'lane') { if (e.inside) hurt(e.hurt); st.dress?.lane(e.at, !!e.inside); }
      else if (e.kind === 'verdict') {
        say(word(YSMAY_TEXT.verdict));
        e.marks.forEach((/** @type {any} */ m, /** @type {number} */ i) => st.zones?.add({ id: `ysmay-mark-${Math.round(f.at * 10)}-${i}`, shape: 'circle', at: [m.at[0], m.at[2]], r: VERDICT.r, color: [...(m.gold ? GOLD : LIE)], show: 0, land: e.at[0] }, 0.06));
        st.dress?.verdict(e.marks);
      } else if (e.kind === 'judged') { if (e.inside) hurt(e.hurt); st.dress?.judged(!!e.inside, e.why); }
      else if (e.kind === 'raise') { st.raisedAt = f.at; say(word(YSMAY_TEXT.flood)); st.dress?.raise(COVERS); }
      else if (e.kind === 'flood') st.zones?.add({ id: `ysmay-flood-${Math.round(f.at * 10)}`, shape: 'donut', at: [C[0], C[2]], rIn: 2.4, rOut: ARENA_R, color: [...LIE], show: FLOOD.rise, land: e.at[0] }, 0.05);
      else if (e.kind === 'flooded') { if (e.inside) hurt(e.hurt); st.dress?.flooded(!!e.inside); }
      else if (e.kind === 'lower') st.loweredAt = f.at;
      else if (e.kind === 'anchorHit') st.dress?.anchorHit(e.at);
      else if (e.kind === 'warded') { st.dress?.warded(e.at); if (f.t - st.wardSaid > 8) { st.wardSaid = f.t; say(word(YSMAY_TEXT.warded)); } }
      else if (e.kind === 'cut') { st.dress?.cut(ms, e.at, e.n); const line = CUT_LINES[e.n - 1]; if (line) say(word(line)); }
      else if (e.kind === 'mender') { st.dress?.mender(e.at); say(word(YSMAY_TEXT.mender)); }
      else if (e.kind === 'mending') st.dress?.mending(e.at);
      else if (e.kind === 'mended') { st.dress?.mended(e.at); say(word(YSMAY_TEXT.mended)); }
      else if (e.kind === 'menderHit') { sound(SOUND.Hit3); st.dress?.menderHit(e.at); }
      else if (e.kind === 'menderDown') { sound(SOUND.Hit1); st.dress?.menderDown(e.at); }
      else if (e.kind === 'remember') { st.zones?.clear(); st.said = 0; st.dress?.remember(ms); note('ysmay-door'); }
      else if (e.kind === 'done' && !st.left) { st.left = true; hud?.set(null); leave(); }
    }
  };

  /** @type {import('./legendStages.js').LegendStageHost} */
  const api = {
    name: YSMAY_IDS.stage,
    isHere,
    hit: (r, blocks) => legendStageHit(YSMAY_IDS, r, blocks, ysmayBlock),
    arriveYaw: YSMAY_ARRIVE_YAW,
    look: Object.freeze({ get ambient() { return ambient; }, get fog() { return fog; }, night: true, sky: false, gazing: false, lamp: LAMP }),
    /** Into the veil; inside, the probe's parts (`cut`, `all`, `next`, `mender`). */
    ask(ask) {
      const st = here, part = ask?.part ?? '';
      if (st && isHere(loc())) { if (part) play(st, skipTo(st.v, part), now()); return true; }
      const key = legendRoomKey() ?? 'solo';
      enter({ stage: YSMAY_IDS.stage, key, ...legendStagePixel(key) });
      return true;
    },
    stand(ctx, where) {
      if (!ctx || !isHere(where)) return;
      standStageMesh(ctx, renderer, { art: YSMAY_ART, pictures: ysmayPictures(), model: buildYsmayFloor(), bucket: BUCKET, label: 'ysmay' });
      standStageMesh(ctx, renderer, { art: YSMAY_ART, pictures: {}, model: buildYsmayDressing(), label: 'ysmay dressing', noShadow: true });
      if (Array.isArray(ctx.exitDoors)) ctx.exitDoors.length = 0;
      ctx.exitDoors?.push(legendStageExitDoor([YSMAY_EXIT_AT[0], 0, YSMAY_EXIT_AT[2] - 0.32], YSMAY_EXIT, { x: 0, y: 0, z: -1 }));
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(YSMAY_TEXT.wayOut) } : null));
      const ms = now();
      const st = {
        ctx, v: newVeil(), last: ms, at: /** @type {number[] | null} */ (null), left: false, said: -1, wardSaid: -99, raisedAt: -99, loweredAt: -99,
        orbs: movers(ctx, buildYsmayOrb(), ORBS_MAX), bright: movers(ctx, buildYsmayThread(YSMAY_PIC.thread), 1)[0], dim: movers(ctx, buildYsmayThread(YSMAY_PIC.dim), THREADS),
        covers: movers(ctx, buildYsmayCover(), COVERS.length), cage: movers(ctx, buildYsmayCage(), 1)[0], towers: movers(ctx, buildYsmayTower(), DRIFT_TOWERS.length),
        /** @type {Record<string, any>} */ fig: {}, figures: /** @type {any[]} */ ([]), glowing: /** @type {any[]} */ ([]), lurking: /** @type {any[]} */ ([]),
        dress: dress(), zones: zones(), opening: true,
      };
      here = st;
      st.dress?.open(ms);
      hud ??= plate();
      const stand = (/** @type {string} */ key, /** @type {number} */ n) => {
        const d = /** @type {any} */ (YSMAY_FLATS)[key];
        void Promise.resolve(ctx.standProfFlats?.(d.archive, d.record, d.scale, Array.from({ length: n }, () => [...AWAY]), { dynamic: true }))
          .then((b) => { if (here === st && b) { st.fig[key] = b; st.figures.push(b); (key === 'ysmay' ? st.glowing : st.lurking).push(b); } }, () => {});
      };
      stand('ysmay', 1); stand('mender', MENDERS_MAX);
      say(word(YSMAY_TEXT.enter));
      say(word(YSMAY_TEXT.hint));
      ctx.addTeardown?.(() => { if (here !== st) return; here = null; st.zones?.clear(); st.dress?.close(); hud?.set(null); });
    },
    frame(where, at, view) {
      void view;
      const st = here;
      if (!st || !isHere(where)) return;
      const ms = now(), dt = Math.min(0.25, Math.max(0, (ms - st.last) / 1000)), s = ms / 1000, f = st.v;
      st.last = ms; st.at = at;
      if (st.opening && !st.dress?.show.opening(ms)) st.opening = false;
      if (!st.opening) play(st, veilStep(f, dt, at, rand), ms);
      st.zones?.frame(at);
      if (f.phase === 'remember' && st.said >= 0) while (st.said < REMEMBER_LINES_AT.length && f.t >= REMEMBER_LINES_AT[st.said]) { say(word(REMEMBER_LINES[st.said])); st.said++; }
      // The light: the veil's violet haze, opening to a paler light as she becomes a door.
      const open = f.phase === 'weave' ? 0 : ease(f.t / 8);
      ambient.splice(0, 3, ...mix(AMBIENT_VEIL, AMBIENT_DOOR, open));
      fog.density = 0.03 - 0.015 * open;
      fog.color = mix(FOG_VEIL, FOG_DOOR, open);
      // Ysmay in her ring, lifted a little off the floor; the menders.
      const F = YSMAY_FLATS;
      if (st.fig.ysmay) { renderer?.moveBillboardBatch?.(st.fig.ysmay, [[C[0], F.ysmay.h / 2 + 0.25 + Math.sin(s * 0.8) * 0.08 - open * 0.2, C[2]]]); st.fig.ysmay.tint = mix([0.82, 0.72, 1.05], [1.05, 1, 0.95], open); }
      if (st.fig.mender) {
        renderer?.moveBillboardBatch?.(st.fig.mender, Array.from({ length: MENDERS_MAX }, (_, i) => {
          const m = f.menders[i];
          return m ? [m.p[0], F.mender.h / 2 + 0.3 + Math.sin(s * 5 + i) * 0.12, m.p[2]] : [...AWAY];
        }));
        st.fig.mender.tint = [0.9, 0.7, 1];
      }
      // The barrier's orbs.
      for (let i = 0; i < ORBS_MAX; i++) {
        const o = f.orbs[i], m = st.orbs[i];
        m.hidden = !m.gpu || !o;
        if (o) placeInto(m.object.matrix, [o.p[0], ORB_Y + Math.sin(s * 6 + i) * 0.05, o.p[2]], 1, s * 2 + i);
      }
      // The threads: the bright one thick and gold, the rest thin and violet, the cut ones gone.
      const k = exposed(f), from = [C[0], 2.1, C[2]];
      st.bright.hidden = !st.bright.gpu || k < 0 || f.phase !== 'weave';
      if (k >= 0) beamInto(st.bright.object.matrix, from, ANCHORS[k], 0.2 + 0.04 * Math.sin(s * 8));
      ANCHORS.forEach((a, j) => {
        const m = st.dim[j];
        m.hidden = !m.gpu || f.cut[j] || j === k || f.phase !== 'weave';
        if (!m.hidden) beamInto(m.object.matrix, from, a, 0.06);
      });
      // The cage of light round her sinks into the floor as she becomes a door.
      st.cage.hidden = !st.cage.gpu || open >= 0.999;
      placeInto(st.cage.object.matrix, [C[0], -4 * open, C[2]], 1, s * 0.05);
      // The stones raised for the flood, and the towers the staff raises and drops.
      const up = f.raised ? ease((f.at - st.raisedAt) / FLOOD.rise) : 1 - ease((f.at - st.loweredAt) / 0.8);
      COVERS.forEach((c, j) => {
        const m = st.covers[j], yaw = Math.atan2(c[0] - C[0], c[2] - C[2]);
        m.hidden = !m.gpu || up <= 0.01;
        placeInto(m.object.matrix, [c[0], -3.1 * (1 - up), c[2]], 1, yaw);
      });
      DRIFT_TOWERS.forEach((p, j) => {
        const m = st.towers[j];
        m.hidden = !m.gpu;
        placeInto(m.object.matrix, [p[0], -6 + 6 * (0.5 + 0.5 * Math.sin(s * 0.12 + j * 1.3)), p[2]], 1, j);
      });
      hud?.set(st.opening || f.phase === 'done' ? null : { phase: f.phase, cut: cutCount(f), of: THREADS, menders: f.menders.length });
      st.dress?.frame(st, ms, s);
    },
    swing(eye, fwd) {
      const st = here;
      if (!st || st.opening || !isHere(loc())) return;
      play(st, swing(st.v, eye, fwd), now());
    },
    /** For tests and the probe: the veil, without the figures. */
    state: () => (here ? { opening: here.opening, v: { ...JSON.parse(JSON.stringify(here.v)), orbs: here.v.orbs.length }, figures: Object.keys(here.fig), ambient: [...ambient] } : null),
  };
  setLegendArena(YSMAY_IDS.stage, (ask) => api.ask(ask));
  return api;
}
