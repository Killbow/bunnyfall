// @ts-check
// HALE'S POST, the host's half (Legend chapter 6, src/quests/files/LG06.js). The quest's gate stage says
// `legend arena edrin`, and its dawn stage `legend arena edrin dawn`, which takes a player who left in the night back
// straight to the gate at nightfall. The made level is world/legendStage/legendStageLevel.js and world/edrin/
// edrinModel.js. The fight is this client's own, as the other chapters' are, and party credit on the quest shares it.
// The rules are edrinLaw.js; the look and sound of each turn are edrinShow.js; the plate is ui/legend/edrinPlate.js.
import { legendStageBlock, legendStageExitDoor, legendStageHit, legendStagePixel, isLegendStage, standStageMesh } from '../../world/legendStage/legendStageLevel.js';
import {
  EDRIN_ART, edrinPictures, buildEdrinFort, buildEdrinDressing, buildEdrinFlame, buildBlightEdge, buildDawnGlow, buildSnow,
  buildEdrinShield, placeInto,
} from '../../world/edrin/edrinModel.js';
import { identity } from '../../world/mat4.js';
import { audio } from '../../audio/audio.js';
import { SOUND } from '../../audio/soundClips.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { createLegendZones } from './legendZones.js';
import { legendRecall, legendRemember } from './legendMemory.js';
import { createEdrinPlate } from '../../ui/legend/edrinPlate.js';
import { t } from '../../ui/textManager.js';
import { createEdrinDressing } from './edrinShow.js';
import {
  EDRIN_IDS, EDRIN_CENTRE, EDRIN_ARRIVE, EDRIN_ARRIVE_YAW, EDRIN_EXIT_AT, EDRIN_EXIT, NORTH_Z, POSTS, BRAZIERS,
  EDRIN_ON_WALL, EDRIN_AT_GATE, SOLDIERS_MAX, CREATURES_MAX, AIM_S, BOLT_HALF_W, DAWN_S, TRUCE_LINES_AT, EDRIN_DOWN_AT,
  REST_LINES_AT, EDRIN_TEXT,
  newPost, postStep, swing, skipTo, kneeling, isLit, dawnFrac,
} from './edrinLaw.js';

