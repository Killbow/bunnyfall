import { showItemHover, hideItemHover, itemChatLabel } from './enhancedInventory.js';
import { rarityColour } from '../items/lootRarity.js';
import { validLootItem } from '../items/loot.js';
import { isEquipped } from '../characters/equip.js';
import { CHAT_ITEMS_MAX } from '../net/wire.js';

export const chatItemOf = (rec) => (rec && typeof rec === 'object' && !Array.isArray(rec) ? validLootItem(rec) : null);

export function chatItemsOf(line) {
  const raw = Array.isArray(line?.items) && line.items.length ? line.items
    : (line?.item ? [line.item] : []);
  return raw.map(chatItemOf).filter(Boolean);
}

/**
 * @param {any} item
 * @param {(tag: string, cls: string, text?: string|null) => any} el
 */
export function chatItemLink(item, el) {
  const link = el('span', 'dfchat-item', `[${itemChatLabel(item)}]`);
  const colour = rarityColour(item);
  if (colour) link.style.color = colour;
  link.addEventListener('mouseenter', () => { if (link.ownerDocument === globalThis.document) showItemHover(item, {}, link, 'shop'); });
  link.addEventListener('mouseleave', () => hideItemHover());
  return link;
}

export function chatTextParts(text, items, el, { plain, mention } = {}) {
  const makePlain = plain ?? ((t) => el('span', 'dfchat-plain', t));
  const pool = (items ?? []).map((item) => ({ label: itemChatLabel(item), item }));
  const out = [];
  let i = 0;
  const words = String(text ?? '');
  while (i < words.length) {
    let bestAt = -1, best = -1, bestLen = 0;
    for (let p = 0; p < pool.length; p++) {
      const slot = pool[p];
      if (!slot) continue;
      const needle = `[${slot.label}]`;
      const at = words.indexOf(needle, i);
      if (at >= 0 && (bestAt < 0 || at < bestAt)) { bestAt = at; best = p; bestLen = needle.length; }
    }
    if (best < 0) {
      const rest = words.slice(i);
      if (rest) out.push(...(mention ? mention(rest) : [makePlain(rest)]));
      break;
    }
    if (bestAt > i) {
      const chunk = words.slice(i, bestAt);
      out.push(...(mention ? mention(chunk) : [makePlain(chunk)]));
    }
    out.push(chatItemLink(pool[best].item, el));
    pool[best] = null;
    i = bestAt + bestLen;
  }
  return out.length ? out : [makePlain(words)];
}

export { hideItemHover as hideChatItemTip };

export function openLinkQuery(text, caret) {
  const before = String(text ?? '').slice(0, Math.max(0, Number(caret) || 0));
  const m = before.match(/\[([^\]\[]*)$/);
  return m ? { start: before.length - m[0].length, query: m[1] } : null;
}

export function matchBagItems(items, query, { limit = Infinity } = {}) {
  const q = String(query ?? '').toLowerCase();
  const scored = [];
  for (const item of items ?? []) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const label = itemChatLabel(item);
    if (!label || label === '?') continue;
    const hay = label.toLowerCase();
    if (q && !hay.includes(q)) continue;
    scored.push({
      item, label,
      equipped: isEquipped(item),
      score: !q || hay.startsWith(q) ? 0 : 1,
    });
  }
  scored.sort((a, b) => (b.equipped ? 1 : 0) - (a.equipped ? 1 : 0) || a.score - b.score || a.label.localeCompare(b.label));
  return Number.isFinite(limit) && limit >= 0 ? scored.slice(0, limit) : scored;
}

export function prunePendingLinks(pending, text, { max = CHAT_ITEMS_MAX } = {}) {
  const words = String(text ?? '');
  const used = new Map();
  const kept = [];
  for (const row of pending ?? []) {
    if (kept.length >= max) break;
    const label = row?.label;
    const item = row?.item;
    if (!label || !item) continue;
    const needle = `[${label}]`;
    let count = 0;
    for (let i = 0; (i = words.indexOf(needle, i)) >= 0; i += needle.length) count++;
    const taken = used.get(label) ?? 0;
    if (taken >= count) continue;
    kept.push(row);
    used.set(label, taken + 1);
  }
  return kept;
}

export function takePendingLinks(pending, text, opts) {
  return prunePendingLinks(pending, text, opts).map((row) => row.item);
}
