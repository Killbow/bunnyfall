// @ts-check
// THE HEART, the host's half (Legend chapter 9, src/quests/files/LG09.js). The quest's heart stage says
// `legend arena ilsabet`. The made level is world/legendStage/legendStageLevel.js and world/ilsabet/ilsabetModel.js.
// The fight is this client's own, as the other chapters' are, and party credit on the quest shares it. The rules are
// ilsabetLaw.js; the look and sound of each turn are ilsabetShow.js; the plate is ui/legend/ilsabetPlate.js.
import { legendStageBlock, legendStageExitDoor, legendStageHit, legendStagePixel, isLegendStage, standStageMesh } from '../../world/legendStage/legendStageLevel.js';
import {
  ILSABET_ART, ILSABET_PIC, ilsabetPictures, buildIlsabetFloor, buildIlsabetDressing, buildIlsabetLantern, buildIlsabetBoards,
  DOOR_BOARDS, DOOR_LANTERNS, POST_LANTERNS, placeInto,
} from '../../world/ilsabet/ilsabetModel.js';
import { identity } from '../../world/mat4.js';
import { audio } from '../../audio/audio.js';
import { SOUND } from '../../audio/soundClips.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { legendRecall } from './legendMemory.js';
import { createIlsabetPlate } from '../../ui/legend/ilsabetPlate.js';
import { t } from '../../ui/textManager.js';
import { createIlsabetDressing } from './ilsabetShow.js';
import { hazeClockText } from '../../world/wild/cromwark.js';
import {
  ILSABET_IDS, HEART_CENTRE, HEART_ARRIVE, HEART_ARRIVE_YAW, HEART_EXIT_AT, HEART_EXIT, LAMPS, LAMP_POSTS, HIDES, DOORS, READ_S,
  CREATURES_MAX, ANSWER_LINES_AT, ILSABET_TEXT, ILSABET_PEOPLE, HAZE_STEP,
  newHeart, heartStep, swing, skipTo, litCount, seenFrac, hazeTier,
} from './ilsabetLaw.js';

