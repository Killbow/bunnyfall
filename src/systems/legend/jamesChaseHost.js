// @ts-check
// JAMES'S NIGHT CHASE, the host's half (Legend chapter 1, src/quests/files/LG01.js). Each chase stage of the quest says
// `legend arena james <leg>`; the first takes the player out of wherever they stand and into the town
// (world/jamesChase/), the later ones switch the leg in place. James runs by the rules of jamesChaseLaw.js, drawn as a
// ghost-lit billboard with letters about him; a catch notes the stage's act (systems/questlines/qlActs.js), which party
// credit shares. The fight wears the Legend show (legendShow.js): its title card, its bar (the letters he still
// carries), its music, a telegraphed fling while he runs, and in the stable his last stand, a storm of Dead Letters in
// waves on the ground (legendZones.js) before he kneels. After the last letter the gate carries everyone out. The way
// out is the palisade's gate, pressed like a dungeon exit.
import { isJamesChase, jamesChaseHit } from '../../world/jamesChase/jamesChaseLocation.js';
import { buildJamesTimber, jamesTimberPictures, JAMES_TIMBER_ART } from '../../world/jamesChase/jamesChaseModel.js';
import { identity } from '../../world/mat4.js';
import { registerRunSpeedMod, registerFootSpeedMod } from '../../player/motor.js';
import { queueBlowEffect, blowEffectOf } from '../../combat/blowEffects.js';
import { setBatchEliteGlow } from '../../characters/eliteFoes.js';
import { SOUND } from '../../audio/soundClips.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { createLegendShow } from './legendShow.js';
import { createLegendZones } from './legendZones.js';
import { legendFx, clearLegendFx, LEGEND_TINT } from './legendFx.js';
import { t } from '../../ui/textManager.js';
import {
  JAMES_EXIT_AT, JAMES_EXIT, JAMES_TEXT, JAMES_LEG_ORDER, JAMES_DONE_HOLD_S, LETTER_SLOW, LETTER_SLOW_S, JAMES_ARRIVE_YAW, JAMES_NIGHT_AMBIENT, JAMES_NIGHT_FOG,
  JAMES_CORNER_S, JAMES_STAND_S, JAMES_FLING_EVERY_S, JAMES_FLING_REACH_M, LETTER_HURT, LETTER_KNOCK,
  jamesLegOf, jamesStart, jamesStep, jamesFeet, lettersAt, letterTouches, jamesChasePixel, jamesStandWaves, jamesFling,
} from './jamesChaseLaw.js';

