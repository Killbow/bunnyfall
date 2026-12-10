// @ts-check
// BUNNYFALL RP-TALK: the law of talk, shared by the client and the relay (wire.js reads it), so it imports only the
// content switch. A local line may carry the speaker's voice (`vo`) and a Daggerfall language (`lg`); a pose may carry
// `ty: 1` while its player types a nearby line. Card: tools/codex/cards/rp-talk.md.
import { contentOn } from '../../mods/contentOff.js';

export const talkOn = () => contentOn('rpTalk');
export const isTalkGroup = (/** @type {unknown} */ ch) => ch === 'party' || ch === 'guild';
export const GROUP_TALK_RELAY_MIN = 295;
export const relaySupportsGroupTalk = (/** @type {string|null} */ v) => Number(/^world(\d+)$/.exec(v ?? '')?.[1]) >= GROUP_TALK_RELAY_MIN;
export const TALK_TYPING_MS = 6000;

// Daggerfall's nine language skills (characters/skills.js SKILLS: Orcish 4 ... Impish 12), each with the syllables its
// gibberish is made of. The wire's `lg` is the index plus 1.
export const TALK_LANGS = Object.freeze([
  { id: 'orcish', skill: 4, alias: ['orc'], sy: ['gor', 'ug', 'mak', 'ash', 'dur', 'gra', 'nak', 'ok', 'bur', 'zug', 'rog', 'uk', 'mog', 'thak'] },
  { id: 'harpy', skill: 5, alias: [], sy: ['kri', 'ss', 'ee', 'kak', 'shree', 'ik', 'ra', 'tchi', 'vee', 'sk', 'ai', 'yik'] },
  { id: 'giantish', skill: 6, alias: ['giant'], sy: ['hrum', 'bor', 'ung', 'dho', 'grom', 'ulm', 'tor', 'bhu', 'om', 'rak', 'gund', 'oo'] },
  { id: 'dragonish', skill: 7, alias: ['dragon'], sy: ['dov', 'ah', 'kiin', 'zul', 'fus', 'ro', 'dah', 'krii', 'lun', 'yol', 'tor', 'shul', 'vah', 'nah'] },
  { id: 'nymph', skill: 8, alias: [], sy: ['lia', 'sel', 'ira', 'wen', 'ae', 'lune', 'ili', 'sha', 'mio', 'rel', 'eth', 'yla'] },
  { id: 'daedric', skill: 9, alias: ['daedra'], sy: ['xar', 'vol', 'oth', 'zeth', 'kyn', 'mor', 'dae', 'thrax', 'vel', 'uun', 'azh', 'qor'] },
  { id: 'spriggan', skill: 10, alias: [], sy: ['rill', 'fen', 'bri', 'moss', 'tal', 'wyn', 'lee', 'thorn', 'ivo', 'sap', 'ol', 'eb'] },
  { id: 'centaurian', skill: 11, alias: ['centaur'], sy: ['hro', 'ven', 'tal', 'sar', 'hen', 'dro', 'mar', 'kev', 'an', 'uth', 'rha', 'gal'] },
  { id: 'impish', skill: 12, alias: ['imp'], sy: ['zik', 'pip', 'nib', 'tek', 'ix', 'zap', 'kip', 'gib', 'snik', 'ip', 'fiz', 'ek'] },
].map((l) => Object.freeze({ ...l, alias: Object.freeze(l.alias), sy: Object.freeze(l.sy) })));

// A speaker needs this much of the skill to speak the language at all.
export const TALK_SPEAK_MIN = 10;
// One practice tick per language per this long, and only with a listener in earshot.
export const TALK_PRACTICE_MS = 60_000;

