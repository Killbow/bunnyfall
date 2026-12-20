// @ts-check
import { t } from '../textManager.js';
import { titleBadge, paintTitle, glyphBadges, glyphSvgNode, TITLE_RGBA, TITLE_GRADIENT, AURA_PAINT, cssRgba } from '../playerBadge.js';
import { profileIconNode } from '../profileIcons.js';
import { inkColour, GRIMOIRE_DRESS } from '../grimoireDress.js';
import {
  WARDROBE_SOURCES, AVAIL_NOW, AVAIL_TAG, sourceName, wordPair, wardrobeEntries, wardrobeEntry, wardrobeName, wardrobeHeld, wardrobeWorn,
  wardrobeCounted, wardrobeKnown, wardrobeAvail, availLine, festivalUntilText,
} from './wardrobeCatalogue.js';

export const WARDROBE_FILTERS = Object.freeze([
  wordPair('all', () => t('coll.filter.all', 'All')),
  wordPair('held', () => t('coll.filter.held', 'Held')),
  wordPair('missing', () => t('coll.filter.missing', 'Not held')),
  wordPair('now', () => t('coll.filter.now', 'Obtainable')),
]);
export function wardrobeFilterPasses(/** @type {string} */ filter, /** @type {any} */ e, /** @type {any} */ wardrobe, nowMs = Date.now()) {
  if (filter === 'held') return wardrobeHeld(e.kind, e.key, wardrobe);
  if (filter === 'missing') return wardrobeKnown(e) && !wardrobeHeld(e.kind, e.key, wardrobe);
  if (filter === 'now') return AVAIL_NOW.includes(wardrobeAvail(e, nowMs));
  return true;
}

let _filter = 'all';
let _open = /** @type {string|null} */ (null);
/** @type {any} */
let _flow = null;
let _rereadOnceAnswered = false;
let _noteKind = /** @type {string|null} */ (null);
export function resetWardrobePart() { _filter = 'all'; _open = null; _flow = null; _rereadOnceAnswered = false; _noteKind = null; }
export function rereadWardrobeAccount() {
  if (!_flow) return;
  if (_flow.busy) { _rereadOnceAnswered = true; return; }
  startRead(_flow);
}
const startRead = (/** @type {any} */ flow) => { Promise.resolve().then(() => flow?.start?.()).catch(() => {}); };
export function openWardrobeRow(/** @type {string} */ kind, /** @type {string} */ key) { _open = `${kind}:${key}`; if (_filter !== 'all') _filter = 'all'; }

/**
 * @param {{ account?: (onChange: () => void) => any }} kit
 * @param {() => void} rerender
 */
export function wardrobeAccount(kit, rerender) {
  if (_flow || typeof kit?.account !== 'function') return _flow;
  const flow = kit.account(() => {
    if (_flow !== flow) return;
    if (_rereadOnceAnswered && !flow.busy) { _rereadOnceAnswered = false; startRead(flow); }
    rerender();
  });
  _flow = flow;
  startRead(flow);
  return flow;
}
export const wardrobeOfFlow = (/** @type {any} */ flow) => (flow?.stage === 'in' ? flow.wardrobe ?? null : null);

