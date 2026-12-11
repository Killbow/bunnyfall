// @ts-check
// GRIMSBANE'S DEEP HALL, the host's half (Legend chapter 4, src/quests/files/LG04.js). The quest's hall stage says
// `legend arena hulda`, which takes the player out of wherever they stand and into the made level
// (world/legendStage/legendStageLevel.js, world/hulda/huldaModel.js). The mine is this client's own, as James's chase
// and Corvin's orrery are, and party credit on the quest shares the win. The rules are huldaLaw.js; the look and sound
// of each turn are huldaShow.js; the plate is ui/legend/huldaPlate.js.
import { legendStageBlock, legendStageExitDoor, legendStageHit, legendStagePixel, isLegendStage, standStageMesh } from '../../world/legendStage/legendStageLevel.js';
import {
  HULDA_ART, huldaPictures, buildHuldaHall, buildHuldaDressing, buildHuldaBrace, buildHuldaCrack, buildHuldaRubble,
  buildHuldaFlame, buildHuldaBait, bayMatrixInto,
} from '../../world/hulda/huldaModel.js';
import { identity } from '../../world/mat4.js';
import { audio } from '../../audio/audio.js';
import { SOUND } from '../../audio/soundClips.js';
import { queueBlowEffect } from '../../combat/blowEffects.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { createLegendZones } from './legendZones.js';
import { createHuldaPlate } from '../../ui/legend/huldaPlate.js';
import { t } from '../../ui/textManager.js';
import { createHuldaDressing } from './huldaShow.js';
import {
  HULDA_IDS, HULDA_CENTRE, CEIL_H, BAYS, POST_R, LAMP_R, LAMP_SIDE, LAMP_Y, HULDA_ARRIVE, HULDA_ARRIVE_YAW,
  HULDA_EXIT_AT, HULDA_EXIT, STALL_AT, CRACK_AT, HITS_TO_BREAK, WOUNDS_TO_WIN, CAVED_TO_LOSE, TELL_S, LANE_HURT, CAVE_HURT,
  BROOD_HURT, BROOD_TICK_S, DEATH_LINES_AT, SINK_S, DONE_HOLD_S, LOSE_HOLD_S, RECOIL_S, HULDA_TEXT,
  newMine, mineStep, strikeHulda, take, workPost, relight, swingTarget, bayOf, inLane, laneOf, isDark, cavedCount, faceAt,
  postAt, lampAt, pinnedAt,
} from './huldaLaw.js';