const BUCKET = 'legend:edrin';
// The figures, each a picture from the game's own art: Edrin a knight, his garrison skeletons and archers, the things
// on the road werewolves and wereboars.
export const EDRIN_FLATS = Object.freeze({
  edrin: Object.freeze({ archive: 488, record: 0, scale: 1.1, h: 2.1 * 1.1 }),
  soldier: Object.freeze({ archive: 270, record: 0, scale: 1, h: 1.95 }),
  archer: Object.freeze({ archive: 482, record: 0, scale: 1, h: 2.1 }),
  wolf: Object.freeze({ archive: 264, record: 0, scale: 1, h: 1.9 }),
  boar: Object.freeze({ archive: 269, record: 0, scale: 1, h: 1.8 }),
});
const AWAY = Object.freeze([0, -500, 0]);
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.edrin.${key.slice('legend.edrin.'.length)}`, en);
const ease = (/** @type {number} */ u) => { const e = Math.max(0, Math.min(1, u)); return e * e * (3 - 2 * e); };
const mix = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b, /** @type {number} */ u) => a.map((x, i) => x + (b[i] - x) * u);
const C = EDRIN_CENTRE;
// The light: a cold night at the gate, darker in the night's watch, warm gold at dawn.
const AMBIENT_TEST = Object.freeze([0.4, 0.44, 0.56]);
const AMBIENT_NIGHT = Object.freeze([0.2, 0.22, 0.36]);
const AMBIENT_DAWN = Object.freeze([0.66, 0.54, 0.46]);
const BASE_LAMP = Object.freeze([1.1, 0.78, 0.5]);
const MOON_LAMP = Object.freeze([0.62, 0.72, 0.95]);
const GLOW_FROM = -36, GLOW_TO = -6;

/** The made block: a light by every brazier, two over the yard, one at the gate, and the start marker. */
export function edrinBlock() {
  /** @type {Array<{ at: number[], range: number }>} */
  const lights = [{ at: [C[0] - 6, 6, C[2] + 2], range: 18 }, { at: [C[0] + 6, 6, C[2] + 2], range: 18 }, { at: [C[0], 4, NORTH_Z + 1.5], range: 12 }];
  for (const b of BRAZIERS) lights.push({ at: [b[0], 1.8, b[2]], range: 9 });
  return legendStageBlock(EDRIN_IDS.block, { lights, start: EDRIN_ARRIVE });
}

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc?: () => any,
 *   hurt?: (share: number) => void, now?: () => number, note?: (act: string) => void, rand?: () => number,
 *   sound?: (id: number, vol?: number) => void, plate?: () => any, shake?: (k: number) => void, hidden?: () => boolean,
 *   dress?: () => any, zones?: () => any, recall?: (key: string) => string | null, remember?: (key: string, v: string) => void }} deps
 */
export function createEdrinHost({
  renderer, say, enter, leave, loc = () => null, hurt = () => {}, now = () => performance.now(),
  note = (act) => { noteAct(act); }, rand = Math.random, sound = (id, vol = 1) => { try { audio.playOneShot(id, vol); } catch { } },
  plate = () => createEdrinPlate(), shake = () => {}, hidden = () => false, dress = () => createEdrinDressing({ shake, hidden }),
  zones = () => createLegendZones(), recall = legendRecall, remember = (k, v) => { legendRemember(k, v); },
}) {
  /** @type {any} */ let here = null;
  /** @type {any} */ let hud = null;
  /** The part asked for before the level stood: a return to the night skips the gate's test. */
  let pending = '';
  const isHere = (/** @type {any} */ l) => isLegendStage(EDRIN_IDS, l);
  /** @type {number[]} */ const lamp = [...BASE_LAMP];
  /** @type {number[]} */ const ambient = [...AMBIENT_TEST];
  // The haze: thin on the cold night at the gate, thicker in the watch, nearly gone at dawn so the sky shows.
  const fog = { mode: 'exp', density: 0.008, color: [0.08, 0.09, 0.14] };

  const movers = (/** @type {any} */ ctx, /** @type {any} */ model, /** @type {number} */ n) => {
    let gpu = null;
    try { gpu = renderer?.createMesh?.(model) ?? null; } catch (e) { console.warn('[edrin] a mover would not build', /** @type {any} */ (e)?.message ?? e); }
    if (gpu) ctx.addTeardown?.(() => { try { renderer?.destroyMesh?.(gpu); } catch { } });
    return Array.from({ length: n }, () => {
      const d = { gpu, object: { matrix: identity() }, hidden: true, noShadow: true, texRemap: null };
      if (gpu) ctx.dynamicDraws?.push(d);
      return d;
    });
  };

  /** Edrin's words when the last crossbowman kneels, by what became of James's badge in chapter 1. */
  const truceLines = () => {
    const badge = recall('badge');
    if (badge === 'kept') return [EDRIN_TEXT.kept1, EDRIN_TEXT.kept2, EDRIN_TEXT.truce3];
    if (badge === 'returned') return [EDRIN_TEXT.returned1, EDRIN_TEXT.returned2, EDRIN_TEXT.truce3];
    return [EDRIN_TEXT.unknown1, EDRIN_TEXT.unknown2, EDRIN_TEXT.truce3];
  };

  /** Shows what the post's events mean: words, sounds, zones, the dressing's set pieces and this player's hurts. */
  const play = (/** @type {any} */ st, /** @type {any[]} */ ev, /** @type {number} */ ms) => {
    for (const e of ev) {
      if (e.kind === 'wind') st.dress?.wind(e.at);
      else if (e.kind === 'blow') { sound(SOUND.SwingMediumPitch, 0.6); if (e.inside) { hurt(e.hurt); sound(SOUND.Hit2); } st.dress?.blow(!!e.inside); }
      else if (e.kind === 'aim') {
        const dx = e.to[0] - e.from[0], dz = e.to[2] - e.from[2], len = Math.hypot(dx, dz) + 6;
        st.zones?.add({ id: `edrin-bolt-${e.k}-${Math.round(st.post.t * 10)}`, shape: 'line', at: [e.from[0], e.from[2]], yaw: Math.atan2(dx, dz), len, halfW: BOLT_HALF_W, color: [0.6, 0.8, 1], show: 0, land: AIM_S }, 0.05);
        sound(SOUND.EquipBow, 0.5); st.dress?.aim(e.k);
      } else if (e.kind === 'bolt') { sound(SOUND.ArrowShoot, 0.7); if (e.inside) hurt(e.hurt); st.dress?.bolt(e.to, !!e.inside); }
      else if (e.kind === 'soldierHit' || e.kind === 'crossbowHit' || e.kind === 'creatureHit') { sound(SOUND.Hit3); st.dress?.hit(e.at, e.kind === 'crossbowHit' ? 2 : 1); }
      else if (e.kind === 'soldierDown' || e.kind === 'creatureDown') { sound(SOUND.Hit1); st.dress?.down(e.at); }
      else if (e.kind === 'kneel') { say(word(EDRIN_TEXT.kneel)); st.dress?.kneel(e.k); }
      else if (e.kind === 'slain') say(word(EDRIN_TEXT.slain));
      else if (e.kind === 'rally') st.dress?.rally(ms);
      else if (e.kind === 'truce') { st.zones?.clear(); st.said = 0; st.lines = truceLines(); st.dress?.truce(ms); note('edrin-trust'); }
      else if (e.kind === 'night') { st.zones?.clear(); say(word(EDRIN_TEXT.night)); st.dress?.night(ms, e.n); }
      else if (e.kind === 'creature') st.dress?.creature(e.at);
      else if (e.kind === 'out') { if (st.post.t - (st.outSaid ?? -99) > 8) { st.outSaid = st.post.t; say(word(EDRIN_TEXT.out)); } st.dress?.out(e.k); }
      else if (e.kind === 'snuff') st.dress?.out(e.k);
      else if (e.kind === 'lit' || e.kind === 'stoke') st.dress?.lit(e.k);
      else if (e.kind === 'push') { say(word(EDRIN_TEXT.push)); st.dress?.push(e.at); }
      else if (e.kind === 'guard') { sound(SOUND.Hit3); st.dress?.guard(e.at); }
      else if (e.kind === 'volley') { sound(SOUND.ArrowHit, 0.6); st.dress?.volley(e.at); }
      else if (e.kind === 'leak') { say(word(EDRIN_TEXT.leak)); st.dress?.leak(e.at); }
      else if (e.kind === 'bite') { hurt(e.hurt); sound(SOUND.Hit2, 0.6); st.dress?.bite(); }
      else if (e.kind === 'chill') hurt(e.hurt);
      else if (e.kind === 'fall') { say(word(EDRIN_TEXT.fall)); st.dress?.fall(ms); }
      else if (e.kind === 'sunrise') { say(word(EDRIN_TEXT.sunrise)); st.dress?.sunrise(ms); st.askAt = st.post.at; }
      else if (e.kind === 'answer') {
        st.said = 0;
        st.lines = [e.answer === 'me' ? EDRIN_TEXT.me1 : EDRIN_TEXT.guild1, EDRIN_TEXT.rest2, EDRIN_TEXT.rest3];
        remember('road', e.answer);
        st.dress?.answered();
        note('edrin-dawn');
      } else if (e.kind === 'done' && !st.left) { st.left = true; hud?.set(null); leave(); }
    }
  };

  /** @type {import('./legendStages.js').LegendStageHost} */
  const api = {
    name: EDRIN_IDS.stage,
    isHere,
    hit: (r, blocks) => legendStageHit(EDRIN_IDS, r, blocks, edrinBlock),
    arriveYaw: EDRIN_ARRIVE_YAW,
    look: Object.freeze({ get ambient() { return ambient; }, get fog() { return fog; }, night: true, sky: false, gazing: false, get lamp() { return lamp; } }),
    /** Into the post; inside, the probe's parts end the current part (`truce`, `night`, `dawn`, `fall`, `answer`). */
    ask(ask) {
      const st = here, part = ask?.part ?? '';
      if (st && isHere(loc())) {
        // The quest's dawn stage says `dawn` as the truce begins: the night comes on its own then.
        if (part === 'dawn' && st.post.phase === 'night') play(st, skipTo(st.post, 'dawn'), now());
        else if (part && part !== 'dawn') play(st, skipTo(st.post, part), now());
        return true;
      }
      pending = part;
      const key = legendRoomKey() ?? 'solo';
      enter({ stage: EDRIN_IDS.stage, key, ...legendStagePixel(key) });
      return true;
    },
    stand(ctx, where) {
      if (!ctx || !isHere(where)) return;
      standStageMesh(ctx, renderer, { art: EDRIN_ART, pictures: edrinPictures(), model: buildEdrinFort(), bucket: BUCKET, label: 'edrin' });
      standStageMesh(ctx, renderer, { art: EDRIN_ART, pictures: {}, model: buildEdrinDressing(), label: 'edrin dressing', noShadow: true });
      if (Array.isArray(ctx.exitDoors)) ctx.exitDoors.length = 0;
      ctx.exitDoors?.push(legendStageExitDoor(EDRIN_EXIT_AT, EDRIN_EXIT, { x: 0, y: 0, z: -1 }));
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(EDRIN_TEXT.wayOut) } : null));
      const ms = now();
      const night = pending === 'dawn';
      pending = '';
      const st = {
        ctx, post: newPost(night ? 'night' : 'test'), last: ms, at: /** @type {number[] | null} */ (null), left: false, said: -1,
        lines: /** @type {any[]} */ ([]), askAt: 0, outSaid: -99, asked: false, descended: false,
        flames: movers(ctx, buildEdrinFlame(), BRAZIERS.length), edge: movers(ctx, buildBlightEdge(), 1)[0],
        glow: movers(ctx, buildDawnGlow(), 1)[0], snow: movers(ctx, buildSnow(), 2), shield: movers(ctx, buildEdrinShield(), 1)[0],
        /** @type {Record<string, any>} */ fig: {}, figures: /** @type {any[]} */ ([]),
        dress: dress(), zones: zones(), opening: true,
      };
      here = st;
      st.dress?.open(ms);
      hud ??= plate();
      const stand = (/** @type {string} */ key, /** @type {number} */ n) => {
        const d = /** @type {any} */ (EDRIN_FLATS)[key];
        void Promise.resolve(ctx.standProfFlats?.(d.archive, d.record, d.scale, Array.from({ length: n }, () => [...AWAY]), { dynamic: true }))
          .then((b) => { if (here === st && b) { st.fig[key] = b; st.figures.push(b); } }, () => {});
      };
      stand('edrin', 1); stand('soldier', SOLDIERS_MAX); stand('archer', POSTS.length); stand('wolf', CREATURES_MAX); stand('boar', CREATURES_MAX);
      say(word(night ? EDRIN_TEXT.truce3 : EDRIN_TEXT.enter));
      if (!night) say(word(EDRIN_TEXT.hint));
      ctx.addTeardown?.(() => { if (here !== st) return; here = null; st.zones?.clear(); st.dress?.close(); hud?.set(null); });
    },
    frame(where, at, view) {
      void view;
      const st = here;
      if (!st || !isHere(where)) return;
      const ms = now(), dt = Math.min(0.25, Math.max(0, (ms - st.last) / 1000)), s = ms / 1000, f = st.post;
      st.last = ms; st.at = at;
      if (st.opening && !st.dress?.show.opening(ms)) { st.opening = false; if (f.phase === 'night') st.dress?.night(ms, f.nights); }
      if (!st.opening) play(st, postStep(f, dt, at, rand), ms);
      st.zones?.frame(at);
      // Edrin's lines, at the truce and at rest.
      const linesAt = f.phase === 'truce' ? TRUCE_LINES_AT : f.phase === 'rest' ? REST_LINES_AT : null;
      if (linesAt && st.said >= 0) while (st.said < linesAt.length && f.t >= linesAt[st.said]) { say(word(st.lines[st.said])); st.said++; }
      if (f.phase === 'ask' && !st.asked) { st.asked = true; say(word(EDRIN_TEXT.ask)); }
      // The light: night falls deeper once the watch starts, and lifts to gold with the dawn.
      const u = Math.pow(dawnFrac(f), 1.6), base = f.phase === 'test' || f.phase === 'truce' ? AMBIENT_TEST : mix(AMBIENT_NIGHT, AMBIENT_DAWN, u);
      ambient.splice(0, 3, ...base);
      fog.density = f.phase === 'test' || f.phase === 'truce' ? 0.008 : 0.012 - 0.0095 * u;
      fog.color = mix([0.06, 0.07, 0.13], [0.62, 0.48, 0.42], u);
      const litN = BRAZIERS.filter((_, k) => isLit(f, k)).length, night = f.phase === 'night' || f.phase === 'fallen';
      const dim = night ? 0.4 + 0.6 * (litN / BRAZIERS.length) : 1;
      lamp.splice(0, 3, ...(night || f.phase === 'ask' || f.phase === 'rest' || f.phase === 'done' ? BASE_LAMP.map((x) => x * dim * (1 - 0.5 * u)) : MOON_LAMP));
      // The figures.
      const move = (/** @type {string} */ key, /** @type {number[][]} */ pos) => { if (st.fig[key]) renderer?.moveBillboardBatch?.(st.fig[key], pos); };
      const F = EDRIN_FLATS, aw = () => [...AWAY];
      const down = f.phase === 'truce' ? ease((f.t - EDRIN_DOWN_AT) / 1.2) : f.phase === 'test' ? 0 : 1;
      const resting = f.phase === 'rest' ? ease((f.t - REST_LINES_AT[1]) / 2.5) : f.phase === 'done' ? 1 : 0;
      const ep = down < 1 ? EDRIN_ON_WALL : EDRIN_AT_GATE;
      move('edrin', [down > 0 && down < 1 ? aw() : [ep[0], ep[1] + F.edrin.h / 2 - resting * F.edrin.h * 0.42, ep[2]]]);
      if (f.phase === 'truce' && down > 0 && !st.descended) { st.descended = true; st.dress?.descend(); }
      move('soldier', Array.from({ length: SOLDIERS_MAX }, (_, i) => {
        const so = f.soldiers[i];
        if (so && f.phase === 'test') return [so.p[0], F.soldier.h / 2 + (so.wind > 0 ? 0.08 : Math.abs(Math.sin(s * 6 + i)) * 0.04), so.p[2]];
        // In the night and at dawn, the garrison stands at the gate with Edrin; at rest it lies down.
        if (f.phase === 'test' || f.phase === 'truce') return aw();
        // Either side of the gate, leaving the way through it clear.
        const side = i % 2 ? 1 : -1, x = EDRIN_AT_GATE[0] + side * (3.4 + Math.floor(i / 2) * 1.3);
        return [x, F.soldier.h / 2 - resting * F.soldier.h * 0.42, NORTH_Z + 1.4 + Math.floor(i / 2) * 0.5];
      }));
      move('archer', POSTS.map((p, k) => {
        const kn = f.crossbows[k].kneel && f.phase === 'test';
        return [p[0], p[1] + F.archer.h / 2 - (kn ? 0.75 : 0) - resting * F.archer.h * 0.45, p[2]];
      }));
      const wolves = [], boars = [];
      for (let i = 0; i < CREATURES_MAX; i++) {
        const c = f.phase === 'night' ? f.creatures[i] : null;
        if (c && i % 2 === 0) { wolves.push([c.p[0], F.wolf.h / 2 + Math.abs(Math.sin(s * 7 + i)) * 0.05, c.p[2]]); boars.push(aw()); }
        else if (c) { boars.push([c.p[0], F.boar.h / 2 + Math.abs(Math.sin(s * 6 + i)) * 0.05, c.p[2]]); wolves.push(aw()); }
        else { wolves.push(aw()); boars.push(aw()); }
      }
      move('wolf', wolves); move('boar', boars);
      if (st.fig.soldier) st.fig.soldier.tint = [0.74, 0.84, 1];
      if (st.fig.archer) st.fig.archer.tint = [0.68, 0.78, 0.94];
      if (st.fig.edrin) st.fig.edrin.tint = [0.86, 0.92, 1.05];
      if (st.fig.wolf) st.fig.wolf.tint = [0.86, 0.7, 1];
      if (st.fig.boar) st.fig.boar.tint = [0.86, 0.7, 1];
      // The braziers' flames, the blight's edge, the dawn's glow and sun, the snow and Edrin's shield.
      BRAZIERS.forEach((b, k) => {
        const fl = st.flames[k], fuel = f.fuel[k], on = (night || f.phase === 'ask') && fuel > 0 || f.phase === 'test' || f.phase === 'truce';
        fl.hidden = !on || !fl.gpu;
        if (on) placeInto(fl.object.matrix, [b[0], 1.05, b[2]], 0.7 + 0.3 * Math.min(1, (f.phase === 'test' || f.phase === 'truce' ? 1 : fuel) * 2.5), s * 0.7 + k, 0.8 + 0.15 * Math.sin(s * 11 + k * 1.7));
      });
      const edgeZ = night ? f.edge : f.phase === 'ask' || f.phase === 'rest' || f.phase === 'done' ? Math.max(-30, f.edge - (f.at - st.askAt) * 4) : f.edge;
      st.edge.hidden = !st.edge.gpu;
      placeInto(st.edge.object.matrix, [C[0], 0, edgeZ], 1, 0, 1 + 0.05 * Math.sin(s * 1.3));
      const g = dawnFrac(f);
      st.glow.hidden = !st.glow.gpu || g <= 0;
      placeInto(st.glow.object.matrix, [C[0], GLOW_FROM + (GLOW_TO - GLOW_FROM) * ease(g) + (f.phase === 'ask' || f.phase === 'rest' || f.phase === 'done' ? 4 * ease((f.at - st.askAt) / 12) : 0), C[2] - 4], 1, 0);
      st.snow.forEach((m, i) => { m.hidden = !m.gpu; placeInto(m.object.matrix, [Math.sin(s * 0.3 + i) * 0.6, 12 - ((s * 0.9 + i * 12) % 24), 0], 1, 0); });
      st.shield.hidden = !st.shield.gpu || f.phase !== 'ask';
      placeInto(st.shield.object.matrix, [EDRIN_AT_GATE[0] + 0.15, 1.15 + Math.sin(s * 2) * 0.02, EDRIN_AT_GATE[2] + 0.45], 1, 0);
      // The plate.
      hud?.set(st.opening || f.phase === 'done' ? null : {
        phase: f.phase, kneel: kneeling(f), of: POSTS.length, hold: f.hold, dawnLeft: Math.max(0, Math.ceil(DAWN_S - f.dawn)),
        dawnFrac: dawnFrac(f), lit: BRAZIERS.map((_, k) => isLit(f, k)),
      });
      st.dress?.frame(st, ms, s);
    },
    swing(eye, fwd) {
      const st = here;
      if (!st || st.opening || !isHere(loc())) return;
      play(st, swing(st.post, eye, fwd), now());
    },
    /** For tests and the probe: the post, without the figures. */
    state: () => (here ? { opening: here.opening, post: JSON.parse(JSON.stringify(here.post)), figures: Object.keys(here.fig), ambient: [...ambient], lamp: [...lamp] } : null),
  };
  setLegendArena(EDRIN_IDS.stage, (ask) => api.ask(ask));
  return api;
}
