// @ts-check
import { createStaffChat, frozenChatText, STAFF_TAB, STAFF_POLL_MS } from '../net/staffChat.js';
import { accountStaffChat } from '../net/accountClient.js';
import { createFreezeScreen } from '../ui/freezeScreen.js';
import { setStaffFrozen } from '../characters/playerEntity.js';
import { appStorage } from '../platform/appStorage.js';

/**
 * @param {any} log
 * @param {() => any} hub
 * @param {any} online
 * @param {any} [prev]
 * @param {{ fetch?: (u: any, i: any) => Promise<any>, storage?: any, doc?: Document }} [io]
 */
export function createStaffFreezeHost(log, hub, online, prev = null, { fetch = (u, i) => globalThis.fetch(u, i), storage = appStorage(), doc = document } = {}) {
  prev?.destroy();
  const api = accountStaffChat({ fetch, storage });
  const screen = createFreezeScreen({ doc });
  const chat = createStaffChat({
    log, me: () => String(online?.name ?? ''), read: api.read, send: api.send,
    nudge: (sl) => hub()?.sendChat(String(sl), { ch: STAFF_TAB }) ?? false,
    onFrozen: (s) => { setStaffFrozen(s.until); screen.paint(s); },
  });
  const poll = setInterval(() => chat.tick(), STAFF_POLL_MS / 3);
  const host = {
    ...chat,
    /** @param {any} s */
    wire(s) {
      if (!s) return;
      s.onFrozen = (/** @type {{ until: number }} */ f) => chat.heardFrozen(f.until);
      s.onStaffNudge = () => chat.heardNudge();
    },
    /** @param {string} tabId */
    claims: (tabId) => tabId === STAFF_TAB || chat.frozen(),
    /**
     * @param {string} tabId
     * @param {string} text
     */
    send(tabId, text) {
      if (tabId === STAFF_TAB) return chat.say(text);
      log.push(tabId, { text: frozenChatText(), system: true });
      return true;
    },
    destroy() { clearInterval(poll); setStaffFrozen(0); screen.destroy(); },
  };
  host.wire(online);
  return host;
}