const BUCKET = 'legend:hulda';
// Hulda's picture: a miner's hauler with her yoke and buckets, drawn tall and stone-coloured.
export const HULDA_FLAT = Object.freeze({ archive: 182, record: 12, scale: 1.6, h: 1.95 * 1.6 });
// Her brood: rats, two to a dark bay.
export const BROOD_FLAT = Object.freeze({ archive: 255, record: 0, scale: 0.6, h: 0.85 * 0.6, per: 2 });
const AWAY = Object.freeze([0, -500, 0]);
const BASE_LAMP = Object.freeze([1.05, 0.82, 0.58]);
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.hulda.${key.slice('legend.hulda.'.length)}`, en);
const ease = (/** @type {number} */ u) => { const e = Math.max(0, Math.min(1, u)); return e * e * (3 - 2 * e); };

/** The made block: a light in every bay by its lamp, one over the hoist, and the start marker. */
export function huldaBlock() {
  /** @type {Array<{ at: number[], range: number }>} */
  const lights = [{ at: [HULDA_CENTRE[0], CEIL_H - 0.5, HULDA_CENTRE[2]], range: 22 }];
  for (let k = 0; k < BAYS; k++) lights.push({ at: lampAt(k), range: 12 });
  return legendStageBlock(HULDA_IDS.block, { lights, start: HULDA_ARRIVE });
}

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc?: () => any,
 *   hurt?: (share: number) => void, now?: () => number, note?: (act: string) => void, rand?: () => number,
 *   sound?: (id: number, vol?: number) => void, plate?: () => any, shake?: (k: number) => void, hidden?: () => boolean,
 *   dress?: () => any, zones?: () => any }} deps
 */
export function createHuldaHost({
  renderer, say, enter, leave, loc = () => null, hurt = () => {}, now = () => performance.now(),
  note = (act) => { noteAct(act); }, rand = Math.random, sound = (id, vol = 1) => { try { audio.playOneShot(id, vol); } catch { } },
  plate = () => createHuldaPlate(), shake = () => {}, hidden = () => false, dress = () => createHuldaDressing({ shake, hidden }),
  zones = () => createLegendZones(),
}) {
  /** @type {any} */ let here = null;
  /** @type {any} */ let hud = null;
  const isHere = (/** @type {any} */ l) => isLegendStage(HULDA_IDS, l);
  // The lamps' colour: amber, dimmer as lamps go out, red while she is about to burst out.
  /** @type {number[]} */ const lamp = [...BASE_LAMP];

  /** A GPU mesh made once and drawn as many movers. */
  const movers = (/** @type {any} */ ctx, /** @type {any} */ model, /** @type {number} */ n) => {
    let gpu = null;
    try { gpu = renderer?.createMesh?.(model) ?? null; } catch (e) { console.warn('[hulda] a mover would not build', /** @type {any} */ (e)?.message ?? e); }
    if (gpu) ctx.addTeardown?.(() => { try { renderer?.destroyMesh?.(gpu); } catch { } });
    return Array.from({ length: n }, () => {
      const d = { gpu, object: { matrix: identity() }, hidden: true, noShadow: true, texRemap: null };
      if (gpu) ctx.dynamicDraws?.push(d);
      return d;
    });
  };

  /** Shows what the mine's events mean: words, sounds, the dressing's set pieces, and the hurts that land on this player. */
  const play = (/** @type {any} */ st, /** @type {any[]} */ ev, /** @type {number[] | null} */ at, /** @type {number} */ ms) => {
    for (const e of ev) {
      if (e.kind === 'arrive') st.dress?.arrive(e.k);
      else if (e.kind === 'tell') {
        say(word(HULDA_TEXT.tell));
        sound(SOUND.FallHard, 0.6);
        st.dress?.tell(e.k, !!e.holds, at);
        if (!e.holds) { const l = laneOf(e.k); st.zones?.add({ id: `hulda-lane-${e.k}`, shape: 'line', at: l.at, yaw: l.yaw, len: l.len, halfW: l.halfW, color: [1, 0.35, 0.2], show: 0, land: TELL_S }, 0.05); st.lane = e.k; }
      } else if (e.kind === 'burst') { st.zones?.clear(); st.lane = -1; }
      else if (e.kind === 'stall') { say(word(HULDA_TEXT.stall)); st.dress?.stall(e.k); }
      else if (e.kind === 'tear') { say(word(HULDA_TEXT.tear)); st.dress?.tear(e.k); }
      else if (e.kind === 'bite') { sound(SOUND.Hit3); st.dress?.bite(e.k); }
      else if (e.kind === 'wound') { say(word(HULDA_TEXT.wound)); st.dress?.wound(ms, e.k, e.n); }
      else if (e.kind === 'dark') { say(word(HULDA_TEXT.dark)); st.dress?.dark(e.k, at); }
      else if (e.kind === 'cave') {
        say(word(e.lane ? HULDA_TEXT.cave : HULDA_TEXT.caveQuiet));
        sound(SOUND.FallHard);
        st.dress?.cave(ms, st.mine, e.k, !!e.lane, at);
        if (at && bayOf(at) === e.k) { hurt(CAVE_HURT); queueBlowEffect({ push: 6, rattle: true, bleed: false, knockdown: true }, 0, [HULDA_CENTRE[0] - at[0], HULDA_CENTRE[2] - at[2]], null); }
        else if (at && e.lane && inLane(e.k, at)) {
          const l = laneOf(e.k);
          hurt(LANE_HURT);
          queueBlowEffect({ push: 7, rattle: true, bleed: false, knockdown: true }, 0, [Math.sin(l.yaw), Math.cos(l.yaw)], null);
        }
      } else if (e.kind === 'won') {
        st.endAt = ms / 1000; st.phase = 'ending';
        st.dress?.won(ms);
        note('hulda-seam');
      } else if (e.kind === 'lost') {
        st.endAt = ms / 1000; st.phase = 'collapse';
        say(word(HULDA_TEXT.collapse));
        st.dress?.lost(ms);
      }
    }
  };

  /** @type {import('./legendStages.js').LegendStageHost} */
  const api = {
    name: HULDA_IDS.stage,
    isHere,
    hit: (r, blocks) => legendStageHit(HULDA_IDS, r, blocks, huldaBlock),
    arriveYaw: HULDA_ARRIVE_YAW,
    look: Object.freeze({ ambient: Object.freeze([0.3, 0.25, 0.2]), fog: Object.freeze({ mode: 'exp', density: 0.02, color: Object.freeze([0.03, 0.025, 0.02]) }), night: true, sky: false, gazing: false, get lamp() { return lamp; } }),
    /**
     * Into the hall; inside, the probe can force a turn: `tell` (she starts out of her bay now), `stall` (pinned in her
     * bay), `wound` (a stall broken), `cave` (her bay caves in, charging).
     */
    ask(ask) {
      const st = here;
      if (st && isHere(loc())) {
        const m = st.mine, h = m.hulda, ms = now(), part = ask?.part ?? '';
        if (m.won || m.lost) return true;
        if (part === 'tell' || part === 'cave') {
          if (part === 'cave') m.stab[h.bay] = 0.1;
          Object.assign(h, { mode: 'telling', t: TELL_S - (part === 'cave' ? 0.01 : TELL_S), dur: TELL_S });
          play(st, [{ kind: 'tell', k: h.bay, holds: m.stab[h.bay] >= STALL_AT }], st.at, ms);
        } else if (part === 'stall' || part === 'wound') {
          if (h.mode !== 'stalled') { m.stab[h.bay] = Math.max(m.stab[h.bay], STALL_AT); Object.assign(h, { mode: 'stalled', t: 0, dur: 8, hits: 0 }); play(st, [{ kind: 'stall', k: h.bay }], st.at, ms); }
          if (part === 'wound') for (let i = 0; i < HITS_TO_BREAK; i++) play(st, strikeHulda(m), st.at, ms);
        }
        return true;
      }
      const key = legendRoomKey() ?? 'solo';
      enter({ stage: HULDA_IDS.stage, key, ...legendStagePixel(key) });
      return true;
    },
    stand(ctx, where) {
      if (!ctx || !isHere(where)) return;
      const pictures = huldaPictures();
      standStageMesh(ctx, renderer, { art: HULDA_ART, pictures, model: buildHuldaHall(), bucket: BUCKET, label: 'hulda' });
      standStageMesh(ctx, renderer, { art: HULDA_ART, pictures: {}, model: buildHuldaDressing(), label: 'hulda dressing', noShadow: true });
      if (Array.isArray(ctx.exitDoors)) ctx.exitDoors.length = 0;
      ctx.exitDoors?.push(legendStageExitDoor(HULDA_EXIT_AT, HULDA_EXIT, { x: 0, y: 0, z: -1 }));
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(HULDA_TEXT.wayOut) } : null));
      const braces = movers(ctx, buildHuldaBrace(), BAYS), cracks = movers(ctx, buildHuldaCrack(), BAYS), rubble = movers(ctx, buildHuldaRubble(), BAYS);
      const flames = movers(ctx, buildHuldaFlame(), BAYS), baits = movers(ctx, buildHuldaBait(), BAYS);
      for (let k = 0; k < BAYS; k++) {
        bayMatrixInto(braces[k].object.matrix, k);
        bayMatrixInto(cracks[k].object.matrix, k);
        bayMatrixInto(rubble[k].object.matrix, k);
        bayMatrixInto(baits[k].object.matrix, k);
      }
      const ms = now();
      const st = {
        ctx, braces, cracks, rubble, flames, baits, hulda: null, brood: null,
        mine: newMine(Math.floor(rand() * BAYS)), last: ms, at: /** @type {number[] | null} */ (null),
        phase: /** @type {'fight'|'ending'|'collapse'|'done'} */ ('fight'), endAt: 0, said: 0, left: false, broodAt: 0, lane: -1,
        dress: dress(), zones: zones(), opening: true,
      };
      st.mine.hulda.dur = 2;
      here = st;
      st.dress?.open(ms);
      hud ??= plate();
      void Promise.resolve(ctx.standProfFlats?.(HULDA_FLAT.archive, HULDA_FLAT.record, HULDA_FLAT.scale, [[...AWAY]], { dynamic: true }))
        .then((b) => { if (here === st) st.hulda = b ?? null; }, () => {});
      void Promise.resolve(ctx.standProfFlats?.(BROOD_FLAT.archive, BROOD_FLAT.record, BROOD_FLAT.scale, Array.from({ length: BAYS * BROOD_FLAT.per }, () => [...AWAY]), { dynamic: true }))
        .then((b) => { if (here === st) st.brood = b ?? null; }, () => {});
      say(word(HULDA_TEXT.enter));
      say(word(HULDA_TEXT.hint));
      ctx.addTeardown?.(() => { if (here !== st) return; here = null; st.zones?.clear(); st.dress?.close(); hud?.set(null); lamp.splice(0, 3, ...BASE_LAMP); });
    },
    frame(where, at, view) {
      void view;
      const st = here;
      if (!st || !isHere(where)) return;
      const ms = now(), dt = Math.min(0.25, Math.max(0, (ms - st.last) / 1000)), s = ms / 1000, m = st.mine, h = m.hulda;
      st.last = ms; st.at = at;
      // The title card first: she stays in the rock until the opening ends.
      if (st.opening && !st.dress?.show.opening(ms)) st.opening = false;
      if (!st.opening && st.phase === 'fight') play(st, mineStep(m, dt, rand), at, ms);
      else if (st.phase !== 'fight') mineStep(m, dt, rand);
      // A lane shored past the mark before she comes: its warning goes.
      if (st.lane >= 0 && m.stab[st.lane] >= STALL_AT) { st.zones?.clear(); st.lane = -1; }
      st.zones?.frame(at);
      // Her brood bites whoever stands in a dark bay.
      const mineBay = at ? bayOf(at) : -1;
      if (st.phase === 'fight' && !st.opening && mineBay >= 0 && isDark(m, mineBay) && s - st.broodAt >= BROOD_TICK_S) { st.broodAt = s; hurt(BROOD_HURT); sound(SOUND.Hit1, 0.5); }
      // The bays: braces where they hold, cracks where they are about to go, rubble where they went, flames and ore.
      let lit = 0;
      for (let k = 0; k < BAYS; k++) {
        const caved = m.caved[k];
        st.braces[k].hidden = caved || m.stab[k] < STALL_AT || !st.braces[k].gpu;
        st.cracks[k].hidden = caved || m.stab[k] >= CRACK_AT || !st.cracks[k].gpu;
        st.rubble[k].hidden = !caved || !st.rubble[k].gpu;
        st.baits[k].hidden = caved || m.bait[k] <= 0 || !st.baits[k].gpu;
        const fuel = m.fuel[k], on = !caved && fuel > 0;
        st.flames[k].hidden = !on || !st.flames[k].gpu;
        if (on) { lit += Math.min(1, 0.4 + fuel); bayMatrixInto(st.flames[k].object.matrix, k, LAMP_R, LAMP_SIDE, LAMP_Y, 0.75 + 0.25 * Math.min(1, fuel * 3) + 0.08 * Math.sin(s * 13 + k * 2.1)); }
      }
      const telling = h.mode === 'telling' && m.stab[h.bay] < STALL_AT ? 0.5 + 0.5 * Math.sin(s * 10) : 0;
      const dim = 0.35 + 0.65 * (lit / BAYS);
      lamp[0] = BASE_LAMP[0] * dim + telling * 0.4; lamp[1] = BASE_LAMP[1] * dim * (1 - telling * 0.4); lamp[2] = BASE_LAMP[2] * dim * (1 - telling * 0.5);
      // Hulda: out of the rock while pinned, sinking back when hurt, slumping into the stone at the end.
      if (st.hulda) {
        const mid = HULDA_FLAT.h / 2 - 0.05;
        let f = pinnedAt(h.bay), y = null;
        // Rising out of the rock behind the post while the bay groans: the warning has a shape.
        if (h.mode === 'telling') { f = faceAt(h.bay); y = mid - (1 - ease(h.t / Math.max(0.01, h.dur))) * HULDA_FLAT.h * 0.9; }
        else if (h.mode === 'stalled') y = mid + Math.sin(s * 17) * 0.04;
        else if (h.mode === 'recoil') y = mid - ease(h.t / RECOIL_S) * (HULDA_FLAT.h + 0.2);
        else if (h.mode === 'dying') y = mid - ease(h.t / SINK_S) * HULDA_FLAT.h * 0.75;
        renderer?.moveBillboardBatch?.(st.hulda, [y === null ? AWAY : [f[0], y, f[2]]]);
      }
      if (st.brood) {
        /** @type {number[][]} */ const pos = [];
        for (let k = 0; k < BAYS; k++) for (let i = 0; i < BROOD_FLAT.per; i++) {
          if (st.phase !== 'fight' || !isDark(m, k)) { pos.push([...AWAY]); continue; }
          const u = s * (0.9 + i * 0.37) + k * 1.7 + i * 3.1;
          const p = postAt(k);
          const r = POST_R - 1.5 + Math.sin(u) * 2.2, side = Math.cos(u * 1.3) * 3;
          const a = Math.atan2(p[2] - HULDA_CENTRE[2], p[0] - HULDA_CENTRE[0]), c = Math.cos(a), sn = Math.sin(a);
          pos.push([HULDA_CENTRE[0] + c * r - sn * side, BROOD_FLAT.h / 2, HULDA_CENTRE[2] + sn * r + c * side]);
        }
        renderer?.moveBillboardBatch?.(st.brood, pos);
      }
      // The end: her lines and the way home, or the hall coming down.
      if (st.phase === 'ending') {
        const since = s - st.endAt;
        while (st.said < DEATH_LINES_AT.length && since >= DEATH_LINES_AT[st.said]) { say(word([HULDA_TEXT.death1, HULDA_TEXT.death2, HULDA_TEXT.death3][st.said])); st.said++; }
        if (since >= DONE_HOLD_S && !st.left) { st.left = true; st.phase = 'done'; hud?.set(null); leave(); }
      } else if (st.phase === 'collapse' && s - st.endAt >= LOSE_HOLD_S && !st.left) { st.left = true; st.phase = 'done'; hud?.set(null); leave(); }
      hud?.set(st.opening || st.phase === 'done' ? null : {
        carry: m.carry, stab: [...m.stab], caved: [...m.caved], dark: m.fuel.map((/** @type {number} */ f) => f <= 0),
        here: h.mode === 'dwelling' || h.mode === 'telling' || h.mode === 'stalled' ? h.bay : -1,
        wounds: m.wounds, of: WOUNDS_TO_WIN, cavedN: cavedCount(m), lose: CAVED_TO_LOSE, hold: STALL_AT,
      });
      st.dress?.frame(st, ms, s);
    },
    swing(eye, fwd) {
      const st = here;
      if (!st || st.phase !== 'fight' || st.opening || !isHere(loc())) return;
      const m = st.mine, ms = now(), hit = swingTarget(m, eye, fwd);
      if (!hit) {
        // A blow at the rock where she is: steel cannot follow her there.
        const f = faceAt(m.hulda.bay);
        if (Math.hypot(f[0] - eye[0], f[2] - eye[2]) < 3.5 && m.hulda.mode !== 'stalled') { sound(SOUND.Parry6, 0.6); if (s0(st) > 3) say(word(HULDA_TEXT.rock)); }
        return;
      }
      if (hit.kind === 'hulda') { play(st, strikeHulda(m), st.at, ms); return; }
      if (hit.kind === 'timber' || hit.kind === 'ore') {
        if (take(m, hit.kind === 'timber' ? 'plank' : 'ore')) { sound(SOUND.EquipStaff); say(word(hit.kind === 'timber' ? HULDA_TEXT.plank : HULDA_TEXT.ore)); }
        return;
      }
      if (hit.kind === 'lamp') {
        if (relight(m, hit.k)) { sound(SOUND.Ignite); st.dress?.worked('relit', lampAt(hit.k)); if (s0(st) > 4) say(word(HULDA_TEXT.relit)); }
        return;
      }
      const r = workPost(m, hit.k);
      if (!r) return;
      sound(r === 'bait' ? SOUND.Hit3 : SOUND.PlayerDoorBash, r === 'knock' ? 0.5 : 1);
      st.dress?.worked(r, postAt(hit.k));
      if (r === 'bait') say(word(HULDA_TEXT.bait));
      else if (r === 'holds') say(word(HULDA_TEXT.holds));
      else if (r === 'plank') say(word(HULDA_TEXT.shored));
    },
    /** For tests and the probe: the mine, the phase and the plate's view. */
    state: () => (here ? {
      phase: here.phase, opening: here.opening, mine: JSON.parse(JSON.stringify(here.mine)), lane: here.lane,
      hulda: !!here.hulda, brood: !!here.brood, lamp: [...lamp],
    } : null),
  };
  // A said-line limiter for the work's repeated lines: seconds since the last, reset when read.
  const s0 = (/** @type {any} */ st) => { const s = now() / 1000, d = s - (st.saidWork ?? -99); if (d > 3) st.saidWork = s; return d; };
  setLegendArena(HULDA_IDS.stage, (ask) => api.ask(ask));
  return api;
}

