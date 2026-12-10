// @ts-check
// JAMES'S NIGHT CHASE, the host's half (Legend chapter 1, src/quests/files/LG01.js). Each chase stage of the quest says
// `legend arena james <leg>`; the first takes the player out of wherever they stand and into the town
// (world/jamesChase/), the later ones switch the leg in place. James runs by the rules of jamesChaseLaw.js, drawn as a
// billboard; a catch notes the stage's act (systems/questlines/qlActs.js), which party credit shares. After the last
// letter the gate carries everyone out. The way out is the palisade's gate, pressed like a dungeon exit.
import { isJamesChase, jamesChaseHit } from '../../world/jamesChase/jamesChaseLocation.js';
import { buildJamesTimber, jamesTimberPictures, JAMES_TIMBER_ART } from '../../world/jamesChase/jamesChaseModel.js';
import { identity } from '../../world/mat4.js';
import { registerRunSpeedMod, registerFootSpeedMod } from '../../player/motor.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { t } from '../../ui/textManager.js';
import {
  JAMES_EXIT_AT, JAMES_EXIT, JAMES_TEXT, JAMES_LEG_ORDER, JAMES_DONE_HOLD_S, LETTER_SLOW, LETTER_SLOW_S, JAMES_ARRIVE_YAW, JAMES_NIGHT_AMBIENT, JAMES_NIGHT_FOG,
  jamesLegOf, jamesStart, jamesStep, jamesFeet, lettersAt, letterTouches, jamesChasePixel,
} from './jamesChaseLaw.js';

