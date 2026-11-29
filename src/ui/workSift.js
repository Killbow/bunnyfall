// @ts-check
import { t, currentLocale } from './textManager.js';
import { searchWords, wordsIn } from '../net/marketLaw.js';

export const WORK_KINDS = Object.freeze(['court', 'chapter', 'guild', 'contract', 'commission']);
export const WORK_SORTS = Object.freeze(['ending', 'pay', 'name']);
export const WORK_SHOWN = 40;
export const WORK_FIND_MS = 150;

/**
 * @typedef {{ kind: string, open: boolean, fill: boolean, pay: number, ends: number, name: string, words: string, card: () => HTMLElement }} WorkEntry
 * @typedef {{ kind: string, find: string, fill: boolean, sort: string, shown: number }} WorkSift
 */

/** @returns {WorkSift} */
export const freshSift = () => ({ kind: 'all', find: '', fill: false, sort: WORK_SORTS[0], shown: WORK_SHOWN });

export const wordsOf = (/** @type {Array<string|null|undefined>} */ ...names) => names.filter(Boolean).join(' ').toLowerCase();

const num = (/** @type {number} */ n) => { try { return Number(n).toLocaleString(currentLocale()); } catch { return String(n); } };

/** @param {WorkSift} sift */
function othersOf(sift) {
  const words = searchWords(sift?.find ?? '');
  const named = new Map(WORK_KINDS.map((k) => [k, kindWord(k)]));
  return (/** @type {WorkEntry} */ e) => (!sift?.fill || e.fill) && wordsIn(words, `${e.words} ${named.get(e.kind) ?? ''}`);
}

/**
 * @param {ReadonlyArray<WorkEntry>} entries
 * @param {WorkSift} sift
 * @returns {{ rows: WorkEntry[], matched: number }}
 */
export function siftWork(entries, sift) {
  const kind = WORK_KINDS.includes(sift?.kind) ? sift.kind : 'all';
  const stands = othersOf(sift);
  const kept = entries.filter((e) => (kind === 'all' || e.kind === kind) && stands(e));
  const ends = (/** @type {WorkEntry} */ e) => (Number.isFinite(e.ends) && e.ends > 0 ? e.ends : Infinity);
  /** @type {(a: WorkEntry, b: WorkEntry) => number} */
  const by = sift?.sort === 'pay' ? (a, b) => (Number(b.pay) || 0) - (Number(a.pay) || 0)
    : sift?.sort === 'name' ? (a, b) => a.name.localeCompare(b.name, currentLocale())
      : (a, b) => (ends(a) === ends(b) ? 0 : ends(a) < ends(b) ? -1 : 1);
  const rows = kept.map((e, i) => /** @type {const} */ ([e, i])).sort(([a, i], [b, j]) => (Number(b.open) - Number(a.open)) || by(a, b) || i - j).map(([e]) => e);
  const shown = Number.isSafeInteger(sift?.shown) && sift.shown > 0 ? sift.shown : WORK_SHOWN;
  return { rows: rows.slice(0, shown), matched: rows.length };
}

/**
 * @param {ReadonlyArray<WorkEntry>} entries
 * @param {WorkSift|null} [sift]
 */
export function kindCounts(entries, sift = null) {
  const stands = othersOf(sift ?? freshSift());
  const n = new Map([['all', 0], ...WORK_KINDS.map((k) => /** @type {[string, number]} */ ([k, 0]))]);
  for (const e of entries) {
    if (!n.has(e.kind) || !stands(e)) continue;
    n.set(e.kind, /** @type {number} */ (n.get(e.kind)) + 1);
    n.set('all', /** @type {number} */ (n.get('all')) + 1);
  }
  return n;
}

export const kindWord = (/** @type {string} */ k) => (k === 'court' ? t('notice.sift.court', 'Court writs') : k === 'chapter' ? t('notice.sift.chapter', 'Chapter writs')
  : k === 'guild' ? t('notice.sift.guild', 'Guild writs') : k === 'contract' ? t('notice.sift.contract', 'Guild contracts')
    : k === 'commission' ? t('notice.sift.commission', 'Commissions') : t('notice.sift.all', 'All work'));
export const sortWord = (/** @type {string} */ k) => (k === 'pay' ? t('notice.sift.pay', 'Most Imperial Argents') : k === 'name' ? t('notice.sift.name', 'A to Z')
  : t('notice.sift.ending', 'Ending soonest'));

/**
 * @param {HTMLInputElement} input
 * @param {number} ms
 * @param {() => void} settled
 */