const BUCKET = 'legend:ilsabet';
// The figures: Ilsabet the hooded ghost of the game's own art, made of the haze; her people the townsfolk (TEXTURE.182),
// one picture for each lantern's person; Rodney's creatures the Cromwark Judge.
const PEOPLE_RECORDS = Object.freeze([0, 12, 14, 16, 18, 28, 2, 4]);
const PEOPLE_H = Object.freeze([1.9, 1.95, 1.175, 1.1, 1.175, 1.975, 1.95, 1.825]);
const FRIGHT_RECORDS = Object.freeze([28, 4]);
export const ILSABET_FLATS = Object.freeze({
  ilsabet: Object.freeze({ archive: 273, record: 0, scale: 1.1, h: 2.075 * 1.1 }),
  creature: Object.freeze({ archive: 9940, record: 0, scale: 1, h: 2.3 }),
});
const AWAY = Object.freeze([0, -500, 0]);
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.ilsabet.${key.slice('legend.ilsabet.'.length)}`, en);
const ease = (/** @type {number} */ u) => { const e = Math.max(0, Math.min(1, u)); return e * e * (3 - 2 * e); };
const mix = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b, /** @type {number} */ u) => a.map((x, i) => x + (b[i] - x) * u);
const C = HEART_CENTRE;
const flat = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const AMBIENT_DARK = Object.freeze([0.34, 0.3, 0.42]);
const AMBIENT_LIT = Object.freeze([0.54, 0.47, 0.44]);
const AMBIENT_DAWN = Object.freeze([0.62, 0.58, 0.54]);
const FOG_DARK = Object.freeze([0.2, 0.15, 0.27]);
const FOG_LIT = Object.freeze([0.36, 0.3, 0.32]);
const LAMP_LIT = Object.freeze([1.25, 0.95, 0.6]);
const LAMP_OUT = Object.freeze([0.04, 0.03, 0.05]);
const LAMP_OTHER = Object.freeze([0.7, 0.6, 0.75]);
const DOOR_GLOW = Object.freeze([0.95, 0.62, 0.3]);
/** Where the warm light of the lantern waiting behind each door shows through its boards. */
const DOOR_LIGHTS = Object.freeze(DOORS.map((d) => Object.freeze([d[0], 1.3, d[2]])));
const CALM_LINES = Object.freeze([ILSABET_TEXT.calm1, ILSABET_TEXT.calm2, ILSABET_TEXT.calm3]);
const PLEA = Object.freeze([ILSABET_TEXT.plea1, ILSABET_TEXT.plea2, ILSABET_TEXT.plea3, ILSABET_TEXT.plea4]);
const ANSWER = Object.freeze([ILSABET_TEXT.answer1, ILSABET_TEXT.answer2, ILSABET_TEXT.answer3, ILSABET_TEXT.answer4, ILSABET_TEXT.answer5]);
const PERSON_SHOW_S = 7;
/** Where each lantern's person steps out: just behind the post, away from the Heart. */
const PERSON_AT = Object.freeze(LAMP_POSTS.map((p) => { const d = flat(p, C); return Object.freeze([p[0] + ((p[0] - C[0]) / d) * 1.3, 0, p[2] + ((p[2] - C[2]) / d) * 1.3]); }));
/** Where her people stand once she answers: a half ring before her, facing the way in. */
const GATHERED = Object.freeze(PEOPLE_RECORDS.map((_, k) => { const a = Math.PI * (0.15 + 0.7 * (k / (LAMPS - 1))) + Math.PI; return Object.freeze([C[0] + Math.cos(a) * 3.6, 0, C[2] + Math.sin(a) * 3.6]); }));

/** The made block: a lamp at each post, a glow at each boarded door, a dim one over the fountain, and the start marker. */
export function ilsabetBlock() {
  /** @type {Array<{ at: number[], range: number }>} */
  const lights = LAMP_POSTS.map((p) => ({ at: [p[0], p[1] + 2.3, p[2]], range: 9 }));
  for (const d of DOOR_LIGHTS) lights.push({ at: [...d], range: 4.5 });
  lights.push({ at: [C[0], 4, C[2]], range: 9 });
  return legendStageBlock(ILSABET_IDS.block, { lights, start: HEART_ARRIVE });
}

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc?: () => any,
 *   hurt?: (share: number) => void, now?: () => number, note?: (act: string) => void, rand?: () => number,
 *   sound?: (id: number, vol?: number) => void, plate?: () => any, shake?: (k: number) => void, hidden?: () => boolean,
 *   dress?: () => any, recall?: (key: string) => string | null }} deps
 */
export function createIlsabetHost({
  renderer, say, enter, leave, loc = () => null, hurt = () => {}, now = () => performance.now(),
  note = (act) => { noteAct(act); }, rand = Math.random, sound = (id, vol = 1) => { try { audio.playOneShot(id, vol); } catch { } },
  plate = () => createIlsabetPlate(), shake = () => {}, hidden = () => false, dress = () => createIlsabetDressing({ shake, hidden }),
  recall = legendRecall,
}) {
  /** @type {any} */ let here = null;
  /** @type {any} */ let hud = null;
  const isHere = (/** @type {any} */ l) => isLegendStage(ILSABET_IDS, l);
  /** @type {number[]} */ const ambient = [...AMBIENT_DARK];
  const fog = { mode: 'exp', density: 0.038, color: [...FOG_DARK] };
  // Each post's lamp burns only while its lantern does; the player's own light and the fountain's keep a dim colour.
  const lampAt = (/** @type {number} */ x, /** @type {number} */ _y, /** @type {number} */ z) => {
    const f = here?.v;
    if (!f) return LAMP_OTHER;
    for (let k = 0; k < LAMPS; k++) { const p = LAMP_POSTS[k]; if (Math.abs(p[0] - x) < 1.2 && Math.abs(p[2] - z) < 1.2) return f.lamps[k].lit ? LAMP_LIT : LAMP_OUT; }
    for (let k = 0; k < DOOR_LIGHTS.length; k++) { const p = DOOR_LIGHTS[k]; if (Math.abs(p[0] - x) < 1.2 && Math.abs(p[2] - z) < 1.2) return f.taken[k] ? LAMP_OUT : DOOR_GLOW; }
    return LAMP_OTHER;
  };

  const movers = (/** @type {any} */ ctx, /** @type {any} */ model, /** @type {number} */ n) => {
    let gpu = null;
    try { gpu = renderer?.createMesh?.(model) ?? null; } catch (e) { console.warn('[ilsabet] a mover would not build', /** @type {any} */ (e)?.message ?? e); }
    if (gpu) ctx.addTeardown?.(() => { try { renderer?.destroyMesh?.(gpu); } catch { } });
    return Array.from({ length: n }, () => {
      const d = { gpu, object: { matrix: identity() }, hidden: true, noShadow: true, texRemap: null };
      if (gpu) ctx.dynamicDraws?.push(d);
      return d;
    });
  };

  /** Shows what the square's events mean: words, sounds, the dressing's set pieces and this player's hurts. */
  const play = (/** @type {any} */ st, /** @type {any[]} */ ev, /** @type {number} */ ms) => {
    const f = st.v;
    for (const e of ev) {
      if (e.kind === 'doorHit') { st.dress?.doorHit(e.at); st.jolt[e.k] = f.at; }
      else if (e.kind === 'door') { st.dress?.door(e.at); if (!st.carrySaid) { st.carrySaid = true; say(word(ILSABET_TEXT.carry)); } }
      else if (e.kind === 'take') st.dress?.take(e.at);
      else if (e.kind === 'tending') st.dress?.tending(e.at);
      else if (e.kind === 'lit') { st.dress?.lit(ms, e.at, !!e.first, e.n); if (e.first) { st.shownAt[e.k] = f.at; say(word(ILSABET_PEOPLE[e.k])); } }
      else if (e.kind === 'out') st.dress?.out(e.at);
      else if (e.kind === 'fright') { st.dress?.fright(e.at); if (f.t - st.frightSaid > 20) { st.frightSaid = f.t; say(word(ILSABET_TEXT.fright)); } }
      else if (e.kind === 'calmed') { st.dress?.calmed(e.at); say(word(CALM_LINES[(e.n - 1) % CALM_LINES.length])); }
      else if (e.kind === 'snuffed') { st.dress?.snuffed(e.at); if (f.t - st.snuffSaid > 15) { st.snuffSaid = f.t; say(word(ILSABET_TEXT.snuffed)); } }
      else if (e.kind === 'creature') { st.dress?.creature(e.at); if (f.t - st.creatureSaid > 25) { st.creatureSaid = f.t; say(word(ILSABET_TEXT.creature)); } }
      else if (e.kind === 'follow') st.dress?.follow(e.at);
      else if (e.kind === 'lost') { st.dress?.lost(e.at); say(word(ILSABET_TEXT.lost)); }
      else if (e.kind === 'sniffing') st.dress?.sniffing(e.at);
      else if (e.kind === 'found') { st.dress?.found(ms, e.at); say(word(ILSABET_TEXT.found)); }
      else if (e.kind === 'stagger') { sound(SOUND.Hit3); st.dress?.stagger(e.at); }
      else if (e.kind === 'bite') { hurt(e.hurt); sound(SOUND.Hit1); st.dress?.bite(); }
      else if (e.kind === 'darkened') { st.dress?.darkened(ms); say(word(ILSABET_TEXT.darkened)); }
      else if (e.kind === 'seen') {
        st.dress?.seen(ms);
        say(word(ILSABET_TEXT.seen)); say(word(ILSABET_TEXT.seenSay));
        if (st.badge === 'kept') say(word(ILSABET_TEXT.badgeKept)); else if (st.badge === 'returned') say(word(ILSABET_TEXT.badgeGiven));
        say(word(ILSABET_TEXT.read));
      } else if (e.kind === 'fade') { st.dress?.fade(); say(word(ILSABET_TEXT.fade)); }
      else if (e.kind === 'plea') { st.dress?.plea(); say(word(PLEA[e.n - 1])); }
      else if (e.kind === 'answer') { st.said = 0; st.dress?.answer(ms); note('ilsabet-answered'); }
      else if (e.kind === 'done' && !st.left) { st.left = true; hud?.set(null); leave(); }
    }
  };

  /** @type {import('./legendStages.js').LegendStageHost} */
  const api = {
    name: ILSABET_IDS.stage,
    isHere,
    hit: (r, blocks) => legendStageHit(ILSABET_IDS, r, blocks, ilsabetBlock),
    arriveYaw: HEART_ARRIVE_YAW,
    look: Object.freeze({ get ambient() { return ambient; }, get fog() { return fog; }, night: true, sky: false, gazing: false, lamp: lampAt }),
    /** Into the square; inside, the probe's parts (`light`, `seen`, `read`, `fright`, `creature`, `out`, `haze`). */
    ask(ask) {
      const st = here, part = ask?.part ?? '';
      if (st && isHere(loc())) { if (part) play(st, skipTo(st.v, part), now()); return true; }
      const key = legendRoomKey() ?? 'solo';
      enter({ stage: ILSABET_IDS.stage, key, ...legendStagePixel(key) });
      return true;
    },
    stand(ctx, where) {
      if (!ctx || !isHere(where)) return;
      standStageMesh(ctx, renderer, { art: ILSABET_ART, pictures: ilsabetPictures(), model: buildIlsabetFloor(), bucket: BUCKET, label: 'ilsabet' });
      standStageMesh(ctx, renderer, { art: ILSABET_ART, pictures: {}, model: buildIlsabetDressing(), label: 'ilsabet dressing', noShadow: true });
      if (Array.isArray(ctx.exitDoors)) ctx.exitDoors.length = 0;
      ctx.exitDoors?.push(legendStageExitDoor([HEART_EXIT_AT[0], 0, HEART_EXIT_AT[2] - 0.32], HEART_EXIT, { x: 0, y: 0, z: -1 }));
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(ILSABET_TEXT.wayOut) } : null));
      const ms = now(), badge = recall('badge');
      const st = {
        ctx, v: newHeart({ readS: badge === 'kept' ? READ_S * 0.6 : READ_S }), badge, last: ms, left: false, said: -1, carrySaid: false,
        frightSaid: -99, snuffSaid: -99, creatureSaid: -99, jolt: DOORS.map(() => -99), shownAt: LAMP_POSTS.map(() => -99), posts: POST_LANTERNS,
        lit: movers(ctx, buildIlsabetLantern(ILSABET_PIC.lampLit), LAMPS), dark: movers(ctx, buildIlsabetLantern(ILSABET_PIC.lampDark), LAMPS),
        waiting: movers(ctx, buildIlsabetLantern(ILSABET_PIC.lampLit), DOORS.length), boards: movers(ctx, buildIlsabetBoards(), DOORS.length),
        /** @type {Record<string, any>} */ fig: {}, figures: /** @type {any[]} */ ([]), glowing: /** @type {any[]} */ ([]), lurking: /** @type {any[]} */ ([]),
        dress: dress(), opening: true,
      };
      here = st;
      st.dress?.open(ms);
      hud ??= plate();
      /** @param {string} key @param {number} archive @param {number} record @param {number} n */
      const stand = (key, archive, record, n, scale = 1) => {
        void Promise.resolve(ctx.standProfFlats?.(archive, record, scale, Array.from({ length: n }, () => [...AWAY]), { dynamic: true }))
          .then((b) => { if (here === st && b) { st.fig[key] = b; st.figures.push(b); if (key === 'ilsabet') st.glowing.push(b); if (key === 'creature') st.lurking.push(b); } }, () => {});
      };
      const F = ILSABET_FLATS;
      stand('ilsabet', F.ilsabet.archive, F.ilsabet.record, 1, F.ilsabet.scale);
      stand('creature', F.creature.archive, F.creature.record, CREATURES_MAX, F.creature.scale);
      PEOPLE_RECORDS.forEach((r, k) => stand(`person${k}`, 182, r, 1));
      FRIGHT_RECORDS.forEach((r, k) => stand(`fright${k}`, 182, r, 1));
      say(word(ILSABET_TEXT.enter));
      say(word(ILSABET_TEXT.hint));
      ctx.addTeardown?.(() => { if (here !== st) return; here = null; st.dress?.close(); hud?.set(null); });
    },
    frame(where, at, view) {
      void view;
      const st = here;
      if (!st || !isHere(where)) return;
      const ms = now(), dt = Math.min(0.25, Math.max(0, (ms - st.last) / 1000)), s = ms / 1000, f = st.v;
      st.last = ms;
      if (st.opening && !st.dress?.show.opening(ms)) st.opening = false;
      if (!st.opening) play(st, heartStep(f, dt, at, rand), ms);
      if (f.phase === 'answer' && st.said >= 0) while (st.said < ANSWER_LINES_AT.length && f.t >= ANSWER_LINES_AT[st.said]) { say(word(ANSWER[st.said])); st.said++; }
      // The light: the dark square warming with every lantern lit, and paler still once she answers.
      const lit = litCount(f) / LAMPS, dawn = f.phase === 'answer' || f.phase === 'done' ? ease(f.t / 8) : 0;
      ambient.splice(0, 3, ...mix(mix(AMBIENT_DARK, AMBIENT_LIT, lit), AMBIENT_DAWN, dawn));
      fog.density = 0.038 - 0.016 * lit - 0.008 * dawn;
      fog.color = mix(FOG_DARK, FOG_LIT, Math.max(lit, dawn));
      // Ilsabet over the fountain, as much of her as the light shows.
      const F = ILSABET_FLATS;
      if (st.fig.ilsabet) {
        const sf = seenFrac(f), y = F.ilsabet.h / 2 + 0.45 + Math.sin(s * 0.6) * 0.06;
        renderer?.moveBillboardBatch?.(st.fig.ilsabet, [sf > 0.01 || f.phase !== 'light' ? [C[0], y, C[2]] : [...AWAY]]);
        st.fig.ilsabet.conceal = f.phase === 'light' ? { mode: 1, alpha: Math.max(0.12, sf), t: s, phase: 0 } : null;
        st.fig.ilsabet.tint = f.phase === 'answer' || f.phase === 'done' ? mix([0.8, 0.7, 1], [1.05, 0.98, 0.9], dawn) : [0.8, 0.7, 1];
      }
      // Her people: a lantern's person for a moment after it is first lit, all of them round her at the end.
      PEOPLE_RECORDS.forEach((_, k) => {
        const b = st.fig[`person${k}`];
        if (!b) return;
        const gathered = f.phase === 'answer' || f.phase === 'done', shown = f.at - st.shownAt[k] < PERSON_SHOW_S;
        const p = gathered ? mix(HIDES[k % HIDES.length], GATHERED[k], ease(f.t / 6)) : PERSON_AT[k];
        renderer?.moveBillboardBatch?.(b, [gathered || shown ? [p[0], PEOPLE_H[k] / 2, p[2]] : [...AWAY]]);
        b.tint = gathered ? [1, 0.95, 0.88] : [0.85, 0.78, 0.95];
      });
      FRIGHT_RECORDS.forEach((r, k) => {
        const b = st.fig[`fright${k}`], x = f.frights[k];
        if (!b) return;
        renderer?.moveBillboardBatch?.(b, [x ? [x.p[0], (r === 28 ? 1.975 : 1.825) / 2 + Math.abs(Math.sin(s * 6 + k)) * 0.05, x.p[2]] : [...AWAY]]);
        b.tint = x && x.calm > 0 ? [1, 0.92, 0.8] : [0.7, 0.6, 0.85];
      });
      if (st.fig.creature) {
        renderer?.moveBillboardBatch?.(st.fig.creature, Array.from({ length: CREATURES_MAX }, (_, i) => {
          const c = f.creatures[i];
          return c ? [c.p[0], F.creature.h / 2 + (c.stun > 0 ? -0.1 : 0), c.p[2]] : [...AWAY];
        }));
        st.fig.creature.tint = [0.86, 0.6, 1];
      }
      // The lanterns on the posts, lit or dark, flickering as they burn low; the boards on the doors and the lanterns
      // waiting behind the ones broken open.
      f.lamps.forEach((l, k) => {
        const on = st.lit[k], off = st.dark[k], p = POST_LANTERNS[k], low = l.lit && l.oil < 15 && Math.sin(s * 23 + k) > 0.6;
        on.hidden = !on.gpu || !l.lit || low;
        off.hidden = !off.gpu || !l.placed || (l.lit && !low);
        placeInto(on.object.matrix, p, 1, k);
        placeInto(off.object.matrix, p, 1, k);
      });
      DOORS.forEach((_, k) => {
        const b = st.boards[k], w = st.waiting[k], d = DOOR_BOARDS[k], j = f.at - st.jolt[k] < 0.25 ? Math.sin((f.at - st.jolt[k]) * 60) * 0.04 : 0;
        b.hidden = !b.gpu || f.open[k];
        placeInto(b.object.matrix, [d[0] + j, d[1], d[2] + j], 1, d[3]);
        w.hidden = !w.gpu || !f.open[k] || f.taken[k];
        placeInto(w.object.matrix, DOOR_LANTERNS[k], 1, s + k);
      });
      const tier = hazeTier(f);
      hud?.set(st.opening || f.phase === 'done' ? null : { phase: f.phase, lit: litCount(f), of: LAMPS, carry: f.carry, clock: hazeClockText(f.haze), faster: Math.round(HAZE_STEP * tier * 100), read: f.read / f.readS });
      st.dress?.frame(st, ms, s);
    },
    swing(eye, fwd) {
      const st = here;
      if (!st || st.opening || !isHere(loc())) return;
      play(st, swing(st.v, eye, fwd), now());
    },
    /** For tests and the probe: the square, without the figures. */
    state: () => (here ? { opening: here.opening, v: JSON.parse(JSON.stringify(here.v)), figures: Object.keys(here.fig), ambient: [...ambient] } : null),
  };
  setLegendArena(ILSABET_IDS.stage, (ask) => api.ask(ask));
  return api;
}

