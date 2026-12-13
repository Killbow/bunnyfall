// @ts-check
// ODILE'S STAGE, the host's half (Legend chapter 2, src/quests/files/LG02.js). The duel stage of the quest says
// `legend arena odile`, which takes the player out of wherever they stand and into the empty hall (world/odileStage/);
// asked again inside, the song starts over. The duel runs by the rules of odileStageLaw.js: the verses are played with
// the bard synth, the marks are judged on the press of the swing button (the arenas' press hook, legendStages.js), a
// swing's hit frame shoves the crowd (the swing hook), the crowd is drawn as billboards and a jostle pushes the player. The finished song notes the act `odile-song`
// (systems/questlines/qlActs.js), which party credit shares; then the doors carry the player out.
import { isOdileStage, odileStageHit } from '../../world/odileStage/odileStageLocation.js';
import { buildOdileHall, odileHallPictures, ODILE_HALL_ART } from '../../world/odileStage/odileStageModel.js';
import { legendStagePixel, standStageMesh, legendStageExitDoor } from '../../world/legendStage/legendStageLevel.js';
import { createBardSynth } from '../../trade/tavern/bardSynth.js';
import { music } from '../../audio/music.js';
import { queueBlowEffect, blowEffectOf } from '../../combat/blowEffects.js';
import { createOdilePlate } from '../../ui/legend/odilePlate.js';
import { noteAct } from '../questlines/qlActs.js';
import { setLegendArena, legendRoomKey } from './legendBus.js';
import { t } from '../../ui/textManager.js';
import { bindings } from '../../ui/input.js';
import { codeForAction } from '../../ui/inputActions.js';
import { buttonText } from '../../ui/controlsConfig.js';
import { createOdileDressing } from './odileShow.js';
import {
  ODILE_ARRIVE_YAW, ODILE_AMBIENT, ODILE_FOG, ODILE_EXIT_AT, ODILE_EXIT, ODILE_AT, ODILE_TEXT, ODILE_VERSE_TEXT, ODILE_DONE_HOLD_S,
  PEOPLE_ARCHIVE, ODILE_RECORD, JOSTLE_PUSH, personHeight, odileStart, odileStep, odileStrike, odileShove, odileVerseTune, onOdileStage,
} from './odileStageLaw.js';

const BUCKET = 'legend:odile';
const SONG_VOLUME = 0.55;
const AWAY = Object.freeze([0, -500, 0]);
const PRESS_ONCE_MS = 80;
/** The Swing Weapon button's name for the plate (RIGHT CLICK by default), or null for a pad code or none. */
const swingKeyName = () => { try { const c = codeForAction(bindings(), 'SwingWeapon'); return c && !/^Joystick/.test(c) ? buttonText(c, true) : null; } catch { return null; } };
const word = (/** @type {readonly string[]} */ [en, key]) => t(`legend.odile.${key.slice('legend.odile.'.length)}`, en);

/**
 * A Legend arena host (legendStages.js): `enter` asks the world for the made level named `stage: 'odile'`.
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc?: () => any,
 *   feet?: () => number[] | null, peers?: () => Array<number[] | null | undefined>, now?: () => number,
 *   note?: (act: string) => void, synth?: any, plate?: () => any, push?: (dir: number[]) => void,
 *   shake?: (k: number) => void, hidden?: () => boolean, dress?: () => any, keyName?: () => string | null }} deps
 */
