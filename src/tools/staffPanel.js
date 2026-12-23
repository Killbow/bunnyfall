// @ts-check
// The staff panel (staff.html, and in game from the ST button): sign-in, the navigation, addresses (#page/arg), the
// header search, keyboard shortcuts and the command palette. Every page lives in src/tools/staff/pages/ and every
// shared piece in src/tools/staff/ (see the staff-panel-overview codex card).
/* global btoa, crypto */
import { $, h, put, call, why, state, keepSession, embedded, isAdmin, isOwner } from './staff/core.js';
import { norm } from './staff/fmt.js';
import { PAGES, go, here, openChar } from './staff/nav.js';
import { loadChars } from './staff/store.js';
import { searchBox } from './staff/pickers.js';
import { drawGameBits, doorOpen, wireGame } from './staff/game.js';
import { skinsWaiting } from './staff/pages/skins.js';
import { TOOLS } from './staff/pages/tools.js';
import { charKeys } from './staff/pages/char.js';
import { startEventDialog } from './staff/events.js';
import { wearTheme } from './staff/theme.js';
import { confirmAct } from './staff/ui.js';
import * as D from './staff/dialogs.js';
import './staff/pages/home.js';
import './staff/pages/chars.js';
import './staff/pages/events.js';
import './staff/pages/moderation.js';
import './staff/pages/contentReports.js';   // RP10
import './staff/pages/inbox.js';
import './staff/pages/notices.js';
import './staff/pages/moments.js';
import './staff/pages/realmEvents.js';   // BUNNYFALL: realm events, read only
import './staff/pages/venues.js';   // BUNNYFALL RP: venue audit
import './staff/pages/audit.js';
import './staff/pages/bestiary.js';

wearTheme(document);
if (embedded) document.body.classList.add('embed');
const KEY_STORE = 'bunnyfall-staff-key';
const enc = new TextEncoder();
const b64u = (/** @type {Uint8Array} */ b) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Sign-in: a staff account's password, or (where the server has no STAFF_BY_ACCOUNT) an Ed25519 key in OWNER_KEYS.
async function loadKey() {
  try {
    const raw = localStorage.getItem(KEY_STORE);
    if (raw) { const { priv, pub } = JSON.parse(raw); return { pub, key: await crypto.subtle.importKey('jwk', priv, { name: 'Ed25519' }, false, ['sign']) }; }
  } catch { }
  return makeKey();
}
async function makeKey() {
  const pair = /** @type {CryptoKeyPair} */ (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']));
  const priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  try { localStorage.setItem(KEY_STORE, JSON.stringify({ priv, pub })); } catch { }
  return { pub, key: await crypto.subtle.importKey('jwk', priv, { name: 'Ed25519' }, false, ['sign']) };
}
/** @type {{ pub: string, key: CryptoKey } | null} */
let keyed = null;
async function showKey() {
  try { keyed = await loadKey(); } catch { $('keyLine').textContent = 'This browser cannot make an Ed25519 key.'; return; }
  $('keyLine').textContent = `OWNER_KEYS = "${$('handle').value.trim() || 'Killbunny'}:${keyed.pub}"`;
}
async function signIn() {
  const handle = $('handle').value.trim();
  /** @type {any} */ let body = { handle, password: $('password').value };
  if ($('useKey').checked) {
    if (!keyed) await showKey();
    if (!keyed) return;
    const ts = Math.floor(Date.now() / 1000);
    const sig = b64u(new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, keyed.key, enc.encode(`dfo-staff:v1:login:${handle.toLowerCase()}:${ts}`))));
    body = { ...body, pub: keyed.pub, ts, sig };
  }
  $('loginMsg').textContent = 'Signing in...'; $('loginMsg').className = 'dim';
  const j = await call('/v1/staff/login', body);
  if (j.error) { $('loginMsg').textContent = why(j); $('loginMsg').className = 'bad'; return; }
  keepSession(j.session);
  $('password').value = '';
  opened(j);
}

