// @ts-check
// On-screen marks over the enemies a Detect with its own reach (Hunter's Awareness) senses, walls or not.
import { projectFoePoint, foeHeadPos } from './spellFeedbackIndicators.js';

export const SENSED_STYLE_ID = 'dfsensed-style';
export const SENSED_MAX = 24;
const LIFT = 0.45;

export const SENSED_CSS = `
.dfsensed { position: fixed; inset: 0; pointer-events: none; z-index: 3; overflow: hidden; }
.dfsensed > i { position: absolute; left: 0; top: 0; width: 0; height: 0; will-change: transform;
  border-left: 9px solid transparent; border-right: 9px solid transparent; border-top: 13px solid var(--ui-danger, #c8321e);
  filter: drop-shadow(0 0 1px #fff) drop-shadow(0 0 4px rgba(255, 70, 40, 0.85)); }
`;

let root = null;
/** @type {any[]} */
let marks = [];

function ensure(doc) {
  if (!doc.getElementById(SENSED_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = SENSED_STYLE_ID;
    st.textContent = SENSED_CSS;
    (doc.head ?? doc.documentElement).append(st);
  }
  if (!root || !root.isConnected) {
    root = doc.createElement('div');
    root.className = 'dfsensed';
    doc.body.append(root);
    marks = [];
  }
  return root;
}

/** The point a sensed mark hangs over: the enemy's head when the marker carries it, else its feet plus a body.
 * @param {any} m */
export function sensedPoint(m) {
  const head = foeHeadPos(m?.ref);
  if (head) return [head[0], head[1] + LIFT, head[2]];
  return Number.isFinite(m?.y) ? [m[0], m.y + 1.8 + LIFT, m[1]] : null;
}

/**
 * @param {Array<any> | null} detected detectedMarkers' list; only `sensed` entries are drawn
 * @param {{ hidden?: boolean, scale?: number, doc?: any, project?: (p: number[]) => any }} [opts]
 */
export function drawSensedFoes(detected, { hidden = false, scale = 1, doc = globalThis.document, project = projectFoePoint } = {}) {
  if (!doc?.body) return;
  const list = hidden ? [] : (detected ?? []).filter((m) => m?.sensed).slice(0, SENSED_MAX);
  if (!list.length && !root) return;
  const layer = ensure(doc);
  let used = 0;
  for (const m of list) {
    const p = sensedPoint(m);
    const at = p ? project(p) : null;
    if (!at || at.front === false || !Number.isFinite(at.x) || !Number.isFinite(at.y)) continue;
    let node = marks[used];
    if (!node) { node = doc.createElement('i'); layer.append(node); marks.push(node); }
    if (node.style.display === 'none') node.style.display = '';
    node.style.transform = `translate(${Math.round(at.x - 9)}px, ${Math.round(at.y - 13)}px) scale(${scale})`;
    used++;
  }
  for (let i = used; i < marks.length; i++) if (marks[i].style.display !== 'none') marks[i].style.display = 'none';
}
