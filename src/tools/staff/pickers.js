// Picking a character by typing: the search box in the header and the "Who" field of every dialog.
import { h } from './core.js';
import { findChars, loadChars, allChars } from './store.js';
import { field, stateChips } from './ui.js';

/** A character on one line: name, level and class, player, state chips. @param {any} c */
export const charLine = (c) => [h('b', null, c.name), ' ', h('span', { class: 'dim' }, `lvl ${c.level ?? '?'}${c.className ? ` ${c.className}` : ''} · ${c.account?.name ?? ''}`), ' ', ...stateChips(c)];

/**
 * @param {HTMLInputElement} input
 * @param {HTMLElement} drop
 * @param {(c: any) => void} pick
 * @param {{ extra?: (q: string) => { label: string, hint?: string, run: () => void }[] }} [o] more rows (pages, tools)
 */
export function searchBox(input, drop, pick, o = {}) {
  let hi = 0, list = /** @type {{ el: any, run: () => void }[]} */ ([]);
  const draw = () => {
    const q = input.value;
    const extra = (o.extra?.(q) ?? []).map((x) => ({ el: [h('b', null, x.label), x.hint ? h('span', { class: 'dim' }, ` ${x.hint}`) : null], run: x.run }));
    const people = findChars(q, 20).map((c) => ({ el: charLine(c), run: () => pick(c) }));
    list = [...people, ...extra];
    hi = Math.min(hi, Math.max(0, list.length - 1));
    drop.replaceChildren(...list.map((x, i) => h('div', { class: `item${i === hi ? ' hi' : ''}`, onmousedown: (/** @type {Event} */ e) => { e.preventDefault(); choose(x); } }, x.el)));
    if (!list.length && q.trim()) drop.append(h('div', { class: 'item dim' }, allChars().length ? 'No character or page by that name.' : 'Loading the characters...'));
    drop.hidden = !q.trim();
  };
  const choose = (/** @type {{ run: () => void }} */ x) => { drop.hidden = true; input.value = ''; input.blur(); x.run(); };
  input.addEventListener('input', () => { hi = 0; draw(); });
  input.addEventListener('focus', () => { loadChars().then(draw); });
  input.addEventListener('blur', () => setTimeout(() => { drop.hidden = true; }, 120));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { hi = Math.min(hi + 1, list.length - 1); draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { hi = Math.max(hi - 1, 0); draw(); e.preventDefault(); }
    else if (e.key === 'Enter' && list[hi]) choose(list[hi]);
    else if (e.key === 'Escape') { input.value = ''; drop.hidden = true; input.blur(); }
  });
}

/** The "Who" field of a dialog, or nothing when the character is already known. @param {any} c @returns {{ el: any, get: () => any }} */
export function charChooser(c) {
  if (c) return { el: null, get: () => c };
  let picked = /** @type {any} */ (null);
  const input = h('input', { type: 'search', placeholder: 'Type a character or player name...' });
  const drop = h('div', { class: 'drop', hidden: true });
  const shown = h('div', { class: 'dim', style: 'margin-top:4px' }, 'No one picked yet.');
  searchBox(input, drop, (x) => { picked = x; shown.replaceChildren(...charLine(x)); shown.className = 'row'; });
  return { el: field('Who', h('div', { class: 'search', style: 'max-width:none' }, input, drop, shown)), get: () => picked };
}
