// @ts-check
// BUNNYFALL: reading the night sky through Corvin's chart (Legend chapter 3, src/quests/files/LG03.js). The quest's
// stage says `legend watch sky` (legendWatchActions.js), which arms the watch. Then, outdoors at night, a view held
// raised between SKY_LOW and SKY_HIGH for SKY_READ_S in all notes the act 'stars-read'. A view lifted past SKY_STARE for
// SKY_STARE_S feels watched and loses the reading. The exterior's sky frame (scenes/frame/skyFrame.js) calls
// legendSkyWatch every frame.
import { noteAct } from '../questlines/qlActs.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { t } from '../../ui/textManager.js';

// Unplaytested.
export const SKY_LOW = (12 * Math.PI) / 180;
export const SKY_HIGH = (50 * Math.PI) / 180;
export const SKY_STARE = (60 * Math.PI) / 180;
export const SKY_READ_S = 8;
export const SKY_STARE_S = 1.5;

export const SKY_TEXT = Object.freeze({
  begin: () => t('legend.sky.begin', 'You hold the chart up against the stars and look along it, not past it.'),
  half: () => t('legend.sky.half', 'The red stars on the chart line up with marks in the sky.'),
  done: () => t('legend.sky.done', 'You mark where the red stars came down. The chart points to the Engine Falls.'),
  watched: () => t('legend.sky.watched', 'You look straight up, and feel the weight of being watched. You look back down at the chart.'),
  day: () => t('legend.sky.day', 'The red stars show only at night.'),
});

/** @type {{ armed: boolean, read: number, stare: number, began: boolean, half: boolean, daySaid: boolean }} */
const W = { armed: false, read: 0, stare: 0, began: false, half: false, daySaid: false };
/** @type {(text: string) => void} */
let _say = (text) => { setMidScreenText(text, 4); };
/** @type {(act: string) => void} */
let _note = (act) => { noteAct(act); };

/** Arms the watch (a quest line), fresh. */
export function armSkyWatch() { Object.assign(W, { armed: true, read: 0, stare: 0, began: false, half: false, daySaid: false }); }
/** For tests: where the lines and the act go. */
export function setSkyWatchSinks(/** @type {{ say?: (text: string) => void, note?: (act: string) => void }} */ o) {
  if (o.say) _say = o.say;
  if (o.note) _note = o.note;
}
export const skyWatchState = () => ({ ...W });

/** @param {{ dt: number, night: boolean, pitch: number, outside: boolean }} s */
export function legendSkyWatch({ dt, night, pitch, outside }) {
  if (!W.armed || !outside || !(dt > 0)) return;
  if (!night) {
    if (!W.daySaid && pitch > SKY_LOW) { W.daySaid = true; _say(SKY_TEXT.day()); }
    return;
  }
  if (pitch > SKY_STARE) {
    W.stare += dt;
    if (W.stare >= SKY_STARE_S) { W.stare = 0; W.read = 0; W.half = false; W.began = false; _say(SKY_TEXT.watched()); }
    return;
  }
  W.stare = 0;
  if (pitch < SKY_LOW || pitch > SKY_HIGH) return;
  if (!W.began) { W.began = true; _say(SKY_TEXT.begin()); }
  W.read += dt;
  if (!W.half && W.read >= SKY_READ_S / 2) { W.half = true; _say(SKY_TEXT.half()); }
  if (W.read >= SKY_READ_S) { W.armed = false; _say(SKY_TEXT.done()); _note('stars-read'); }
}
