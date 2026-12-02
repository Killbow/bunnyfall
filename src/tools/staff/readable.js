// Any server answer drawn for people: field names in words, times relative, gold with separators, player and
// character ids as their names (click to open), nested objects as label lists, lists as sortable tables.
// Pages with their own view use it only for the parts they do not draw themselves.
import { h } from './core.js';
import { pretty, isStamp, TIME_KEY, GOLD_KEY, DAY_KEY, ID_KEYS, NOISE_KEYS, gold, num, dayDate, hourDate, actWords } from './fmt.js';
import { nameOf } from './store.js';
import { openId } from './nav.js';
import { stamp, chip, table, kv, empty } from './ui.js';

/** A player or character id as a link with its name. @param {unknown} id @param {string} [fallback] */
export function who(id, fallback = '') {
  if (typeof id !== 'string' || !id) return fallback || '-';
  const name = nameOf(id) ?? fallback;
  return h('a', { href: '#', class: 'who', title: id, onclick: (/** @type {Event} */ e) => { e.preventDefault(); openId(id); } }, name || `${id.slice(0, 8)}...`);
}

/** One value, drawn by its field name. @param {string} k @param {any} v @param {any} [row] */
export function cell(k, v, row = null) {
  if (v == null || v === '') return '';
  if (typeof v === 'boolean') return v ? chip(pretty(k).toLowerCase(), k === 'banned' || k === 'dead' ? 'bad' : 'on') : '';
  if (typeof v === 'number') {
    if (TIME_KEY.test(k) && isStamp(v)) return stamp(v);
    if (k === 'hour') return hourDate(v);
    if (DAY_KEY.test(k) && v > 10000 && v < 40000) return dayDate(v);
    if (GOLD_KEY.test(k)) return gold(v);
    return num(v);
  }
  if (typeof v === 'string') {
    if (ID_KEYS.includes(k) || /^(char|charId|char_id|targetId)$/.test(k)) {
      const name = row?.[`${k}Name`] ?? row?.[`${k}Handle`] ?? row?.name ?? '';
      return who(v, k === 'char' ? '' : name);
    }
    if (k === 'act') return actWords(v);
    if (k === 'level' && /^(high|medium|low)$/.test(v)) return chip(v, v === 'high' ? 'bad' : v === 'medium' ? 'warn' : '');
    return v;
  }
  if (Array.isArray(v)) {
    if (v.every((x) => x == null || typeof x !== 'object')) return v.join(', ');
    return `${num(v.length)} entries`;
  }
  if (typeof v === 'object') {
    if (typeof v.name === 'string' && (v.id || v.t != null)) return v.id && ID_KEYS.concat(['with']).includes(k) ? who(v.id, v.name) : v.name;
    const parts = Object.entries(v).filter(([, x]) => x != null && x !== '' && typeof x !== 'object').slice(0, 5);
    return parts.map(([a, b]) => `${pretty(a).toLowerCase()} ${typeof b === 'number' ? (GOLD_KEY.test(a) ? gold(b) : num(b)) : b}`).join(' · ');
  }
  return String(v);
}

const isRowList = (/** @type {any} */ v) => Array.isArray(v) && v.some((r) => r && typeof r === 'object' && !Array.isArray(r));
const isPaged = (/** @type {any} */ v) => v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.rows) && 'next' in v;

/** A list of objects as a table, its columns from the rows. @param {any[]} rows @param {{ hide?: string[], onRow?: (r: any) => void }} [o] */
export function rowsTable(rows, o = {}) {
  const hide = new Set([...NOISE_KEYS, ...(o.hide ?? [])]);
  const keys = [...new Set(rows.flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : [])))].filter((k) => !hide.has(k) && !/(Name|Handle)$/.test(k) || ['name', 'actorName'].includes(k));
  const cols = keys.map((k) => ({ key: k, label: pretty(k), get: (/** @type {any} */ r) => { const v = r?.[k]; return v && typeof v === 'object' ? JSON.stringify(v) : v; }, show: (/** @type {any} */ r) => cell(k, r?.[k], r) }));
  return table(rows, cols, { onRow: o.onRow });
}

/**
 * Draw a whole answer. Lists become tables, objects become label lists, `{ rows, next }` sections are unwrapped.
 * @param {any} j
 * @param {{ hide?: string[], title?: boolean }} [o]
 */
export function readable(j, o = {}) {
  if (j == null || typeof j !== 'object') return h('div', null, String(j ?? ''));
  const body = j.data && typeof j.data === 'object' && ('tab' in j || 'target' in j) ? j.data : j;
  const hide = new Set([...NOISE_KEYS, 'ok', 'target', 'tab', ...(o.hide ?? [])]);
  /** @type {[string, any][]} */ const flat = [];
  const blocks = [];
  for (const [k, v] of Object.entries(body)) {
    if (hide.has(k)) continue;
    if (isPaged(v)) blocks.push(h('div', { class: 'block' }, h('h3', null, `${pretty(k)} (${num(v.rows.length)}${v.next != null ? '+' : ''})`), v.rows.length ? rowsTable(v.rows, o) : empty('None.')));
    else if (isRowList(v)) blocks.push(h('div', { class: 'block' }, h('h3', null, `${pretty(k)} (${num(v.length)})`), rowsTable(v, o)));
    else if (Array.isArray(v) && !v.length) blocks.push(h('div', { class: 'block' }, h('h3', null, pretty(k)), empty('None.')));
    else if (v && typeof v === 'object' && !Array.isArray(v) && !(typeof v.name === 'string' && (v.id || v.t != null))) {
      blocks.push(h('div', { class: 'block' }, h('h3', null, pretty(k)), kv(Object.entries(v).filter(([kk]) => !hide.has(kk)).map(([kk, vv]) => [pretty(kk), vv && typeof vv === 'object' && !Array.isArray(vv) ? cell(kk, vv) : cell(kk, vv, v)]))));
    } else flat.push([pretty(k), cell(k, v, body)]);
  }
  return h('div', { class: 'readable' }, flat.length ? kv(flat) : null, blocks);
}
