// @ts-check
// SIFRIT'S GREY HALL, the host's half (Legend chapter 5, src/quests/files/LG05.js). The quest's rift stage says
// `legend arena aldous`, which takes the player out of Sifrit's court and into the made level
// (world/legendStage/legendStageLevel.js, world/aldous/aldousModel.js). The fight is this client's own, as the other
// chapters' are, and party credit on the quest shares the win. The rules are aldousLaw.js; the look and sound of each
// turn are aldousShow.js; the plate is ui/legend/aldousPlate.js.
import { legendStageBlock, legendStageExitDoor, legendStageHit, legendStagePixel, isLegendStage, standStageMesh } from '../../world/legendStage/legendStageLevel.js';
import {
  ALDOUS_ART, aldousPictures, buildAldousHall, buildAldousDressing, buildAldousChain, buildWabbajack, poseMatrixInto, chainMatrixInto,
} from '../../world/aldous/aldousModel.js';
import { identity } from '../../world/mat4.js';
import { audio } from '../../audio/audio.js';
import { SOUND } from '../../audio/soundClips.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { createLegendZones } from './legendZones.js';
import { createAldousPlate } from '../../ui/legend/aldousPlate.js';
import { t } from '../../ui/textManager.js';
import { createAldousDressing } from './aldousShow.js';
import {
  ALDOUS_IDS, ALDOUS_CENTRE, ALDOUS_ARRIVE, ALDOUS_ARRIVE_YAW, ALDOUS_EXIT_AT, ALDOUS_EXIT, RIFT_AT, PILLARS, PILLAR_R,
  CHAIN_ANGLES, RATS, MUMMIES_MAX, STOMP_TELL, STOMP_R, COPY_REACH, COPY_DELAY, RAT_NEED, TRIPS, COPY_HITS, MAN_S, FORMS, FLEE_S, FLEE_AT, BACK_AT, BACK_M, ALDOUS_LINES_AT, ALDOUS_TEXT,
  newStaff, staffStep, formNow, ratsCaught, copyAt, anchorsOf, reaches, raiseChain, scatterRats, strikeGiant, swingAtCopy,
  strikeMummy, skipForm,
} from './aldousLaw.js';

