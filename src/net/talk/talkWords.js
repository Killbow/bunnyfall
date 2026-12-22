// @ts-check
// BUNNYFALL RP-TALK: talk's lines in /help (net/chatCommands.js helpLines), light enough for anything to import.
import { t } from '../../ui/textManager.js';
import { talkOn } from './talkLaw.js';

export const talkHelpLines = () => (talkOn() ? [
  t('talk.help.lang', '/orcish, /dragonish, /daedric ... <text>, or /say [orcish] <text>: speak a language you know to players nearby; each hears as much as their own skill understands'),
  t('talk.help.speak', '/speak <language>: speak it on Local by default (/speak common goes back; /speak lists your languages). The button by the chat box does the same'),
  t('talk.help.voice', '/voice: choose the babbling voice others hear as your words appear over your head'),
] : []);
