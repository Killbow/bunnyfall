// @ts-check
// The relay nudge only says a message waits; the words come from the account service.
import { call, storedSession, serviceBase } from './accountClient.js';
import { staffCopyShown } from './staffChat.js';
import { appStorage } from '../platform/appStorage.js';
import { showStaffMessageBox } from '../ui/staffMessageBox.js';
import { t } from '../ui/textManager.js';
import { STAFF_TAB } from './staffChat.js';

export { STAFF_TAB };
export const STAFF_ASK_GAP_MS = 5000;
export const STAFF_MESSAGES_KEPT = 20;

/** @param {{ from: string, text: string }} m */
export const staffMessageLine = (m) => t('net.staffMsg.chat', 'Message from staff ({name}): {text}', { name: m.from, text: m.text });

/**
 * @param {{ push: (tabId: string, fields: any) => unknown, setShown: (tabId: string, shown: boolean) => unknown }|null} log
 * @param {{ fetch?: (u: string, i: any) => Promise<any>, storage?: any, show?: typeof showStaffMessageBox, now?: () => number, wait?: (fn: () => void, ms: number) => unknown }} [io]
 */
export function createStaffMessages(log, { fetch = (u, i) => globalThis.fetch(u, i), storage = appStorage(), show = showStaffMessageBox, now = () => Date.now(), wait = (fn, ms) => setTimeout(fn, ms) } = {}) {
  const session = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {Array<{ id: string, from: string, text: string, at: number }>} */
  const kept = [];
  /** @type {typeof kept} */
  const queue = [];
  let up = false, asking = false, again = false, timer = false, more = false, askedAt = -Infinity;

  const next = () => {
    if (up || !queue.length) return;
    const m = /** @type {typeof kept[number]} */ (queue.shift());
    up = true;
    show({ from: m.from, text: m.text, onOk: () => {
      up = false;
      const io = session();
      const said = io ? call(io, '/v1/safety/staff-message-ok', { id: m.id }) : null;
      next();
      void Promise.resolve(said).then(() => { if (!up && more) void ask(); });
    } });
  };

  async function ask() {
    if (asking) { again = true; return; }
    const gap = askedAt + STAFF_ASK_GAP_MS - now();
    if (gap > 0) { if (!timer) { timer = true; wait(() => { timer = false; void ask(); }, gap); } return; }
    const io = session();
    if (!io) return;
    asking = true; askedAt = now();
    try {
      const r = await call(io, '/v1/safety/staff-messages', {});
      more = r.ok && r.data?.more === true;
      for (const m of r.ok && Array.isArray(r.data?.messages) ? r.data.messages : []) {
        if (typeof m?.id !== 'string' || seen.has(m.id) || typeof m.text !== 'string' || !m.text) continue;
        seen.add(m.id);
        const one = { id: m.id, from: typeof m.from === 'string' ? m.from : '', text: m.text, at: Number.isSafeInteger(m.at) ? m.at * 1000 : now() };
        kept.push(one);
        if (kept.length > STAFF_MESSAGES_KEPT) kept.shift();
        if (log?.push(STAFF_TAB, { text: staffMessageLine(one), at: one.at, system: true })) staffCopyShown(log);
        queue.push(one);
      }
    } finally { asking = false; }
    next();
    if (again) { again = false; void ask(); }
  }

  return {
    heard: (/** @type {string} */ mi) => { if (typeof mi === 'string' && !seen.has(mi)) void ask(); },
    list: () => kept.map((m) => ({ ...m })),
  };
}
