// @ts-check
import { getPref, setPref } from '../ui/uiPrefs.js';
import { PUBLIC_TABS } from './safety/chatStamp.js';
import { staffShowMe } from './staffHook.js';
import { t } from '../ui/textManager.js';

export const VOICE_PREF = 'chatAs';
export const VOICE_ASK_MS = 4000;
/** @param {string} text */
export const isCommandLine = (text) => String(text ?? '').trimStart().startsWith('/');

export const voiceMeText = () => t('net.chat.voiceMe', 'Me');
export const voiceRedText = () => t('net.chat.voiceRed', 'Red');
export const voiceAskText = () => t('net.chat.voiceAsk', 'Turning Hide off will make you visible to players. Press Me again to confirm.');
export const voiceShownText = () => t('net.chat.voiceShown', 'Hide is off. Players see you once your game reconnects.');
export const voiceOpenPanelText = () => t('net.chat.voiceOpenPanel', 'Open the Staff Panel to show yourself.');
export const voiceHiddenText = () => t('net.chat.voiceHidden', 'Not sent: you are hidden, so players would not see it. Pick Red, or press Me to show yourself.');

/** @param {{ glyphs?: () => unknown, say?: (tabId: string, text: string) => void, win?: any, showMe?: () => Promise<boolean>, now?: () => number }} [deps] */
export function createChatVoice({ glyphs = () => [], say = () => {}, win = globalThis.window, showMe = () => staffShowMe(win), now = () => Date.now() } = {}) {
  let hidden = false, askedAt = -Infinity;
  const admin = () => { const g = glyphs(); return Array.isArray(g) && g.includes('dev'); };
  const red = () => getPref(VOICE_PREF) === 'red';
  const voice = {
    /** @param {string} tabId */
    shown: (tabId) => admin() && PUBLIC_TABS.includes(tabId),
    mode: () => (red() ? 'red' : 'me'),
    asking: () => now() - askedAt <= VOICE_ASK_MS,
    hidden: () => hidden,
    /** @param {any} issued */
    adopt(issued) { hidden = issued?.hidden === true; },
    /**
     * @param {'me'|'red'} want
     * @param {string} tabId
     */
    pick(want, tabId) {
      if (want === 'red' || !hidden) { askedAt = -Infinity; setPref(VOICE_PREF, want === 'red' ? 'red' : 'me'); return; }
      if (!voice.asking()) { askedAt = now(); say(tabId, voiceAskText()); return; }
      askedAt = -Infinity;
      setPref(VOICE_PREF, 'me');
      void showMe().catch(() => false).then((ok) => say(tabId, ok ? voiceShownText() : voiceOpenPanelText()));
    },
    /**
     * @param {string} tabId
     * @param {string} text
     * @param {((tabId: string, text: string) => any) | null} [onSend]
     */
    send(tabId, text, onSend) {
      if (!voice.shown(tabId) || isCommandLine(text)) return onSend?.(tabId, text);
      if (red()) return onSend?.(tabId, `/red ${text.trim()}`);
      if (hidden) { say(tabId, voiceHiddenText()); return false; }
      return onSend?.(tabId, text);
    },
  };
  return voice;
}
