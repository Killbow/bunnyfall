// @ts-check
import { ILIAC_CARDS, ILIAC_TIERS, cardById } from '../net/iliacCards.js';
import { deckValid, ILIAC_DECK_SIZE, ILIAC_COPIES_MAX, ILIAC_LEGENDARY_COPIES_MAX } from '../net/iliacHand.js';
import { paintIliacCard, paintIliacBack, ILIAC_CARD_ASPECT } from '../render/iliacCardFaces.js';
import { binderOf, binderDecks, collectionOf, deckHeldRefusal, setBinderDeck, dropBinderDeck, DECK_NAME_MAX, BINDER_DECKS_MAX } from '../cards/iliacItems.js';
import { cardRules, cardFlavor } from '../cards/iliacCardWords.js';
import { t, textRevision } from './textManager.js';

export const CARD_BINDER_STYLE_ID = 'card-binder-page-css';
export const CARD_KIND_FILTERS = Object.freeze([['all', 'All'], ['unit', 'Units'], ['spell', 'Spells'], ['prince', 'Princes']]);
export const TILE_H = 112;
export const LARGE_H = 371;
export const DECK_REFUSAL_WORDS = Object.freeze({
  size: 'A deck holds exactly 30 cards.', copies: 'At most two of one card.', legendary: 'At most one of a Legendary or rarer card.',
  'unknown card': 'The deck holds an unknown card.', 'not held': 'Your binder does not hold every card this deck names.',
});

export const deckCards = () => ILIAC_CARDS;
export const cardsPartShown = (/** @type {any} */ player = null) => !!binderOf(player?.items);
export const copiesAllowed = (/** @type {any} */ card) => (ILIAC_TIERS.indexOf(card?.tier) >= ILIAC_TIERS.indexOf('legendary') ? ILIAC_LEGENDARY_COPIES_MAX : ILIAC_COPIES_MAX);

let _filter = 'all';
let _picked = /** @type {string|null} */ (null);
let _editing = /** @type {{i: number, name: string, cards: string[]}|null} */ (null);
let _dropArmed = /** @type {number|null} */ (null);
let _said = /** @type {string|null} */ (null);
export function resetCardsPart() { _filter = 'all'; _picked = null; _editing = null; _dropArmed = null; _said = null; }
export function disarmCardsPart() { _dropArmed = null; }

