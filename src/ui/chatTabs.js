// @ts-check
// BUNNYFALL chat tabs: every player opens and closes the chat box's tabs from its + menu (ui/chatPanel.js). The game
// still says which tabs it offers (a party, a company, a joined channel: ChatLog.setShown); the player's closings are
// kept in the pref `chatTabsClosed` and laid over that (ChatLog.setClosed). The last tab shown cannot be closed. The
// chat box's one extra tab (the DM tab, rp/rpChat.js) is opened and closed the same way.
import { getPref, setPref } from './uiPrefs.js';
import { t } from './textManager.js';

export const CLOSED_PREF = 'chatTabsClosed';
export const CLOSED_MAX = 40;
// The tab the player last picked, opened again next time; Local the first time, so an in-character line typed with
// Enter goes to the people nearby and not to everyone online.
export const LAST_PREF = 'chatTabLast';
export const FIRST_TAB = 'local';

/** The tab to open the chat on. */
export const lastTab = () => { const v = getPref(LAST_PREF); return typeof v === 'string' && v && v.length <= 40 ? v : FIRST_TAB; };
/** Remembers a tab the player picked. @param {string} id */
export function keepLastTab(id) { if (typeof id === 'string' && id && id.length <= 40) setPref(LAST_PREF, id); }
/** Opens a new chat log on the remembered tab, or Local, when it is shown. @param {any} log the ChatLog */
export function openOnLastTab(log) {
  const to = [lastTab(), FIRST_TAB].find((id) => log.tab(id)?.shown);
  if (to) log.select(to);
  return log.active;
}

/** The tab ids the player has closed. @returns {Set<string>} */
export function closedTabs() {
  const v = getPref(CLOSED_PREF);
  return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length <= 40).slice(0, CLOSED_MAX) : []);
}
/** @param {string} id @param {boolean} closed */
export function keepTabClosed(id, closed) {
  const s = closedTabs();
  if (closed) s.add(id); else s.delete(id);
  setPref(CLOSED_PREF, [...s]);
}

/**
 * Lays the player's saved closings over the log's tabs, each tab once (a tab the game adds later is met when it comes).
 * @param {any} log the ChatLog
 */
export function createTabCloser(log) {
  const met = new Set();
  return {
    sync() {
      let shut = null;
      for (const tab of log.tabs) {
        if (met.has(tab.id)) continue;
        met.add(tab.id);
        shut ??= closedTabs();
        if (shut.has(tab.id)) log.setClosed(tab.id, true);
      }
    },
    /** Opens or closes a chat tab for good. False when refused (the last tab shown). @param {string} id @param {boolean} closed */
    set(id, closed) {
      const tab = log.tab(id);
      if (!tab) return false;
      if (tab.closed !== closed && !log.setClosed(id, closed)) return false;
      keepTabClosed(id, closed);
      return true;
    },
  };
}

/**
 * The + menu's rows: the tabs the game offers now, each ticked while open, then the channels to join or leave.
 * @param {{ el: (tag: string, cls: string, text?: string|null) => any, log: any, closer: ReturnType<typeof createTabCloser>,
 *   extra: { id: string, label: string, hint: string, offered: boolean, open: boolean, set: (open: boolean) => void } | null,
 *   channels: any, after: () => void }} o
 */
export function tabMenuRows({ el, log, closer, extra, channels, after }) {
  const row = (/** @type {string} */ key, /** @type {string} */ name, /** @type {string} */ hint, /** @type {boolean} */ on, /** @type {() => void} */ act) => {
    const b = el('button', 'dfchat-chan-row');
    b.type = 'button'; b.dataset.chan = key;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    const text = el('span', 'dfchat-chan-text');
    text.append(el('span', 'dfchat-chan-name', name), el('span', 'dfchat-chan-hint', hint));
    b.append(el('span', 'dfchat-chan-mark', on ? '✓' : ''), text);
    b.addEventListener('click', () => { act(); after(); });
    return b;
  };
  const head = (/** @type {string} */ words) => el('div', 'dfchat-chans-head', words);
  const out = [head(t('chat.tabsHead', 'Tabs'))];
  const shownCount = log.tabs.filter((/** @type {any} */ x) => x.shown).length;
  for (const tab of log.tabs) {
    if (!tab.want) continue;
    const open = !tab.closed;
    const last = open && shownCount <= 1;
    out.push(row(`tab:${tab.id}`, tab.label, last ? t('chat.tabLast', 'The last tab stays open.') : (tab.hint ?? ''), open,
      () => { if (!last) closer.set(tab.id, open); }));
  }
  if (extra?.offered) out.push(row(`tab:${extra.id}`, extra.label, extra.hint, extra.open, () => extra.set(!extra.open)));
  const chans = channels?.list?.() ?? [];
  if (chans.length) {
    out.push(head(t('chat.channelsHead', 'Channels')));
    for (const c of chans) out.push(row(c.id, c.name, c.hint ?? '', !!c.joined, () => channels.set?.(c.id, !c.joined)));
  }
  return out;
}
