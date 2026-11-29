// @ts-check
import { storeFilterAccepts, storeRarityAccepts, storeMaterialAccepts, storeQuery, storeFilterOptions, storeRarityOptions, storeMaterialOptions } from './storeFilter.js';
import { RARITIES, rarityAttr, lootRarityOn } from '../items/lootRarity.js';
import { pictureNode } from './menuGlyphs.js';
import { SLOT_BOX } from './iconFit.js';
import { typedField } from './workSift.js';
import { t } from './textManager.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const safe = (/** @type {() => any} */ f, /** @type {any} */ or = null) => { try { return f(); } catch { return or; } };

export const freshPackSift = () => ({ query: '', cat: 'all', rarity: 'all', material: 'all', refusedOpen: false, top: 0, offTop: 0 });
/** @typedef {ReturnType<typeof freshPackSift>} PackSift */
/** @typedef {{ key?: string|null, item: any, name: string, sub?: string|null, why?: string|null }} PackEntry */

const siftIsAll = (/** @type {PackSift} */ s) => !storeQuery(s.query) && s.cat === 'all' && s.rarity === 'all' && s.material === 'all';
export function siftEntries(/** @type {PackEntry[]} */ entries, /** @type {PackSift} */ s) {
  if (siftIsAll(s)) return entries;
  const q = storeQuery(s.query);
  return entries.filter((e) => safe(() => storeFilterAccepts(e.item, s.cat) && storeRarityAccepts(e.item, s.rarity) && storeMaterialAccepts(e.item, s.material), false)
    && (!q || String(e.name ?? '').toLowerCase().includes(q)));
}

export const packTierWord = (/** @type {any} */ item) => { const r = safe(() => rarityAttr(item)); return r ? (RARITIES[/** @type {keyof typeof RARITIES} */ (r)]?.label ?? null) : null; };

const marked = (/** @type {HTMLElement} */ n, /** @type {any} */ item) => { const r = safe(() => rarityAttr(item)); if (r) n.setAttribute('data-rarity', r); return n; };

function picOf(/** @type {any} */ item, /** @type {any} */ o, /** @type {number} */ box = SLOT_BOX.row, ask = true) {
  const frame = el('span', `packpick-pic${box === SLOT_BOX.row ? '' : ' packpick-bigpic'}`);
  const pic = ask ? safe(() => o.picture?.(item, o.wake ?? (() => {}), box) ?? null) : null;
  const img = pictureNode(pic, el, 'packpick-img');
  if (img) frame.append(img);
  else frame.className += ' packpick-nopic';
  return frame;
}
function focusKeys(/** @type {PackEntry[]} */ entries) {
  const seen = new Map();
  return new Map(entries.map((e) => {
    const n = (seen.get(e.name) ?? 0) + 1;
    seen.set(e.name, n);
    return [e, e.key ?? `${e.name}#${n}`];
  }));
}
function wordsOf(/** @type {PackEntry} */ e, why = false) {
  const w = el('span', 'packpick-words');
  w.append(el('span', 'packpick-name', e.name));
  if (e.sub) w.append(el('span', 'packpick-sub', e.sub));
  if (why && e.why) w.append(el('span', 'packpick-why', e.why));
  return w;
}

