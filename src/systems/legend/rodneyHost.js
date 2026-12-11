// @ts-check
// THE THRONE ROOM, the host's half (Legend chapter 10, src/quests/files/LG10.js). The quest's castle stage says
// `legend arena rodney`. The made level is world/legendStage/legendStageLevel.js, world/rodney/rodneyModel.js and the
// rooms in world/rodney/rodneyRooms.js. The fight is this client's own, as the other chapters' are, and party credit
// on the quest shares it. The rules are rodneyLaw.js; the look and sound of each turn are rodneyShow.js; the plate is
// ui/legend/rodneyPlate.js. What the character chose in chapters 1 and 6, and whether they asked Veyl's Mageslayers to
// come, is read from legendMemory.js; the fate chosen at the end is kept there as `fate`.
import { legendStageBlock, legendStageExitDoor, legendStageHit, legendStagePixel, isLegendStage, standStageMesh } from '../../world/legendStage/legendStageLevel.js';
import {
  RODNEY_ART, rodneyPictures, buildRodneyHall, buildRodneyDressing, buildRodneyHoop, buildNyxaratah, buildThroneCrack,
  buildFateBanner, buildFateLantern, buildStaffCase, HOOPS, placeInto,
} from '../../world/rodney/rodneyModel.js';
import { ROOM_BUILDERS } from '../../world/rodney/rodneyRooms.js';
import { ALDOUS_ART, aldousPictures, buildWabbajack } from '../../world/aldous/aldousModel.js';
import { identity } from '../../world/mat4.js';
import { audio } from '../../audio/audio.js';
import { SOUND } from '../../audio/soundClips.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { legendRecall, legendRemember } from './legendMemory.js';
import { createLegendZones } from './legendZones.js';
import { createRodneyPlate } from '../../ui/legend/rodneyPlate.js';
import { t } from '../../ui/textManager.js';
import { createRodneyDressing, roomTitle, roomRule } from './rodneyShow.js';
import {
  RODNEY_IDS, HALL_CENTRE, HALL_ARRIVE, HALL_ARRIVE_YAW, HALL_EXIT_AT, HALL_EXIT, THRONE, DAIS_H, RODNEY_AT, KNEEL_AT, SELANTHA_AT,
  ALLIES, ROOMS, REBUILD_S, WARD, COURT, FATE_AT, END_LINES_AT, RODNEY_TEXT,
  newThrone, throneStep, swing, skipTo, turnFrac,
} from './rodneyLaw.js';