/** @param {any} who the /v1/staff/me or login answer */
function opened(who) {
  state.me = who;
  $('login').hidden = true; $('app').hidden = false;
  $('who').textContent = `${who.handle} · ${who.owner ? 'owner' : who.role}`;
  loadChars();
  doorOpen();
  drawGameBits();
  route();
  badges();
  // Read once the page has drawn, so the first Give or inventory does not wait for the item list.
  setTimeout(() => { if (isAdmin()) D.itemCatalogue(); }, 4000);
}
function signedOut() {
  keepSession(''); state.me = null;
  $('login').hidden = false; $('app').hidden = true;
}
state.onSignedOut = signedOut;

/** Pages a staff member may open. @param {import('./staff/nav.js').Page} p */
const allowed = (p) => (!p.owner || isOwner()) && (!p.admin || isAdmin());
const NAV = ['home', 'chars', 'skins', 'events', 'realm-events', 'reports', 'inbox', 'sanctions', 'watch', 'notices', 'audit', 'bestiary', 'tool'];
const navBadge = /** @type {Record<string, any>} */ ({});
function drawNav(/** @type {string} */ at) {
  put($('nav'), NAV.map((k) => PAGES.get(k)).filter((p) => p && allowed(p)).map((p) => h('a', {
    href: `#${p.key}`, class: (at === p.key || (at === 'char' && p.key === 'chars')) ? 'on' : '', title: p.hint ?? null,
  }, p.label, navBadge[p.key] ? h('span', { class: 'badge' }, navBadge[p.key]) : null)));
}
/** Counts beside Paperdolls and Reports in the navigation. */
async function badges() {
  const [n, cases] = await Promise.all([skinsWaiting(), call('/v1/staff/cases', {}, { keep: 30_000 })]);
  navBadge.skins = n ? String(n) : null;
  navBadge.reports = !cases.error && (cases.total ?? cases.cases?.length) ? String(cases.total ?? cases.cases.length) : null;
  drawNav(here().key);
}

/** @type {(() => void) | void} */
let leave;
function route() {
  if (!state.me) return;
  const { key, arg } = here();
  const p = PAGES.get(key);
  if (typeof leave === 'function') leave();
  leave = undefined;
  drawNav(p ? key : 'home');
  const root = $('page');
  root.replaceChildren();
  window.scrollTo(0, 0);
  if (!p || !allowed(p)) { root.append(h('div', { class: 'card' }, p ? 'That page needs a higher staff role.' : 'No such page.', ' ', h('a', { href: '#home' }, 'Go home'))); return; }
  document.title = `${p.key === 'char' ? 'Player' : p.label} · Embertales staff`;
  leave = p.draw(root, arg);
}
window.addEventListener('hashchange', route);

