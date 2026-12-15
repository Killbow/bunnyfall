// The in-game Reduced motion switch for every sheet (READ-02). Sheets write their still versions under
// @media (prefers-reduced-motion: reduce), which only the system setting opens. This copies each such rule under
// :root[data-ui-motion="reduced"] (set by motion.js for the switch or the system), into one sheet kept in step as
// sheets are added. The copies are inert while the attribute is off, so they are kept whatever the switch says.
import { mountSheet } from './kitCss.js';

export const MOTION_MIRROR_ID = 'ui-kit-motion-mirror';
const ON = ':root[data-ui-motion="reduced"]';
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
export function mountMotionMirror(doc = globalThis.document) {
  if (!doc?.head || _mounted.has(doc)) return;
  _mounted.add(doc);
  mountSheet(MOTION_MIRROR_ID, '', doc);
  const st = doc.getElementById(MOTION_MIRROR_ID);
  if (!st) return;
  let owed = false;
  const rebuild = () => { owed = false; const css = mirrorReducedCss(doc.styleSheets); if (st.textContent !== css) st.textContent = css; };
  rebuild();
  const MO = doc.defaultView?.MutationObserver;
  if (!MO) return;
  new MO((list) => {
    if (owed || list.every((m) => m.target === st)) return;
    owed = true;
    (doc.defaultView.requestAnimationFrame ?? setTimeout)(rebuild);
  }).observe(doc.head, { childList: true, subtree: true, characterData: true });
}
