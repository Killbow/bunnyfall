// @ts-check
// The tracked quest's mark in the 3D view: a diamond over the place the compass points to, with its name and
// distance, shown while that place is in front of the camera.
import { QUEST_MARK_CSS } from './questMarks.js';
import { Z } from './kit/layers.js';

// Closer than this the mark has done its work and steps aside.
export const BEACON_NEAR_M = 8;
// Past this the ground under the mark is not known (its pixel may not be built), so it floats at eye height,
// which reads as the horizon at that range.
export const BEACON_GROUND_M = 400;
export const BEACON_LIFT_M = 4;

/** @param {number} m */
export const beaconDistanceText = (m) => (m < 1000 ? `${Math.max(1, Math.round(m / 5) * 5)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`);

/** @type {{ node: HTMLElement, word: HTMLElement, text: string, left: string, top: string } | null} */
let beacon = null;

function build(doc) {
  const node = doc.createElement('div');
  node.className = 'hud-quest-beacon';
  node.setAttribute('aria-hidden', 'true');
  node.style.cssText = `position:fixed;left:0;top:0;z-index:${Z.hud};pointer-events:none;transform:translate(-50%,-50%);`
    + 'display:none;flex-direction:column;align-items:center';
  const mark = doc.createElement('i');
  mark.style.cssText = 'display:block;box-sizing:border-box;width:14px;height:14px;transform:rotate(45deg);'
    + `border:2px solid ${QUEST_MARK_CSS};background:var(--ui-chip);outline:1px solid var(--ui-outline)`;
  const word = doc.createElement('span');
  word.style.cssText = 'margin-top:7px;padding:1px 6px;white-space:nowrap;font-size:var(--ui-fs-sm);background:var(--ui-chip);'
    + `color:${QUEST_MARK_CSS};text-shadow:var(--ui-text-shadow);box-shadow:0 0 0 1px var(--ui-outline)`;
  node.append(mark, word);
  doc.body.append(node);
  return { node, word, text: '', left: '', top: '' };
}

const hide = () => { if (beacon && beacon.node.style.display !== 'none') beacon.node.style.display = 'none'; };

/**
 * @param {{ mark: { at: number[], label: string } | null, feet: ArrayLike<number> | null, hidden?: boolean,
 *   ground?: (x: number, z: number) => number, project: (p: number[]) => ({ x: number, y: number, front: boolean } | null),
 *   doc?: Document | null }} o
 */
export function drawQuestBeacon({ mark, feet, hidden = false, ground, project, doc = (typeof document === 'undefined' ? null : document) }) {
  if (!mark || !feet || hidden || !doc?.body) { hide(); return; }
  const [x, z] = mark.at;
  const m = Math.hypot(x - feet[0], z - feet[2]);
  if (m < BEACON_NEAR_M) { hide(); return; }
  let y = feet[1] + 1.6;
  if (m < BEACON_GROUND_M) {
    const g = ground?.(x, z);
    if (Number.isFinite(g)) y = /** @type {number} */ (g) + BEACON_LIFT_M;
  }
  const s = project([x, y, z]);
  const w = doc.defaultView?.innerWidth ?? 0, h = doc.defaultView?.innerHeight ?? 0;
  if (!s || !s.front || s.x < 0 || s.y < 0 || s.x > w || s.y > h) { hide(); return; }
  if (!beacon || !beacon.node.isConnected) beacon = build(doc);
  const b = beacon;
  const text = mark.label ? `${mark.label} \u00b7 ${beaconDistanceText(m)}` : beaconDistanceText(m);
  if (b.text !== text) { b.text = text; b.word.textContent = text; }
  const left = `${Math.round(s.x)}px`, top = `${Math.round(s.y)}px`;
  if (b.left !== left) { b.left = left; b.node.style.left = left; }
  if (b.top !== top) { b.top = top; b.node.style.top = top; }
  if (b.node.style.display !== 'flex') b.node.style.display = 'flex';
}
