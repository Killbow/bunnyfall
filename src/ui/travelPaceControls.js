// @ts-check
import {
  TRAVEL_PACE_DIALS, TRAVEL_PACE_TEXT, PACE_STEPS, OPEN_PACE_MAX, paceNow, paceCanRise, paceOnRoad, stepTravelPace, onTravelPace,
} from '../travel/travelPace.js';
import { travelMapPopUpState, setTravelSpeedCautious } from '../travel/travelMapState.js';

/**
 * @param {Document} doc
 * @param {string} cls
 */
export function buildPaceControls(doc, cls) {
  const el = (tag, c, text = '') => { const n = doc.createElement(tag); n.className = c; if (text) n.textContent = text; return n; };
  const root = el('div', `${cls}-pace`);
  root.setAttribute?.('role', 'group');
  root.setAttribute?.('aria-label', TRAVEL_PACE_TEXT.title);
  root.append(el('div', `${cls}-label ${cls}-pace-title`, TRAVEL_PACE_TEXT.title));
  const rows = {};
  for (const k of TRAVEL_PACE_DIALS) {
    const row = el('div', `${cls}-pace-row`);
    row.title = TRAVEL_PACE_TEXT.tip[k];
    const word = el('span', `${cls}-pace-word`, TRAVEL_PACE_TEXT[k]);
    const down = el('button', `${cls}-pace-step`, '−');
    const num = el('span', `${cls}-pace-num`, '');
    const up = el('button', `${cls}-pace-step`, '+');
    for (const [b, dir, w] of [[down, -1, TRAVEL_PACE_TEXT.slower], [up, 1, TRAVEL_PACE_TEXT.faster]]) {
      b.type = 'button';
      b.setAttribute?.('aria-label', `${w} - ${TRAVEL_PACE_TEXT[k].toLowerCase()}`);
      // A focused button is pressed again by Space, and Space belongs to the world, so these never take focus.
      b.tabIndex = -1;
      b.onpointerdown = (e) => e.preventDefault?.();
      b.onclick = (e) => { e.preventDefault(); e.stopPropagation?.(); stepTravelPace(k, dir); };
    }
    row.append(word, down, num, up);
    rows[k] = { row, down, up, num };
    root.append(row);
  }
  const wayRow = el('div', `${cls}-pace-row`);
  wayRow.title = TRAVEL_PACE_TEXT.tip.way;
  const way = el('button', `${cls}-pace-num ${cls}-pace-way`);
  way.type = 'button';
  way.tabIndex = -1;
  way.onpointerdown = (e) => e.preventDefault?.();
  way.onclick = (e) => { e.preventDefault(); e.stopPropagation?.(); setTravelSpeedCautious(!travelMapPopUpState().speedCautious); paint(); };
  wayRow.append(el('span', `${cls}-pace-word`, TRAVEL_PACE_TEXT.way), way);
  root.append(wayRow);
  const own = (e) => e.stopPropagation?.();
  root.addEventListener?.('mousedown', own);
  root.addEventListener?.('mouseup', own);
  root.addEventListener?.('pointerdown', own);
  const paint = () => {
    for (const k of TRAVEL_PACE_DIALS) {
      const r = rows[k], v = paceNow(k);
      const t = `×${v}`;
      if (r.num.textContent !== t) r.num.textContent = t;
      r.down.disabled = v <= PACE_STEPS[0];
      const rise = paceCanRise(k);
      r.up.disabled = !rise;
      r.up.title = !rise && !paceOnRoad() && v >= OPEN_PACE_MAX ? TRAVEL_PACE_TEXT.roadOnly : `${TRAVEL_PACE_TEXT.faster} - ${TRAVEL_PACE_TEXT[k].toLowerCase()}`;
      r.down.title = `${TRAVEL_PACE_TEXT.slower} - ${TRAVEL_PACE_TEXT[k].toLowerCase()}`;
    }
    const w = travelMapPopUpState().speedCautious ? TRAVEL_PACE_TEXT.cautious : TRAVEL_PACE_TEXT.reckless;
    if (way.textContent !== w) way.textContent = w;
  };
  const stop = onTravelPace(paint);
  paint();
  return { root, paint, dispose: () => stop() };
}

export function paceControlsCss(cls, scope = '') {
  const w = (sel) => `:where(${scope ? `${scope} ` : ''}.${cls}-${sel})`;
  return `
${w('pace')} { display: flex; flex-direction: column; gap: 6px; padding: 9px 14px 10px; }
${w('pace-title')} { padding: 0; }
${w('pace-row')} { display: grid; grid-template-columns: 1fr 30px 66px 30px; align-items: center; gap: 0; min-width: 0; }
${w('pace-word')} { padding-right: 8px; font-size: var(--ui-fs-xs, 12px); letter-spacing: 0.06em; color: var(--bone, var(--ui-text)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${w('pace-num')} { height: 30px; box-sizing: border-box; display: grid; place-items: center; margin: 0 -2px; position: relative; z-index: 1;
  font-size: var(--ui-fs-md, 16px); letter-spacing: 0.04em; font-variant-numeric: lining-nums tabular-nums; color: var(--brass, var(--ui-accent));
  background: rgba(0,0,0,0.38); border: 1px solid color-mix(in srgb, var(--ui-accent) 40%, transparent); }
${w('pace-step')} { pointer-events: auto; height: 30px; padding: 0; cursor: pointer; line-height: 1; font-family: inherit; font-size: var(--ui-fs-md, 16px);
  color: var(--bone, var(--ui-text)); background: rgba(43,50,59,0.9); border: 1px solid color-mix(in srgb, var(--ui-accent) 40%, transparent); border-radius: 2px; }
${w('pace-step')}:hover:not(:disabled) { border-color: var(--verdigris, #4e7f72); color: var(--ui-mark); }
${w('pace-step')}:disabled { cursor: default; color: #6c6552; }
${w('pace-way')} { grid-column: 2 / span 3; margin: 0; pointer-events: auto; cursor: pointer; font-family: inherit; }
`;
}

export const PACE_BOX_ID = 'travel-pace-box';
const PACE_BOX_STYLE_ID = 'travel-pace-box-style';
let box = null;
export function showPaceBox(doc = globalThis.document) {
  if (!doc?.body) return false;
  if (box?.root?.isConnected) return true;
  if (!doc.getElementById?.(PACE_BOX_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = PACE_BOX_STYLE_ID;
    st.textContent = `${paceControlsCss('pbox')}
#${PACE_BOX_ID} { position: fixed; right: 12px; top: 64px; z-index: 30; width: 190px; pointer-events: auto; box-sizing: border-box;
  font-family: system-ui, sans-serif; background: rgba(14,16,19,0.88); border: 1px solid color-mix(in srgb, var(--ui-accent) 50%, transparent); border-radius: 3px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.5); }
#${PACE_BOX_ID} .pbox-label { font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; color: #9a9384; }`;
    (doc.head ?? doc.body).append(st);
  }
  box = buildPaceControls(doc, 'pbox');
  box.root.id = PACE_BOX_ID;
  doc.body.append(box.root);
  return true;
}
export function hidePaceBox() {
  const b = box;
  if (!b) return;
  box = null;
  b.dispose();
  b.root.remove?.();
}