export function createOdileStageHost({
  renderer, say, enter, leave, loc = () => null, feet = () => null, peers = () => [], now = () => performance.now(),
  note = (act) => { noteAct(act); }, synth = null, plate = () => createOdilePlate(), push = (dir) => { queueBlowEffect({ ...blowEffectOf('lunge'), push: JOSTLE_PUSH }, 0, dir, null); },
  shake = () => {}, hidden = () => false, dress = () => createOdileDressing({ shake, hidden }), keyName = swingKeyName,
}) {
  /** @type {any} */ let voice = synth;
  /** @type {any} */ let hud = null;
  /** @type {{ ctx: any, st: import('./odileStageLaw.js').OdileState, odile: any, crowd: any[], last: number, pressed: number, doneAt: number, saidJostle: number, jostles: number, shoves: number, dress: any } | null} */
  let hall = null;
  const sing = (/** @type {number} */ verse) => {
    try {
      voice ??= createBardSynth();
      if (voice.play(odileVerseTune(verse), SONG_VOLUME, 0, () => { try { music.setMuted(false, 'odile'); } catch { } })) music.setMuted(true, 'odile');
    } catch (e) { console.warn('[odile] the song would not play', /** @type {any} */ (e)?.message ?? e); }
  };
  const hush = () => { try { voice?.stop(); music.setMuted(false, 'odile'); } catch { } };

  /** @type {import('./legendStages.js').LegendStageHost} */
  const api = {
    name: 'odile',
    isHere: isOdileStage,
    hit: (r, blocks) => odileStageHit(r, blocks),
    arriveYaw: ODILE_ARRIVE_YAW,
    // The stage light changes with the verses and pulses on the beat (odileShow.js); the lamplight outside a duel.
    look: Object.freeze({ get ambient() { return hall?.dress?.ambient ?? ODILE_AMBIENT; }, get lamp() { return hall?.dress?.lamp ?? null; }, fog: ODILE_FOG, night: false, sky: false, gazing: false }),
    /** The duel stage began: start the song over here (the probe can name a verse, `verse4`), or take the player into the hall for it. */
    ask(ask) {
      if (hall && isOdileStage(loc())) {
        hush(); hall.st = odileStart(); hall.doneAt = 0; hall.dress?.reset(hall.crowd);
        const from = /^verse([1-5])$/.exec(String(/** @type {any} */ (ask)?.part ?? ''));
        if (from) hall.st.verse = Number(from[1]) - 1;
        say(word(ODILE_TEXT.begin));
        return true;
      }
      const key = legendRoomKey() ?? 'solo';
      enter({ stage: 'odile', key, ...legendStagePixel(key) });
      return true;
    },
    /** Stand the hall, its doors, Odile and the crowd into a built context, before the start marker is read. */
    stand(ctx, where) {
      if (!ctx || !isOdileStage(where)) return;
      standStageMesh(ctx, renderer, { art: ODILE_HALL_ART, pictures: odileHallPictures(), model: buildOdileHall(), bucket: BUCKET, label: 'odile' });
      // The furniture's and the made block's own doors would each be a way out: the hall's doors are the only one.
      if (Array.isArray(ctx.exitDoors)) ctx.exitDoors.length = 0;
      ctx.exitDoors?.push(legendStageExitDoor(ODILE_EXIT_AT, ODILE_EXIT, { x: 0, y: 0, z: -1 }));
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(ODILE_TEXT.wayOut) } : null));
      const here = { ctx, st: odileStart(), odile: null, crowd: /** @type {any[]} */ ([]), last: now(), pressed: -Infinity, doneAt: 0, saidJostle: 0, jostles: 0, shoves: 0, dress: dress() };
      hall = here;
      here.dress?.open(now());
      const flat = (/** @type {number} */ rec) => Promise.resolve(ctx.standProfFlats?.(PEOPLE_ARCHIVE, rec, 1, [AWAY], { dynamic: true }));
      void flat(ODILE_RECORD).then((b) => { if (hall === here) here.odile = b ?? null; }, () => {});
      here.st.crowd.forEach((c, i) => { void flat(c.rec).then((b) => { if (hall === here) here.crowd[i] = b ?? null; }, () => {}); });
      say(word(ODILE_TEXT.enter));
      say(word(ODILE_TEXT.begin));
      ctx.addTeardown?.(() => {
        if (hall !== here) return;
        hush();
        hud?.hide();
        here.dress?.close();
        hall = null;
      });
    },
    /** Every frame in the hall: the song's clock, the crowd, a jostle, the billboards and the plate. */
    frame(where, at) {
      if (!hall || !isOdileStage(where)) return;
      const t0 = now(), dt = Math.min(0.25, Math.max(0, (t0 - hall.last) / 1000));
      hall.last = t0;
      const others = (peers() ?? []).filter((p) => Array.isArray(p)).map((p) => /** @type {number[]} */ (p));
      const st = hall.st, dressing = hall.dress;
      // The title card first: the song waits for the opening to end.
      const opening = !!dressing?.opening(t0);
      if (st.phase !== 'done') {
        for (const ev of odileStep(st, t0, dt, { me: opening && st.phase === 'idle' ? null : at, others })) {
          dressing?.event(ev, t0, at);
          if (ev.kind === 'verse') { sing(ev.verse ?? 0); dressing?.verse(st, t0); say(word(ODILE_VERSE_TEXT[ev.verse ?? 0])); }
          else if (ev.kind === 'won') say(word(ODILE_TEXT.won));
          else if (ev.kind === 'lost') say(word(ODILE_TEXT.lost));
          else if (ev.kind === 'restart') say(word(ODILE_TEXT.restart));
          else if (ev.kind === 'jostle' && at && ev.from) {
            push([at[0] - ev.from[0], at[2] - ev.from[2]]); hall.jostles++;
            if (t0 - hall.saidJostle > 8000) { hall.saidJostle = t0; say(word(ODILE_TEXT.jostle)); }
          } else if (ev.kind === 'finished') {
            say(word(ODILE_TEXT.finished));
            try { voice?.applause?.(0.9); } catch { }
            note('odile-song');
            hall.doneAt = t0 + ODILE_DONE_HOLD_S * 1000;
          }
        }
      }
      if (hall.odile) renderer?.moveBillboardBatch?.(hall.odile, [[ODILE_AT[0], ODILE_AT[1] + personHeight(ODILE_RECORD) / 2, ODILE_AT[2]]]);
      st.crowd.forEach((c, i) => { const b = hall?.crowd[i]; if (b) renderer?.moveBillboardBatch?.(b, [[c.at[0], c.at[1] + personHeight(c.rec) / 2, c.at[2]]]); });
      hud ??= plate();
      hud?.set(st, t0, { key: keyName(), onStage: onOdileStage(at) });
      dressing?.frame(st, t0, { odile: hall.odile, crowd: hall.crowd, me: at });
      if (hall.doneAt && t0 >= hall.doneAt) { hall.doneAt = 0; leave(); }
    },
    /** The swing button pressed in the hall: the beat is judged on the press itself. A swing's hit frame lands a few
     * tenths of a second after the press (later for a heavy weapon), so judging the hit frame put every strike made
     * on the beat outside the window, and a press with the weapon sheathed or without the drag the classic swing
     * needs never swung at all. */
    press() {
      if (!hall || !isOdileStage(loc())) return;
      const t0 = now();
      // One press can reach here twice (a pad's swing is both a bound code and the pad's own button).
      if (t0 - hall.pressed < PRESS_ONCE_MS) return;
      hall.pressed = t0;
      const me = feet();
      // Judged before the dressing is asked: an optional call would skip its own arguments when there is no dressing.
      const grade = odileStrike(hall.st, t0, onOdileStage(me));
      hall.dress?.strike(grade, me);
    },
    /** A swing's hit frame in the hall: a shove for whoever stands in its way. */
    swing(eye, fwd) {
      if (!hall || !isOdileStage(loc())) return;
      const t0 = now();
      const shoved = odileShove(hall.st, eye, fwd, t0);
      hall.shoves += shoved;
      if (shoved) hall.dress?.shoved(hall.st, t0);
    },
    /** For tests and the probe: the duel's phase, verse, score and the crowd's feet. */
    state: () => (hall ? {
      phase: hall.st.phase, verse: hall.st.verse, won: hall.st.won, lost: hall.st.lost, hits: hall.st.hits, rounds: hall.st.rounds,
      t0: hall.st.t0, marks: hall.st.marks.map((m) => ({ at: m.at, got: m.got })), judged: hall.st.judged, onStage: onOdileStage(feet()), now: now(), jostles: hall.jostles, shoves: hall.shoves,
      stunned: hall.st.crowd.filter((c) => c.stunUntil > now()).length,
      crowd: hall.st.crowd.map((c) => [Math.round(c.at[0] * 10) / 10, Math.round(c.at[1] * 10) / 10, Math.round(c.at[2] * 10) / 10]),
    } : null),
  };
  setLegendArena('odile', (ask) => api.ask(ask ?? {}));
  return api;
}