export const CARD_BINDER_CSS = `
.px-sys .binder-filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }
.px-sys .binder-filter { padding: 1px 9px; border-width: 2px; border-style: solid; font-size: 11px; color: #b8b0a0; cursor: pointer; }
.px-sys .binder-filter.on { color: var(--ui-accent-hi); }
.px-sys .binder-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(${Math.round(TILE_H * ILIAC_CARD_ASPECT)}px, ${Math.round(TILE_H * ILIAC_CARD_ASPECT)}px)); justify-content: start; gap: 8px; margin: 4px 0 10px; }
.px-sys .binder-tile { position: relative; padding: 0; border: none; background: transparent; cursor: pointer; }
.px-sys .binder-tile canvas { display: block; width: ${Math.round(TILE_H * ILIAC_CARD_ASPECT)}px; height: ${TILE_H}px; }
.px-sys .binder-tile.unheld canvas { opacity: 0.32; filter: grayscale(0.8); }
.px-sys .binder-tile.on { outline: 2px solid var(--ui-accent-hi); }
.px-sys .binder-count { position: absolute; right: 3px; top: 3px; padding: 0 4px; font-size: 11px; background: rgba(20,16,10,0.85); color: var(--ui-accent-hi); border: 1px solid #8a6a3a; }
.px-sys .binder-name { font-size: 10px; color: #b8b0a0; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.px-sys .binder-said { font-size: var(--ui-fs-xs, 12px); color: var(--ui-text); margin: 2px 0 8px; }
.px-sys .binder-look { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-start; margin: 4px 0 10px; }
.px-sys .binder-look canvas { display: block; width: ${Math.round(LARGE_H * ILIAC_CARD_ASPECT)}px; height: ${LARGE_H}px; max-width: 100%; height: auto; }
.px-sys .binder-look-text { flex: 1 1 180px; min-width: 0; font-size: 13px; color: var(--ui-text); }
.px-sys .binder-look-text .flavor { font-style: italic; color: #b8b0a0; margin-top: 6px; }
.px-sys .binder-decks { display: flex; flex-direction: column; gap: 4px; margin: 4px 0 10px; }
.px-sys .binder-deck { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 4px 8px; border-width: 2px; border-style: solid; }
.px-sys .binder-deck .nm { flex: 1 1 120px; min-width: 0; font-size: 13px; color: var(--ui-accent-hi); }
.px-sys .binder-deck .why, .px-sys .binder-edit .why { font-size: var(--ui-fs-xs, 12px); color: #d0604f; }
.px-sys .binder-deck .ok, .px-sys .binder-edit .ok { font-size: var(--ui-fs-xs, 12px); color: #9fc28a; }
.px-sys .binder-edit { margin: 4px 0 10px; }
.px-sys .binder-edit input { font: inherit; padding: 2px 6px; margin-right: 6px; border-width: 2px; border-style: solid; color: var(--ui-text); }
.px-sys .binder-deckcards { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0; }
.px-sys .binder-chip { padding: 0 5px; font-size: 11px; border-width: 2px; border-style: solid; color: var(--ui-text); cursor: pointer; }
.px-sys .binder-chip.short { border-color: #d0604f; color: #f0a090; }
@media (pointer: coarse) { .px-sys .binder-filter, .px-sys .binder-chip, .px-sys .coll-part { min-height: 44px; } }
`;
function ensureStyle(doc) {
  if (!doc?.getElementById || doc.getElementById(CARD_BINDER_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = CARD_BINDER_STYLE_ID;
  st.textContent = CARD_BINDER_CSS;
  doc.head?.appendChild(st);
}

const _faces = new Map();
export const FACE_CACHE_MAX = 256;
let _facesRev = -1;
export function cardCanvas(/** @type {any} */ doc, /** @type {any} */ card, h = TILE_H, { picture = false } = {}) {
  if (_facesRev !== textRevision()) { _faces.clear(); _facesRev = textRevision(); }
  const dpr = Math.min(2, Number(globalThis.devicePixelRatio) || 1);
  const key = `${card?.id ?? '?'}|${h}|${dpr}${picture ? '|picture' : ''}`;
  const had = _faces.get(key);
  if (had && had.ownerDocument === doc) return had;
  const cv = doc.createElement('canvas');
  const w = Math.round(h * ILIAC_CARD_ASPECT);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const ctx = cv.getContext?.('2d');
  if (ctx) {
    ctx.scale?.(dpr, dpr);
    try { if (card) paintIliacCard(ctx, card, w, h, undefined, { picture }); else paintIliacBack(ctx, w, h); } catch { }
  }
  if (_faces.size >= FACE_CACHE_MAX) _faces.delete(_faces.keys().next().value);
  _faces.set(key, cv);
  return cv;
}
export function cardCanvasCopy(/** @type {any} */ doc, /** @type {any} */ card, h = TILE_H, { picture = false } = {}) {
  const src = cardCanvas(doc, card, h, { picture });
  const cv = doc.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  cv.getContext?.('2d')?.drawImage?.(src, 0, 0);
  return cv;
}
export function _clearCardFacesForTests() { _faces.clear(); }

export function deckRefusal(/** @type {string[]} */ cards, /** @type {any[]} */ items) {
  return deckValid(cards) ?? deckHeldRefusal(cards, items);
}

/**
 * @param {any} detail
 * @param {() => void} rerender
 * @param {{el: Function, divider: Function, player?: any}} kit
 */
export function drawCardsPart(detail, rerender, kit) {
  const doc = typeof document === 'undefined' ? null : document;
  ensureStyle(doc);
  const { el, divider } = kit;
  const items = kit.player?.items ?? [];
  const binder = binderOf(items);
  if (!binder) { detail.append(el('p', 'px-note', t('cards.binder.none', 'You are not carrying a Card Binder.'))); return; }
  const have = collectionOf(items);
  const all = deckCards();
  const known = all.filter((c) => have.has(c.id));
  const total = known.reduce((s, c) => s + (have.get(c.id) ?? 0), 0);
  if (_editing) drawEditor(detail, rerender, el, items, binder, have);
  else drawDecks(detail, rerender, el, divider, items, binder);
  detail.append(divider(`Collection - ${known.length} of ${all.length} cards (${total} held)`));
  const filters = el('div', 'binder-filters');
  for (const [id, label] of CARD_KIND_FILTERS) {
    const b = el('button', `binder-filter${id === _filter ? ' on' : ''}`, label);
    b.type = 'button';
    b.setAttribute('data-focus', `binder-filter-${id}`);
    b.onclick = () => { _filter = id; _dropArmed = null; rerender(); };
    filters.append(b);
  }
  detail.append(filters);
  if (_said) detail.append(el('p', 'binder-said', _said));
  const look = _picked && !_editing ? cardById(_picked) : null;
  if (look) {
    const box = el('div', 'binder-look');
    if (doc) box.append(cardCanvas(doc, look, LARGE_H));
    const words = el('div', 'binder-look-text');
    words.append(el('div', null, look.name), el('div', null, cardRules(look)));
    const flavor = cardFlavor(look);
    if (flavor) words.append(el('div', 'flavor', flavor));
    box.append(words);
    detail.append(box);
  }
  const grid = el('div', 'binder-grid');
  for (const c of all.filter((x) => _filter === 'all' || x.kind === _filter)) {
    const n = have.get(c.id) ?? 0;
    const tile = el('button', `binder-tile${n ? '' : ' unheld'}${_picked === c.id ? ' on' : ''}`);
    tile.type = 'button';
    tile.dataset.card = c.id;
    tile.setAttribute('data-focus', `binder-card-${c.id}`);
    tile.title = `${c.name} - ${cardRules(c)}`;
    if (doc) tile.append(cardCanvas(doc, c));
    if (n) tile.append(el('span', 'binder-count', `×${n}`));
    tile.append(el('div', 'binder-name', c.name));
    tile.onclick = () => pressCard(c.id, n, rerender);
    grid.append(tile);
  }
  detail.append(grid);
}

const copies = (/** @type {number} */ n, /** @type {string} */ name) => `${n} ${n === 1 ? 'copy' : 'copies'} of ${name}`;
function pressCard(/** @type {string} */ id, /** @type {number} */ held, rerender) {
  const c = cardById(id);
  _picked = id;
  _dropArmed = null;
  if (_editing && c) {
    const inDeck = _editing.cards.filter((x) => x === id).length;
    const cap = copiesAllowed(c);
    if (!held) _said = `Your binder holds no ${c.name}.`;
    else if (_editing.cards.length >= ILIAC_DECK_SIZE) _said = `The deck is full (${ILIAC_DECK_SIZE} cards). Take one out first.`;
    else if (inDeck >= cap) _said = cap === 1 ? `A deck can hold only one ${c.name} because it is Legendary or rarer.` : `A deck holds at most ${cap} of one card.`;
    else if (inDeck >= held) _said = `Your binder's ${copies(held, c.name)} ${held === 1 ? t('cards.binder.is', 'is') : t('cards.binder.areAll', 'are all')} in this deck.`;
    else { _editing.cards = [..._editing.cards, id]; _said = `${c.name} added to the deck (${_editing.cards.length} of ${ILIAC_DECK_SIZE}).`; }
  } else if (c) _said = held ? `You hold ${copies(held, c.name)}.` : `You hold no ${c.name} yet.`;
  rerender();
}

function drawDecks(detail, rerender, el, divider, items, binder) {
  const decks = binderDecks(binder);
  detail.append(divider(`Decks - ${decks.length} of ${BINDER_DECKS_MAX}`));
  const list = el('div', 'binder-decks');
  decks.forEach((d, i) => {
    const row = el('div', 'binder-deck');
    row.dataset.deck = String(i);
    const why = deckRefusal(d.cards, items);
    row.append(el('span', 'nm', d.name), el('span', why ? 'why' : 'ok', why ? DECK_REFUSAL_WORDS[why] ?? t('cards.binder.noPlay', 'This deck cannot be played.') : t('cards.binder.ready', '{n} cards - ready', { n: d.cards.length })));
    const edit = el('button', 'act', t('cards.binder.edit', 'Edit'));
    edit.type = 'button';
    edit.setAttribute('data-focus', `binder-deck-edit-${i}`);
    edit.onclick = () => { _editing = { i, name: d.name, cards: d.cards.slice() }; _said = null; _dropArmed = null; _picked = null; rerender(); };
    const drop = el('button', 'act', _dropArmed === i ? t('cards.binder.deleteIt', 'Delete it') : t('cards.binder.delete', 'Delete'));
    drop.type = 'button';
    drop.setAttribute('data-focus', `binder-deck-drop-${i}`);
    drop.onclick = () => {
      if (_dropArmed !== i) { _dropArmed = i; rerender(); return; }
      dropBinderDeck(binder, i); _dropArmed = null; _said = `${d.name} deleted. Its cards stay in your binder.`; rerender();
    };
    row.append(edit, drop);
    list.append(row);
  });
  detail.append(list);
  if (decks.length < BINDER_DECKS_MAX) {
    const add = el('button', 'act', t('cards.binder.newDeck', 'New deck'));
    add.type = 'button';
    add.setAttribute('data-focus', 'binder-deck-new');
    add.onclick = () => { _editing = { i: decks.length, name: `Deck ${decks.length + 1}`, cards: [] }; _said = t('cards.binder.pressCard', 'Press a card below to add it to the deck.'); _dropArmed = null; _picked = null; rerender(); focusNext(add, ['binder-deck-name']); };
    detail.append(add);
  }
}

function focusNext(/** @type {any} */ node, /** @type {string[]} */ keys) {
  const doc = node?.ownerDocument;
  for (const k of keys) {
    const n = doc?.querySelector?.(`[data-focus="${k}"]`);
    if (!n || n.disabled) continue;
    try { n.focus({ preventScroll: true }); } catch { n.focus?.(); }
    return;
  }
}

function drawEditor(detail, rerender, el, items, binder, have) {
  const e = /** @type {{i: number, name: string, cards: string[]}} */ (_editing);
  const box = el('div', 'binder-edit');
  box.append(el('div', 'px-qverdict', `Building - ${e.cards.length} of ${ILIAC_DECK_SIZE}`));
  const name = el('input');
  name.type = 'text';
  name.maxLength = DECK_NAME_MAX;
  name.value = e.name;
  name.setAttribute('aria-label', t('cards.binder.deckName', 'Deck name'));
  name.setAttribute('data-focus', 'binder-deck-name');
  name.oninput = () => { e.name = String(name.value ?? '').slice(0, DECK_NAME_MAX); };
  box.append(name);
  const chips = el('div', 'binder-deckcards');
  const counts = new Map();
  for (const id of e.cards) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [id, n] of [...counts].sort((a, b) => (cardById(a[0])?.cost ?? 0) - (cardById(b[0])?.cost ?? 0))) {
    const held = have.get(id) ?? 0, nm = cardById(id)?.name ?? id;
    const chip = el('button', `binder-chip${n > held ? ' short' : ''}`, `${nm} ×${n}${n > held ? ` (${held} held)` : ''}`);
    chip.type = 'button';
    chip.dataset.card = id;
    chip.setAttribute('data-focus', `binder-chip-${id}`);
    chip.onclick = () => {
      const k = e.cards.lastIndexOf(id);
      if (k >= 0) e.cards = e.cards.filter((_, j) => j !== k);
      _said = `${nm} removed from the deck (${e.cards.length} of ${ILIAC_DECK_SIZE}).`;
      rerender();
    };
    chips.append(chip);
  }
  box.append(chips);
  const why = deckRefusal(e.cards, items);
  box.append(el('p', why ? 'why' : 'ok', why ? DECK_REFUSAL_WORDS[why] ?? t('cards.binder.noPlay', 'This deck cannot be played.') : t('cards.binder.canPlay', 'This deck can be played.')));
  const keep = el('button', 'act', t('cards.binder.keep', 'Keep deck'));
  keep.type = 'button';
  keep.setAttribute('data-focus', 'binder-deck-keep');
  keep.disabled = !!why;
  keep.onclick = () => {
    if (deckRefusal(e.cards, items)) return;
    const kept = e.name.trim() || `Deck ${e.i + 1}`;
    if (setBinderDeck(binder, e.i, { name: kept, cards: e.cards })) { _said = `${kept} saved to your binder.`; _editing = null; }
    rerender();
    focusNext(keep, [`binder-deck-edit-${e.i}`, 'binder-deck-new']);
  };
  const cancel = el('button', 'act', t('cards.binder.cancel', 'Cancel'));
  cancel.type = 'button';
  cancel.setAttribute('data-focus', 'binder-deck-cancel');
  cancel.onclick = () => { _editing = null; _said = null; rerender(); focusNext(cancel, [`binder-deck-edit-${e.i}`, 'binder-deck-new']); };
  box.append(keep, cancel);
  detail.append(box);
}