/** @param {unknown} name @returns {number} the wire's `lg` (1..9), or 0 for none */
export function langCodeOf(name) {
  const n = String(name ?? '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!n) return 0;
  const i = TALK_LANGS.findIndex((l) => l.id === n || l.alias.includes(n));
  return i + 1;
}
/** @param {number} lg */
export const langOf = (lg) => (Number.isInteger(lg) && lg >= 1 && lg <= TALK_LANGS.length ? TALK_LANGS[lg - 1] : null);
/** The fraction of a language's words a listener with this skill understands. @param {number} skill */
export const understoodOf = (skill) => Math.max(0, Math.min(1, (Number(skill) || 0) / 100));

// The voice: a timbre, a pitch (0 low .. 15 high) and a speed (0 slow .. 15 fast), one integer on the wire.
export const TALK_TIMBRES = Object.freeze(['soft', 'reedy', 'bright', 'gruff', 'hollow', 'chirpy', 'breathy', 'plucky']);
export const VOICE_STEPS = 16;
export const VOICE_CODES = TALK_TIMBRES.length * VOICE_STEPS * VOICE_STEPS;
/** @typedef {{ timbre: number, pitch: number, speed: number }} TalkVoice */
const step = (v, d) => (Number.isInteger(v) && v >= 0 && v < VOICE_STEPS ? v : d);
/** @param {Partial<TalkVoice>} v */
export function voiceCode(v) {
  const timbre = Number.isInteger(v?.timbre) && v.timbre >= 0 && v.timbre < TALK_TIMBRES.length ? v.timbre : 0;
  return timbre * VOICE_STEPS * VOICE_STEPS + step(v?.pitch, 7) * VOICE_STEPS + step(v?.speed, 7);
}
export const validVoiceCode = (/** @type {unknown} */ c) => Number.isInteger(c) && /** @type {number} */ (c) >= 0 && /** @type {number} */ (c) < VOICE_CODES;
/** @param {number} c @returns {TalkVoice} */
export function voiceOf(c) {
  const n = validVoiceCode(c) ? c : 0;
  return { timbre: Math.floor(n / (VOICE_STEPS * VOICE_STEPS)), pitch: Math.floor(n / VOICE_STEPS) % VOICE_STEPS, speed: n % VOICE_STEPS };
}
// A character who never picked a voice still sounds like someone: by race and gender (an older client sends none).
const RACE_VOICE = Object.freeze({
  Breton: [0, 0], Redguard: [3, -1], Nord: [3, -2], DarkElf: [1, 0], HighElf: [4, 1], WoodElf: [5, 1], Khajiit: [7, 1], Argonian: [6, -1],
});
/** @param {{ race?: string, gender?: string }|null|undefined} look */
export function defaultVoiceFor(look) {
  const [timbre, lift] = RACE_VOICE[String(look?.race ?? '')] ?? [0, 0];
  const pitch = Math.max(0, Math.min(VOICE_STEPS - 1, (look?.gender === 'female' ? 10 : 5) + lift));
  return voiceCode({ timbre, pitch, speed: 7 });
}

// The wire. Each answers only the fields it admits, and nothing while the switch is off.
/** A chat line's talk fields (client in, relay out, client in again). @param {any} m */
export function talkChatOf(m, ch = m?.ch ?? null) {
  if (!talkOn() || !m || typeof m !== 'object') return {};
  if (ch !== null && !isTalkGroup(ch)) return {};
  return { ...(validVoiceCode(m.vo) ? { vo: m.vo } : {}), ...(ch === null && langOf(m.lg) ? { lg: m.lg } : {}) };
}
/** A pose's typing mark. @param {any} p */
export const talkPoseOf = (p) => (talkOn() && p?.ty === 1 ? { ty: 1 } : {});
/** @param {any} a @param {any} b */
export const talkPoseChanged = (a, b) => (a?.ty | 0) !== (b?.ty | 0);

// FNV-1a, so a word scrambles the same way for everyone and every time.
/** @param {string} s */
export function talkHash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const LETTERS = /\p{L}[\p{L}\p{M}'’-]*/gu;
// An *action* and an ((aside)) are never in the language.
const KEPT = /(\*[^*]*\*|\(\([\s\S]*?\)\))/;

/** @param {string} word @param {{ id: string, sy: readonly string[] }} lang @param {number} h */
function gibberish(word, lang, h) {
  const n = Math.max(1, Math.round(word.length / 3));
  let x = h || 1, out = '';
  for (let i = 0; i < n; i++) {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    out += lang.sy[x % lang.sy.length];
  }
  if (word === word.toUpperCase() && word.length > 1) return out.toUpperCase();
  return word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase() ? out[0].toUpperCase() + out.slice(1) : out;
}

/** The line as a listener hears it: each word kept when its hash falls under what they understand, else gibberish.
 *  @param {string} text @param {number} lg @param {number} understood 0..1 */
export function scrambleLine(text, lg, understood) {
  const lang = langOf(lg);
  const s = String(text ?? '');
  if (!lang || understood >= 1) return s;
  return s.split(KEPT).map((part, i) => (i % 2 === 1 ? part : part.replace(LETTERS, (w) => {
    const h = talkHash(`${lang.id}:${w.toLowerCase()}`);
    return (h % 1000) / 1000 < understood ? w : gibberish(w, lang, h);
  }))).join('');
}
