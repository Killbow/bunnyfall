import { getPref } from './uiPrefs.js';
import { t } from './textManager.js';

export const HIT_JOIN_MS = 400;
const BLOCK_MS = 1500;
let layer = null;
let seq = 0;

let _projector = null;
/** @param {(pos: number[] | null) => { x: number, y: number } | null} fn */
export function setFoeProjector(fn) { _projector = typeof fn === 'function' ? fn : null; }
/** The scene's last drawn view, for any mark placed over an enemy; null before a host mounts one.
 * @param {number[]} pos */
export const projectFoePoint = (pos) => (_projector && pos ? _projector(pos) : null);

let _locator = null;
/** @param {(entity: any) => number[] | null} fn */
export function setFoeLocator(fn) { _locator = typeof fn === 'function' ? fn : null; }

export const STATUS_WORDS = Object.freeze({
  silenced: 'Silenced!',
  paralyze: 'Paralyzed!',
  pacify: 'Pacified!',
  saved: 'Saved!',
  blending: 'Blending!',
});

export const SPELL_DMG_KINDS = Object.freeze(['health', 'fatigue', 'magicka']);

function ensureSpellLayer() {
  if (layer && layer.isConnected) return layer;
  if (typeof document === 'undefined') return null;
  const existing = document.getElementById('enhanced-hitnums');
  if (existing) { layer = existing; return layer; }
  layer = document.createElement('div');
  layer.id = 'enhanced-hitnums';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  return layer;
}

/**
 * The point above an enemy that hit text rises from.
 * @param {any} foe
 * @param {number} [fallbackHeight]
 */
export const foeHeadPos = (foe, fallbackHeight = 1.8) => (foe?.ai?.feet ? [foe.ai.feet[0], foe.ai.feet[1] + (foe.ai.height ?? fallbackHeight), foe.ai.feet[2]] : null);

const EDGE_X = 120;
const TOP_CLEAR = 270;
export const HIT_TEXT_MODES = Object.freeze(['above', 'beside', 'spread', 'off']);
/** The player's Hit text setting. @returns {'above'|'beside'|'spread'|'off'} */
export function hitTextMode() {
  const v = getPref('hitText');
  return /** @type {any} */ (HIT_TEXT_MODES.includes(v) ? v : 'above');
}
const SPREAD_STEPS = [0, 1, -1, 2, -2];
// Where an enemy's text goes: at the enemy when it is in view, or at the left or right edge when it is off screen or
// behind the camera. Null (the reticle column) when nothing can place it.
export function placeFor(p, mode = 'above', near = 0) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !(p.w > 0) || !(p.h > 0)) return null;
  const inX = p.x >= 0 && p.x <= p.w;
  if (p.front && inX) {
    const m = p.meter > 0 ? p.meter : 120;
    if (mode === 'beside') return { x: Math.max(EDGE_X / 2, Math.min(p.w - EDGE_X * 1.6, p.x + 0.42 * m + 14)), y: Math.max(150, Math.min(p.h * 0.7, p.y + 0.25 * m)), side: null, mode };
    if (mode === 'spread') {
      const step = SPREAD_STEPS[near % SPREAD_STEPS.length];
      return { x: Math.max(EDGE_X, Math.min(p.w - EDGE_X, p.x + step * 104)), y: Math.max(TOP_CLEAR, Math.min(p.h * 0.8, p.y - 0.12 * m)) + Math.abs(step) * 14, side: null, mode, fresh: true };
    }
    return { x: Math.max(EDGE_X, Math.min(p.w - EDGE_X, p.x)), y: Math.max(TOP_CLEAR, Math.min(p.h * 0.8, p.y)), side: null, mode: 'above' };
  }
  // A point behind the camera projects mirrored, so its side is the opposite one.
  const left = p.front ? p.x < 0 : p.x > p.w / 2;
  return { x: left ? EDGE_X : p.w - EDGE_X, y: p.h * 0.42, side: left ? 'left' : 'right', mode: 'above' };
}
function placeAt(position) {
  if (!position || typeof _projector !== 'function') return null;
  try {
    const mode = hitTextMode();
    const near = mode === 'spread' ? (ensureSpellLayer()?.querySelectorAll(':scope > .hitcol.placed.spread').length ?? 0) : 0;
    return placeFor(_projector(position), mode, near);
  } catch { return null; }
}

/** The column over the reticle that hit numbers and words with no place print in, newest at the foot.
 * @param {HTMLElement} host */