const BUCKET = 'legend:rodney';
// The figures: Rodney a noble in furs from the game's own art; Selantha in the green of her Guild; Odile as in chapter
// 2; a crossbowman of Hale's Post as in chapter 6; his court Cromwark's Judges and Bishops; Veyl's sentinels; and, if
// he is given to the city, Ilsabet's people (TEXTURE.182, clothed records only).
export const RODNEY_FLATS = Object.freeze({
  rodney: Object.freeze({ archive: 183, record: 0, scale: 1.1, h: 1.975 * 1.1 }),
  selantha: Object.freeze({ archive: 182, record: 26, scale: 1, h: 1.825 }),
  odile: Object.freeze({ archive: 182, record: 50, scale: 1, h: 1.925 }),
  archer: Object.freeze({ archive: 482, record: 0, scale: 1, h: 2.1 }),
  judge: Object.freeze({ archive: 9940, record: 0, scale: 1, h: 2.3 }),
  bishop: Object.freeze({ archive: 9944, record: 0, scale: 1, h: 2.4 }),
  sentinel: Object.freeze({ archive: 9949, record: 15, scale: 1, h: 2.2 }),
});
const CITY_RECORDS = Object.freeze([0, 12, 16, 4]);
const CITY_H = Object.freeze([1.9, 1.95, 1.1, 1.825]);
const AWAY = Object.freeze([0, -500, 0]);
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.rodney.${key.slice('legend.rodney.'.length)}`, en);
const ease = (/** @type {number} */ u) => { const e = Math.max(0, Math.min(1, u)); return e * e * (3 - 2 * e); };
const mix = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b, /** @type {number} */ u) => a.map((x, i) => x + (b[i] - x) * u);
const C = HALL_CENTRE;
const AMBIENT = Object.freeze({
  court: Object.freeze([0.46, 0.38, 0.6]), inn: Object.freeze([0.6, 0.5, 0.42]), stage: Object.freeze([0.62, 0.5, 0.44]),
  orrery: Object.freeze([0.44, 0.4, 0.56]), mine: Object.freeze([0.5, 0.44, 0.4]), gate: Object.freeze([0.56, 0.6, 0.7]),
});
const AMBIENT_DARK = Object.freeze([0.05, 0.04, 0.08]);
const AMBIENT_MORNING = Object.freeze([0.7, 0.66, 0.64]);
const FOG = Object.freeze([0.16, 0.1, 0.24]);
const FOG_MORNING = Object.freeze([0.5, 0.46, 0.5]);
const LAMP = Object.freeze([1.05, 0.8, 1.15]);
const ZONE_COLOUR = Object.freeze({
  bolt: Object.freeze([0.8, 0.4, 1]), fling: Object.freeze([0.95, 0.7, 0.4]), verse: Object.freeze([1, 0.82, 0.4]),
  star: Object.freeze([1, 0.6, 0.25]), cave: Object.freeze([0.85, 0.5, 0.3]),
});
const RODNEY_LINES = Object.freeze([RODNEY_TEXT.rodney1, RODNEY_TEXT.rodney2, RODNEY_TEXT.rodney3]);
const END_LINES = Object.freeze({
  guild: Object.freeze([RODNEY_TEXT.guild1, RODNEY_TEXT.end2, RODNEY_TEXT.end3, RODNEY_TEXT.end4, RODNEY_TEXT.end5]),
  city: Object.freeze([RODNEY_TEXT.city1, RODNEY_TEXT.end2, RODNEY_TEXT.end3, RODNEY_TEXT.end4, RODNEY_TEXT.end5]),
  left: Object.freeze([RODNEY_TEXT.left1, RODNEY_TEXT.end2, RODNEY_TEXT.end3, RODNEY_TEXT.end4, RODNEY_TEXT.end5]),
});
const LOOSE_LINES = Object.freeze({ crack: RODNEY_TEXT.crack, deep: RODNEY_TEXT.deep, rebuild: RODNEY_TEXT.rebuild, rats: RODNEY_TEXT.rats, laugh: RODNEY_TEXT.laugh, mend: RODNEY_TEXT.mend });
/** Where the garrison of Hale's Post stands on the palisade's walk, and the sentinels of the Mageslayers. */
const ARCHERS_ON_WALL = Object.freeze([-0.35, 0.3, 0.95, 2.2, 2.85].map((a) => Object.freeze([C[0] + Math.cos(a) * 13.2, 2.75, C[2] + Math.sin(a) * 13.2])));
const SENTINELS = Object.freeze([Math.PI / 2 - 0.75, Math.PI / 2 + 0.75].map((a) => Object.freeze([C[0] + Math.cos(a) * 12.6, 0, C[2] + Math.sin(a) * 12.6])));
const STAFF_BY = Object.freeze({ selantha: Object.freeze([SELANTHA_AT[0] + 0.5, 0.05, SELANTHA_AT[2] - 0.1]) });

/** The made block: lights round the walls, one over the throne, one at the way in, and the start marker. */
export function rodneyBlock() {
  /** @type {Array<{ at: number[], range: number }>} */
  const lights = [];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; lights.push({ at: [C[0] + Math.cos(a) * 11, 5.5, C[2] + Math.sin(a) * 11], range: 12 }); }
  lights.push({ at: [THRONE[0], 5, THRONE[2] + 1], range: 10 });
  lights.push({ at: [C[0], 6, C[2]], range: 14 });
  lights.push({ at: [SELANTHA_AT[0], 3, SELANTHA_AT[2]], range: 6 });
  return legendStageBlock(RODNEY_IDS.block, { lights, start: HALL_ARRIVE });
}

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc?: () => any,
 *   hurt?: (share: number) => void, now?: () => number, note?: (act: string) => void, rand?: () => number,
 *   sound?: (id: number, vol?: number) => void, plate?: () => any, shake?: (k: number) => void, hidden?: () => boolean,
 *   dress?: () => any, zones?: () => any, recall?: (key: string) => string | null, remember?: (key: string, v: string) => void }} deps
 */
export function createRodneyHost({
  renderer, say, enter, leave, loc = () => null, hurt = () => {}, now = () => performance.now(),
  note = (act) => { noteAct(act); }, rand = Math.random, sound = (id, vol = 1) => { try { audio.playOneShot(id, vol); } catch { } },
  plate = () => createRodneyPlate(), shake = () => {}, hidden = () => false, dress = () => createRodneyDressing({ shake, hidden }),
  zones = () => createLegendZones(), recall = legendRecall, remember = (k, v) => { legendRemember(k, v); },
}) {
  /** @type {any} */ let here = null;
  /** @type {any} */ let hud = null;
  const isHere = (/** @type {any} */ l) => isLegendStage(RODNEY_IDS, l);
  /** @type {number[]} */ const ambient = [...AMBIENT.court];
  const fog = { mode: 'exp', density: 0.02, color: [...FOG] };

  const mover = (/** @type {any} */ ctx, /** @type {any} */ model, n = 1) => {
    let gpu = null;
    try { gpu = renderer?.createMesh?.(model) ?? null; } catch (e) { console.warn('[rodney] a mover would not build', /** @type {any} */ (e)?.message ?? e); }
    if (gpu) ctx.addTeardown?.(() => { try { renderer?.destroyMesh?.(gpu); } catch { } });
    return Array.from({ length: n }, () => {
      const d = { gpu, object: { matrix: identity() }, hidden: true, noShadow: true, texRemap: null };
      if (gpu) ctx.dynamicDraws?.push(d);
      return d;
    });
  };

  /** Shows what the hall's events mean: words, sounds, zones, the dressing's set pieces and this player's hurts. */
  const play = (/** @type {any} */ st, /** @type {any[]} */ ev, /** @type {number} */ ms) => {
    const f = st.v;
    for (const e of ev) {
      if (e.kind === 'rebuild') {
        st.rose = f.at; st.sunk = st.shown; st.shown = e.room;
        st.dress?.rebuild(ms, e.room);
        say(word(/** @type {any} */ (RODNEY_TEXT)[e.room]));
        if (e.room === 'inn' && st.badge === 'kept') say(word(RODNEY_TEXT.innBadge));
        if (e.room === 'gate') { if (st.road === 'guild') say(word(RODNEY_TEXT.gateGuild)); else if (st.road === 'me') say(word(RODNEY_TEXT.gateMe)); }
        if (st.taunt < RODNEY_LINES.length && f.rooms % 2 === 0) say(word(RODNEY_LINES[st.taunt++]));
      } else if (e.kind === 'took') { st.dress?.took(e.why === 'ally' ? ALLIES[f.room] ?? SELANTHA_AT : SELANTHA_AT); if (!st.tookSaid) { st.tookSaid = true; say(word(RODNEY_TEXT.selantha)); } say(word(RODNEY_TEXT.took)); }
      else if (e.kind === 'gave') { st.dress?.gave(e.why === 'ally' ? ALLIES[f.room] ?? SELANTHA_AT : SELANTHA_AT); if (!st.gaveSaid) { st.gaveSaid = true; say(word(RODNEY_TEXT.gave)); } }
      else if (e.kind === 'turning') { st.dress?.turning(); say(word(RODNEY_TEXT.turning)); }
      else if (e.kind === 'turned') { hurt(e.hurt); st.dress?.turned(); say(word(RODNEY_TEXT.turned)); }
      else if (e.kind === 'staffBack') say(word(RODNEY_TEXT.staffBack));
      else if (e.kind === 'warn') {
        const z = e.warning;
        st.zones?.add({ id: z.id, shape: z.shape, at: [...z.at], yaw: z.yaw, r: z.r, rIn: z.rIn, rOut: z.rOut, halfArc: z.halfArc, len: z.len, halfW: z.halfW, color: [.../** @type {any} */ (ZONE_COLOUR)[z.kind]], show: 0, land: z.land - f.t, hidden: false }, 0.05);
        st.dress?.warn(z.kind);
      } else if (e.kind === 'land') { if (e.hurt > 0) hurt(e.hurt); st.dress?.land(e.warning.kind, e.at, e.hurt > 0); }
      else if (e.kind === 'skyWarn') st.dress?.skyWarn();
      else if (e.kind === 'skyTurns') st.dress?.skyTurns(ms);
      else if (e.kind === 'lookedUp') { hurt(e.hurt); st.dress?.lookedUp(); }
      else if (e.kind === 'courtier') { st.dress?.courtier(e.at); if (!st.courtSaid) { st.courtSaid = true; say(word(RODNEY_TEXT.court)); } }
      else if (e.kind === 'courtierHit') { sound(SOUND.Hit3); st.dress?.courtierHit(e.at); }
      else if (e.kind === 'courtierDown') st.dress?.courtierDown(e.at);
      else if (e.kind === 'shot') st.dress?.shot(e.at);
      else if (e.kind === 'bite') { hurt(e.hurt); sound(SOUND.Hit1); st.dress?.bite(); }
      else if (e.kind === 'warded') { st.dress?.warded(); if (f.t - st.wardSaid > 10) { st.wardSaid = f.t; say(word(RODNEY_TEXT.warded)); } }
      else if (e.kind === 'loose') { st.dress?.loose(ms, e.what); const line = /** @type {any} */ (LOOSE_LINES)[e.what]; if (line && e.what !== 'crack') say(word(line)); }
      else if (e.kind === 'crack') { st.fell[e.n] = f.at; const h = HOOPS[e.n]; st.dress?.crack(ms, e.n, [THRONE[0], h.y, THRONE[2]]); if (f.lastLoose === 'crack') say(word(RODNEY_TEXT.crack)); }
      else if (e.kind === 'mend') { st.fell[e.n - 1] = -99; const h = HOOPS[e.n - 1]; st.dress?.mend([THRONE[0], h.y, THRONE[2]]); }
      else if (e.kind === 'rat') st.dress?.rat(e.at);
      else if (e.kind === 'bare') { st.dress?.bare(ms); say(word(RODNEY_TEXT.bare)); }
      else if (e.kind === 'meet') { st.zones?.clear(); st.metAt = f.at; st.sunk = st.shown; st.shown = 'court'; st.rose = f.at; st.dress?.meet(ms); say(word(RODNEY_TEXT.meet1)); say(word(RODNEY_TEXT.meet2)); }
      else if (e.kind === 'above') { st.aboveAt = f.at; st.dress?.above(); say(word(RODNEY_TEXT.above)); }
      else if (e.kind === 'fate') { st.fateAt = f.at; st.dress?.fate(ms); say(word(RODNEY_TEXT.small)); say(word(RODNEY_TEXT.fate)); }
      else if (e.kind === 'chosen') {
        st.said = 0; st.chosenAt = f.at;
        remember('fate', e.fate);
        st.dress?.chosen(ms, e.fate, /** @type {any} */ (FATE_AT)[e.fate]);
        note('rodney-fallen');
      } else if (e.kind === 'done' && !st.left) { st.left = true; hud?.set(null); leave(); }
    }
  };

  /** A room's matrix: risen by `u` (0 under the floor, 1 standing), and the orrery turning about the middle. */
  const roomInto = (/** @type {Float32Array|number[]} */ m, /** @type {string} */ room, /** @type {number} */ u, /** @type {number} */ s) => {
    const yaw = room === 'orrery' ? s * 0.06 : 0, c = Math.cos(yaw), sn = Math.sin(yaw);
    placeInto(m, [C[0] - (c * C[0] + sn * C[2]), -9 * (1 - u), C[2] - (-sn * C[0] + c * C[2])], 1, yaw);
  };

  /** @type {import('./legendStages.js').LegendStageHost} */
  const api = {
    name: RODNEY_IDS.stage,
    isHere,
    hit: (r, blocks) => legendStageHit(RODNEY_IDS, r, blocks, rodneyBlock),
    arriveYaw: HALL_ARRIVE_YAW,
    look: Object.freeze({ get ambient() { return ambient; }, get fog() { return fog; }, night: true, sky: false, gazing: false, lamp: LAMP }),
    /** Into the throne room; inside, the probe's parts (`room`, a room's name, `take`, `crack`, `bare`, `meet`, `courtier`, `guild`, `city`, `left`). */
    ask(ask) {
      const st = here, part = ask?.part ?? '';
      if (st && isHere(loc())) { if (part) play(st, skipTo(st.v, part, rand), now()); return true; }
      const key = legendRoomKey() ?? 'solo';
      enter({ stage: RODNEY_IDS.stage, key, ...legendStagePixel(key) });
      return true;
    },
    stand(ctx, where) {
      if (!ctx || !isHere(where)) return;
      standStageMesh(ctx, renderer, { art: RODNEY_ART, pictures: rodneyPictures(), model: buildRodneyHall(), bucket: BUCKET, label: 'rodney' });
      standStageMesh(ctx, renderer, { art: RODNEY_ART, pictures: {}, model: buildRodneyDressing(), label: 'rodney dressing', noShadow: true });
      const ms = now(), slayers = recall('slayers') === 'asked';
      // The rooms, each in its own chapter's pictures, under the floor until the staff raises one.
      /** @type {Record<string, any>} */ const rooms = {};
      for (const room of ROOMS) {
        const b = /** @type {any} */ (ROOM_BUILDERS)[room]();
        rooms[room] = standStageMesh(ctx, renderer, { art: b.art, pictures: b.pictures, model: b.model, label: `rodney ${room}`, noShadow: true });
        if (rooms[room]) rooms[room].hidden = true;
      }
      try { for (const [rec, pic] of Object.entries(aldousPictures())) renderer?.uploadTexture?.(ALDOUS_ART, Number(rec), pic); } catch { }
      if (Array.isArray(ctx.exitDoors)) ctx.exitDoors.length = 0;
      ctx.exitDoors?.push(legendStageExitDoor([HALL_EXIT_AT[0], 0, HALL_EXIT_AT[2] - 0.42], HALL_EXIT, { x: 0, y: 0, z: -1 }));
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(RODNEY_TEXT.wayOut) } : null));
      const st = {
        ctx, v: newThrone({ slayers }), badge: recall('badge'), road: recall('road'), slayers, last: ms, left: false, said: -1,
        rooms, shown: 'court', sunk: 'court', rose: -99, taunt: 0, tookSaid: false, gaveSaid: false, courtSaid: false, wardSaid: -99,
        fell: HOOPS.map(() => -99), metAt: -99, aboveAt: -99, fateAt: -99, chosenAt: -99, hoops: HOOPS,
        hoop: HOOPS.map((h) => mover(ctx, buildRodneyHoop(h.r))[0]), nyx: mover(ctx, buildNyxaratah())[0], crack: mover(ctx, buildThroneCrack())[0],
        banner: mover(ctx, buildFateBanner())[0], lantern: mover(ctx, buildFateLantern())[0], case: mover(ctx, buildStaffCase())[0], staff: mover(ctx, buildWabbajack())[0],
        /** @type {Record<string, any>} */ fig: {}, glowing: /** @type {any[]} */ ([]), lurking: /** @type {any[]} */ ([]),
        dress: dress(), zones: zones(), opening: true,
      };
      here = st;
      st.dress?.open(ms);
      hud ??= plate();
      /** @param {string} key @param {number} archive @param {number} record @param {number} n */
      const stand = (key, archive, record, n, scale = 1) => {
        void Promise.resolve(ctx.standProfFlats?.(archive, record, scale, Array.from({ length: n }, () => [...AWAY]), { dynamic: true }))
          .then((b) => { if (here === st && b) { st.fig[key] = b; if (key === 'rodney') st.glowing.push(b); if (key === 'judge' || key === 'bishop') st.lurking.push(b); } }, () => {});
      };
      const F = RODNEY_FLATS;
      stand('rodney', F.rodney.archive, F.rodney.record, 1, F.rodney.scale);
      stand('selantha', F.selantha.archive, F.selantha.record, 1);
      stand('odile', F.odile.archive, F.odile.record, 1);
      stand('archer', F.archer.archive, F.archer.record, 1 + ARCHERS_ON_WALL.length);
      stand('judge', F.judge.archive, F.judge.record, COURT.max);
      stand('bishop', F.bishop.archive, F.bishop.record, COURT.max);
      if (slayers) stand('sentinel', F.sentinel.archive, F.sentinel.record, SENTINELS.length);
      CITY_RECORDS.forEach((r, k) => stand(`city${k}`, 182, r, 1));
      say(word(RODNEY_TEXT.enter));
      say(word(RODNEY_TEXT.hint));
      if (slayers) say(word(RODNEY_TEXT.slayers));
      ctx.addTeardown?.(() => { if (here !== st) return; here = null; st.zones?.clear(); st.dress?.close(); hud?.set(null); });
    },
    frame(where, at, view) {
      const st = here;
      if (!st || !isHere(where)) return;
      const ms = now(), dt = Math.min(0.25, Math.max(0, (ms - st.last) / 1000)), s = ms / 1000, f = st.v;
      st.last = ms;
      if (st.opening && !st.dress?.show.opening(ms)) st.opening = false;
      if (!st.opening) play(st, throneStep(f, dt, at, rand, view?.pitch ?? 0), ms);
      st.zones?.frame(at);
      if (f.phase === 'end' && st.said >= 0 && f.fate) {
        const lines = /** @type {any} */ (END_LINES)[f.fate] ?? END_LINES.guild;
        while (st.said < END_LINES_AT.length && f.t >= END_LINES_AT[st.said]) { say(word(lines[st.said])); st.said++; }
      }
      // The light: each room's own, black for the moment something above turns away, then a grey morning.
      const rise = ease((f.at - st.rose) / REBUILD_S);
      const roomLight = mix(/** @type {any} */ (AMBIENT)[st.sunk] ?? AMBIENT.court, /** @type {any} */ (AMBIENT)[st.shown] ?? AMBIENT.court, rise);
      const dark = st.aboveAt > 0 ? Math.max(0, 1 - Math.abs(f.at - st.aboveAt - 1) / 1.6) : 0;
      const morning = st.fateAt > 0 ? ease((f.at - st.fateAt) / 6) : 0;
      ambient.splice(0, 3, ...mix(mix(roomLight, AMBIENT_MORNING, morning), AMBIENT_DARK, dark));
      fog.density = 0.02 - 0.008 * morning;
      fog.color = mix(FOG, FOG_MORNING, morning);
      // The rooms: the one shown rising, the one before it sinking.
      for (const room of ROOMS) {
        const d = st.rooms[room];
        if (!d) continue;
        const u = room === st.shown ? rise : room === st.sunk ? 1 - rise : 0;
        d.hidden = !d.gpu || u <= 0.001;
        if (!d.hidden) roomInto(d.object.matrix, room, u, s);
      }
      // The ward: its hoops turning round the throne, the cracked ones falling.
      HOOPS.forEach((h, k) => {
        const m = st.hoop[k], fall = f.at - st.fell[k], up = k < f.ward || (fall >= 0 && fall < 0.9);
        m.hidden = !m.gpu || !up || f.phase === 'meet' || f.phase === 'fate' || f.phase === 'end' || f.phase === 'done';
        const drop = k < f.ward ? 0 : 4.5 * Math.min(0.9, Math.max(0, fall)) ** 2;
        placeInto(m.object.matrix, [THRONE[0], h.y - drop + Math.sin(s * 1.3 + k) * 0.04, THRONE[2]], 1, s * (k % 2 ? 0.4 : -0.3));
      });
      // Rodney before his throne with Nyxaratah; then down the steps, small, to kneel.
      const F = RODNEY_FLATS, met = f.phase === 'meet' || f.phase === 'fate' || f.phase === 'end' || f.phase === 'done';
      const walk = met ? ease((f.at - st.metAt - 3) / 4) : 0, rp = mix(RODNEY_AT, KNEEL_AT, walk);
      if (st.fig.rodney) {
        const left = f.fate === 'left' ? ease((f.at - st.chosenAt) / 4) : 0, p = mix(rp, [THRONE[0], DAIS_H, THRONE[2] + 0.9], left);
        renderer?.moveBillboardBatch?.(st.fig.rodney, [[p[0], p[1] + F.rodney.h / 2 - (met ? 0.12 : 0) + (met ? 0 : Math.sin(s * 0.9) * 0.03), p[2]]]);
        st.fig.rodney.tint = met ? [0.92, 0.88, 0.84] : f.phase === 'bare' ? [1.1, 0.85, 1.2] : [1, 0.9, 1.08];
      }
      st.nyx.hidden = !st.nyx.gpu || (met && f.at - st.metAt > 0.6);
      placeInto(st.nyx.object.matrix, [RODNEY_AT[0] + 0.95, DAIS_H, RODNEY_AT[2] + 0.35], 1, s * 0.2);
      st.crack.hidden = !st.crack.gpu || !met;
      placeInto(st.crack.object.matrix, [THRONE[0], DAIS_H + 0.85, THRONE[2] - 0.45], 1, 0);
      // The three things that choose his fate, rising out of the floor when it is time to choose.
      const fu = st.fateAt > 0 ? ease((f.at - st.fateAt) / 1.5) : 0;
      st.banner.hidden = !st.banner.gpu || fu <= 0;
      placeInto(st.banner.object.matrix, [FATE_AT.guild[0], -3.2 * (1 - fu), FATE_AT.guild[2]], 1, 0);
      st.lantern.hidden = !st.lantern.gpu || fu <= 0;
      placeInto(st.lantern.object.matrix, [FATE_AT.city[0], -2 * (1 - fu), FATE_AT.city[2]], 1, 0);
      // Selantha by the way in, with the Wabbajack's case; Odile on her stage; the garrison at the gate.
      const room = st.shown, ru = rise;
      if (st.fig.selantha) {
        const p = f.fate === 'guild' ? mix(SELANTHA_AT, [KNEEL_AT[0] - 1.1, 0, KNEEL_AT[2] + 0.4], ease((f.at - st.chosenAt) / 5)) : SELANTHA_AT;
        renderer?.moveBillboardBatch?.(st.fig.selantha, [[p[0], F.selantha.h / 2, p[2]]]);
      }
      st.case.hidden = !st.case.gpu;
      placeInto(st.case.object.matrix, [SELANTHA_AT[0] - 0.9, 0, SELANTHA_AT[2]], 1, 0);
      const holderAt = f.holder === 'selantha' ? STAFF_BY.selantha : f.holder === 'ally' && ALLIES[f.room] ? [ALLIES[f.room][0] + 0.45, 0.05, ALLIES[f.room][2]] : null;
      st.staff.hidden = !st.staff.gpu || !holderAt || met;
      if (holderAt) placeInto(st.staff.object.matrix, holderAt, 1, s * 0.5);
      const stageOn = room === 'stage' && ru > 0.6 && !met, gateOn = room === 'gate' && ru > 0.6 && !met;
      if (st.fig.odile) { const p = ALLIES.stage ?? AWAY; renderer?.moveBillboardBatch?.(st.fig.odile, [stageOn ? [p[0], F.odile.h / 2 + Math.abs(Math.sin(s * 3)) * 0.03, p[2]] : [...AWAY]]); }
      if (st.fig.archer) {
        const p = ALLIES.gate ?? AWAY;
        renderer?.moveBillboardBatch?.(st.fig.archer, [gateOn ? [p[0], F.archer.h / 2, p[2]] : [...AWAY], ...ARCHERS_ON_WALL.map((q) => (gateOn ? [q[0], q[1] + F.archer.h / 2, q[2]] : [...AWAY]))]);
        st.fig.archer.tint = st.road === 'guild' ? [0.82, 1, 0.84] : [0.85, 0.92, 1.1];
      }
      if (st.fig.sentinel) renderer?.moveBillboardBatch?.(st.fig.sentinel, SENTINELS.map((q) => (met ? [...AWAY] : [q[0], F.sentinel.h / 2, q[2]])));
      // His court: Judges and Bishops by turns.
      for (const [key, k] of /** @type {Array<[string, number]>} */ ([['judge', 0], ['bishop', 1]])) {
        const b = st.fig[key], h = /** @type {any} */ (F)[key].h;
        if (!b) continue;
        const mine = f.court.filter((/** @type {any} */ c) => c.k === k);
        renderer?.moveBillboardBatch?.(b, Array.from({ length: COURT.max }, (_, i) => { const c = mine[i]; return c ? [c.p[0], h / 2 + Math.abs(Math.sin(s * 5 + i)) * 0.04, c.p[2]] : [...AWAY]; }));
        b.tint = [0.95, 0.7, 1.05];
      }
      // Given to the city: Ilsabet's people come in from the way in to take him.
      CITY_RECORDS.forEach((_, k) => {
        const b = st.fig[`city${k}`];
        if (!b) return;
        const u = f.fate === 'city' ? ease((f.at - st.chosenAt - k * 0.6) / 6) : 0;
        const from = [HALL_EXIT_AT[0] + (k - 1.5) * 0.9, 0, HALL_EXIT_AT[2] - 1], to = [KNEEL_AT[0] + (k - 1.5) * 1.1, 0, KNEEL_AT[2] + 2.2];
        const p = mix(from, to, u);
        renderer?.moveBillboardBatch?.(b, [u > 0 ? [p[0], CITY_H[k] / 2, p[2]] : [...AWAY]]);
      });
      if (f.fate === 'left' && f.phase === 'end' && Math.floor(f.at * 2) !== Math.floor((f.at - dt) * 2)) shake(0.35);
      hud?.set(st.opening || f.phase === 'done' ? null : { phase: f.phase, ward: f.ward, of: WARD, holder: f.holder, turn: turnFrac(f), room: roomTitle(f.room), rule: roomRule(f.room) });
      st.dress?.frame(st, ms, s);
    },
    swing(eye, fwd) {
      const st = here;
      if (!st || st.opening || !isHere(loc())) return;
      play(st, swing(st.v, eye, fwd, rand), now());
    },
    /** For tests and the probe: the hall, without the figures. */
    state: () => (here ? { opening: here.opening, v: JSON.parse(JSON.stringify(here.v)), figures: Object.keys(here.fig), ambient: [...ambient], shown: here.shown } : null),
  };
  setLegendArena(RODNEY_IDS.stage, (ask) => api.ask(ask));
  return api;
}
