// @ts-check
// THE CAUSEWAY, the host's half (Legend chapter 7, src/quests/files/LG07.js). The quest's causeway stage says
// `legend arena veyl`. The made level is world/legendStage/legendStageLevel.js and world/veyl/veylModel.js. The fight
// is this client's own, as the other chapters' are, and party credit on the quest shares it. The rules are veylLaw.js;
// the look and sound of each turn are veylShow.js; the plate is ui/legend/veylPlate.js. Inside the null circle the
// world's cast engine is refused (`castRefusal`, through legendStages.js).
import { legendStageBlock, legendStageExitDoor, legendStageHit, legendStagePixel, isLegendStage, standStageMesh } from '../../world/legendStage/legendStageLevel.js';
import { VEYL_ART, veylPictures, buildVeylCauseway, buildVeylDressing, buildVeylStake, buildWrongSky, placeInto } from '../../world/veyl/veylModel.js';
import { identity } from '../../world/mat4.js';
import { audio } from '../../audio/audio.js';
import { SOUND } from '../../audio/soundClips.js';
import { queueBlowEffect, blowEffectOf } from '../../combat/blowEffects.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { createLegendZones } from './legendZones.js';
import { legendRecall } from './legendMemory.js';
import { createVeylPlate } from '../../ui/legend/veylPlate.js';
import { t } from '../../ui/textManager.js';
import { createVeylDressing } from './veylShow.js';
import {
  VEYL_IDS, VEYL_CENTRE, VEYL_ARRIVE, VEYL_ARRIVE_YAW, VEYL_EXIT_AT, VEYL_EXIT, STAKES, STAKES_FIRST, STAKES_MAX,
  SENTINELS, MEN, MOVES, BOUTS, BEASTS_ALIVE_MAX, YIELD_LINES_AT, VEYL_TEXT,
  newCauseway, causewayStep, swing, skipTo, circleRefuses, menStanding, beastsLeft, lightFrac,
} from './veylLaw.js';