export function hitColumn(host) {
  let col = host.querySelector(':scope > .hitcol:not(.placed)');
  if (!col) { col = document.createElement('div'); col.className = 'hitcol'; host.append(col); }
  return col;
}
const NEAR_X = 150, NEAR_Y = 90;
// Text for one enemy shares a column at that enemy, so a second hit prints under the first, never over it.
function placedColumn(host, at) {
  // In the spread layout each hit gets its own spot, unless it is still joining the hit before it.
  const joining = at.fresh && _block && Date.now() - _block.at < HIT_JOIN_MS && _block.col?.isConnected && _block.col.classList.contains('spread') ? _block.col : null;
  if (joining) return joining;
  for (const c of at.fresh ? [] : host.querySelectorAll(':scope > .hitcol.placed')) {
    if ((c.dataset.side ?? '') === (at.side ?? '') && Math.abs(Number(c.dataset.x) - at.x) < NEAR_X && Math.abs(Number(c.dataset.y) - at.y) < NEAR_Y) return c;
  }
  const col = document.createElement('div');
  col.className = `hitcol placed${at.side ? ` off-${at.side}` : ''}${at.mode && at.mode !== 'above' ? ` ${at.mode}` : ''}`;
  col.dataset.x = String(at.x); col.dataset.y = String(at.y); if (at.side) col.dataset.side = at.side;
  col.style.left = `${Math.round(at.x)}px`;
  col.style.top = `${Math.round(at.y)}px`;
  host.append(col);
  return col;
}

/** The block a weapon's number for this enemy joins, so the number and the labels under it move as one piece.
 * @param {HTMLElement} host @param {any} entity */
export function hitBlockFor(host, entity) {
  if (hitTextMode() === 'off') return null;
  let pos = null;
  try { pos = entity && _locator ? _locator(entity) : null; } catch { pos = null; }
  const block = blockFor(host, placeAt(pos), Date.now());
  Promise.resolve().then(() => trimColumn(block.parentElement));
  return block;
}

const TAG_KINDS = new Set(['held', 'broke']);
const BLOCK_ROWS = 5;
const COLUMN_MAX_PX = 150;
let _block = null;
// A run of hits at one enemy stays short: the oldest hit goes when the column grows past its height.
function trimColumn(col) {
  if (!col?.classList?.contains('placed') || col.classList.contains('spread')) return;
  const most = col.classList.contains('beside') ? COLUMN_MAX_PX + 60 : COLUMN_MAX_PX;
  while (col.childElementCount > 1 && col.getBoundingClientRect().height > most) col.firstElementChild?.remove();
}
// One hit's number and words share a block: the number on top, its words under it.
function blockFor(host, at, now) {
  const col = at ? placedColumn(host, at) : hitColumn(host);
  const b = _block;
  if (b && b.col === col && now - b.at < HIT_JOIN_MS && b.node.isConnected && b.node.childElementCount < BLOCK_ROWS) return b.node;
  const node = document.createElement('div');
  node.className = 'hitstack';
  node.style.setProperty('--rise', `${BLOCK_MS}ms`);
  col.append(node);
  const gone = () => {
    if (node.isConnected) node.remove();
    if (_block?.node === node) _block = null;
    if (col.classList.contains('placed') && !col.childElementCount && col.isConnected) col.remove();
  };
  node.addEventListener('animationend', (e) => { if (e.target === node) gone(); });
  // A background tab runs no animation, so the timer removes the node when animationend never fires.
  setTimeout(gone, BLOCK_MS + 250);
  _block = { node, col, at: now };
  return node;
}

function showGlyph(kind, text, position) {
  if (hitTextMode() === 'off') return null;
  const host = ensureSpellLayer();
  if (!host || !text) return null;
  const node = document.createElement('span');
  node.className = `hitnum hitnum-${kind}${TAG_KINDS.has(kind) ? ' hitnum-deftag' : ''}`;
  node.textContent = String(text);
  node.dataset.seq = String(++seq);
  const block = blockFor(host, placeAt(position), Date.now());
  block.append(node);
  trimColumn(block.parentElement);
  return node;
}

export function showFoeWord(kind, word, opts = {}) {
  if (!word) return null;
  return showGlyph(kind, word, opts.position ?? null);
}

/**
 * A spell's damage on an enemy as it reads: health a bare number, as a weapon hit does (hitNumbers.js; "+N" is the
 * heal's sign); fatigue and magicka name their pool, so they differ by more than colour (READ-05).
 * @param {number} n @param {string} kind
 */
export function foeDamageText(n, kind) {
  const v = Math.round(n);
  if (kind === 'fatigue') return t('hit.foe.fatigue', '{n} fatigue', { n: v });
  if (kind === 'magicka') return t('hit.foe.magicka', '{n} magicka', { n: v });
  return String(v);
}

export function showFoeDamage(amount, kind, position = null) {
  const n = Number(amount);
  if (!(n > 0) || SPELL_DMG_KINDS.indexOf(kind) < 0) return null;
  return showGlyph(kind, foeDamageText(n, kind), position);
}

/** @type {((event: any) => void) | null} */
let _sender = null;
export function registerFoeFeedbackSender(fn) { _sender = typeof fn === 'function' ? fn : null; }

export function broadcastFoeIndicator(foeId, kind, word, position) {
  if (!_sender || !foeId) return;
  try { _sender({ type: 'foeIndicator', foeId, kind, word, position }); } catch { }
}

export function broadcastFoeDamage(foeId, amount, kind) {
  if (!_sender || !foeId || !(Number(amount) > 0)) return;
  try { _sender({ type: 'foeDamage', foeId, amount, kind }); } catch { }
}

export function mountSpellFeedback() { ensureSpellLayer(); }
export function unmountSpellFeedback() {
  if (layer && !layer.isConnected) { layer.remove(); }
  layer = null;
}
