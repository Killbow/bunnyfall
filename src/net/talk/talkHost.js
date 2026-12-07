// @ts-check
// BUNNYFALL RP-TALK: talk on the client. Started once the chat is (net/onlineSessionWorld.js chatStart), it
//  - hears each Local line: a language scrambled by the listener's own skill and named, a bubble over the speaker's
//    head that types out while their voice babbles (heard),
//  - answers its own chat commands (/orcish ..., /say [orcish] ..., /speak, /voice) before the rest (onSend),
//  - puts the voice and the language on every Local line it sends (online.talkOut, read by OnlineSession.sendChat),
//  - marks the pose while its player types a nearby line (poseField), and keeps the chat box's language button.
// Off with CONTENT.rpTalk. Card: tools/codex/cards/rp-talk.md.
import { t } from '../../ui/textManager.js';
import { getPref } from '../../ui/uiPrefs.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { skillValue, tallySkill, SKILL_NAMES } from '../../characters/skills.js';
import { TALK_LANGS, TALK_SPEAK_MIN, TALK_PRACTICE_MS, TALK_TYPING_MS, isTalkGroup, talkOn, langOf, langCodeOf, understoodOf, scrambleLine, defaultVoiceFor, validVoiceCode } from './talkLaw.js';
import { createGroupTyping } from './groupTyping.js';
import { babbleScore } from './talkBabble.js';
import { savedVoice, savedLang, keepVoice, keepLang } from './talkBook.js';
import { playBabble } from '../../audio/talkBlips.js';
import { createTalkBubbles } from '../../ui/talk/talkBubbles.js';
import { createTalkChip } from '../../ui/talk/talkChip.js';
import { showVoicePicker } from '../../ui/talk/voicePicker.js';
import { bubbleSaid } from '../../ui/nameLayer.js';
import { isOocText, isRpText, sayRangeOf, inEarshot, CHAT_SAY_RANGE } from '../chat.js';

// A draft left alone this long stops showing the dots.
export { TALK_TYPING_MS } from './talkLaw.js';
// The commands that explicitly send to Local.
const SAY_VOL = Object.freeze({ say: null, s: null, l: null, local: null, y: 'shout', yell: 'shout', shout: 'shout', low: 'low', mutter: 'low' });
const BRACKET = /^\[([A-Za-z]+)\]\s*([\s\S]*)$/;

export const talkLangName = (/** @type {number} */ lg) => { const l = langOf(lg); return l ? String(SKILL_NAMES[l.skill] ?? l.id) : ''; };
/** True when a draft is addressed to Local. @param {string} draft @param {string|null} tab */
export function nearbyDraft(draft, tab) {
  const s = draft.trim();
  if (!s) return false;
  if (!s.startsWith('/') || s.startsWith('//')) return tab === 'local';
  const name = /^\/([A-Za-z]+)(?=\s|$)/.exec(s)?.[1].toLowerCase() ?? '';
  return Object.hasOwn(SAY_VOL, name) || name === 'ooc' || langCodeOf(name) > 0
    || (tab === 'local' && (name === 'me' || name === 'rp'));
}

