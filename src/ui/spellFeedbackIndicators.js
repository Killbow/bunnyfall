const RISE_MS = 950;
let layer = null;
let seq = 0;

let _projector = null;
/** @param {(pos: number[] | null) => { x: number, y: number } | null} fn */
export function setFoeProjector(fn) { _projector = typeof fn === 'function' ? fn : null; }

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

function placeAt(position) {
  if (position && typeof _projector === 'function') {
    const p = _projector(position);
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return p;
  }
  return null;
}

function showGlyph(kind, text, position) {
  const host = ensureSpellLayer();
  if (!host || !text) return null;
  const node = document.createElement('span');
  node.className = `hitnum hitnum-${kind}`;
  node.textContent = String(text);
  const at = placeAt(position);
  if (at) {
    // Only left and top are set here, because an inline transform would fight the shared hitnum animation.
    node.style.left = `${at.x}px`;
    node.style.top = `${at.y}px`;
  }
  node.style.setProperty('--rise', `${RISE_MS}ms`);
  node.dataset.seq = String(++seq);
  host.append(node);
  const gone = () => { if (node.isConnected) node.remove(); };
  node.addEventListener('animationend', gone, { once: true });
  // A background tab runs no animation, so the timer removes the node when animationend never fires.
  setTimeout(gone, RISE_MS + 250);
  return node;
}

export function showFoeWord(kind, word, opts = {}) {
  if (!word) return null;
  return showGlyph(kind === 'word' ? 'word' : kind, word, opts.position ?? null);
}

export function showFoeDamage(amount, kind) {
  const n = Number(amount);
  if (!(n > 0) || SPELL_DMG_KINDS.indexOf(kind) < 0) return null;
  return showGlyph(kind, `+${Math.round(n)}`, null);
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
