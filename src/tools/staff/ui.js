// Shared pieces of the staff panel: cards, chips, times, tables that sort and filter, tabs that never show a stale
// answer, dialogs, a typed-name confirmation for acts that cannot be undone, and loading and empty states.
import { h, put, why } from './core.js';
import { when, ago, norm, num } from './fmt.js';

/** A time shown relative, with the exact time on hover. @param {unknown} s */
export const stamp = (s) => h('span', { class: 'stamp', title: when(s) }, ago(s));
/** @param {string} text @param {''|'on'|'bad'|'warn'|'blue'} [kind] @param {string} [title] */
export const chip = (text, kind = '', title = '') => h('span', { class: `chip ${kind}`, title: title || null }, text);
/** @param {string} level 'high'|'medium'|'low' */
export const levelChip = (level) => chip(level, level === 'high' ? 'bad' : level === 'medium' ? 'warn' : '');

/** A character's state chips. @param {any} c */
export const stateChips = (c) => [
  c.playing ? chip('playing', 'on') : c.account?.online ? chip('online', 'on') : null, c.dead ? chip('dead', 'bad') : null,
  c.banned ? chip('banned', 'bad') : null, c.muted ? chip('muted', 'warn') : null, c.frozen ? chip('frozen', 'blue') : null,
  c.held ? chip('trade hold', 'warn', `held: ${c.held}`) : null,
].filter(Boolean);

/**
 * @param {string} title
 * @param {any[]} kids
 * @param {{ actions?: any[], sub?: any, cls?: string, count?: any }} [o]
 */
export function card(title, kids, o = {}) {
  return h('section', { class: `card ${o.cls ?? ''}` },
    title || o.actions ? h('div', { class: 'card-head' }, title ? h('h2', null, title) : null, o.count != null ? h('span', { class: 'big' }, o.count) : null,
      h('span', { class: 'grow' }), ...(o.actions ?? [])) : null,
    o.sub ? h('div', { class: 'dim sub' }, o.sub) : null, kids);
}

/** Grey bars while something loads. @param {number} [n] */
export const skeleton = (n = 4) => h('div', { class: 'skel', 'aria-busy': 'true' }, Array.from({ length: n }, (_, i) => h('div', { class: 'bar', style: `width:${92 - ((i * 23) % 40)}%` })));
/** @param {string} text @param {any} [action] */
export const empty = (text, action = null) => h('div', { class: 'empty' }, h('div', null, text), action);
/** @param {any} j an answer with `error`, or a message @param {() => void} [retry] */
export const errorBox = (j, retry) => h('div', { class: 'error-box' }, h('span', null, typeof j === 'string' ? j : why(j)), retry ? h('button', { onclick: retry }, 'Try again') : null);

/** A label and a value list. @param {[string, any][]} rows */
export const kv = (rows) => h('div', { class: 'kv' }, rows.filter((r) => r && r[1] !== undefined).flatMap(([k, v]) => [h('b', null, k), h('span', null, v == null || v === '' ? '-' : v)]));

/**
 * Fill a box from a request: a skeleton while it runs, the error with a retry if it fails. Drawing is skipped if the
 * box was refilled meanwhile (a newer request owns it).
 * @param {HTMLElement} box
 * @param {() => Promise<any>} get returns an answer; one with `error` shows the error
 * @param {(j: any) => any} draw may return a promise (a view that reads more first)
 */
export async function load(box, get, draw) {
  const token = Symbol('load');
  /** @type {any} */ (box).__load = token;
  if (!box.childElementCount || box.querySelector('.error-box')) put(box, skeleton());
  else box.classList.add('stale');
  const j = await get();
  if (/** @type {any} */ (box).__load !== token) return;
  box.classList.remove('stale');
  if (j?.error) { put(box, errorBox(j, () => load(box, get, draw))); return; }
  const drawn = await draw(j);
  if (/** @type {any} */ (box).__load === token) put(box, drawn);
}

