// @ts-check
// BUNNYFALL RP-TALK: the babble's score, pure. A bubble types out at the voice's speed and every few letters sound a
// short blip at the voice's pitch (audio/talkBlips.js plays it); the same times type the bubble, so they keep together.
import { voiceOf } from './talkLaw.js';

export const TALK_CPS_MIN = 14;
export const TALK_CPS_STEP = 2.4;
// However long the line, it is typed out within this.
export const TALK_TYPE_MAX_MS = 3500;
export const TALK_BLIP_GAP_MS = 55;
export const TALK_BASE_HZ = 130;

const PAUSE = Object.freeze({ '.': 5, '!': 5, '?': 5, '…': 6, ',': 2.5, ';': 3, ':': 3, '-': 1.5, '—': 3 });
const VOWEL = Object.freeze({ a: 0, e: 1, i: 2, o: 3, u: 4, y: 2 });

/** @param {number} speed */
export const cpsOf = (speed) => TALK_CPS_MIN + TALK_CPS_STEP * Math.max(0, Math.min(15, speed | 0));
/** @param {number} pitch */
export const pitchHz = (pitch) => TALK_BASE_HZ * 2 ** ((pitch | 0) / 7);

/** @typedef {{ t: number, f: number, d: number, v: number, loud: number }} TalkBlip */
/** @typedef {{ ms: number, at: number[], blips: TalkBlip[], timbre: number }} TalkScore */

/** When each character of `text` shows, and the blips under them. @param {string} text @param {number} code
 *  @param {{ silent?: boolean }} [o] @returns {TalkScore} */
export function babbleScore(text, code, { silent = false } = {}) {
  const chars = [...String(text ?? '')];
  const voice = voiceOf(code);
  let weight = 0;
  for (const ch of chars) weight += 1 + (PAUSE[ch] ?? 0);
  const per = Math.min(1000 / cpsOf(voice.speed), weight ? TALK_TYPE_MAX_MS / weight : Infinity);
  const base = pitchHz(voice.pitch);
  const asks = /\?\s*$/.test(chars.join(''));
  const loud = /!\s*$/.test(chars.join('')) ? 1.25 : 1;
  /** @type {number[]} */ const at = [];
  /** @type {TalkBlip[]} */ const blips = [];
  let t = 0, last = -Infinity, vowel = 0;
  chars.forEach((ch, i) => {
    at.push(t);
    const low = ch.toLowerCase();
    const letter = /\p{L}/u.test(ch);
    if (letter) vowel = VOWEL[low] ?? (low.codePointAt(0) % 5);
    if (!silent && letter && t - last >= TALK_BLIP_GAP_MS) {
      const code1 = low.codePointAt(0) ?? 0;
      const tail = asks && i >= chars.length - 5 ? 3 : 0;
      const semis = ((code1 * 7) % 6) - 2 + tail;
      blips.push({ t: Math.round(t), f: Math.round(base * 2 ** (semis / 12)), d: Math.round(Math.min(80, Math.max(35, per * 1.6))), v: vowel, loud });
      last = t;
    }
    t += per * (1 + (PAUSE[ch] ?? 0));
  });
  return { ms: Math.round(t), at, blips, timbre: voice.timbre };
}

/** How many characters show `ms` into the score. @param {TalkScore} score @param {number} ms */
export function typedAt(score, ms) {
  const at = score.at;
  if (!(ms >= 0)) return 0;
  if (ms >= score.ms) return at.length;
  let n = 0;
  while (n < at.length && at[n] <= ms) n++;
  return n;
}