const BUCKET = 'legend:veyl';
// The figures: Veyl a soldier from the game's own art, his Sentinels the Magebreaker Sentinel's own pictures
// (bestiary/enemies/magebreaker-sentinel.js, its idle record), his men soldiers in helms, and Rodney's creatures out of
// the marsh spiders and gargoyles.
export const VEYL_FLATS = Object.freeze({
  veyl: Object.freeze({ archive: 478, record: 0, scale: 1.12, h: 2.1 * 1.12 }),
  sentinel: Object.freeze({ archive: 9949, record: 15, scale: 1, h: 2.2 }),
  man: Object.freeze({ archive: 480, record: 0, scale: 1, h: 2.125 }),
  spider: Object.freeze({ archive: 261, record: 0, scale: 0.8, h: 1.25 * 0.8 }),
  gargoyle: Object.freeze({ archive: 277, record: 0, scale: 1, h: 2.275 }),
});
export const LUNGE_KNOCK = 2.5;
export const SHOVE_KNOCK = 3.5;
const AWAY = Object.freeze([0, -500, 0]);
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.veyl.${key.slice('legend.veyl.'.length)}`, en);
const ease = (/** @type {number} */ u) => { const e = Math.max(0, Math.min(1, u)); return e * e * (3 - 2 * e); };
const mix = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b, /** @type {number} */ u) => a.map((x, i) => x + (b[i] - x) * u);
const C = VEYL_CENTRE;
// The light: an overcast dusk over the marsh; in the dark almost nothing; after it a clearer, warmer dusk.
const AMBIENT_DUSK = Object.freeze([0.5, 0.5, 0.56]);
const AMBIENT_DARK = Object.freeze([0.07, 0.05, 0.1]);
// While the creatures come the light never goes below this share of the dusk's, so the players can see what they fight.
const BEASTS_LIGHT_MIN = 0.3;
const AMBIENT_AFTER = Object.freeze([0.6, 0.54, 0.5]);
const FOG_DUSK = Object.freeze([0.3, 0.32, 0.36]);
const FOG_DARK = Object.freeze([0.03, 0.02, 0.05]);
const LAMP_DUSK = Object.freeze([0.9, 0.86, 0.8]);
const LAMP_DARK = Object.freeze([0.25, 0.2, 0.32]);
const COLORS = Object.freeze({ cut: [1, 0.85, 0.6], lunge: [1, 0.55, 0.4], sweep: [1, 0.7, 0.45], riposte: [1, 0.4, 0.35] });

/** The made block: lights over the platform and along the causeway, and the start marker. */
export function veylBlock() {
  /** @type {Array<{ at: number[], range: number }>} */
  const lights = [{ at: [C[0], 7, C[2]], range: 20 }, { at: [C[0], 5, C[2] - 18], range: 16 }, { at: [C[0], 5, C[2] + 18], range: 16 }];
  return legendStageBlock(VEYL_IDS.block, { lights, start: VEYL_ARRIVE });
}

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc?: () => any,
 *   hurt?: (share: number) => void, now?: () => number, note?: (act: string) => void, rand?: () => number,
 *   sound?: (id: number, vol?: number) => void, plate?: () => any, shake?: (k: number) => void, hidden?: () => boolean,
 *   dress?: () => any, zones?: () => any, recall?: (key: string) => string | null, push?: (dir: number[], k: number) => void }} deps
 */
export function createVeylHost({
  renderer, say, enter, leave, loc = () => null, hurt = () => {}, now = () => performance.now(),
  note = (act) => { noteAct(act); }, rand = Math.random, sound = (id, vol = 1) => { try { audio.playOneShot(id, vol); } catch { } },
  plate = () => createVeylPlate(), shake = () => {}, hidden = () => false, dress = () => createVeylDressing({ shake, hidden }),
  zones = () => createLegendZones(), recall = legendRecall,
  push = (dir, k) => { queueBlowEffect({ ...blowEffectOf('lunge'), push: k }, 0, dir, null); },
}) {
  /** @type {any} */ let here = null;
  /** @type {any} */ let hud = null;
  const isHere = (/** @type {any} */ l) => isLegendStage(VEYL_IDS, l);
  /** @type {number[]} */ const lamp = [...LAMP_DUSK];
  /** @type {number[]} */ const ambient = [...AMBIENT_DUSK];
  const fog = { mode: 'exp', density: 0.01, color: [...FOG_DUSK] };

  const movers = (/** @type {any} */ ctx, /** @type {any} */ model, /** @type {number} */ n) => {
    let gpu = null;
    try { gpu = renderer?.createMesh?.(model) ?? null; } catch (e) { console.warn('[veyl] a mover would not build', /** @type {any} */ (e)?.message ?? e); }
    if (gpu) ctx.addTeardown?.(() => { try { renderer?.destroyMesh?.(gpu); } catch { } });
    return Array.from({ length: n }, () => {
      const d = { gpu, object: { matrix: identity() }, hidden: true, noShadow: true, texRemap: null };
      if (gpu) ctx.dynamicDraws?.push(d);
      return d;
    });
  };

  /** Shows what the causeway's events mean: words, sounds, zones, the dressing's set pieces and this player's hurts. */
  const play = (/** @type {any} */ st, /** @type {any[]} */ ev, /** @type {number} */ ms) => {
    const c = st.c;
    for (const e of ev) {
      if (e.kind === 'wind') {
        const M = /** @type {any} */ (MOVES)[e.move], id = `veyl-${e.move}-${Math.round(c.at * 10)}`, color = /** @type {any} */ (COLORS)[e.move];
        if (e.move === 'lunge') st.zones?.add({ id, shape: 'line', at: [e.at[0], e.at[2]], yaw: e.yaw, len: M.len, halfW: M.halfW, color, show: 0, land: M.wind }, 0.05);
        else if (e.move === 'sweep') st.zones?.add({ id, shape: 'circle', at: [e.at[0], e.at[2]], r: M.r, color, show: 0, land: M.wind }, 0.05);
        else st.zones?.add({ id, shape: 'cone', at: [e.at[0], e.at[2]], yaw: e.yaw, r: M.r, halfArc: M.halfArc, color, show: 0, land: M.wind }, 0.05);
        sound(e.move === 'riposte' ? SOUND.SwingHighPitch : SOUND.DrawWeapon, 0.6);
        st.dress?.wind(e.at, e.move);
      } else if (e.kind === 'land') {
        if (e.inside) {
          hurt(e.hurt); sound(SOUND.Hit2);
          if (e.move === 'lunge') push([Math.sin(e.yaw), Math.cos(e.yaw)], LUNGE_KNOCK);
        }
        st.dress?.land(e.at, e.move, !!e.inside);
      } else if (e.kind === 'parry') {
        st.dress?.parry(e.at);
        if (c.t - st.parrySaid > 12) { st.parrySaid = c.t; say(word(VEYL_TEXT.parry)); }
      } else if (e.kind === 'hit') st.dress?.hit(e.at);
      else if (e.kind === 'boutWon') {
        st.zones?.clear(); st.dress?.boutWon(ms, e.at, e.n);
        if (e.n === 1) say(word(VEYL_TEXT.bout1)); else if (e.n === 2) say(word(VEYL_TEXT.bout2));
      } else if (e.kind === 'spent') {
        say(word(VEYL_TEXT.spent)); st.dress?.spent();
      } else if (e.kind === 'shove') {
        hurt(e.hurt);
        const me = st.at;
        if (me) { push([me[0] - C[0], me[2] - C[2]], SHOVE_KNOCK); st.dress?.shove(me); }
      } else if (e.kind === 'breath') say(word(VEYL_TEXT.breath));
      else if (e.kind === 'rested') say(word(VEYL_TEXT.rested));
      else if (e.kind === 'weary') { if (c.t - st.wearySaid > 6) { st.wearySaid = c.t; say(word(VEYL_TEXT.spent)); } }
      else if (e.kind === 'dark') {
        st.zones?.clear(); st.dress?.dark(ms, e.n); st.darkAt = c.at;
        say(word(VEYL_TEXT.dark));
      } else if (e.kind === 'bell') {
        st.dress?.bell(e.k);
        if (e.k === 1) say(word(VEYL_TEXT.bells));
      } else if (e.kind === 'stake') { st.driven[e.k] = c.at; st.dress?.stake(e.at); }
      else if (e.kind === 'beasts') say(word(VEYL_TEXT.beasts));
      else if (e.kind === 'beast') st.dress?.beast(e.at);
      else if (e.kind === 'beastHit') { sound(SOUND.Hit3); st.dress?.beastHit(e.at); }
      else if (e.kind === 'beastDown') { sound(SOUND.Hit1); st.dress?.beastDown(e.at); }
      else if (e.kind === 'veylKill') st.dress?.veylKill(e.at);
      else if (e.kind === 'manHurt') { sound(SOUND.Hit2, 0.5); st.dress?.manHurt(e.at); }
      else if (e.kind === 'manDown') { say(word(VEYL_TEXT.manDown)); st.dress?.manDown(e.at); }
      else if (e.kind === 'bite') { hurt(e.hurt); sound(SOUND.Hit2, 0.6); st.dress?.bite(); }
      else if (e.kind === 'fall') { say(word(VEYL_TEXT.fall)); st.dress?.fall(ms); }
      else if (e.kind === 'yield') {
        st.said = 0; say(word(VEYL_TEXT.passes)); st.dress?.passes(c.veyl.p); st.dress?.yielded(ms);
        note('veyl-stopped');
      } else if (e.kind === 'done' && !st.left) { st.left = true; hud?.set(null); leave(); }
    }
  };

  /** @type {import('./legendStages.js').LegendStageHost} */
  const api = {
    name: VEYL_IDS.stage,
    isHere,
    hit: (r, blocks) => legendStageHit(VEYL_IDS, r, blocks, veylBlock),
    arriveYaw: VEYL_ARRIVE_YAW,
    look: Object.freeze({ get ambient() { return ambient; }, get fog() { return fog; }, night: true, sky: false, gazing: false, get lamp() { return lamp; } }),
    /** Into the causeway; inside, the probe's parts end the current part (`bout`, `dark`, `beasts`, `yield`, `fall`). */
    ask(ask) {
      const st = here, part = ask?.part ?? '';
      if (st && isHere(loc())) { if (part) play(st, skipTo(st.c, part), now()); return true; }
      const key = legendRoomKey() ?? 'solo';
      enter({ stage: VEYL_IDS.stage, key, ...legendStagePixel(key) });
      return true;
    },
    castRefusal: () => (here && isHere(loc()) && circleRefuses(here.c, here.at) ? word(VEYL_TEXT.circle) : null),
    stand(ctx, where) {
      if (!ctx || !isHere(where)) return;
      standStageMesh(ctx, renderer, { art: VEYL_ART, pictures: veylPictures(), model: buildVeylCauseway(), bucket: BUCKET, label: 'veyl' });
      standStageMesh(ctx, renderer, { art: VEYL_ART, pictures: {}, model: buildVeylDressing(), label: 'veyl dressing', noShadow: true });
      if (Array.isArray(ctx.exitDoors)) ctx.exitDoors.length = 0;
      ctx.exitDoors?.push(legendStageExitDoor(VEYL_EXIT_AT, VEYL_EXIT, { x: 0, y: 0, z: -1 }));
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(VEYL_TEXT.wayOut) } : null));
      const ms = now();
      const st = {
        ctx, c: newCauseway(), last: ms, at: /** @type {number[] | null} */ (null), left: false, said: -1, parrySaid: -99, wearySaid: -99,
        darkAt: 0, driven: /** @type {Record<number, number>} */ ({}),
        stakes: movers(ctx, buildVeylStake(), STAKES_MAX - STAKES_FIRST), wrong: movers(ctx, buildWrongSky(), 1)[0],
        /** @type {Record<string, any>} */ fig: {}, figures: /** @type {any[]} */ ([]), glowing: /** @type {any[]} */ ([]), lurking: /** @type {any[]} */ ([]),
        dress: dress(), zones: zones(), opening: true,
      };
      here = st;
      st.dress?.open(ms);
      hud ??= plate();
      const stand = (/** @type {string} */ key, /** @type {number} */ n) => {
        const d = /** @type {any} */ (VEYL_FLATS)[key];
        void Promise.resolve(ctx.standProfFlats?.(d.archive, d.record, d.scale, Array.from({ length: n }, () => [...AWAY]), { dynamic: true }))
          .then((b) => { if (here === st && b) { st.fig[key] = b; st.figures.push(b); if (key === 'veyl') st.glowing.push(b); if (key === 'spider' || key === 'gargoyle') st.lurking.push(b); } }, () => {});
      };
      stand('veyl', 1); stand('sentinel', SENTINELS.length); stand('man', MEN.length); stand('spider', BEASTS_ALIVE_MAX); stand('gargoyle', BEASTS_ALIVE_MAX);
      say(word(VEYL_TEXT.enter));
      say(word(VEYL_TEXT.rule));
      if (recall('road') === 'me') say(word(VEYL_TEXT.shield));
      say(word(VEYL_TEXT.hint));
      ctx.addTeardown?.(() => { if (here !== st) return; here = null; st.zones?.clear(); st.dress?.close(); hud?.set(null); });
    },
    frame(where, at, view) {
      void view;
      const st = here;
      if (!st || !isHere(where)) return;
      const ms = now(), dt = Math.min(0.25, Math.max(0, (ms - st.last) / 1000)), s = ms / 1000, f = st.c;
      st.last = ms; st.at = at;
      if (st.opening && !st.dress?.show.opening(ms)) st.opening = false;
      if (!st.opening) play(st, causewayStep(f, dt, at, rand), ms);
      st.zones?.frame(at);
      if (f.phase === 'yield' && st.said >= 0) while (st.said < YIELD_LINES_AT.length && f.t >= YIELD_LINES_AT[st.said]) { say(word([VEYL_TEXT.yield1, VEYL_TEXT.yield2, VEYL_TEXT.yield3, VEYL_TEXT.yield4][st.said])); st.said++; }
      // The light: the dusk, the dark coming over it, and the light coming back with the stakes.
      const after = f.phase === 'beasts' || f.phase === 'yield' || f.phase === 'done';
      const light = f.phase === 'beasts' ? BEASTS_LIGHT_MIN + (1 - BEASTS_LIGHT_MIN) * lightFrac(f) : lightFrac(f);
      const dusk = after ? AMBIENT_AFTER : AMBIENT_DUSK;
      ambient.splice(0, 3, ...mix(AMBIENT_DARK, dusk, light));
      fog.density = 0.01 + 0.05 * (1 - light);
      fog.color = mix(FOG_DARK, FOG_DUSK, light);
      lamp.splice(0, 3, ...mix(LAMP_DARK, LAMP_DUSK, light));
      st.wrong.hidden = !st.wrong.gpu || light >= 0.98;
      placeInto(st.wrong.object.matrix, [C[0], 0, C[2]], 1, s * 0.02, Math.max(0.02, 1 - light));
      // The figures.
      const move = (/** @type {string} */ key, /** @type {number[][]} */ pos) => { if (st.fig[key]) renderer?.moveBillboardBatch?.(st.fig[key], pos); };
      const F = VEYL_FLATS, aw = () => [...AWAY], v = f.veyl;
      const lift = v.stance === 'wind' ? 0.1 : v.stance === 'stagger' ? -0.18 : 0;
      move('veyl', [[v.p[0], F.veyl.h / 2 + lift + (f.phase === 'beasts' ? Math.abs(Math.sin(s * 8)) * 0.05 : 0), v.p[2]]]);
      move('sentinel', SENTINELS.map((p, i) => [p[0], F.sentinel.h / 2 + Math.sin(s * 1.3 + i) * 0.015, p[2]]));
      move('man', MEN.map((p, k) => {
        const m = f.men[k], down = m && m.hp <= 0;
        const work = f.phase === 'dark' || f.phase === 'beasts' ? Math.abs(Math.sin(s * 5 + k)) * 0.06 : 0;
        return [p[0], F.man.h / 2 - (down ? F.man.h * 0.42 : work), p[2]];
      }));
      /** @type {number[][]} */ const spiders = [], gargoyles = [];
      for (let i = 0; i < BEASTS_ALIVE_MAX; i++) {
        const b = f.phase === 'beasts' ? f.beasts[i] : null;
        if (b && b.kind === 'spider') { spiders.push([b.p[0], b.p[1] + F.spider.h / 2 + Math.abs(Math.sin(s * 9 + i)) * 0.04, b.p[2]]); gargoyles.push(aw()); }
        else if (b) { gargoyles.push([b.p[0], b.p[1] + F.gargoyle.h / 2 + Math.sin(s * 3 + i) * 0.1, b.p[2]]); spiders.push(aw()); }
        else { spiders.push(aw()); gargoyles.push(aw()); }
      }
      move('spider', spiders); move('gargoyle', gargoyles);
      if (st.fig.spider) st.fig.spider.tint = [0.86, 0.7, 1];
      if (st.fig.gargoyle) st.fig.gargoyle.tint = [0.86, 0.7, 1];
      if (st.fig.man) st.fig.man.tint = [0.86, 0.86, 0.9];
      // The stakes driven in the dark: each falls into the stones as it is driven.
      for (let k = STAKES_FIRST; k < STAKES_MAX; k++) {
        const m = st.stakes[k - STAKES_FIRST], drivenAt = st.driven[k];
        const shown = k < f.stakes && drivenAt != null;
        m.hidden = !m.gpu || !shown;
        if (shown) placeInto(m.object.matrix, [STAKES[k][0], 1.1 * (1 - ease((f.at - drivenAt) / 0.35)), STAKES[k][2]], 1, 0);
      }
      // The plate.
      hud?.set(st.opening || f.phase === 'done' ? null : {
        phase: f.phase, bouts: Math.min(BOUTS, f.bouts), of: BOUTS, breath: f.breath, spent: f.spent,
        men: menStanding(f), menOf: MEN.length, beasts: beastsLeft(f),
      });
      st.dress?.frame(st, ms, s);
    },
    swing(eye, fwd) {
      const st = here;
      if (!st || st.opening || !isHere(loc())) return;
      play(st, swing(st.c, eye, fwd), now());
    },
    /** For tests and the probe: the causeway, without the figures. */
    state: () => (here ? { opening: here.opening, c: JSON.parse(JSON.stringify(here.c)), figures: Object.keys(here.fig), ambient: [...ambient], lamp: [...lamp], refuses: api.castRefusal?.() ?? null } : null),
  };
  setLegendArena(VEYL_IDS.stage, (ask) => api.ask(ask));
  return api;
}
