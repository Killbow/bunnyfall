// @ts-check
import { codexRows, codexSets, codexCount, codexGilded } from '../items/lootCodex.js';
import { lootRarityOn, powerLine, legendaryById, affixLine, RARITIES } from '../items/lootRarity.js';
import { gildedById } from '../items/gilded.js';
import { setById } from '../items/sigilSets.js';
import { cardsPartShown, drawCardsPart, resetCardsPart, disarmCardsPart, deckCards } from './cardBinderPage.js';
import { collectionOf } from '../cards/iliacItems.js';
import { t } from './textManager.js';
import { wardrobeCount, wordPair } from './collections/wardrobeCatalogue.js';
import { GATHERED_PARTS, isGatheredPart, gatheredCount, drawGatheredPart } from './collections/gatheredPart.js';
import { drawWardrobePart, wardrobeAccount, wardrobeOfFlow, resetWardrobePart, rereadWardrobeAccount, WARDROBE_PART_CSS, WARDROBE_THEME_CSS } from './collections/wardrobePart.js';
import { drawAppearancesPart, resetAppearancesPart, appearancesCount, LOOKS_PART_CSS } from './collections/appearancesPart.js';

export const COLLECTION_PAGE_SECTIONS = Object.freeze([Object.freeze(['collections', 'Collections'])]);
export const COLLECTION_PAGE_STYLE_ID = 'collections-page-css';
export const COLLECTION_PARTS = Object.freeze([
  wordPair('titles', () => t('coll.part.titles', 'Titles')),
  wordPair('auras', () => t('coll.part.auras', 'Auras')),
  wordPair('icons', () => t('coll.part.icons', 'Icons')),
  wordPair('glyphs', () => t('coll.part.glyphs', 'Glyphs')),
  wordPair('appearances', () => t('coll.part.appearances', 'Appearances')),
  wordPair('codex', () => t('coll.part.codex', 'Codex')),
  wordPair('cards', () => t('coll.part.cards', 'Cards')),
  ...GATHERED_PARTS,
]);
export const WARDROBE_PARTS = Object.freeze({ titles: 'title', auras: 'aura', icons: 'icon', glyphs: 'glyph' });
const partOfKind = (/** @type {string} */ kind) => Object.keys(WARDROBE_PARTS).find((id) => WARDROBE_PARTS[/** @type {keyof typeof WARDROBE_PARTS} */ (id)] === kind) ?? null;

export const collectionsPageShown = (_player = null) => true;
export const collectionParts = (player = null) => COLLECTION_PARTS.filter(([id]) => (id === 'codex' ? lootRarityOn() : id === 'cards' ? cardsPartShown(player) : true));

let _part = 'titles';
let _picked = null;
export function resetCollectionsPage() { _part = 'titles'; _picked = null; resetCardsPart(); resetWardrobePart(); resetAppearancesPart(); }
export function disarmCollectionsPage() { disarmCardsPart(); }
export function rereadCollectionsAccount() { rereadWardrobeAccount(); }
export function setCollectionsPart(/** @type {string} */ part) { if (COLLECTION_PARTS.some(([id]) => id === part)) _part = part; }