// Search: characters and players first, then pages and tools by name.
function places(/** @type {string} */ q) {
  const n = norm(q).trim();
  if (n.length < 2) return [];
  const all = [
    ...[...PAGES.values()].filter((p) => p.nav && allowed(p)).map((p) => ({ label: p.label, about: p.hint ?? '', hint: 'page', run: () => go(p.key) })),
    ...TOOLS.filter((t) => (!t.owner || isOwner()) && (!t.admin || isAdmin())).map((t) => ({ label: t.label, about: t.hint, hint: 'tool', run: () => go('tool', t.key) })),
    ...ACTIONS.map((a) => ({ label: a.label, about: '', hint: 'action', run: a.run })),
  ];
  // A word of the name starting with what was typed first, then the name containing it, then (from 4 letters) the description.
  const word = new RegExp(`(^|\\s)${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  const rank = (/** @type {any} */ x) => (word.test(norm(x.label)) ? 0 : norm(x.label).includes(n) ? 1 : n.length >= 4 && norm(x.about).includes(n) ? 2 : 9);
  return all.map((x) => ({ x, r: rank(x) })).filter((o) => o.r < 9).sort((a, b) => a.r - b.r).slice(0, 8).map((o) => o.x);
}
const ACTIONS = [
  { label: 'Start an event', run: () => startEventDialog() }, { label: 'Give an item', run: () => D.giveItemDialog(null) },
  { label: 'Give gold', run: () => D.greedDialog(null, 'gold') }, { label: 'Give Dusk Tokens', run: () => D.greedDialog(null, 'nyx') },
  { label: 'Give Psijic Seals', run: () => D.sealsDialog(null) }, { label: 'Post a notice', run: () => go('notices') },
];

// Keyboard: / or Ctrl+K searches; g then a letter goes to a page; ? shows them all. On a player's page, single letters act.
const GO_KEYS = /** @type {Record<string, string>} */ ({ h: 'home', p: 'chars', d: 'skins', e: 'events', r: 'reports', i: 'inbox', s: 'sanctions', w: 'watch', n: 'notices', a: 'audit', t: 'tool' });
let gWait = 0;
function shortcuts() {
  const rows = [['/ or Ctrl+K', 'Search players, pages and actions'], ['Esc', 'Close a dialog or the search'], ['Ctrl+Enter', 'Confirm a dialog'],
    ...Object.entries(GO_KEYS).map(([k, p]) => [`g ${k}`, `Go to ${PAGES.get(p)?.label ?? p}`]),
    ['On a player: i, g, m, n, c, f', 'Give item, give gold, message, note, chat, follow']];
  const veil = h('div', { class: 'veil', onmousedown: (/** @type {any} */ e) => { if (e.target === veil) veil.remove(); } },
    h('div', { class: 'dialog' }, h('h3', null, 'Keyboard shortcuts'), h('div', { class: 'kv' }, rows.flatMap(([k, v]) => [h('kbd', null, k), h('span', null, v)])),
      h('div', { class: 'foot' }, h('button', { class: 'ghost', onclick: () => veil.remove() }, 'Close'))));
  document.body.append(veil);
  const esc = (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Escape') { veil.remove(); window.removeEventListener('keydown', esc, true); } };
  window.addEventListener('keydown', esc, true);
}
window.addEventListener('keydown', (e) => {
  if (!state.me) return;
  const typing = /** @type {any} */ (e.target)?.closest?.('input, textarea, select, [contenteditable]');
  if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); $('q').focus(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.veil')) return;
  if (gWait && Date.now() - gWait < 1200 && GO_KEYS[e.key]) { gWait = 0; e.preventDefault(); go(GO_KEYS[e.key]); return; }
  gWait = 0;
  if (e.key === '?') { e.preventDefault(); shortcuts(); return; }
  if (here().key === 'char' && charKeys[e.key]) { e.preventDefault(); charKeys[e.key](); return; }
  if (e.key === 'g') gWait = Date.now();
});

$('go').onclick = signIn;
$('password').addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter') signIn(); });
$('handle').addEventListener('input', showKey);
$('copyKey').onclick = () => navigator.clipboard?.writeText($('keyLine').textContent);
$('newKey').onclick = async () => { if (await confirmAct('Make a new key?', 'A new key has to be put into OWNER_KEYS again.', { label: 'Make one' })) { keyed = await makeKey(); showKey(); } };
$('out').onclick = async () => { await call('/v1/staff/logout', {}); signedOut(); };
$('help').onclick = shortcuts;
searchBox($('q'), $('drop'), openChar, { extra: places });
wireGame();
showKey();
// A server that cannot be reached keeps the session and tries again; only a refused session signs out (core.js).
function resume(tries = 0) {
  call('/v1/staff/me').then((j) => {
    if (!j.error) { opened(j); return; }
    if (!state.session) return;
    $('login').hidden = false; $('app').hidden = true;
    $('loginMsg').textContent = `${why(j)} Trying again...`; $('loginMsg').className = 'bad';
    if (tries < 20) setTimeout(() => resume(tries + 1), 3000);
  });
}
if (state.session) resume();
setInterval(() => { if (state.me && !document.hidden) badges(); }, 60_000);