export function typedField(input, ms, settled) {
  /** @type {any} */
  let typing = null;
  let composing = false;
  const rest = () => { clearTimeout(typing); typing = setTimeout(settled, ms); };
  const whole = () => { if (!composing) return; composing = false; input.removeAttribute('data-composing'); };
  // data-composing makes the notice window skip repaints mid-word, which would land the composition twice.
  input.addEventListener('compositionstart', () => { composing = true; clearTimeout(typing); input.setAttribute('data-composing', '1'); });
  input.addEventListener('compositionend', () => { whole(); rest(); });
  input.addEventListener('blur', whole);
  return () => { if (!composing) rest(); };
}

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const select = (/** @type {Array<[string, string]>} */ options, /** @type {string} */ value, /** @type {(v: string) => void} */ onChange, /** @type {string} */ label, /** @type {string} */ focus) => {
  const s = /** @type {HTMLSelectElement} */ (el('select', 'notice-select work-select'));
  s.setAttribute('aria-label', label);
  s.setAttribute('data-focus', focus);
  fillOptions(s, options, value);
  s.onchange = () => onChange(s.value);
  return s;
};
const fillOptions = (/** @type {HTMLSelectElement} */ s, /** @type {Array<[string, string]>} */ options, /** @type {string} */ value) => {
  s.replaceChildren();
  for (const [v, text] of options) { const o = /** @type {HTMLOptionElement} */ (el('option', null, text)); o.value = v; if (v === value) o.selected = true; s.append(o); }
};
const kindOptions = (/** @type {WorkSift} */ sift, /** @type {ReadonlyArray<WorkEntry>} */ entries) => {
  const counts = kindCounts(entries, sift);
  const offered = WORK_KINDS.filter((k) => /** @type {number} */ (counts.get(k)) > 0 || sift.kind === k);
  return /** @type {Array<[string, string]>} */ ([['all', `${kindWord('all')} (${num(/** @type {number} */ (counts.get('all')))})`],
    ...offered.map((k) => [k, `${kindWord(k)} (${num(/** @type {number} */ (counts.get(k)))})`])]);
};

/**
 * @param {WorkSift} sift
 * @param {ReadonlyArray<WorkEntry>} entries
 * @param {() => void} refresh
 */
export function workSiftBar(sift, entries, refresh) {
  const bar = el('div', 'work-sift');
  const changed = () => { sift.shown = WORK_SHOWN; refresh(); };
  bar.append(select(kindOptions(sift, entries), sift.kind, (v) => { sift.kind = v; changed(); }, t('notice.sift.kindLabel', 'Kind of work'), 'worksift|kind'));
  const find = /** @type {HTMLInputElement} */ (el('input', 'notice-input work-find'));
  find.type = 'search';
  find.value = sift.find;
  find.placeholder = t('notice.sift.find', 'Search');
  find.setAttribute('aria-label', t('notice.sift.findLabel', 'Search by material, guild or name'));
  find.setAttribute('data-focus', 'worksift|find');
  const typed = typedField(find, WORK_FIND_MS, changed);
  find.oninput = () => { sift.find = find.value; typed(); };
  bar.append(find);
  const fill = /** @type {HTMLInputElement} */ (el('input'));
  fill.type = 'checkbox';
  fill.checked = !!sift.fill;
  fill.setAttribute('data-focus', 'worksift|fill');
  fill.onchange = () => { sift.fill = fill.checked; changed(); };
  const fillLabel = el('label', 'work-sift-fill');
  fillLabel.append(fill, el('span', null, t('notice.sift.fill', 'Only what I can fill')));
  bar.append(fillLabel);
  bar.append(select(WORK_SORTS.map((k) => /** @type {[string, string]} */ ([k, sortWord(k)])), sift.sort, (v) => { sift.sort = v; changed(); }, t('notice.sift.sortLabel', 'Order the work'), 'worksift|sort'));
  const count = el('span', 'work-sift-count');
  count.setAttribute('aria-live', 'polite');
  bar.append(count);
  return bar;
}

/**
 * @param {HTMLElement} bar
 * @param {WorkSift} sift
 * @param {ReadonlyArray<WorkEntry>} entries
 * @param {number} matched
 * @param {number} shown
 */
export function updateSiftBar(bar, sift, entries, matched, shown) {
  const field = (/** @type {string} */ key) => /** @type {any} */ ([...bar.querySelectorAll('select, input')].find((n) => n.getAttribute('data-focus') === key));
  const kind = field('worksift|kind');
  if (kind) { fillOptions(kind, kindOptions(sift, entries), sift.kind); kind.value = sift.kind; }
  const find = field('worksift|find');
  if (find && find.value !== sift.find) find.value = sift.find;
  const fill = field('worksift|fill');
  if (fill) fill.checked = !!sift.fill;
  const sort = field('worksift|sort');
  if (sort) sort.value = sift.sort;
  const count = bar.querySelector('.work-sift-count');
  if (count) count.textContent = t('notice.sift.count', 'Showing {shown, number} of {total, number}', { shown, total: matched });
}

/**
 * @param {WorkSift} sift
 * @param {number} matched
 * @param {number} shown
 * @param {number} total
 * @param {() => void} refresh
 */
export function workSiftFoot(sift, matched, shown, total, refresh) {
  if (matched > shown) {
    const n = Math.min(WORK_SHOWN, matched - shown);
    const b = /** @type {HTMLButtonElement} */ (el('button', 'act work-sift-more', t('notice.sift.more', 'Show {n, number} more', { n })));
    b.setAttribute('type', 'button');
    b.setAttribute('data-focus', 'worksift|more');
    b.onclick = (e) => {
      e?.stopPropagation?.();
      const slot = b.parentNode;
      sift.shown = shown + WORK_SHOWN;
      refresh();
      /** @type {any} */ (slot?.querySelector?.('.work-sift-more'))?.focus?.({ preventScroll: true });
    };
    return b;
  }
  if (!matched && total) {
    const p = el('p', 'notice-empty work-sift-none', t('notice.sift.none', 'No work matches.'));
    const b = /** @type {HTMLButtonElement} */ (el('button', 'act notice-retry', t('notice.sift.clear', 'Show all work')));
    b.setAttribute('type', 'button');
    b.onclick = (e) => { e?.stopPropagation?.(); Object.assign(sift, freshSift(), { sort: sift.sort }); refresh(); };
    p.append(b);
    return p;
  }
  return null;
}
