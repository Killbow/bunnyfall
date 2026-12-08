import { setPlayerAttackHook } from '../combat/formulas.js';
import { hitBlockFor } from './spellFeedbackIndicators.js';

const RISE_MS = 950;
const BELOW_RETICLE = new Set(['heal', 'perfect']);
let layer = null;
let seq = 0;

export function numberFor(r) {
  if (!r) return null;
  if (r.ineffective) return { kind: 'ineffective', text: 'Ineffective', tag: null };
  if (!r.hit) return { kind: 'miss', text: 'Miss', tag: null };
  if (r.target?.warded) return { kind: 'warded', text: r.target.wardText || 'Warded', tag: null };
  if (r.target?.landsByWord) return null;
  const dmg = Math.max(0, Math.round(r.damage || 0));
  if (dmg === 0) return { kind: 'absorbed', text: '0', tag: null };
  if (r.backstab) return { kind: 'crit', text: String(dmg), tag: 'Backstab' };
  if (r.critical) return { kind: 'crit', text: String(dmg), tag: null };
  return { kind: 'hit', text: String(dmg), tag: null };
}

export function healNumberFor(prev, now) {
  const a = Number(prev), b = Number(now);
  if (prev == null || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  const n = Math.round(b - a);
  return n > 0 ? { kind: 'heal', text: `+${n}`, tag: null } : null;
}

function ensureLayer() {
  if (layer && layer.isConnected) return layer;
  if (typeof document === 'undefined') return null;
  layer = document.getElementById('enhanced-hitnums');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'enhanced-hitnums';
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);
  }
  return layer;
}

export function showNumber(n, { scatter01 = Math.random, target = null } = {}) {
  const host = ensureLayer();
  if (!host || !n) return null;
  const node = document.createElement('span');
  node.className = `hitnum hitnum-${n.kind}`;
  node.textContent = n.text;
  if (n.tag) {
    const tag = document.createElement('small');
    tag.className = 'hitnum-tag';
    tag.textContent = n.tag;
    node.append(tag);
  }
  node.dataset.seq = String(++seq);
  if (!BELOW_RETICLE.has(n.kind)) {
    // The number is the first line of its hit's block: the block rises and fades as one piece and removes it.
    const block = hitBlockFor(host, target);
    if (!block) return null;
    block.prepend(node);
    return node;
  }
  const dx = Math.round((scatter01() * 2 - 1) * 36);
  node.style.setProperty('--dx', `${dx}px`);
  node.style.setProperty('--rise', `${RISE_MS}ms`);
  host.append(node);
  const gone = () => { if (node.isConnected) node.remove(); };
  node.addEventListener('animationend', gone, { once: true });
  setTimeout(gone, RISE_MS + 250);
  return node;
}

export const HIT_TAGS = Object.freeze({ stagger: 'Stagger', hold: 'Holds', open: 'Open', perfect: 'Perfect', weakness: 'Weakness' });
export const TAG_JOIN_MS = 250;
let _lastHit = null;

export function showWord(text, kind = 'word') {
  if (!registered || !text) return null;
  return showNumber({ kind, text: String(text), tag: null });
}

export function tagHit(target, word, { now = Date.now() } = {}) {
  if (!word) return null;
  const l = _lastHit;
  if (l && target != null && l.target === target && now - l.at <= TAG_JOIN_MS && l.node?.isConnected) {
    const tag = document.createElement('small');
    tag.className = 'hitnum-tag';
    tag.textContent = String(word);
    l.node.append(tag);
    return l.node;
  }
  return showWord(word);
}

export function retellHit(target, n, word, { now = Date.now() } = {}) {
  const l = _lastHit;
  if (!l || target == null || l.target !== target || now - l.at > TAG_JOIN_MS || !l.node?.isConnected) return null;
  const first = l.node.firstChild, text = String(Math.max(0, Math.round(n)));
  if (first && first.nodeType === 3) first.textContent = text;
  else if (!first) l.node.textContent = text;
  if (word) { const tag = document.createElement('small'); tag.className = 'hitnum-tag'; tag.textContent = String(word); l.node.append(tag); }
  return l.node;
}

export function showFollowUp(damage, word, target = null) {
  const n = Math.max(0, Math.round(damage || 0));
  if (!registered || !(n > 0) || target?.landsByWord) return null;
  return showNumber({ kind: 'hit', text: String(n), tag: word ? String(word) : null }, { target });
}

let registered = false;
export function mountHitNumbers() {
  if (registered) return;
  registered = true;
  setPlayerAttackHook((r) => {
    const node = showNumber(numberFor(r), { target: r?.target ?? null });
    _lastHit = node && r?.hit && !r.ineffective ? { target: r.target ?? null, node, at: Date.now() } : null;
  });
}
export function unmountHitNumbers() {
  if (!registered) return;
  registered = false;
  _lastHit = null;
  setPlayerAttackHook(null);
  if (layer) { layer.remove(); layer = null; }
}