/**
 * Tabs that load lazily; switching never shows an older tab's answer.
 * @param {HTMLElement} into
 * @param {[string, string, ((out: HTMLElement) => any)][]} list key, label, fill(out)
 * @param {{ start?: string, onPick?: (key: string) => void, badges?: Record<string, any> }} [o]
 */
export function tabs(into, list, o = {}) {
  const bar = h('div', { class: 'tabs', role: 'tablist' }), out = h('div', { class: 'tab-body' });
  into.append(bar, out);
  const show = (/** @type {string} */ key) => {
    const t = list.find((x) => x[0] === key) ?? list[0];
    put(bar, list.map(([k, label]) => h('button', { class: k === t[0] ? 'on' : '', role: 'tab', onclick: () => show(k) }, label, o.badges?.[k] ?? null)));
    put(out);
    /** @type {any} */ (out).__load = null;
    t[2](out);
    o.onPick?.(t[0]);
  };
  show(o.start ?? list[0][0]);
  return { show };
}

/**
 * @typedef {{ key: string, label: string, get?: (r: any) => any, show?: (r: any) => any, sort?: boolean, cls?: string, title?: (r: any) => string }} Col
 */
/**
 * A table that sorts by any column and filters by typed text.
 * @param {any[]} rows
 * @param {Col[]} cols
 * @param {{ filter?: boolean, empty?: string, onRow?: (r: any) => void, sortBy?: string, desc?: boolean, max?: number, tools?: any[], rowCls?: (r: any) => string }} [o]
 */
export function table(rows, cols, o = {}) {
  let by = o.sortBy ?? null, desc = o.desc ?? false, q = '';
  const box = h('div', { class: 'tbl' });
  const body = h('div', { class: 'scroll' });
  const count = h('span', { class: 'dim' });
  const val = (/** @type {Col} */ c, /** @type {any} */ r) => (c.get ? c.get(r) : r?.[c.key]);
  const text = (/** @type {any} */ r) => norm(cols.map((c) => { const v = val(c, r); return v == null || typeof v === 'object' ? '' : String(v); }).join(' '));
  const draw = () => {
    let list = q ? rows.filter((r) => text(r).includes(q)) : [...rows];
    const c = cols.find((x) => x.key === by);
    if (c) {
      list.sort((a, b) => {
        const x = val(c, a), y = val(c, b);
        const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true });
        return desc ? -r : r;
      });
    }
    const max = o.max ?? 500;
    count.textContent = rows.length > 8 || q ? `${num(Math.min(list.length, max))}${list.length > max ? ` of ${num(list.length)}` : ''}${q ? ` of ${num(rows.length)}` : ''}` : '';
    if (!list.length) { put(body, empty(q ? 'Nothing matches.' : o.empty ?? 'Nothing here.')); return; }
    put(body, h('table', null,
      h('thead', null, h('tr', null, cols.map((x) => h('th', {
        class: `${x.cls ?? ''}${x.sort === false ? '' : ' sortable'}${x.key === by ? (desc ? ' desc' : ' asc') : ''}`,
        onclick: x.sort === false ? null : () => { if (by === x.key) desc = !desc; else { by = x.key; desc = false; } draw(); },
      }, x.label)))),
      h('tbody', null, list.slice(0, max).map((r) => h('tr', { class: `${o.onRow ? 'click' : ''} ${o.rowCls?.(r) ?? ''}`, onclick: o.onRow ? (/** @type {any} */ e) => { if (!e.target.closest('button, a, input, select')) o.onRow?.(r); } : null },
        cols.map((x) => { const v = x.show ? x.show(r) : val(x, r); return h('td', { class: x.cls ?? '', title: x.title?.(r) ?? (typeof v === 'string' && v.length > 40 ? v : null) }, v); }))))));
  };
  const filter = o.filter !== false && rows.length > 8 ? h('input', { type: 'search', class: 'filter', placeholder: 'Filter...', oninput: (/** @type {any} */ e) => { q = norm(e.target.value).trim(); draw(); } }) : null;
  if (filter || o.tools?.length) box.append(h('div', { class: 'row tbl-tools' }, filter, ...(o.tools ?? []), h('span', { class: 'grow' }), count));
  box.append(body);
  draw();
  return box;
}