/** @param {{ entries: PackEntry[], chosen: any, sift: PackSift, pick: (item: any) => void, picture?: ((item: any, wake: () => void, box?: number) => ({ src: string, w: number, h: number }|null)) | null, wake?: () => void, label: string, focus: string, empty: string, refusedWhat: string, redraw: () => void, words?: { find?: string, findLabel?: string, none?: string }, }} o */
export function packPickerNode(o) {
  const { sift } = o;
  const ok = o.entries.filter((e) => !e.why), refused = o.entries.filter((e) => e.why);
  const keys = focusKeys(o.entries);
  const box = el('div', 'packpick');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', o.label);
  const grid = el('div', 'packpick-grid');
  const count = el('span', 'packpick-count');
  count.setAttribute('aria-live', 'polite');
  const offList = el('div', 'packpick-grid packpick-offgrid');
  const tilesShown = () => /** @type {HTMLElement[]} */ ([...grid.children].filter((n) => n.tagName === 'BUTTON'));
  const across = () => Math.max(1, safe(() => globalThis.getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length, 1) || 1);
  const walk = (/** @type {HTMLElement} */ from, /** @type {string} */ key) => {
    const all = tilesShown(), i = all.indexOf(from);
    const to = key === 'Home' ? 0 : key === 'End' ? all.length - 1
      : Math.max(0, Math.min(all.length - 1, i + ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: across(), ArrowUp: -across() }[key] ?? 0)));
    if (i < 0 || to === i) return;
    from.setAttribute('tabindex', '-1');
    all[to].setAttribute('tabindex', '0');
    all[to].focus?.();
  };
  const tile = (/** @type {PackEntry} */ e) => {
    const b = /** @type {HTMLButtonElement} */ (marked(el('button', `packpick-tile${e.item === o.chosen ? ' on' : ''}`), e.item));
    b.setAttribute('type', 'button');
    b.setAttribute('tabindex', '-1');
    b.onkeydown = (ev) => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) return;
      ev.preventDefault?.();
      ev.stopPropagation?.();
      walk(b, ev.key);
    };
    b.setAttribute('aria-pressed', e.item === o.chosen ? 'true' : 'false');
    b.setAttribute('data-focus', `${o.focus}|${keys.get(e)}`);
    b.setAttribute('title', e.name);
    b.append(picOf(e.item, o), wordsOf(e));
    // A double press counts once, since its second lands on the tile the first redraw replaced.
    b.onclick = (ev) => { ev?.stopPropagation?.(); if ((ev?.detail ?? 0) > 1) return; o.pick(e.item); };
    return b;
  };
  const offTile = (/** @type {PackEntry} */ e) => {
    const d = marked(el('div', 'packpick-tile off'), e.item);
    d.setAttribute('aria-disabled', 'true');
    d.append(picOf(e.item, o, SLOT_BOX.row, sift.refusedOpen === true), wordsOf(e, true));
    return d;
  };
  const none = () => {
    const p = el('p', 'notice-tip packpick-none', o.words?.none ?? t('pack.pick.none', 'Nothing in your pack matches.'));
    const all = el('button', 'act packpick-all', t('pack.pick.all', 'Show everything'));
    all.setAttribute('type', 'button');
    all.setAttribute('data-focus', `${o.focus}|all`);
    all.onclick = (ev) => { ev?.stopPropagation?.(); Object.assign(sift, { ...freshPackSift(), refusedOpen: sift.refusedOpen }); o.redraw(); };
    p.append(' ', all);
    return p;
  };
  grid.addEventListener?.('scroll', () => { sift.top = grid.scrollTop; });
  offList.addEventListener?.('scroll', () => { sift.offTop = offList.scrollTop; });
  const offShown = () => (ok.length ? siftEntries(refused, sift) : refused);
  const said = el('summary', null);
  said.setAttribute('data-focus', `${o.focus}|refused`);
  const fillOff = () => {
    const off = offShown();
    offList.replaceChildren(...off.map(offTile));
    said.textContent = t('pack.pick.refused', '{what} ({n, number})', { what: o.refusedWhat, n: off.length });
  };
  const refill = (/** @type {boolean} */ moved = true) => {
    if (moved) { sift.top = 0; grid.scrollTop = 0; sift.offTop = 0; offList.scrollTop = 0; }
    const shown = siftEntries(ok, sift);
    grid.replaceChildren(...(shown.length ? shown.map(tile) : [none()]));
    const stop = tilesShown().find((n) => n.getAttribute('aria-pressed') === 'true') ?? tilesShown()[0];
    stop?.setAttribute('tabindex', '0');
    count.textContent = siftIsAll(sift) ? t('pack.pick.many', '{n, plural, one {# item} other {# items}}', { n: ok.length })
      : t('pack.pick.some', '{shown, number} of {n, number}', { shown: shown.length, n: ok.length });
    fillOff();
  };
  if (!ok.length) box.append(el('p', 'notice-tip packpick-empty', o.empty));
  else {
    box.append(siftBar(o, ok.map((e) => e.item), refill, count));
    box.append(grid);
  }
  if (refused.length) {
    const fold = /** @type {any} */ (el('details', 'packpick-refused'));
    fold.open = sift.refusedOpen === true;
    fold.addEventListener?.('toggle', () => {
      const opened = !!fold.open && sift.refusedOpen !== true;
      sift.refusedOpen = !!fold.open;
      if (opened) fillOff();
    });
    fold.append(said, offList);
    box.append(fold);
  }
  const top = sift.top, offTop = sift.offTop ?? 0;
  refill(false);
  // A node scrolls only inside the document, so the saved scrolls are given back after the window draws.
  if (top > 0 || offTop > 0) Promise.resolve().then(() => { grid.scrollTop = top; offList.scrollTop = offTop; });
  return box;
}