export const WARDROBE_PART_CSS = `
.px-sys .coll-acct { font-size: var(--ui-fs-xs, 12px); color: #b8b0a0; margin: 0 0 8px; }
.px-sys .coll-acct .said { color: var(--ui-text); }
.px-sys .coll-acct .fail { color: #ff8a78; }
.px-sys .coll-season { font-size: var(--ui-fs-xs, 12px); color: #a7e08a; margin: 0 0 8px; }
.px-sys .coll-filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 8px; }
.px-sys .coll-filter { padding: 3px 10px; border-width: 2px; border-style: solid; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #b8b0a0; cursor: pointer; }
.px-sys .coll-filter.on { color: var(--ui-accent-hi); }
.px-sys .coll-list { display: flex; flex-direction: column; gap: 2px; margin: 4px 0 10px; }
.px-sys .coll-row { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; align-items: center; gap: 8px; padding: 5px 8px 6px; border-width: 0 0 1px; border-style: solid; text-align: left; cursor: pointer; }
.px-sys .coll-plate { display: inline-block; max-width: 100%; }
.px-sys .coll-word { display: inline; }
.px-sys .coll-row.nopic { grid-template-columns: minmax(0, 1fr) auto; min-height: 36px; }
.px-sys .coll-prev { display: flex; align-items: center; justify-content: center; width: 34px; height: 26px; }
.px-sys .coll-prev svg { display: block; }
.px-sys .coll-nm { min-width: 0; font-size: var(--ui-fs-sm, 14px); color: var(--ui-text); overflow-wrap: anywhere; }
.px-sys .coll-row:not(.held) .coll-prev, .px-sys .coll-row:not(.held) .coll-nm { opacity: 0.8; }
.px-sys .coll-row.on .coll-prev, .px-sys .coll-row.on .coll-nm { opacity: 1; }
.px-sys .coll-tags { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
.px-sys .coll-tag { flex: none; padding: 0 5px; border-width: 1px; border-style: solid; font-size: 10px; line-height: 1.6; letter-spacing: 0.08em; text-transform: uppercase; color: #8b8578; white-space: nowrap; }
.px-sys .coll-tag.is-worn { color: var(--ui-accent-hi); }
.px-sys .coll-tag.is-held { color: #8fc7a0; }
.px-sys .coll-tag.is-char { color: #b8b0a0; }
.px-sys .coll-tag.av-open, .px-sys .coll-tag.av-chance, .px-sys .coll-tag.av-ranked, .px-sys .coll-tag.av-patron { color: #b8b0a0; }
.px-sys .coll-tag.av-seasonal { color: #a7e08a; }
.px-sys .coll-tag.av-retired, .px-sys .coll-tag.av-closed, .px-sys .coll-tag.av-bestowed, .px-sys .coll-tag.av-staff { color: #c49a8a; }
.px-sys .coll-whole { margin: 2px 0 8px; padding: 10px 12px 12px; border-width: 2px; border-style: solid; display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 12px; }
.px-sys .coll-text { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.px-sys .coll-show { display: flex; align-items: flex-start; justify-content: center; padding-top: 2px; }
.px-sys .coll-whole.nopic { grid-template-columns: minmax(0, 1fr); }
.px-sys .coll-text .coll-bigword { font-size: 17px; margin-bottom: 2px; overflow-wrap: anywhere; }
.px-sys .coll-foot { grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.px-sys .coll-foot h5 { margin: 0; }
.px-sys .coll-whole h5 { margin: 4px 0 0; font-size: 11px; font-weight: normal; letter-spacing: 0.1em; text-transform: uppercase; color: var(--ui-accent); }
.px-sys .coll-whole p { margin: 0; font-size: var(--ui-fs-xs, 12px); color: var(--ui-text); }
.px-sys .coll-whole .coll-look { font-style: italic; color: #cfc6b2; }
.px-sys .coll-whole .coll-own { color: #8fc7a0; }
.px-sys .coll-whole .coll-own.no { color: #8b8578; }
.px-sys .coll-withs { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.px-sys .coll-with { padding: 2px 8px; border-width: 2px; border-style: solid; font-size: var(--ui-fs-xs, 12px); color: var(--ui-text); cursor: pointer; }
.px-sys .coll-acts { margin-top: 2px; }
.px-sys .coll-acct .coll-retry { margin-left: 8px; padding: 1px 8px; border-width: 2px; border-style: solid; font-size: 11px; }
.px-sys .coll-wear.busy { opacity: 0.6; cursor: default; }
@media (max-width: 520px) {
  .px-sys .coll-row { grid-template-columns: 30px minmax(0, 1fr); }
  .px-sys .coll-row.nopic { grid-template-columns: minmax(0, 1fr); }
  .px-sys .coll-tags { grid-column: 2; justify-content: flex-start; }
  .px-sys .coll-row.nopic .coll-tags { grid-column: 1; }
  .px-sys .coll-whole { grid-template-columns: minmax(0, 1fr); }
}
`;