/** @param {string} label @param {any} input @param {string} [hint] */
export const field = (label, input, hint = '') => h('label', { class: 'field' }, h('span', null, label), input, hint ? h('small', { class: 'dim' }, hint) : null);
/** @param {[any, string][]} opts @param {any} [v] */
export function sel(opts, v = undefined) {
  const s = h('select', null, opts.map(([val, text]) => h('option', { value: String(val) }, text)));
  if (v !== undefined) s.value = String(v);
  return s;
}

/**
 * A dialog. `act.run` returns a string to show as an error and keep it open, false to stay open quietly, or nothing
 * to close. `act.confirmWord` makes the button wait until that word is typed (acts that cannot be undone).
 * @param {string} title
 * @param {any} sub
 * @param {any[]} body
 * @param {{ label?: string, danger?: boolean, confirmWord?: string, run?: () => Promise<boolean|string|void>, onClose?: () => void }} [act]
 */
export function dialog(title, sub, body, act = {}) {
  const msg = h('span', { class: 'msg dim', role: 'alert' });
  const close = () => { veil.remove(); window.removeEventListener('keydown', onKey, true); act.onClose?.(); };
  const btn = act.run ? h('button', { class: act.danger ? 'danger solid' : 'primary' }, act.label ?? 'OK') : null;
  const typed = act.confirmWord ? h('input', { type: 'text', autocomplete: 'off', placeholder: act.confirmWord }) : null;
  const ready = () => { if (btn && typed) btn.disabled = norm(typed.value).trim() !== norm(act.confirmWord ?? ''); };
  typed?.addEventListener('input', ready);
  const go = async () => {
    if (!btn || btn.disabled) return;
    btn.disabled = true; msg.className = 'msg dim'; msg.textContent = 'Working...';
    let r;
    try { r = await act.run?.(); } catch (e) { r = String(/** @type {any} */ (e)?.message ?? e); }
    btn.disabled = false; ready();
    if (typeof r === 'string') { msg.className = 'msg bad'; msg.textContent = r; return; }
    if (r === false) { msg.textContent = ''; return; }
    close();
  };
  const onKey = (/** @type {KeyboardEvent} */ e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); }
  };
  if (btn) btn.onclick = go;
  const veil = h('div', { class: 'veil', onmousedown: (/** @type {any} */ e) => { if (e.target === veil) close(); } },
    h('div', { class: `dialog${act.danger ? ' danger' : ''}`, role: 'dialog', 'aria-label': title }, h('h3', null, title), sub ? h('div', { class: 'sub' }, sub) : null, body,
      typed ? field(`Type ${act.confirmWord} to confirm`, typed) : null,
      h('div', { class: 'foot' }, msg, h('button', { class: 'ghost', onclick: close }, act.run ? 'Cancel' : 'Close'), btn)));
  document.body.append(veil);
  window.addEventListener('keydown', onKey, true);
  ready();
  /** @type {any} */ (veil.querySelector('input:not([type=checkbox]), textarea, select'))?.focus();
  return { close, msg };
}

/**
 * Ask before an act. Resolves true when confirmed.
 * @param {string} title @param {string} sub @param {{ label?: string, danger?: boolean, confirmWord?: string }} [o]
 * @returns {Promise<boolean>}
 */
export function confirmAct(title, sub, o = {}) {
  return new Promise((resolve) => {
    let ok = false;
    dialog(title, sub, [], { label: o.label ?? 'Yes', danger: o.danger ?? true, confirmWord: o.confirmWord, run: async () => { ok = true; }, onClose: () => resolve(ok) });
  });
}

/** A "Load more" button for answers that page with `next`. @param {() => Promise<void>} more */
export const moreButton = (more) => {
  const b = h('button', { class: 'ghost more', onclick: async () => { b.disabled = true; b.textContent = 'Loading...'; await more(); b.remove(); } }, 'Load more');
  return b;
};
