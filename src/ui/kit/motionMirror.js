// The in-game Reduced motion switch for every sheet (READ-02). Sheets write their still versions under
// @media (prefers-reduced-motion: reduce), which only the system setting opens. This copies each such rule under
// :root[data-ui-motion="reduced"] (set by motion.js for the switch or the system), into one sheet kept in step as
// sheets are added. The copies are inert while the attribute is off, so they are kept whatever the switch says; the
// doubled :root makes each copy outrank its moving original whatever order the sheets stand in.
import { mountSheet } from './kitCss.js';

export const MOTION_MIRROR_ID = 'ui-kit-motion-mirror';
const ON = ':root[data-ui-motion="reduced"]:root';
const REDUCE = /prefers-reduced-motion:\s*reduce/;

/** One selector list with the switch in front of each selector. */
export function underReduced(selectorText) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i <= selectorText.length; i++) {
    const c = selectorText[i];
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if ((c === ',' && depth === 0) || i === selectorText.length) {
      const sel = selectorText.slice(start, i).trim();
      start = i + 1;
      if (!sel) continue;
      if (sel.startsWith(':root')) out.push(ON + sel.slice(5));
      else if (/^html\b/.test(sel)) out.push(ON + sel.slice(4));
      else out.push(`${ON} ${sel}`);
    }
  }
  return out.join(', ');
}

function copyRules(rules, out) {
  for (const r of rules) {
    if (r.selectorText != null && r.style) out.push(`${underReduced(r.selectorText)} { ${r.style.cssText} }`);
    else if (r.cssText && /^@keyframes|^@-webkit-keyframes/.test(r.cssText)) out.push(r.cssText);
  }
}

/** The mirror's text for these sheets (document.styleSheets, or anything shaped like it). */
export function mirrorReducedCss(sheets) {
  const out = [];
  const walk = (rules) => {
    for (const r of rules ?? []) {
      const cond = r.conditionText ?? r.media?.mediaText ?? '';
      if (r.cssRules && REDUCE.test(cond)) copyRules(r.cssRules, out);
      else if (r.cssRules && !r.selectorText) walk(r.cssRules);   // @supports, other @media
    }
  };
  for (const sheet of sheets ?? []) {
    if (sheet?.ownerNode?.id === MOTION_MIRROR_ID) continue;
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }   // another origin's sheet
    walk(rules);
  }
  return out.join('\n');
}

const _mounted = new WeakSet();
const isSheet = (n) => n?.nodeName === 'STYLE' || (n?.nodeName === 'LINK' && /stylesheet/i.test(n.rel ?? ''));
export function mountMotionMirror(doc = globalThis.document) {
  if (!doc?.head || _mounted.has(doc)) return;
  _mounted.add(doc);
  mountSheet(MOTION_MIRROR_ID, '', doc);
  const st = doc.getElementById(MOTION_MIRROR_ID);
  if (!st) return;
  let timer = null;
  const rebuild = () => { timer = null; const css = mirrorReducedCss(doc.styleSheets); if (st.textContent !== css) st.textContent = css; };
  rebuild();
  const MO = doc.defaultView?.MutationObserver;
  if (!MO) return;
  // Only a sheet added to the head is news: never the mirror itself, never text changing inside a sheet (some HUD
  // sheets are rewritten every frame), and the mirror never moves, so no other keeper of the head is woken by it.
  new MO((list) => {
    if (timer != null || !list.some((m) => [...m.addedNodes].some((n) => n !== st && isSheet(n)))) return;
    timer = (doc.defaultView.setTimeout ?? setTimeout)(rebuild, 250);
  }).observe(doc.head, { childList: true });
}