function siftBar(/** @type {any} */ o, /** @type {any[]} */ items, /** @type {() => void} */ refill, /** @type {HTMLElement} */ count) {
  const { sift } = o;
  const bar = el('div', 'packpick-bar');
  const find = /** @type {HTMLInputElement} */ (el('input', 'notice-input packpick-find'));
  find.type = 'search';
  find.maxLength = 40;
  find.placeholder = o.words?.find ?? t('pack.pick.find', 'Search your pack');
  find.setAttribute('aria-label', o.words?.findLabel ?? t('pack.pick.findLabel', 'Search your pack by name'));
  find.setAttribute('data-focus', `${o.focus}|find`);
  find.value = sift.query;
  const typed = typedField(find, 120, refill);
  find.oninput = () => { sift.query = find.value; typed(); };
  bar.append(find);
  const menu = (/** @type {Array<{ id: string, label: string, count: number }>} */ options, /** @type {'cat'|'rarity'|'material'} */ key, /** @type {string} */ label) => {
    const s = /** @type {HTMLSelectElement} */ (el('select', 'notice-select packpick-menu'));
    s.setAttribute('aria-label', label);
    s.setAttribute('data-focus', `${o.focus}|${key}`);
    for (const c of options) {
      const opt = /** @type {HTMLOptionElement} */ (el('option', null, c.id === 'all' ? c.label : `${c.label} (${c.count})`));
      opt.value = c.id;
      if (c.id === sift[key]) opt.selected = true;
      s.append(opt);
    }
    s.value = sift[key];
    s.onchange = () => { s.setAttribute('data-chosen', '1'); sift[key] = s.value; refill(); };
    bar.append(s);
  };
  const pages = safe(() => storeFilterOptions(items, sift.cat), []);
  if (pages.length > 2 || sift.cat !== 'all') menu(pages, 'cat', t('pack.pick.page', 'Category'));
  const tiers = lootRarityOn() ? safe(() => storeRarityOptions(items, sift.rarity), []) : [];
  if (tiers.length > 2 || sift.rarity !== 'all') menu(tiers, 'rarity', t('pack.pick.tier', 'Rarity'));
  const metals = safe(() => storeMaterialOptions(items, sift.material), []);
  if (metals.length > 1) menu(metals, 'material', t('pack.pick.metal', 'Material'));
  bar.append(count);
  return bar;
}

/**
 * @param {PackEntry|null} e
 * @param {{ picture?: any, wake?: () => void, look?: ((item: any) => ({ rows: string[], magic: string[] }|null)) | null, none: string }} o
 */
export function packCardNode(e, o) {
  if (!e) return el('p', 'notice-tip packpick-cardnone', o.none);
  const card = marked(el('div', 'packpick-card'), e.item);
  const head = el('div', 'packpick-cardhead');
  const words = el('div', 'packpick-words');
  words.append(el('b', 'packpick-name', e.name));
  if (e.sub) words.append(el('span', 'packpick-sub', e.sub));
  head.append(picOf(e.item, o, SLOT_BOX.grid), words);
  card.append(head);
  const look = safe(() => o.look?.(e.item) ?? null);
  if (look?.rows?.length) {
    const rows = el('div', 'packpick-stats');
    for (const r of look.rows) rows.append(el('span', 'packpick-stat', r));
    card.append(rows);
  }
  if (look?.magic?.length) {
    const ul = el('ul', 'packpick-magic');
    for (const m of look.magic) ul.append(el('li', null, m));
    card.append(ul);
  }
  return card;
}