/** @param {{ shared: any, peersNear: () => any[]|null, feet: () => number[]|null, socialLink?: () => any, now?: () => number }} o */
export function startTalk({ shared, peersNear, feet, socialLink = () => null, now = () => Date.now() }) {
  if (!talkOn()) return null;
  let pending = 0;
  let lastDraft = '', draftAt = -Infinity;
  /** @type {Map<number, number>} */
  const practisedAt = new Map();

  const peerOf = (/** @type {string} */ id) => shared.online?.peers?.get?.(id) ?? null;
  const myVoice = () => savedVoice() ?? defaultVoiceFor(shared.online?.look);
  const volume = () => { const v = Number(getPref('talkVoiceVolume')); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0; };
  const skillOf = (/** @type {number} */ lg) => { const l = langOf(lg); return l ? skillValue(playerEntity, l.skill) | 0 : 0; };
  const note = (/** @type {string} */ tab, /** @type {string} */ text) => shared.chatLog?.push(tab, { text, system: true });
  const othersNear = () => {
    const here = feet();
    return (peersNear() ?? []).some((p) => inEarshot(here, p.feet, CHAT_SAY_RANGE));
  };
  const langRows = () => TALK_LANGS.map((l, i) => ({ lg: i + 1, name: talkLangName(i + 1), skill: skillOf(i + 1), ok: skillOf(i + 1) >= TALK_SPEAK_MIN }));

  const groupTyping = createGroupTyping({ shared, link: socialLink, now });
  const bubbles = createTalkBubbles({
    now,
    typingOf: (id) => peerOf(id)?.pose?.ty === 1 || groupTyping.typingOf(id),
    shown: () => getPref('talkBubbles') !== false,
    dotsShown: () => getPref('talkDots') !== false,
  });
  shared.nameLayer?.setTalk?.(bubbles);

  const playScore = (/** @type {any} */ score, /** @type {number} */ gain) => playBabble(score, { gain });
  const openVoice = () => showVoicePicker({
    code: myVoice(),
    fallback: defaultVoiceFor(shared.online?.look),
    play: (code, text) => { const score = babbleScore(text, code); playScore(score, volume() || 0.6); return score.ms; },
    save: (code) => keepVoice(code),
  });
  const pickLang = (/** @type {number} */ lg) => {
    keepLang(lg);
    note('local', lg ? t('talk.speak.set', 'You now speak {lang} on Local. /speak common goes back.', { lang: talkLangName(lg) }) : t('talk.speak.common', 'You now speak Common on Local.'));
  };
  const chip = createTalkChip({
    langs: langRows,
    current: () => savedLang(),
    pick: (lg) => { if (!lg || skillOf(lg) >= TALK_SPEAK_MIN) pickLang(lg); },
    voice: openVoice,
    shown: () => shared.chatLog?.active === 'local',
  });

  const tooLittle = (/** @type {number} */ lg) => t('talk.speak.tooLittle', 'You do not know enough {lang} to speak it: your skill is {skill}, and speaking needs {min}.',
    { lang: talkLangName(lg), skill: skillOf(lg), min: TALK_SPEAK_MIN });
  /** @param {string} from @param {number} lg @param {string} words @param {string|null} vol @param {(tab: string, text: string, from: string, o: any) => any} chatSend @param {any} opts */
  const speak = (from, lg, words, vol, chatSend, opts) => {
    if (skillOf(lg) < TALK_SPEAK_MIN) { note(from, tooLittle(lg)); return false; }
    if (!String(words ?? '').trim()) { note(from, t('talk.speak.empty', 'Say something after the language.')); return false; }
    pending = lg;
    try { return chatSend('local', words, from, { ...opts, ...(vol ? { vol } : {}) }); } finally { pending = 0; }
  };
  const speakLines = (/** @type {string} */ tab) => {
    const lg = savedLang();
    note(tab, lg ? t('talk.speak.now', 'You speak {lang} on Local. /speak <language> changes it; /speak common goes back.', { lang: talkLangName(lg) })
      : t('talk.speak.nowCommon', 'You speak Common on Local. /speak <language> changes it.'));
    note(tab, t('talk.speak.list', 'Your languages (speaking needs {min}): {list}', { min: TALK_SPEAK_MIN, list: langRows().map((r) => `${r.name} ${r.skill}`).join(' · ') }));
  };

  const talk = {
    bubbles,
    groupTyping,
    groupOut: (me, ch) => isTalkGroup(ch) ? { vo: myVoice() } : {},
    /** @param {any} line */
    groupHeard(line) {
      if (line.system || line.me || !validVoiceCode(line.vo) || isOocText(line.text) || isRpText(line.text)) return;
      const text = bubbleSaid(line.text);
      if (text && getPref(line.mine ? 'talkHearMine' : 'talkHearOthers') !== false) playScore(babbleScore(text, line.vo), volume());
    },
    /** A Local line, as this listener hears it (the chat log keeps what this answers). @param {any} line */
    heard(line) {
      if (!line || line.system || typeof line.text !== 'string') return line;
      const lg = langOf(line.lg) ? line.lg : 0;
      const raw = line.text;
      const said = lg && !line.mine ? scrambleLine(raw, lg, understoodOf(skillOf(lg))) : raw;
      const out = lg ? { ...line, text: said, name: t('talk.inLang', '{name}, in {lang}', { name: line.name, lang: talkLangName(lg) }) } : line;
      if (isOocText(raw) || (!line.mine && line.sub && shared.chatLog?.hears && !shared.chatLog.hears(line.sub))) return out;
      const action = line.me === true || isRpText(raw);
      const text = bubbleSaid(action ? said.replace(/^\s*\*|\*\s*$/g, '') : said);
      if (!text) return out;
      const vo = line.mine ? myVoice() : validVoiceCode(line.vo) ? line.vo : defaultVoiceFor(peerOf(line.id)?.look);
      const score = action ? null : babbleScore(text, vo);
      if (score && (line.mine ? getPref('talkHearMine') !== false : getPref('talkHearOthers') !== false)) {
        const who = line.mine ? null : (peersNear() ?? []).find((p) => p?.id === line.id);
        const here = feet(), range = sayRangeOf(line);
        const d = who && here ? Math.hypot(who.feet[0] - here[0], who.feet[2] - here[2]) : 0;
        const gain = volume() * Math.max(0, 1 - d / (range * 1.15)) * (line.vol === 'shout' ? 1.2 : line.vol === 'low' ? 0.7 : 1);
        playScore(score, gain);
      }
      if (!line.mine) bubbles.say(line.id, { text, score, action, lang: lg ? talkLangName(lg) : null, at: now() });
      return out;
    },
    /** Its own commands; undefined lets the rest of the chat have the line.
     *  @param {string} tabId @param {string} text @param {(tab: string, text: string, from: string, o: any) => any} chatSend @param {any} [opts] */
    onSend(tabId, text, chatSend, opts = {}) {
      const s = String(text ?? '').trim();
      const m = /^\/([A-Za-z]+)(?:\s+([\s\S]*))?$/.exec(s);
      if (m) {
        const name = m[1].toLowerCase(), rest = (m[2] ?? '').trim();
        if (name === 'voice') { if (!openVoice()) note(tabId, t('talk.voice.busy', 'The voice picker is already open.')); return 'read'; }
        if (name === 'speak' || name === 'languages') {
          if (!rest || name === 'languages') { speakLines(tabId); return 'read'; }
          const lg = langCodeOf(rest);
          if (!lg && !/^common$/i.test(rest)) { note(tabId, t('talk.speak.unknown', 'There is no language called "{name}". /speak lists yours.', { name: rest.slice(0, 16) })); return false; }
          if (lg && skillOf(lg) < TALK_SPEAK_MIN) { note(tabId, tooLittle(lg)); return false; }
          pickLang(lg);
          return 'read';
        }
        const lg = langCodeOf(name);
        if (lg) return speak(tabId, lg, rest, null, chatSend, opts);
        if (!Object.hasOwn(SAY_VOL, name)) return undefined;
        const b = BRACKET.exec(rest);
        const named = b ? langCodeOf(b[1]) : 0;
        if (named) return speak(tabId, named, b[2], SAY_VOL[name], chatSend, opts);
        const sticky = savedLang();
        return sticky && rest && !isOocText(rest) && !isRpText(rest) ? speak(tabId, sticky, rest, SAY_VOL[name], chatSend, opts) : undefined;
      }
      if (tabId !== 'local' || !s || s.startsWith('/')) return undefined;
      const b = BRACKET.exec(s);
      const named = b ? langCodeOf(b[1]) : 0;
      if (named) return speak(tabId, named, b[2], null, chatSend, opts);
      const sticky = savedLang();
      return sticky && !isOocText(s) && !isRpText(s) ? speak(tabId, sticky, text, null, chatSend, opts) : undefined;
    },
    /** The fields a Local line carries (OnlineSession.sendChat). @param {boolean} me */
    out(me) {
      const lg = me ? 0 : pending;
      const l = langOf(lg);
      if (l && now() - (practisedAt.get(lg) ?? -Infinity) >= TALK_PRACTICE_MS && othersNear()) { practisedAt.set(lg, now()); tallySkill(playerEntity, l.skill, 1); }
      return { vo: myVoice(), ...(l ? { lg } : {}) };
    },
    /** Every pose: the chat box's button, and whether I am typing a line players nearby will see. */
    poseField() {
      const input = shared.chatPanel?.input ?? null;
      chip.frame(input);
      const draft = String(input?.value ?? '');
      const at = now();
      if (draft !== lastDraft) { lastDraft = draft; draftAt = at; }
      if (!shared.chatLog?.open || !nearbyDraft(draft, shared.chatLog?.active ?? null)) draftAt = -Infinity;
      return at - draftAt < TALK_TYPING_MS ? { ty: 1 } : {};
    },
    openVoice,
  };
  if (shared.online) shared.online.talkOut = (/** @type {boolean} */ me) => talk.out(me);
  return talk;
}