export const WARDROBE_THEME_CSS = `
:root[data-plus-theme="stone"] .px-sys .coll-plate { background-color: rgba(10,12,16,0.82); padding: 1px 6px 2px; }
:root[data-plus-theme="stone"] .px-sys .coll-acct, :root[data-plus-theme="stone"] .px-sys .coll-whole .coll-own.no, :root[data-plus-theme="stone"] .px-sys .coll-part .coll-pcount, :root[data-plus-theme="stone"] .px-sys .coll-tag { color: #e2d9c4; }
:root[data-plus-theme="stone"] .px-sys .coll-whole h5 { color: var(--ui-accent-hi); }
:root[data-plus-theme="stone"] .px-sys .coll-tag.is-worn { color: var(--ui-accent-hi); }
:root[data-plus-theme="stone"] .px-sys .coll-tag.is-held, :root[data-plus-theme="stone"] .px-sys .coll-tag.av-seasonal { color: #b9f0a4; }
`;

function paintedWord(el, /** @type {string} */ kind, /** @type {string} */ key, /** @type {string} */ cls) {
  const cell = el('span', cls);
  const plate = el('span', 'coll-plate');
  const word = el('span', 'coll-word', wardrobeName(kind, key));
  const paintKey = kind === 'title' ? key : kind === 'aura' ? AURA_PAINT[/** @type {keyof typeof AURA_PAINT} */ (key)] : null;
  if (paintKey && word.style) {
    paintTitle(word, titleBadge({ title: paintKey }));
    if (globalThis.document?.documentElement?.dataset?.plusDress === GRIMOIRE_DRESS) inkPaint(word);
  }
  plate.append(word);
  cell.append(plate);
  return cell;
}
function inkPaint(/** @type {any} */ word) {
  const ink = (/** @type {string} */ s) => String(s).replace(/#[0-9a-f]{6}\b/gi, (h) => inkColour(h) ?? h);
  for (const k of ['color', 'backgroundImage', 'filter']) if (word.style[k]) word.style[k] = ink(word.style[k]);
}
export function auraRingNode(/** @type {any} */ doc, /** @type {string} */ key, size = 32) {
  if (typeof doc?.createElementNS !== 'function') return null;
  const NS = 'http://www.w3.org/2000/svg';
  const node = (/** @type {string} */ tag, /** @type {Record<string, any>} */ attrs) => { const n = doc.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
  const paint = AURA_PAINT[/** @type {keyof typeof AURA_PAINT} */ (key)];
  const stops = TITLE_GRADIENT[/** @type {keyof typeof TITLE_GRADIENT} */ (paint)] ?? [TITLE_RGBA[/** @type {keyof typeof TITLE_RGBA} */ (paint)], TITLE_RGBA[/** @type {keyof typeof TITLE_RGBA} */ (paint)]];
  const id = `coll-aura-${key}-${++_ringSerial}`;
  const svg = node('svg', { viewBox: '0 0 40 26', width: size, height: Math.round(size * 0.65), class: 'coll-ring', 'aria-hidden': 'true' });
  const defs = node('defs', {});
  const grad = node('linearGradient', { id, x1: '0', y1: '0', x2: '1', y2: '0' });
  stops.forEach((rgba, i) => grad.append(node('stop', { offset: String(stops.length > 1 ? i / (stops.length - 1) : 0), 'stop-color': cssRgba(rgba) ?? '#c08a3e' })));
  defs.append(grad);
  svg.append(defs,
    node('ellipse', { cx: 20, cy: 17, rx: 17, ry: 6.5, fill: `url(#${id})`, opacity: 0.22 }),
    node('ellipse', { cx: 20, cy: 17, rx: 15.5, ry: 5.5, fill: 'none', stroke: `url(#${id})`, 'stroke-width': 2.4 }),
    node('circle', { cx: 13, cy: 9, r: 1.4, fill: `url(#${id})`, opacity: 0.8 }),
    node('circle', { cx: 21, cy: 5, r: 1.1, fill: `url(#${id})`, opacity: 0.65 }),
    node('circle', { cx: 28, cy: 10, r: 1.6, fill: `url(#${id})`, opacity: 0.9 }));
  return svg;
}
let _ringSerial = 0;

function pictureOf(/** @type {any} */ doc, /** @type {string} */ kind, /** @type {string} */ key, size = 24) {
  if (kind === 'aura') return auraRingNode(doc, key, size + 8);
  if (kind === 'icon') return profileIconNode(doc, key, 'coll-icon', size);
  if (kind === 'glyph') {
    const g = glyphBadges({ glyphs: [key] })[0];
    const svg = g ? glyphSvgNode(doc, g, 'coll-glyph', 1.8) : null;
    if (svg) { svg.setAttribute('width', String(size)); svg.setAttribute('height', String(size)); }
    return svg;
  }
  return null;
}

function stateWord(/** @type {string} */ kind, /** @type {any} */ e, /** @type {any} */ wardrobe) {
  if (e.via) return t('coll.state.via', 'With {title}', { title: wardrobeName(kind, e.via) });
  if (wardrobeWorn(kind, e.key, wardrobe)) return kind === 'glyph' ? t('coll.state.shown', 'Shown') : t('coll.state.worn', 'Worn');
  return kind === 'glyph' ? t('coll.state.hidden', 'Hidden') : t('coll.state.held', 'Held');
}

function accountLine(el, /** @type {any} */ flow, /** @type {string} */ kind) {
  if (!flow) return null;
  const p = el('p', 'coll-acct');
  if (flow.stage === 'loading') p.append(el('span', null, t('coll.acct.loading', 'Loading your account…')));
  else if (flow.stage !== 'in') {
    if (flow.error) p.append(el('span', 'fail', flow.error), el('span', null, ' '));
    p.append(el('span', null, t('coll.acct.out', 'Sign in from your profile to see which of these you have unlocked.')));
  }
  else if (!flow.wardrobe) {
    p.append(el('span', 'fail', flow.error || t('coll.acct.none', 'Could not load your account right now.')));
    const again = el('button', 'act coll-retry', t('coll.acct.retry', 'Try again'));
    again.type = 'button';
    again.setAttribute('data-focus', 'coll-retry');
    again.onclick = () => { Promise.resolve(flow.start?.()).catch(() => {}); };
    p.append(again);
  }
  else if (flow.account?.kind === 'guest') {
    p.append(el('span', null, t('coll.acct.guest', 'Guest accounts only have the sprout. Add a username in your profile to earn the rest.')));
  } else {
    p.append(el('span', null, t('coll.acct.scope', 'Shared across all characters on your account.')));
    if (flow.busy) p.append(el('span', null, ' '), el('span', 'said', t('coll.acct.busy', 'Updating your account…')));
    else if (flow.error && _noteKind === kind) p.append(el('span', null, ' '), el('span', 'fail', flow.error));
    else if (flow.note && _noteKind === kind) p.append(el('span', null, ' '), el('span', 'said', flow.note));
  }
  return p;
}

/**
 * @param {any} detail
 * @param {() => void} rerender
 * @param {any} kit
 * @param {string} kind
 * @param {any} flow
 */
export function drawWardrobePart(detail, rerender, kit, kind, flow) {
  const { el, divider } = kit;
  const wardrobe = wardrobeOfFlow(flow);
  const now = typeof kit.now === 'function' ? kit.now() : Date.now();
  const ctx = { el, doc: kit.doc ?? (typeof document === 'undefined' ? null : document), wardrobe, flow, now, rerender, goTo: typeof kit.goTo === 'function' ? kit.goTo : () => {} };
  const line = accountLine(el, flow, kind);
  if (line) detail.append(line);
  const entries = wardrobeEntries(kind);
  const until = festivalUntilText(now);
  if (until && entries.some((e) => e.avail === 'seasonal')) detail.append(el('p', 'coll-season', t('coll.season.on', 'The Witches’ Festival runs until {date}, and festival pieces are available now.', { date: until })));
  if (!wardrobe && (_filter === 'held' || _filter === 'missing')) _filter = 'all';
  detail.append(filterRow(el, rerender, !!wardrobe));
  const shown = entries.filter((e) => wardrobeFilterPasses(_filter, e, wardrobe, now));
  if (!shown.length) { detail.append(el('p', 'px-note', t('coll.none', 'Nothing here.'))); return; }
  for (const [src] of WARDROBE_SOURCES) {
    const rows = shown.filter((e) => e.src === src);
    if (!rows.length) continue;
    const counted = entries.filter((e) => e.src === src && wardrobeCounted(e));
    const held = counted.filter((e) => wardrobeHeld(kind, e.key, wardrobe)).length;
    detail.append(divider(counted.length ? t('coll.group', '{source} · {held}/{total}', { source: sourceName(src), held: wardrobe ? held : '–', total: counted.length }) : sourceName(src)));
    const list = el('div', 'coll-list');
    for (const e of rows) list.append(...rowOf(ctx, e));
    detail.append(list);
  }
}

function filterRow(el, /** @type {() => void} */ rerender, /** @type {boolean} */ read) {
  const row = el('div', 'coll-filters');
  for (const [id, label] of WARDROBE_FILTERS) {
    if (!read && (id === 'held' || id === 'missing')) continue;
    const b = el('button', `coll-filter${id === _filter ? ' on' : ''}`, label());
    b.type = 'button';
    b.setAttribute('data-focus', `coll-filter-${id}`);
    b.setAttribute('aria-pressed', id === _filter ? 'true' : 'false');
    b.onclick = () => { _filter = id; rerender(); };
    row.append(b);
  }
  return row;
}

/** @typedef {{ el: Function, doc: any, wardrobe: any, flow: any, now: number, rerender: () => void, goTo: (kind: string) => void }} PartCtx */

/**
 * @param {PartCtx} ctx
 * @param {any} e
 */
function rowOf(ctx, e) {
  const { el, wardrobe } = ctx;
  const id = `${e.kind}:${e.key}`;
  const held = wardrobeHeld(e.kind, e.key, wardrobe), worn = wardrobeWorn(e.kind, e.key, wardrobe);
  const known = wardrobeKnown(e);
  const row = el('button', `coll-row${e.kind === 'title' ? ' nopic' : ''}${held || !known ? ' held' : ''}${worn ? ' worn' : ''}${_open === id ? ' on' : ''}`);
  row.type = 'button';
  row.dataset.wardrobe = id;
  row.setAttribute('data-focus', `coll-row-${e.kind}-${e.key}`);
  row.setAttribute('aria-expanded', _open === id ? 'true' : 'false');
  const pic = e.kind === 'title' ? null : pictureOf(ctx.doc, e.kind, e.key, 24);
  if (e.kind !== 'title') { const prev = el('span', 'coll-prev'); if (pic) prev.append(pic); row.append(prev); }
  const tags = el('span', 'coll-tags');
  if (held) tags.append(el('span', `coll-tag ${worn ? 'is-worn' : 'is-held'}`, stateWord(e.kind, e, wardrobe)));
  else if (!known) tags.append(el('span', 'coll-tag is-char', t('coll.state.character', 'Per character')));
  const avail = wardrobeAvail(e, ctx.now);
  tags.append(el('span', ['coll-tag', `av-${avail}`].join(' '), AVAIL_TAG[/** @type {keyof typeof AVAIL_TAG} */ (avail)]()));
  row.append(paintedWord(el, e.kind, e.key, 'coll-nm'), tags);
  row.onclick = () => { _open = _open === id ? null : id; ctx.rerender(); if (_open) revealOpened(); };
  return _open === id ? [row, wholeOf(ctx, e)] : [row];
}

/**
 * @param {PartCtx} ctx
 * @param {any} e
 */
function wholeOf(ctx, e) {
  const { el, wardrobe } = ctx;
  const pic = e.kind === 'title' ? null : pictureOf(ctx.doc, e.kind, e.key, 56);
  const box = el('div', `coll-whole${pic ? '' : ' nopic'}`);
  if (pic) { const show = el('div', 'coll-show'); show.append(pic); box.append(show); }
  const text = el('div', 'coll-text');
  text.append(paintedWord(el, e.kind, e.key, 'coll-bigword'));
  if (e.look) text.append(el('p', 'coll-look', e.look()));
  text.append(el('h5', null, t('coll.whole.how', 'How to get it')), el('p', 'coll-how', e.how()));
  text.append(el('h5', null, t('coll.whole.avail', 'Availability')), el('p', 'coll-availline', availLine(e, ctx.now)));
  const held = wardrobeHeld(e.kind, e.key, wardrobe);
  if (!wardrobeKnown(e)) text.append(el('p', 'coll-own', t('coll.whole.character', 'Shown next to your name on a character in that kind of guild. It belongs to that character, not your account.')));
  else if (wardrobe) text.append(el('p', `coll-own${held ? '' : ' no'}`, held ? t('coll.whole.held', 'Your account holds this.') : t('coll.whole.missing', 'Your account does not hold this yet.')));
  box.append(text);
  const foot = el('div', 'coll-foot');
  if (e.with?.length) foot.append(el('h5', null, t('coll.whole.with', 'Comes with')), withRow(ctx, e));
  const act = held && !e.via ? wearPress(el, e, wardrobe, ctx.flow) : null;
  if (act) { const acts = el('div', 'coll-acts'); acts.append(act); foot.append(acts); }
  if (foot.children.length) box.append(foot);
  return box;
}

/**
 * @param {PartCtx} ctx
 * @param {any} e
 */
function withRow(ctx, e) {
  const row = ctx.el('div', 'coll-withs');
  for (const w of e.with) {
    const [kind, key] = w.split(':');
    if (!wardrobeEntry(kind, key)) continue;
    const b = ctx.el('button', 'coll-with', `${WARDROBE_KIND_WORD[/** @type {keyof typeof WARDROBE_KIND_WORD} */ (kind)]()}: ${wardrobeName(kind, key)}`);
    b.type = 'button';
    b.setAttribute('data-focus', `coll-with-${kind}-${key}`);
    b.onclick = () => { openWardrobeRow(kind, key); ctx.goTo(kind); ctx.rerender(); focusRow(kind, key); };
    row.append(b);
  }
  return row;
}
const focusRow = (/** @type {string} */ kind, /** @type {string} */ key) => {
  globalThis.requestAnimationFrame?.(() => {
    const row = /** @type {HTMLElement|null|undefined} */ (globalThis.document?.querySelector?.(`[data-focus="coll-row-${kind}-${key}"]`));
    row?.scrollIntoView?.({ block: 'start' });
    try { row?.focus?.({ preventScroll: true }); } catch { row?.focus?.(); }
  });
};
const revealOpened = () => {
  globalThis.requestAnimationFrame?.(() => globalThis.document?.querySelector?.('.px-sys .coll-whole')?.scrollIntoView?.({ block: 'nearest' }));
};
export const WARDROBE_KIND_WORD = Object.freeze({
  title: () => t('coll.kind.title', 'Title'),
  aura: () => t('coll.kind.aura', 'Aura'),
  icon: () => t('coll.kind.icon', 'Icon'),
  glyph: () => t('coll.kind.glyph', 'Glyph'),
});

function wearPress(el, /** @type {any} */ e, /** @type {any} */ wardrobe, /** @type {any} */ flow) {
  const press = { title: 'equip', aura: 'wearAura', icon: 'wearIcon', glyph: 'toggleGlyph' }[/** @type {'title'|'aura'|'icon'|'glyph'} */ (e.kind)];
  if (flow?.stage !== 'in' || typeof flow[press] !== 'function') return null;
  const worn = wardrobeWorn(e.kind, e.key, wardrobe);
  const word = e.kind === 'glyph'
    ? (worn ? t('coll.wear.hide', 'Hide') : t('coll.wear.show', 'Show'))
    : (worn ? t('coll.wear.off', 'Take off') : t('coll.wear.on', 'Wear'));
  const b = el('button', ['act', 'coll-wear', ...(flow.busy ? ['busy'] : [])].join(' '), word);
  b.type = 'button';
  b.setAttribute('aria-disabled', flow.busy ? 'true' : 'false');
  b.setAttribute('data-focus', `coll-wear-${e.kind}-${e.key}`);
  b.onclick = () => { if (flow.busy) return; _noteKind = e.kind; Promise.resolve(flow[press](e.key)).catch(() => {}); };
  return b;
}