const BUCKET = 'legend:aldous';
// The figures the staff makes of him, each a picture from the game's own art.
export const ALDOUS_FLATS = Object.freeze({
  aldous: Object.freeze({ archive: 182, record: 23, scale: 1, h: 1.9 }),
  rat: Object.freeze({ archive: 255, record: 0, scale: 0.55, h: 0.85 * 0.55 }),
  giant: Object.freeze({ archive: 271, record: 0, scale: 1.5, h: 2.65 * 1.5 }),
  copy: Object.freeze({ archive: 182, record: 47, scale: 1, h: 1.95 }),
  man: Object.freeze({ archive: 182, record: 4, scale: 0.8, h: 1.825 * 0.8 }),
  mummy: Object.freeze({ archive: 274, record: 0, scale: 1, h: 2.05 }),
});
const AWAY = Object.freeze([0, -500, 0]);
const PRANKS = Object.freeze(['prank0', 'prank1', 'prank2', 'prank3', 'prank4', 'prank5']);
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.aldous.${key.slice('legend.aldous.'.length)}`, en);
const ease = (/** @type {number} */ u) => { const e = Math.max(0, Math.min(1, u)); return e * e * (3 - 2 * e); };
const C = ALDOUS_CENTRE;
const STAR_UP = 2.15;   // from the staff's foot to its star (buildWabbajack)

/** The made block: a light over the middle, one by every pillar, a violet one at the rift, and the start marker. */
export function aldousBlock() {
  /** @type {Array<{ at: number[], range: number }>} */
  const lights = [{ at: [C[0], 7, C[2]], range: 24 }, { at: [RIFT_AT[0], 2.5, RIFT_AT[2] + 1], range: 10 }];
  for (let i = 0; i < PILLARS; i++) { const a = ((i + 0.5) / PILLARS) * Math.PI * 2; lights.push({ at: [C[0] + Math.cos(a) * (PILLAR_R - 1), 4, C[2] + Math.sin(a) * (PILLAR_R - 1)], range: 10 }); }
  return legendStageBlock(ALDOUS_IDS.block, { lights, start: ALDOUS_ARRIVE });
}

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc?: () => any,
 *   hurt?: (share: number) => void, now?: () => number, note?: (act: string) => void, rand?: () => number,
 *   sound?: (id: number, vol?: number) => void, plate?: () => any, shake?: (k: number) => void, hidden?: () => boolean,
 *   dress?: () => any, zones?: () => any }} deps
 */
export function createAldousHost({
  renderer, say, enter, leave, loc = () => null, hurt = () => {}, now = () => performance.now(),
  note = (act) => { noteAct(act); }, rand = Math.random, sound = (id, vol = 1) => { try { audio.playOneShot(id, vol); } catch { } },
  plate = () => createAldousPlate(), shake = () => {}, hidden = () => false, dress = () => createAldousDressing({ shake, hidden }),
  zones = () => createLegendZones(),
}) {
  /** @type {any} */ let here = null;
  /** @type {any} */ let hud = null;
  const isHere = (/** @type {any} */ l) => isLegendStage(ALDOUS_IDS, l);

  const movers = (/** @type {any} */ ctx, /** @type {any} */ model, /** @type {number} */ n) => {
    let gpu = null;
    try { gpu = renderer?.createMesh?.(model) ?? null; } catch (e) { console.warn('[aldous] a mover would not build', /** @type {any} */ (e)?.message ?? e); }
    if (gpu) ctx.addTeardown?.(() => { try { renderer?.destroyMesh?.(gpu); } catch { } });
    return Array.from({ length: n }, () => {
      const d = { gpu, object: { matrix: identity() }, hidden: true, noShadow: true, texRemap: null };
      if (gpu) ctx.dynamicDraws?.push(d);
      return d;
    });
  };
  /** Where the current form stands, for the staff above it and the burst when it is answered. */
  const focus = (/** @type {any} */ st) => {
    const f = st.staff, form = formNow(f);
    if (f.phase !== 'form') return [C[0], 0, C[2]];
    if (form === 'rats') { const free = f.rats.filter((/** @type {any} */ r) => !r.caught); const n = free.length || 1; return [free.reduce((/** @type {number} */ a, /** @type {any} */ r) => a + r.p[0], 0) / n || C[0], 0, free.reduce((/** @type {number} */ a, /** @type {any} */ r) => a + r.p[2], 0) / n || C[2]]; }
    if (form === 'giant') return [...f.giant.p];
    if (form === 'copy') return st.at ? copyAt(st.at) : [C[0], 0, C[2]];
    return [C[0], 0, C[2]];
  };

  const play = (/** @type {any} */ st, /** @type {any[]} */ ev, /** @type {number} */ ms) => {
    const at = st.at;
    for (const e of ev) {
      if (e.kind === 'form') say(word(ALDOUS_TEXT[e.form]));
      else if (e.kind === 'formDone') st.dress?.formDone(focus(st));
      else if (e.kind === 'prank') { say(word(ALDOUS_TEXT[PRANKS[e.n % PRANKS.length]])); st.dress?.prank(e.n); }
      else if (e.kind === 'caught') st.dress?.caught();
      else if (e.kind === 'bite') { hurt(e.hurt); sound(SOUND.Hit1, 0.4); }
      else if (e.kind === 'stompTell') { st.zones?.add({ id: 'aldous-stomp', shape: 'circle', at: [e.at[0], e.at[2]], r: STOMP_R, color: [1, 0.4, 0.3], show: 0, land: STOMP_TELL }, 0.05); st.dress?.stompTell(e.at); }
      else if (e.kind === 'stomp') { if (e.inside) hurt(e.hurt); st.dress?.stomp(e.at, !!at && Math.hypot(at[0] - e.at[0], at[2] - e.at[2]) < 8); }
      else if (e.kind === 'trip') { st.zones?.clear(); say(word(ALDOUS_TEXT.tripped)); st.dress?.trip(e.at); }
      else if (e.kind === 'rise') say(word(ALDOUS_TEXT.rose));
      else if (e.kind === 'giantHit' || e.kind === 'copyHit' || e.kind === 'mummyHit') { sound(SOUND.Hit3); st.dress?.hit(e.at); }
      else if (e.kind === 'echo') { sound(SOUND.SwingMediumPitch, 0.8); if (e.inside) { hurt(e.hurt); sound(SOUND.Hit2); } if (st.staff.t - (st.echoSaid ?? -99) > 6) { st.echoSaid = st.staff.t; say(word(ALDOUS_TEXT.echo)); } st.dress?.echo(e.at, !!e.inside); }
      else if (e.kind === 'mummy') st.dress?.mummy(e.k);
      else if (e.kind === 'mummyDown') st.dress?.mummyDown(e.at);
      else if (e.kind === 'grab') st.dress?.grab();
      else if (e.kind === 'break') { say(word(ALDOUS_TEXT.broke)); st.dress?.broke(ms); }
      else if (e.kind === 'drop') { st.zones?.clear(); say(word(ALDOUS_TEXT.drop)); st.dress?.drop(ms); note('wabbajack-found'); }
      else if (e.kind === 'done' && !st.left) { st.left = true; hud?.set(null); leave(); }
    }
  };

  /** @type {import('./legendStages.js').LegendStageHost} */
  const api = {
    name: ALDOUS_IDS.stage,
    isHere,
    hit: (r, blocks) => legendStageHit(ALDOUS_IDS, r, blocks, aldousBlock),
    arriveYaw: ALDOUS_ARRIVE_YAW,
    look: Object.freeze({ ambient: Object.freeze([0.34, 0.31, 0.38]), fog: Object.freeze({ mode: 'exp', density: 0.018, color: Object.freeze([0.05, 0.04, 0.07]) }), night: true, sky: false, gazing: false, lamp: Object.freeze([0.86, 0.8, 1.05]) }),
    /** Into the hall; inside, the probe's `next` ends the warning or answers the current form. */
    ask(ask) {
      const st = here;
      if (st && isHere(loc())) {
        if (ask?.part === 'next') play(st, skipForm(st.staff, rand), now());
        return true;
      }
      const key = legendRoomKey() ?? 'solo';
      enter({ stage: ALDOUS_IDS.stage, key, ...legendStagePixel(key) });
      return true;
    },
    stand(ctx, where) {
      if (!ctx || !isHere(where)) return;
      standStageMesh(ctx, renderer, { art: ALDOUS_ART, pictures: aldousPictures(), model: buildAldousHall(), bucket: BUCKET, label: 'aldous' });
      standStageMesh(ctx, renderer, { art: ALDOUS_ART, pictures: {}, model: buildAldousDressing(), label: 'aldous dressing', noShadow: true });
      if (Array.isArray(ctx.exitDoors)) ctx.exitDoors.length = 0;
      ctx.exitDoors?.push(legendStageExitDoor(ALDOUS_EXIT_AT, ALDOUS_EXIT, { x: 0, y: 0, z: -1 }));
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(ALDOUS_TEXT.wayOut) } : null));
      const up = movers(ctx, buildAldousChain(0), CHAIN_ANGLES.length), lying = movers(ctx, buildAldousChain(0), CHAIN_ANGLES.length);
      CHAIN_ANGLES.forEach((_, k) => { chainMatrixInto(up[k].object.matrix, k, 0.55); chainMatrixInto(lying[k].object.matrix, k, 0.04); });
      const staffMesh = movers(ctx, buildWabbajack(), 1)[0];
      const ms = now();
      const st = {
        ctx, up, lying, staffMesh, staff: newStaff(rand), last: ms, at: /** @type {number[] | null} */ (null), left: false, said: 0,
        /** @type {Record<string, any>} */ fig: {}, figures: /** @type {any[]} */ ([]), staffAt: [C[0], 0, C[2]], starAt: [C[0], STAR_UP, C[2]], announced: -1,
        dress: dress(), zones: zones(), opening: true,
      };
      here = st;
      st.dress?.open(ms);
      hud ??= plate();
      const stand = (/** @type {string} */ key, /** @type {number} */ n) => {
        const d = /** @type {any} */ (ALDOUS_FLATS)[key];
        void Promise.resolve(ctx.standProfFlats?.(d.archive, d.record, d.scale, Array.from({ length: n }, () => [...AWAY]), { dynamic: true }))
          .then((b) => { if (here === st && b) { st.fig[key] = b; st.figures.push(b); } }, () => {});
      };
      stand('aldous', 1); stand('rat', RATS); stand('giant', 1); stand('copy', 1); stand('man', 1); stand('mummy', MUMMIES_MAX);
      say(word(ALDOUS_TEXT.enter));
      say(word(ALDOUS_TEXT.hint));
      ctx.addTeardown?.(() => { if (here !== st) return; here = null; st.zones?.clear(); st.dress?.close(); hud?.set(null); });
    },
    frame(where, at, view) {
      void view;
      const st = here;
      if (!st || !isHere(where)) return;
      const ms = now(), dt = Math.min(0.25, Math.max(0, (ms - st.last) / 1000)), s = ms / 1000, f = st.staff;
      st.last = ms; st.at = at;
      if (st.opening && !st.dress?.show.opening(ms)) st.opening = false;
      if (!st.opening) {
        // The staff names each form as its warning begins.
        if (f.phase === 'turning' && st.announced !== f.idx) { st.announced = f.idx; st.dress?.turn(ms, formNow(f), f.idx + 1); }
        play(st, staffStep(f, dt, at, rand), ms);
      }
      st.zones?.frame(at);
      // The figures.
      const move = (/** @type {string} */ key, /** @type {number[][]} */ pos) => { if (st.fig[key]) renderer?.moveBillboardBatch?.(st.fig[key], pos); };
      const F = ALDOUS_FLATS, form = f.phase === 'form' ? formNow(f) : null;
      const aw = () => [...AWAY];
      let aldousAt = aw();
      if (f.phase === 'turning') aldousAt = [C[0], F.aldous.h / 2, C[2]];
      else if (f.phase === 'fleeing') {
        // Staring at his hands, then backing off, then running for the rift.
        const rift = [RIFT_AT[0] - C[0], RIFT_AT[2] + 0.6 - C[2]], len = Math.hypot(rift[0], rift[1]);
        const back = BACK_M * ease((f.t - BACK_AT) / (FLEE_AT - BACK_AT));
        const u = ease((f.t - FLEE_AT) / FLEE_S), d = back + (len - back) * u;
        aldousAt = u >= 1 ? aw() : [C[0] + (rift[0] / len) * d, F.aldous.h / 2, C[2] + (rift[1] / len) * d];
        while (st.said < ALDOUS_LINES_AT.length && f.t >= ALDOUS_LINES_AT[st.said]) { say(word([ALDOUS_TEXT.line1, ALDOUS_TEXT.line2, ALDOUS_TEXT.line3][st.said])); st.said++; }
      }
      move('aldous', [aldousAt]);
      move('rat', f.rats.map((/** @type {any} */ r, /** @type {number} */ i) => (form === 'rats' ? [r.p[0], F.rat.h / 2 + (r.caught ? 0 : Math.abs(Math.sin(s * 14 + i)) * 0.05), r.p[2]] : aw())));
      const g = f.giant;
      move('giant', [form === 'giant' ? [g.p[0], g.down > 0 ? F.giant.h * 0.18 : F.giant.h / 2 + Math.abs(Math.sin(s * 3)) * 0.08, g.p[2]] : aw()]);
      move('copy', [form === 'copy' && at ? [copyAt(at)[0], F.copy.h / 2, copyAt(at)[2]] : aw()]);
      move('man', [form === 'man' ? [C[0] + Math.sin(s * 23) * 0.03, F.man.h / 2, C[2]] : aw()]);
      move('mummy', Array.from({ length: MUMMIES_MAX }, (_, i) => { const mu = f.man.mummies[i]; return form === 'man' && mu ? [mu.p[0], F.mummy.h / 2 + Math.abs(Math.sin(s * 4 + i)) * 0.04, mu.p[2]] : aw(); }));
      if (st.fig.copy) st.fig.copy.tint = [0.82, 0.66, 1.1];
      if (st.fig.giant) st.fig.giant.tint = g.down > 0 ? [1, 0.82, 0.78] : [1, 1, 1];
      // The chains: lying in the floor, or taut across the hall while raised.
      CHAIN_ANGLES.forEach((_, k) => { const raised = form === 'giant' && f.chains[k].up > 0; st.up[k].hidden = !raised || !st.up[k].gpu; st.lying[k].hidden = raised || !st.lying[k].gpu; });
      // The Wabbajack: over whatever it has made of him, turning; in the giant's fist; on the floor at the end.
      const fo = focus(st);
      if (f.phase === 'fleeing' || f.phase === 'done') { st.staffAt = [C[0] + 0.4, 0.06, C[2] - 0.3]; poseMatrixInto(st.staffMesh.object.matrix, st.staffAt, 0.7, Math.PI / 2); }
      else {
        // Its foot: held at his side as a man, in the giant's fist, hovering over the rats and over the little man.
        const lift = f.phase === 'turning' || form === 'copy' ? 0.15 : form === 'giant' ? F.giant.h * (g.down > 0 ? 0.08 : 0.3) : form === 'rats' ? 0.6 : F.man.h + 0.3;
        const side = form === 'giant' ? 1.3 : form === 'rats' || form === 'man' ? 0 : 0.55;
        st.staffAt = [fo[0] + side, lift + (form === 'rats' || form === 'man' ? Math.sin(s * 2.4) * 0.12 : 0), fo[2]];
        poseMatrixInto(st.staffMesh.object.matrix, st.staffAt, s * 1.6, 0.35 * Math.sin(s * 1.3));
      }
      st.staffMesh.hidden = !st.staffMesh.gpu;
      // The red star at its head, where the laughing comes from: the staff's own up axis, its length out.
      const sm = st.staffMesh.object.matrix;
      st.starAt = [st.staffAt[0] + sm[4] * STAR_UP, st.staffAt[1] + sm[5] * STAR_UP, st.staffAt[2] + sm[6] * STAR_UP];
      // The plate.
      const n = form === 'rats' ? ratsCaught(f) : form === 'giant' ? g.trips : form === 'copy' ? f.copy.hits : Math.max(0, Math.ceil(MAN_S - f.man.t));
      const need = form === 'rats' ? RAT_NEED : form === 'giant' ? TRIPS : form === 'copy' ? COPY_HITS : MAN_S;
      const frac = form === 'man' ? Math.min(1, f.man.t / MAN_S) : need ? n / need : 0;
      hud?.set(st.opening || f.phase === 'fleeing' || f.phase === 'done' ? null : { form, done: f.done, of: FORMS.length, n, need, frac, nerve: form === 'man' ? f.man.nerve : null });
      st.dress?.frame(st, ms, s);
    },
    swing(eye, fwd) {
      const st = here;
      if (!st || st.opening || st.staff.phase !== 'form' || !isHere(loc())) return;
      const f = st.staff, form = formNow(f), ms = now();
      if (form === 'rats') { if (scatterRats(f, eye, fwd)) st.dress?.scatter([eye[0] + fwd[0] * 2, 0, eye[2] + fwd[2] * 2]); return; }
      if (form === 'copy') {
        if (!st.at) return;
        // Where the copy's answer will land: the ring round the middle that is in its reach.
        st.zones?.add({ id: `aldous-echo-${f.copy.swings.length}-${Math.round(f.t * 10)}`, shape: 'circle', at: [C[0], C[2]], r: COPY_REACH / 2, color: [0.78, 0.56, 1], show: 0, land: COPY_DELAY }, 0.05);
        play(st, swingAtCopy(f, eye, fwd, st.at), ms);
        return;
      }
      if (form === 'man') { play(st, strikeMummy(f, eye, fwd), ms); return; }
      if (f.giant.down > 0) { play(st, strikeGiant(f, eye, fwd, rand), ms); return; }
      for (let k = 0; k < CHAIN_ANGLES.length; k++) {
        const anchors = anchorsOf(k);
        if (anchors.some((a) => reaches(eye, fwd, a) < Infinity) && raiseChain(f, k)) { say(word(ALDOUS_TEXT.chain)); st.dress?.chain(anchors); return; }
      }
    },
    /** For tests and the probe: the fight, without the figures. */
    state: () => (here ? { opening: here.opening, staff: JSON.parse(JSON.stringify(here.staff)), staffAt: [...here.staffAt], figures: Object.keys(here.fig) } : null),
  };
  setLegendArena(ALDOUS_IDS.stage, (ask) => api.ask(ask));
  return api;
}

