// The staff panel's core: building elements, talking to the account service (with a short read cache, so moving
// between pages does not refetch what was just read), toasts, and who is signed in.
/* global sessionStorage, crypto, Node, atob */
import { selfAccountUrl } from '../../net/selfHost.js';
import { why } from './fmt.js';

export { why };
export const $ = (/** @type {string} */ id) => /** @type {any} */ (document.getElementById(id));

/** @returns {any} */
export function h(/** @type {string} */ tag, /** @type {any} */ props = null, /** @type {any[]} */ ...kids) {
  const e = /** @type {any} */ (document.createElement(tag));
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'string') e.setAttribute('style', v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  const add = (/** @type {any} */ k) => { if (k == null || k === false) return; if (Array.isArray(k)) k.forEach(add); else e.append(k instanceof Node ? k : String(k)); };
  kids.forEach(add);
  return e;
}
/** @param {any} e @param {any[]} kids */
export const put = (e, ...kids) => e.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));
export const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 24);

const SESSION_STORE = 'bunnyfall-staff-session';
export const embedded = new URLSearchParams(location.search).has('embed') && window.parent !== window;

/** Who is signed in. `me` is the /v1/staff/me answer. */
export const state = { session: '', /** @type {any} */ me: null, onSignedOut: () => {} };
try { state.session = sessionStorage.getItem(SESSION_STORE) ?? ''; } catch { }
/** @param {string} s */
export function keepSession(s) {
  state.session = s;
  try { if (s) sessionStorage.setItem(SESSION_STORE, s); else sessionStorage.removeItem(SESSION_STORE); } catch { }
}
export const isOwner = () => !!state.me?.owner;
export const isAdmin = () => state.me?.role === 'admin' || !!state.me?.owner;

/** Requests in flight and read answers kept a little while, by path and body. */
const flying = new Map();
const kept = new Map();
let calls = 0;
export const callCount = () => calls;

/**
 * POST to the account service. Never throws: a failure comes back as `{ error }`.
 * @param {string} path
 * @param {any} [body]
 * @param {{ keep?: number, fresh?: boolean }} [opt] keep: ms to reuse a read answer; fresh: skip the kept one
 * @returns {Promise<any>}
 */
export function call(path, body = {}, opt = {}) {
  const key = `${path}\n${JSON.stringify(body)}`;
  if (opt.keep && !opt.fresh) {
    const k = kept.get(key);
    if (k && Date.now() - k.at < opt.keep) return Promise.resolve(k.value);
    const f = flying.get(key);
    if (f) return f;
  }
  const run = (async () => {
    calls++;
    let r;
    try {
      r = await fetch(`${selfAccountUrl()}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(state.session ? { 'x-staff-session': state.session } : {}) }, body: JSON.stringify(body) });
    } catch { return { error: 'offline' }; }
    const text = await r.text();
    let j; try { j = JSON.parse(text); } catch { j = { error: r.ok ? 'body' : `http-${r.status}`, message: r.ok ? undefined : `the server answered ${r.status}` }; }
    if (!j || typeof j !== 'object') j = { error: 'body' };
    if (!r.ok && !j.error) j.error = `http-${r.status}`;
    if (j.error === 'staff-session' || j.error === 'staff-session-lapsed') state.onSignedOut();
    return j;
  })();
  if (opt.keep) {
    flying.set(key, run);
    run.then((v) => { flying.delete(key); if (!v?.error) kept.set(key, { at: Date.now(), value: v }); });
  }
  return run;
}
/** Forget kept answers whose path starts with one of these (after an act changes them). @param {...string} paths */
export function forget(...paths) {
  for (const k of [...kept.keys()]) if (!paths.length || paths.some((p) => k.startsWith(p))) kept.delete(k);
}

let toastTimer = 0;
/**
 * @param {string} text
 * @param {boolean} [bad]
 * @param {{ label: string, run: () => void }} [action] a button in the toast (Undo, Open...)
 */
export function toast(text, bad = false, action) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: `toast${bad ? ' bad' : ''}`, role: 'status' }, text,
    action ? h('button', { class: 'ghost', onclick: () => { t.remove(); action.run(); } }, action.label) : null);
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.remove(), action ? 7000 : 3500);
}

/** Copy text and say so. @param {string} text @param {string} [what] */
export function copy(text, what = 'Copied') {
  navigator.clipboard?.writeText(text).then(() => toast(`${what}.`), () => toast('Could not copy.', true));
}

/** @param {string} name @param {BlobPart} data @param {string} [type] */
export function saveFile(name, data, type = 'application/octet-stream') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/** Base64 to bytes. @param {string} s */
export const atob2 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
