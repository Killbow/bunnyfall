// @ts-check
// The pinned skills card over the world (src/characters/skillPins.js): each pinned skill's name, value, a bar toward
// its next point and what is still needed. Drawn each HUD frame from ui/hud.js; its sheet is in enhancedStyle.js.
import { skillPins, pinRow } from '../characters/skillPins.js';
import { playerEntity } from '../characters/playerEntity.js';
import { ownMinutes } from '../world/worldTick.js';
import { profBookNow } from './profPages.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';

export const SKILL_PIN_CARD_ID = 'bf-skill-pins';

let card = null;

function build(doc) {
  injectEnhancedStyle(doc);
  injectEnhancedFonts(doc);
  const node = doc.createElement('div');
  node.id = SKILL_PIN_CARD_ID;
  node.className = 'skpin';
  node.setAttribute('aria-hidden', 'true');
  doc.body.append(node);
  return { doc, node, rows: [], sig: '' };
}

function rowNode(doc) {
  const part = (cls) => { const n = doc.createElement('div'); n.className = cls; return n; };
  const row = part('skpin-row');
  const top = part('skpin-top');
  const name = part('skpin-name');
  const value = part('skpin-value');
  top.append(name, value);
  const bar = part('skpin-bar');
  const fill = part('skpin-fill');
  bar.append(fill);
  const text = part('skpin-text');
  row.append(top, bar, text);
  return { row, name, value, fill, text, last: {} };
}

const put = (r, k, n, v) => { if (r.last[k] !== v) { r.last[k] = v; n.textContent = v; } };

function drop() {
  if (!card) return;
  try { card.node.remove(); } catch { }
  card = null;
}

/** @param {{ hidden?: boolean, doc?: Document|null, entity?: any, now?: number|null, book?: any }} [o] */
export function drawSkillPins({ hidden = false, doc = (typeof document === 'undefined' ? null : document), entity = playerEntity, now = null, book } = {}) {
  if (!skillPins.keys.length || !doc?.body || !entity?.chargenDone) { drop(); return null; }
  if (!card || card.doc !== doc) { drop(); card = build(doc); }
  const c = card;
  if (hidden) { if (c.node.style.display !== 'none') c.node.style.display = 'none'; return null; }
  if (c.node.style.display === 'none') c.node.style.display = '';
  const clock = Number.isFinite(now) ? now : ownMinutes();
  const shop = book === undefined ? profBookNow() : book;
  const rows = skillPins.keys.map((k) => pinRow(k, entity, { now: clock, book: shop })).filter(Boolean);
  const sig = rows.map((r) => r.key).join(',');
  if (c.sig !== sig) {
    c.sig = sig;
    c.node.textContent = '';
    c.rows = rows.map(() => rowNode(doc));
    for (const r of c.rows) c.node.append(r.row);
  }
  rows.forEach((m, i) => {
    const r = c.rows[i];
    put(r, 'name', r.name, m.name);
    put(r, 'value', r.value, m.value);
    put(r, 'text', r.text, m.text);
    const w = `${Math.round(m.frac * 1000) / 10}%`;
    if (r.last.w !== w) { r.last.w = w; r.fill.style.width = w; }
    const cls = `skpin-row ${m.tone}`;
    if (r.last.cls !== cls) { r.last.cls = cls; r.row.className = cls; }
  });
  const hud = /** @type {any} */ (doc.querySelector?.('.hud'));
  const scale = hud?.style?.getPropertyValue?.('--hud-scale') || '1';
  if (c.last !== scale) { c.last = scale; c.node.style.setProperty('--hud-scale', scale); }
  return rows;
}

export function _resetSkillPinCardForTests() { drop(); }
