// The panel inside the game (the ST button opens it with ?embed): asking the game things, Follow, Hide me, and the
// watch tags drawn over players. Talks to src/ui/staffDock.js and src/net/staffHook.js with postMessage.
import { $, h, put, call, why, toast, embedded, state } from './core.js';

const toGame = (/** @type {object} */ m) => { if (embedded) window.parent.postMessage(m, location.origin); };
/** @type {Map<string, (m: any) => void>} */
const answers = new Map();
/**
 * Ask the game something and wait up to 4 s for its answer (null outside the game).
 * @param {object} m @param {string} word @returns {Promise<any>}
 */
export const ask = (m, word) => new Promise((resolve) => {
  if (!embedded) { resolve(null); return; }
  const t = setTimeout(() => { answers.delete(word); resolve(null); }, 4000);
  answers.set(word, (a) => { clearTimeout(t); answers.delete(word); resolve(a); });
  toGame(m);
});

/** Stand an enemy near the staff member's character (the chat's /spawn, by its name); the line the game says, or null
 *  outside the game. @param {string} name @returns {Promise<string|null>} */
export const spawnNear = async (name) => (await ask({ dfoStaff: 'spawn', name }, 'spawned'))?.line ?? null;

let hidden = false, following = /** @type {string|null} */ (null);
export function drawGameBits() {
  const box = $('gameBits');
  if (!box) return;
  if (!embedded) { box.replaceChildren(); return; }
  put(box,
    h('button', { class: hidden ? 'primary' : '', title: 'Hidden staff are kept out of every room\'s player lists', onclick: () => hideSet(!hidden) }, hidden ? 'Hidden' : 'Hide me'),
    following ? h('span', { class: 'chip on' }, `following ${following}`, h('a', { href: '#', onclick: (/** @type {Event} */ e) => { e.preventDefault(); toGame({ dfoStaff: 'unlock' }); following = null; drawGameBits(); } }, ' let go')) : null);
}
/** @param {any} c a character */
export function follow(c) {
  toGame({ dfoStaff: 'follow', sub: c.account.id });
  following = c.name; drawGameBits();
  toast(`Following ${c.name}. Close this window to watch.`);
}
export async function doorOpen() {
  if (!embedded) return;
  toGame({ dfoStaff: 'hook?' });
  const j = await call('/v1/staff/hide', {});
  hidden = !j.error && !!j.hidden;
  drawGameBits();
}
/** @param {boolean} on */
async function hideSet(on) {
  const j = await call('/v1/staff/hide', { on });
  if (j.error) { toast(why(j), true); return false; }
  hidden = !!j.hidden;
  toGame({ dfoStaff: 'relink' });
  drawGameBits();
  return true;
}
async function sendTags() {
  if (!embedded || !state.session) return;
  const j = await call('/v1/staff/watch', {});
  if (j.error) return;
  toGame({ dfoStaff: 'tags', dist: 100, list: (j.watch ?? []).slice(0, 200).map((/** @type {any} */ w) => ({ sub: w.sub, level: 'medium', why: 'watched', watch: true })) });
}

export function wireGame() {
  window.addEventListener('message', async (e) => {
    if (!embedded || e.source !== window.parent || e.origin !== location.origin) return;
    const m = /** @type {any} */ (e.data);
    if (!m || typeof m.dfoStaff !== 'string') return;
    answers.get(m.dfoStaff)?.(m);
    if (m.dfoStaff === 'hook') sendTags();
    else if (m.dfoStaff === 'act' && m.act === 'follow' && typeof m.sub === 'string') { following = m.name ?? m.sub; drawGameBits(); }
    else if (m.dfoStaff === 'tags?') sendTags();
    else if (m.dfoStaff === 'token' && !('tok' in m) && state.session) {
      const j = await call('/v1/staff/follow', { sub: m.sub, ...(m.room ? { room: m.room } : {}) });
      toGame({ dfoStaff: 'token', sub: m.sub, room: m.room, tok: typeof j.token === 'string' ? j.token : null });
    } else if (m.dfoStaff === 'hide' && !('ok' in m) && typeof m.on === 'boolean') {
      const ok = state.session ? await hideSet(m.on) : false;
      toGame({ dfoStaff: 'hide', on: m.on, ok });
    }
  });
  setInterval(() => { if (embedded && state.session) sendTags(); }, 60_000);
  if (embedded) window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('.veil, .palette')) window.parent.postMessage({ dfoStaffDock: 'close' }, location.origin); });
}