export const COLLECTION_PAGE_CSS = `
.px-sys .coll-parts { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 6px; margin: 2px 0 12px; }
.px-sys .coll-part { display: flex; flex-direction: column; align-items: stretch; gap: 3px; padding: 6px 9px 7px; border-width: 2px; border-style: solid; text-align: left; color: #b8b0a0; cursor: pointer; }
.px-sys .coll-part .coll-pname { font-size: var(--ui-fs-xs, 12px); letter-spacing: 0.1em; text-transform: uppercase; }
.px-sys .coll-part .coll-pcount { font-size: 11px; color: #8b8578; }
.px-sys .coll-part .px-meter { height: 8px; margin-top: 2px; }
.px-sys .coll-part.on { color: var(--ui-accent-hi); }
.px-sys .coll-part.on .coll-pcount { color: var(--ui-text); }
.px-sys .codex-list { display: flex; flex-direction: column; gap: 4px; margin: 4px 0 10px; }
.px-sys .codex-line { display: flex; justify-content: space-between; gap: 10px; padding: 5px 9px 6px; border-width: 0 0 1px; border-style: solid; text-align: left; cursor: pointer; }
.px-sys .codex-line .nm { font-size: 13px; color: #8b8578; }
.px-sys .codex-line.found .nm { color: #e07a2e; }
.px-sys .codex-line .sub { font-size: 11px; color: #8b8578; text-align: right; }
.px-sys .codex-whole { margin: 2px 0 10px; padding: 8px 12px 10px; border-width: 2px; border-style: solid; list-style: none; font-size: var(--ui-fs-xs, 12px); color: var(--ui-text); }
.px-sys .codex-whole li { margin: 2px 0; }
.px-sys .codex-set { font-size: var(--ui-fs-xs, 12px); color: #bfe8ff; margin: 2px 0 8px; }
.px-sys .codex-set .unfound { color: #8b8578; }
`;
function ensureStyle(doc) {
  if (!doc?.getElementById || doc.getElementById(COLLECTION_PAGE_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = COLLECTION_PAGE_STYLE_ID;
  st.textContent = `${COLLECTION_PAGE_CSS}${WARDROBE_PART_CSS}${WARDROBE_THEME_CSS}${LOOKS_PART_CSS}`;
  doc.head?.appendChild(st);
}

/**
 * @param {any} detail
 * @param {() => void} rerender
 * @param {{el: Function, divider: Function, meter?: Function, player?: any, account?: (onChange: () => void) => any, doc?: any, now?: () => number}} kit
 */
export function drawCollectionsPage(detail, rerender, kit) {
  ensureStyle(typeof document === 'undefined' ? null : document);
  const flow = wardrobeAccount(kit, rerender);
  const parts = collectionParts(kit.player ?? null);
  if (!parts.some(([id]) => id === _part)) _part = parts[0][0];
  detail.append(partTiles(kit, parts, wardrobeOfFlow(flow), rerender));
  const kind = WARDROBE_PARTS[/** @type {keyof typeof WARDROBE_PARTS} */ (_part)];
  const goTo = (/** @type {string} */ k) => { const id = partOfKind(k); if (id) { _part = id; disarmCardsPart(); } };
  if (kind) drawWardrobePart(detail, rerender, { ...kit, goTo }, kind, flow);
  else if (_part === 'appearances') drawAppearancesPart(detail, rerender, kit);
  else if (_part === 'codex') drawCodexPart(detail, rerender, kit);
  else if (isGatheredPart(_part)) drawGatheredPart(detail, kit, _part, wardrobeOfFlow(flow));
  else drawCardsPart(detail, rerender, kit);
}

export function partCount(/** @type {string} */ id, /** @type {any} */ wardrobe, /** @type {any} */ player = null) {
  const kind = WARDROBE_PARTS[/** @type {keyof typeof WARDROBE_PARTS} */ (id)];
  if (kind) { const n = wardrobeCount(kind, wardrobe); return { held: wardrobe ? n.held : null, total: n.total }; }
  if (id === 'appearances') return appearancesCount(player);
  if (isGatheredPart(id)) return gatheredCount(id, wardrobe);
  if (id === 'codex') { const n = codexCount(); return { held: n.gilded + n.legendary + n.aetheric, total: n.gildeds + n.legendaries + n.aetherics }; }
  const have = collectionOf(player?.items);
  const all = deckCards();
  return { held: all.filter((c) => have.has(c.id)).length, total: all.length };
}

function partTiles(/** @type {any} */ kit, /** @type {ReadonlyArray<readonly [string, () => string]>} */ parts, /** @type {any} */ wardrobe, /** @type {() => void} */ rerender) {
  const { el } = kit;
  const sw = el('div', 'coll-parts');
  for (const [id, label] of parts) {
    const n = partCount(id, wardrobe, kit.player ?? null);
    const b = el('button', `coll-part${id === _part ? ' on' : ''}`);
    b.type = 'button';
    b.setAttribute('data-focus', `coll-part-${id}`);
    b.setAttribute('aria-pressed', id === _part ? 'true' : 'false');
    b.append(el('span', 'coll-pname', label()), el('span', 'coll-pcount', t('coll.count', '{held} / {total}', { held: n.held ?? '–', total: n.total })));
    if (typeof kit.meter === 'function') b.append(kit.meter(n.held ?? 0, n.total));
    b.onclick = () => { _part = id; disarmCardsPart(); rerender(); };
    sw.append(b);
  }
  return sw;
}

function drawCodexPart(detail, rerender, { el, divider }) {
  const n = codexCount();
  const rows = codexRows();
  detail.append(divider(t('coll.codex.gilded', 'Gilded · {n} of {total} found', { n: n.gilded, total: n.gildeds })));
  const gilded = el('div', 'codex-list');
  for (const r of codexGilded()) gilded.append(...codexLine(el, r, rerender));
  detail.append(gilded);
  detail.append(divider(t('coll.codex.legendaries', 'Legendaries · {n} of {total} found', { n: n.legendary, total: n.legendaries })));
  const list = el('div', 'codex-list');
  for (const r of rows) list.append(...codexLine(el, r, rerender));
  detail.append(list);
  detail.append(divider(t('coll.codex.aetheric', 'Aetheric · {n} of {total} found', { n: n.aetheric, total: n.aetherics })));
  for (const s of codexSets()) {
    const p = el('p', 'codex-set');
    p.append(el('span', null, t('coll.codex.set', '{name} · {n} of {total}:', { name: setById(s.set)?.name ?? s.set, n: s.pieces.filter((x) => x.found).length, total: s.pieces.length })), el('span', null, ' '));
    s.pieces.forEach((x, i) => { if (i) p.append(el('span', null, ' · ')); p.append(el('span', x.found ? null : 'unfound', x.found ? x.name : '?')); });
    detail.append(p);
  }
}
function codexLine(el, r, rerender) {
  const out = [];
  {
    const line = el('button', `codex-line${r.found ? ' found' : ''}${_picked === r.id ? ' on' : ''}`);
    line.type = 'button';
    line.dataset.record = r.id;
    line.append(el('span', 'nm', r.found ? r.name : t('coll.codex.unfound', 'Unfound')), el('span', 'sub', r.found ? t('coll.codex.foundOn', '{group} · found on day {day}', { group: r.group, day: r.day }) : `${r.group} · ${r.hint}`));
    line.setAttribute('data-focus', `codex-row-${r.id}`);
    line.onclick = () => { _picked = _picked === r.id ? null : r.id; rerender(); };
    if (r.kind === 'gilded' && r.found) line.dataset.rarity = 'gilded';
    out.push(line);
    if (_picked === r.id) out.push(codexWhole(el, r));
  }
  return out;
}
function codexWhole(el, r) {
  const ul = el('ul', 'codex-whole');
  ul.append(el('li', null, `${RARITIES[r.kind]?.label ?? 'Legendary'} · ${r.group}`));
  if (r.found) {
    const rec = r.kind === 'gilded' ? gildedById(r.id) : legendaryById(r.id);
    for (const a of rec?.affixes ?? []) { const line = affixLine({ rarity: r.kind ?? 'legendary', affixes: [a] }, 0); if (line) ul.append(el('li', null, line)); }
    if (r.power) ul.append(el('li', null, powerLine(r.power)));
    if (r.lore) ul.append(el('li', null, r.lore));
    ul.append(el('li', null, t('coll.codex.firstFound', 'First found on day {day}', { day: r.day })));
  } else ul.append(el('li', null, t('coll.codex.notFound', 'Not yet found')));
  if (r.hint) ul.append(el('li', 'codex-hint', r.hint));
  return ul;
}