const BUCKET = 'legend:james';
const SLOW = 'legend-dead-letter';
// James's picture (a townsman with a satchel) and the Dead Letters' (a bundle of scrolls).
export const JAMES_FLAT = Object.freeze({ archive: 182, record: 25, h: 1.95 });
export const LETTER_FLAT = Object.freeze({ archive: 209, record: 6, scale: 0.8 });
// The letters that wheel about him: how many, how far out, how fast.
const HALO_N = 3, HALO_R = 0.85, HALO_SPIN = 1.6;
// How long he takes to fade once the last letter is taken.
const JAMES_FADE_MS = 3500;
// His ghost-light: a cold wash over the picture and the elite rim's pulse (ui: characters/eliteFoes.js).
const JAMES_WASH = Object.freeze([0.74, 0.86, 1]);
const AWAY = Object.freeze([0, -500, 0]);
// The template form `legend.james.${...}` is there so tools/l10nExtract.mjs can read the key's prefix.
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.james.${key.slice('legend.james.'.length)}`, en);

export const JAMES_SHOW = Object.freeze({
  name: () => t('legend.james.show.name', 'James'),
  epithet: () => t('legend.james.show.epithet', 'The Forgotten Messenger'),
  waiting: () => t('legend.james.show.waiting', 'He waits with a letter in his hand'),
  running: () => t('legend.james.show.running', 'Running his round · close in'),
  cornered: () => t('legend.james.show.cornered', 'Cornered · take the letter'),
  storm: () => t('legend.james.show.storm', 'The Last Plea · read the ground'),
  kneels: () => t('legend.james.show.kneels', 'He kneels · take the last letter'),
  fling: () => t('legend.james.show.fling', 'Letters flung · step aside'),
  recovered: () => t('legend.james.show.recovered', 'A letter recovered'),
  ofThree: (/** @type {number} */ n) => t('legend.james.show.ofThree', '{n} of 3', { n }),
  slipped: () => t('legend.james.show.slipped', 'He slips away'),
  slippedSub: () => t('legend.james.show.slippedSub', 'He is waiting where he started'),
  lastPlea: () => t('legend.james.show.lastPlea', 'The Last Plea'),
  stands: () => t('legend.james.show.stands', 'James stands his ground'),
  won: () => t('legend.james.show.won', 'The last letter is yours'),
});
// What James says as each letter leaves him (the quest's ending has his last words).
export const JAMES_LINES = Object.freeze({
  market: ['"That one was for a cooper on the west road," James says, already turning. "He will want it. He has waited so long."', 'legend.james.line.market'],
  roofs: ['"They shut the gate behind me," James says. "Why is the gate always shut?"', 'legend.james.line.roofs'],
  stand: ['"No," James says. "They are waiting for these. They are all still waiting."', 'legend.james.line.stand'],
});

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
 *   note?: (act: string) => void, hurt?: (share: number) => void, shake?: (k: number) => void, hidden?: () => boolean, push?: (dir: number[]) => void,
 *   show?: (o: any) => any }} deps
 */
export function createJamesChaseHost({
  renderer, say, enter, leave, loc = () => null, feet = () => null, peers = () => [], now = () => performance.now(), clock = () => Date.now(), note = (act) => { noteAct(act); },
  hurt = () => {}, shake = () => {}, hidden = () => false, push = (dir) => { queueBlowEffect({ ...blowEffectOf('lunge'), push: LETTER_KNOCK }, 0, dir, null); },
  show: makeShow = (o) => createLegendShow(o),
}) {
  /** The leg asked for before the town stood. @type {string|null} */
  let asked = null;
  /** @type {{ ctx: any, mesh: any, st: import('./jamesChaseLaw.js').JamesState, james: any, letters: any, halo: any, last: number, slowUntil: number, doneAt: number, done: boolean,
   *   show: any, zones: any, flingAt: number, woke: boolean, got: number, calloutUntil: number, callout: string | null, fadeAt: number, fadeSpot: number[] | null } | null} */
  let town = null;

  const legWord = (/** @type {string} */ leg) => (leg === 'roofs' ? JAMES_TEXT.roofs : leg === 'stable' ? JAMES_TEXT.stable : JAMES_TEXT.market);
  const setSlow = (/** @type {boolean} */ on) => { const f = on ? () => LETTER_SLOW : null; registerRunSpeedMod(SLOW, f); registerFootSpeedMod(SLOW, f); };
  const legSong = (/** @type {string} */ leg) => (leg === 'roofs' ? 'james2' : leg === 'stable' ? 'james3' : 'james1');
  /** Letters already taken before this leg: the market is the first of three. */
  const takenBefore = (/** @type {string} */ leg) => Math.max(0, JAMES_LEG_ORDER.indexOf(leg));

  /** A letter storm or a fling landed: on me, the drag, a shove away from him and the hurt; the burst where it fell. */
  const landed = (/** @type {any} */ z, /** @type {boolean} */ inside) => {
    const here = town;
    if (!here) return;
    const y = (jamesFeet(here.st)?.at[1] ?? 0) + 0.1;
    if (z.shape === 'line') for (let k = 1; k <= 3; k++) {
      const d = ((z.len ?? 10) * k) / 3.4;
      legendFx('burst', [z.at[0] + Math.sin(z.yaw ?? 0) * d, y, z.at[1] + Math.cos(z.yaw ?? 0) * d], { scale: 0.32, delay: k * 0.04, tint: LEGEND_TINT.james });
    } else if (z.shape === 'donut') for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, r = ((z.rIn ?? 0) + (z.rOut ?? 0)) / 2;
      legendFx('burst', [z.at[0] + Math.cos(a) * r, y, z.at[1] + Math.sin(a) * r], { scale: 0.3, delay: (k % 2) * 0.05, tint: LEGEND_TINT.james });
    } else legendFx('blast', [z.at[0], y, z.at[1]], { scale: 0.18, tint: LEGEND_TINT.james });
    if (!inside) return;
    const me = feet(), f = jamesFeet(here.st)?.at;
    hurt(LETTER_HURT);
    here.slowUntil = now() + LETTER_SLOW_S * 1000;
    say(word(JAMES_TEXT.slowed));
    if (me && f) push([me[0] - f[0], me[2] - f[2]]);
    shake(1.2);
  };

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
        if (town.st.leg !== leg || town.st.phase === 'taken') { town.st = jamesStart(leg); town.done = false; town.woke = false; town.zones.clear(); say(word(legWord(leg))); }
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
      const show = makeShow({ chapter: 1, name: JAMES_SHOW.name(), epithet: JAMES_SHOW.epithet(), theme: 'sea', ring: '#a9d4ff', shake, hidden });
      const here = {
        ctx, mesh, st: jamesStart(leg), james: null, letters: null, halo: null, last: now(), slowUntil: 0, doneAt: 0, done: false,
        show, zones: createLegendZones({ onLand: landed }), flingAt: 0, woke: false, got: takenBefore(leg), calloutUntil: 0, callout: null, fadeAt: 0, fadeSpot: /** @type {number[] | null} */ (null),
      };
      town = here;
      show.open(now());
      void Promise.resolve(ctx.standProfFlats?.(JAMES_FLAT.archive, JAMES_FLAT.record, 1, [AWAY], { dynamic: true })).then((b) => {
        if (town !== here || !b) return;
        here.james = b;
        b.tint = JAMES_WASH;
      }, () => {});
      void Promise.resolve(ctx.standProfFlats?.(LETTER_FLAT.archive, LETTER_FLAT.record, LETTER_FLAT.scale, [AWAY, AWAY], { dynamic: true })).then((b) => { if (town === here) here.letters = b ?? null; }, () => {});
      void Promise.resolve(ctx.standProfFlats?.(LETTER_FLAT.archive, LETTER_FLAT.record, LETTER_FLAT.scale * 0.45, Array.from({ length: HALO_N }, () => AWAY), { dynamic: true })).then((b) => {
        if (town !== here || !b) return;
        here.halo = b;
        b.tint = JAMES_WASH;
      }, () => {});
      say(word(JAMES_TEXT.enter));
      say(word(legWord(leg)));
      ctx.addTeardown?.(() => {
        if (town !== here) return;
        setSlow(false);
        here.zones.clear();
        here.show.close();
        clearLegendFx();
        try { if (here.mesh) renderer?.destroyMesh?.(here.mesh); } catch { }
        town = null;
      });
    },
    /** Every frame in the town: James's step, the Dead Letters, the flings, the storm, the catch and the way home. */
    frame(where, at) {
      if (!town || !isJamesChase(where)) return;
      const here = town, t0 = now(), dt = Math.min(0.25, Math.max(0, (t0 - here.last) / 1000));
      here.last = t0;
      const others = (peers() ?? []).filter((p) => Array.isArray(p));
      const chasers = at ? [at, ...others] : others;
      const leg = jamesLegOf(here.st.leg);
      const was = jamesFeet(here.st)?.at ?? null;
      // He holds still through the opening: the title card first, then the chase.
      if (!here.done && !here.show.opening(t0)) {
        const { st, event } = jamesStep(here.st, dt, /** @type {number[][]} */ (chasers), { mine: !!at });
        const fromPhase = here.st.phase;
        here.st = st;
        const f = jamesFeet(st)?.at ?? was;
        if (fromPhase === 'wait' && st.phase === 'run' && !here.woke) {
          here.woke = true; here.flingAt = t0 + JAMES_FLING_EVERY_S * 1000;
          say(word(JAMES_TEXT.wakes));
          if (f) legendFx('charge', [f[0], f[1] + 1, f[2]], { scale: 0.8, tint: LEGEND_TINT.james });
        }
        if (event === 'slipped' && was && f) {
          // He is there, then he is not: a burst where he stood, the light gathering where he is now.
          legendFx('burst', was, { scale: 0.45, tint: LEGEND_TINT.james });
          legendFx('charge', [f[0], f[1] + 0.9, f[2]], { scale: 0.9, tint: LEGEND_TINT.james });
          here.show.cue({ sound: SOUND.SpellImpactMagic });
        }
        if (event === 'stand' && f) {
          here.show.moment(t0, { kicker: JAMES_SHOW.lastPlea(), main: JAMES_SHOW.stands(), sub: '', flash: 'rgba(150,200,255,0.7)', shake: 2.2, sound: SOUND.SpookyMid });
          say(word(JAMES_TEXT.stand)); say(word(JAMES_LINES.stand));
          legendFx('circle', f, { scale: 1.3, tint: LEGEND_TINT.james });
          const yaw = at ? Math.atan2(at[0] - f[0], at[2] - f[2]) : 0;
          for (const z of jamesStandWaves([f[0], f[2]], yaw)) here.zones.add({ ...z, color: [0.55, 0.78, 1] }, f[1]);
        }
        if (event === 'kneels' && f) {
          say(word(JAMES_TEXT.kneels));
          legendFx('rune', f, { scale: 1, tint: LEGEND_TINT.white });
          here.show.cue({ sound: SOUND.FallHard, shake: 1 });
        }
        if ((event === 'caught' || event === 'taken') && leg) {
          say(word(event === 'caught' ? JAMES_TEXT.caught : JAMES_TEXT.taken));
          if (event === 'caught') note(leg.act);
          here.got = takenBefore(leg.id) + 1;
          if (was) { legendFx('star', was, { scale: 0.9, tint: LEGEND_TINT.white }); legendFx('burst', was, { scale: 0.6, tint: LEGEND_TINT.james }); }
          const last = leg.id === JAMES_LEG_ORDER[JAMES_LEG_ORDER.length - 1];
          if (last) {
            here.done = true;
            here.fadeAt = t0; here.fadeSpot = was;
            here.doneAt = t0 + JAMES_DONE_HOLD_S * 1000;
            here.zones.clear();
            say(word(JAMES_TEXT.done));
            here.show.win(t0, { main: `${JAMES_SHOW.name()}, ${JAMES_SHOW.epithet()}`, sub: JAMES_SHOW.won(), sound: SOUND.ArenaFanfareLevelUp });
          } else {
            const line = /** @type {Record<string, readonly string[]>} */ (JAMES_LINES)[leg.id];
            if (line) say(word(line));
            here.show.moment(t0, { kicker: JAMES_SHOW.recovered(), main: JAMES_SHOW.ofThree(here.got), flash: 'rgba(255,244,214,0.6)', shake: 1.4, sound: SOUND.GoldPieces });
          }
        } else if (event === 'escaped') {
          say(word(JAMES_TEXT.escaped));
          here.woke = false;
          here.show.moment(t0, { main: JAMES_SHOW.slipped(), sub: JAMES_SHOW.slippedSub(), color: '#a9b8cc' });
        }
        // The fling: while he runs, a lane down his road at me, drawn first, then the letters.
        if (here.st.phase === 'run' && at && f && t0 >= here.flingAt) {
          here.flingAt = t0 + JAMES_FLING_EVERY_S * 1000;
          if (Math.hypot(at[0] - f[0], at[2] - f[2]) <= JAMES_FLING_REACH_M && Math.abs(at[1] - f[1]) < 2.5) {
            here.zones.add({ ...jamesFling(f, at), color: [0.55, 0.78, 1] }, f[1]);
            here.callout = JAMES_SHOW.fling(); here.calloutUntil = t0 + 1200;
          }
        }
      }
      here.zones.frame(at);
      // James himself: his ghost-light breathing, faster when he runs.
      const f = jamesFeet(here.st);
      const run = here.st.phase === 'run' || here.st.phase === 'stand';
      if (here.james) {
        // Once the last letter is taken he has no place on the route; he stays where he knelt while he fades.
        const fading = here.fadeAt && here.fadeSpot && t0 - here.fadeAt < JAMES_FADE_MS ? here.fadeSpot : null;
        const spot = f?.at ?? fading;
        renderer?.moveBillboardBatch?.(here.james, [spot ? [spot[0], spot[1] + JAMES_FLAT.h / 2, spot[2]] : AWAY]);
        setBatchEliteGlow(here.james, f ? 0.55 + 0.35 * Math.sin(t0 / (run ? 140 : 420)) : 0, t0 / 1000);
        // The last letter taken, he fades: the see-through shimmer of a concealed figure, thinning to nothing.
        if (here.fadeAt) here.james.conceal = { mode: 1, alpha: Math.max(0, 0.85 * (1 - (t0 - here.fadeAt) / JAMES_FADE_MS)), t: t0 / 1000, phase: 0 };
      }
      if (here.halo) {
        const s = t0 / 1000 * HALO_SPIN * (run ? 2 : 1);
        renderer?.moveBillboardBatch?.(here.halo, Array.from({ length: HALO_N }, (_, k) => {
          if (!f) return AWAY;
          const a = s + (k * Math.PI * 2) / HALO_N;
          return [f.at[0] + Math.cos(a) * HALO_R, f.at[1] + 1.1 + Math.sin(s * 1.7 + k) * 0.25, f.at[2] + Math.sin(a) * HALO_R];
        }));
      }
      const letters = here.done ? [] : lettersAt(here.st.leg, clock() / 1000);
      if (here.letters) renderer?.moveBillboardBatch?.(here.letters, [letters[0] ?? AWAY, letters[1] ?? AWAY]);
      if (at && letterTouches(letters, at)) { if (t0 >= here.slowUntil) say(word(JAMES_TEXT.slowed)); here.slowUntil = t0 + LETTER_SLOW_S * 1000; }
      setSlow(t0 < here.slowUntil);
      // The bar: the letters he still carries, and what he is doing now.
      const left = here.done ? 0 : 3 - here.got;
      const st = here.st;
      /** @type {{ text: string, t?: number } | null} */
      let callout = null;
      if (here.callout && t0 < here.calloutUntil) callout = { text: here.callout, t: 1 - (here.calloutUntil - t0) / 1200 };
      else if (st.phase === 'wait') callout = { text: JAMES_SHOW.waiting() };
      else if (st.phase === 'run') callout = { text: JAMES_SHOW.running() };
      else if (st.phase === 'stand') callout = { text: JAMES_SHOW.storm(), t: Math.min(1, st.t / JAMES_STAND_S) };
      else if (st.phase === 'corner') callout = { text: leg?.id === 'stable' ? JAMES_SHOW.kneels() : JAMES_SHOW.cornered(), t: Math.max(0, 1 - st.t / JAMES_CORNER_S) };
      here.show.frame(t0, {
        frac: left / 3, callout: here.done ? null : callout, song: here.done ? null : legSong(st.leg),
        fallen: here.done, fallenText: JAMES_SHOW.won(),
      });
      if (here.done && here.doneAt && t0 >= here.doneAt) { here.doneAt = 0; leave(); }
    },
    /** For tests and the probe: James's state, his feet and the leg. */
    state: () => (town ? { ...town.st, feet: jamesFeet(town.st)?.at ?? null, done: town.done, opening: town.show.opening(now()), zones: town.zones.count } : null),
  };
  setLegendArena('james', (ask) => api.ask(ask));
  return api;
}
