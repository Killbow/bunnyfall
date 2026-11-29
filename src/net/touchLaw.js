// @ts-check
import { EMOTES, emoteText } from './chatCommands.js';

export const TOUCH_VERBS = Object.freeze(['hug', 'embrace', 'pat', 'headpat', 'kiss', 'handkiss', 'cuddle', 'comfort', 'highfive', 'handshake', 'fistbump', 'poke', 'tickle', 'nuzzle', 'hold', 'bump']);
export const isTouch = (verb) => TOUCH_VERBS.includes(verb);

export const TOUCH_FX = Object.freeze({
  hug: ['\u{1F917}', '❤️'], embrace: ['❤️', '✨'], pat: ['\u{1F44B}', '✨'], headpat: ['✨', '\u{1F44B}'],
  kiss: ['\u{1F48B}', '❤️'], handkiss: ['\u{1F48B}', '✨'], cuddle: ['\u{1F495}', '\u{1F4A4}'], comfort: ['\u{1F49B}', '✨'],
  highfive: ['\u{1F64C}', '✨'], handshake: ['\u{1F91D}', '✨'], fistbump: ['\u{1F44A}', '\u{1F4A5}'], poke: ['\u{1F449}', '❗'],
  tickle: ['\u{1F602}', '\u{1F606}'], nuzzle: ['\u{1F495}', '\u{1F43E}'], hold: ['\u{1F49E}', '✨'], bump: ['\u{1F4A2}', '✨'],
  toast: ['\u{1F37B}', '✨'], wink: ['\u{1F609}', '✨'], wave: ['\u{1F44B}'], bow: ['\u{1F647}'], cheer: ['\u{1F389}', '✨'], dance: ['\u{1F3B6}', '\u{1F483}'],
  smile: ['\u{1F60A}'], laugh: ['\u{1F602}'], cry: ['\u{1F622}'], clap: ['\u{1F44F}'], thank: ['\u{1F64F}'], pray: ['\u{1F64F}', '✨'], salute: ['\u{1FAE1}'],
});

export const WHEEL_VERBS = Object.freeze(['hug', 'pat', 'kiss', 'highfive', 'handshake', 'comfort', 'wave', 'bow']);

export const touchLine = (verb, name) => emoteText(verb, name);

/** @param {string} text */
export function fxOfLine(text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  for (const [verb, [solo, aimed]] of Object.entries(EMOTES)) {
    if (s === solo) return { verb, target: '' };
    const at = aimed.indexOf('{t}');
    const pre = aimed.slice(0, at), post = aimed.slice(at + 3);
    if (s.length > pre.length + post.length && s.startsWith(pre) && s.endsWith(post)) return { verb, target: s.slice(pre.length, s.length - post.length) };
  }
  return null;
}