const BUCKET = 'legend:james';
const SLOW = 'legend-dead-letter';
// James's picture (a townsman with a satchel) and the Dead Letters' (a bundle of scrolls).
export const JAMES_FLAT = Object.freeze({ archive: 182, record: 25, h: 1.95 });
export const LETTER_FLAT = Object.freeze({ archive: 209, record: 6, scale: 0.8 });
const AWAY = Object.freeze([0, -500, 0]);
// The template form `legend.james.${...}` is there so tools/l10nExtract.mjs can read the key's prefix.
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.james.${key.slice('legend.james.'.length)}`, en);

/** The way out, as a dungeon exit door: the palisade's gate, facing into the town. */
export function jamesChaseExitDoor() {
  const [x, y, z] = JAMES_EXIT_AT;
  return {
    matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    centre: { x: 0, y: JAMES_EXIT.h / 2, z: 0 }, size: { x: JAMES_EXIT.w, y: JAMES_EXIT.h, z: 1 },
    normal: { x: 0, y: 0, z: 1 },
    jamesChase: true,
  };
}

/**
 * A Legend arena host (legendStages.js): `enter` asks the world for the made level named `stage: 'james'`.
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: { stage: string, key: string, px: number, py: number }) => void, leave: () => void,
 *   loc?: () => any, feet?: () => number[] | null, peers?: () => Array<number[] | null | undefined>, now?: () => number, clock?: () => number,
 *   note?: (act: string) => void }} deps
 */
export function createJamesChaseHost({ renderer, say, enter, leave, loc = () => null, feet = () => null, peers = () => [], now = () => performance.now(), clock = () => Date.now(), note = (act) => { noteAct(act); } }) {
  /** The leg asked for before the town stood. @type {string|null} */
  let asked = null;
  /** @type {{ ctx: any, mesh: any, st: import('./jamesChaseLaw.js').JamesState, james: any, letters: any, last: number, slowUntil: number, doneAt: number, done: boolean } | null} */
  let town = null;

  const legWord = (/** @type {string} */ leg) => (leg === 'roofs' ? JAMES_TEXT.roofs : leg === 'stable' ? JAMES_TEXT.stable : JAMES_TEXT.market);
  const setSlow = (/** @type {boolean} */ on) => { const f = on ? () => LETTER_SLOW : null; registerRunSpeedMod(SLOW, f); registerFootSpeedMod(SLOW, f); };

  /** @type {import('./legendStages.js').LegendStageHost} */
  const api = {
    name: 'james',
    isHere: isJamesChase,
    hit: (r, blocks) => jamesChaseHit(r, blocks),
    arriveYaw: JAMES_ARRIVE_YAW,
    look: Object.freeze({ ambient: JAMES_NIGHT_AMBIENT, fog: JAMES_NIGHT_FOG, night: true, sky: true, gazing: true }),
    /** A chase stage began: switch the leg here, or take the player into the town for it. */
    ask(ask) {
      const leg = jamesLegOf(ask?.part ?? 'market')?.id ?? 'market';
      if (town && isJamesChase(loc())) {
        if (town.st.leg !== leg || town.st.phase === 'taken') { town.st = jamesStart(leg); town.done = false; say(word(legWord(leg))); }
        return true;
      }
      asked = leg;
      const key = legendRoomKey() ?? 'solo';
      enter({ stage: 'james', key, ...jamesChasePixel(key) });
      return true;
    },
    /** Stand the town's timber into a built context, before the start marker is read. */
    stand(ctx, where) {
      if (!ctx || !isJamesChase(where)) return;
      const model = buildJamesTimber(), pics = jamesTimberPictures();
      let mesh = null;
      try {
        for (const [rec, pic] of Object.entries(pics)) renderer?.uploadTexture?.(JAMES_TIMBER_ART, Number(rec), pic);
        mesh = renderer?.createMesh?.(model) ?? null;
      } catch (e) { console.warn('[james chase] the timber would not build', /** @type {any} */ (e)?.message ?? e); }
      if (mesh) ctx.dynamicDraws?.push({ gpu: mesh, object: { matrix: identity() }, hidden: false, noShadow: false, texRemap: null });
      const seq = new Uint32Array(model.tris.length / 3);
      for (let k = 0; k < seq.length; k++) seq[k] = k;
      try { ctx.collider?.addMesh?.(BUCKET, model.tris, seq, identity()); } catch (e) { console.warn('[james chase] its collider', /** @type {any} */ (e)?.message ?? e); }
      // The houses' own doors would each be a way out of a made level: the gate is the only one.
      if (Array.isArray(ctx.exitDoors)) ctx.exitDoors.length = 0;
      ctx.exitDoors?.push(jamesChaseExitDoor());
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(JAMES_TEXT.wayOut) } : null));
      const leg = asked ?? 'market';
      asked = null;
      const here = { ctx, mesh, st: jamesStart(leg), james: null, letters: null, last: now(), slowUntil: 0, doneAt: 0, done: false };
      town = here;
      void Promise.resolve(ctx.standProfFlats?.(JAMES_FLAT.archive, JAMES_FLAT.record, 1, [AWAY], { dynamic: true })).then((b) => { if (town === here) here.james = b ?? null; }, () => {});
      void Promise.resolve(ctx.standProfFlats?.(LETTER_FLAT.archive, LETTER_FLAT.record, LETTER_FLAT.scale, [AWAY, AWAY], { dynamic: true })).then((b) => { if (town === here) here.letters = b ?? null; }, () => {});
      say(word(JAMES_TEXT.enter));
      say(word(legWord(leg)));
      ctx.addTeardown?.(() => {
        if (town !== here) return;
        setSlow(false);
        try { if (here.mesh) renderer?.destroyMesh?.(here.mesh); } catch { }
        town = null;
      });
    },
    /** Every frame in the town: James's step, the Dead Letters, the catch and the way home after the last one. */
    frame(where, at) {
      if (!town || !isJamesChase(where)) return;
      const t0 = now(), dt = Math.min(0.25, Math.max(0, (t0 - town.last) / 1000));
      town.last = t0;
      const others = (peers() ?? []).filter((p) => Array.isArray(p));
      const chasers = at ? [at, ...others] : others;
      const leg = jamesLegOf(town.st.leg);
      if (!town.done) {
        const { st, event } = jamesStep(town.st, dt, /** @type {number[][]} */ (chasers), { mine: !!at });
        town.st = st;
        if (event === 'caught' && leg) { say(word(JAMES_TEXT.caught)); note(leg.act); }
        else if (event === 'taken') say(word(JAMES_TEXT.taken));
        else if (event === 'escaped') say(word(JAMES_TEXT.escaped));
        if ((event === 'caught' || event === 'taken') && leg && leg.id === JAMES_LEG_ORDER[JAMES_LEG_ORDER.length - 1]) {
          town.done = true;
          town.doneAt = t0 + JAMES_DONE_HOLD_S * 1000;
          say(word(JAMES_TEXT.done));
        }
      }
      const f = jamesFeet(town.st);
      if (town.james) renderer?.moveBillboardBatch?.(town.james, [f ? [f.at[0], f.at[1] + JAMES_FLAT.h / 2, f.at[2]] : AWAY]);
      const letters = town.done ? [] : lettersAt(town.st.leg, clock() / 1000);
      if (town.letters) renderer?.moveBillboardBatch?.(town.letters, [letters[0] ?? AWAY, letters[1] ?? AWAY]);
      if (at && letterTouches(letters, at)) { if (t0 >= town.slowUntil) say(word(JAMES_TEXT.slowed)); town.slowUntil = t0 + LETTER_SLOW_S * 1000; }
      setSlow(t0 < town.slowUntil);
      if (town.done && town.doneAt && t0 >= town.doneAt) { town.doneAt = 0; leave(); }
    },
    /** For tests and the probe: James's state, his feet and the leg. */
    state: () => (town ? { ...town.st, feet: jamesFeet(town.st)?.at ?? null, done: town.done } : null),
  };
  setLegendArena('james', (ask) => api.ask(ask));
  return api;
}
