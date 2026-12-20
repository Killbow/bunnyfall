// @ts-check
import { drawAdoptSection, resetAdoptPage } from './adoptHeirPage.js';
import { layoutTree } from '../systems/legacy/tree.js';
import { MODELS, NO_LINEAGE, personOf, currentOf, isAlive, parentsOf, childrenOf, siblingsOf, fullNameOf, BLOOD_MAX, HEARTH_MAX, ESTATE_SHARE, ESTATE_MAX } from '../systems/legacy/family.js';
import { ageOf, spanOf, isElder, isSpent, ELDER_SHARE } from '../systems/legacy/age.js';
import { SKILL_NAMES } from '../characters/skills.js';
import { STAT_KEYS_ORDER } from '../characters/statMods.js';
import { homeOf, familyHome, sameHouse } from '../systems/legacy/household.js';
import { houseLine } from '../net/houseLaw.js';
import { houseWord } from '../systems/legacy/houseName.js';
import { facePose } from '../systems/legacy/facePose.js';
import { optionPath } from './settingsMap.js';
import { HEIRLOOM_DAMAGE_PER_GEN, HEIRLOOM_ARMOR_PER_GEN, HEIRLOOM_GEN_MAX, REMAINS_GOLD_SHARE, REMAINS_GOLD_MAX, BLESSING_POINTS, BLESSING_SKILL_MAX } from '../systems/legacy/heirloom.js';
import { AFFECTION_MAX, CHILD_DAYS, CHILD_CHANCE, CHILDREN_MAX } from '../systems/legacy/marriage.js';
import { GIFT_GOLD, KISS_AT } from '../systems/legacy/courtDeeds.js';
import { FRIEND_AT } from '../systems/livingWorld/relations.js';
import { legacySettings } from '../systems/legacy/settings.js';
import { capturePointer } from './pointerCapture.js';
import { t } from './textManager.js';

export const FAMILY_PAGE_SECTIONS = Object.freeze([
  Object.freeze(['tree', 'Family Tree']), Object.freeze(['house', 'The House']), Object.freeze(['hall', 'Hall of Ancestors']),
  Object.freeze(['guide', 'How it works']),
]);
export const FAMILY_STYLE_ID = 'family-pages-css';
export const FAMILY_HOWTO_WORDS = 'New to the family? How it works';

export const TREE_NODE_W = 78;
export const TREE_NODE_H = 96;
export const TREE_SLOT_W = 100;
export const TREE_ROW_H = 136;
export const TREE_ZOOM_MIN = 0.4;
export const TREE_ZOOM_MAX = 1.6;
export const TREE_ZOOM_STEP = 1.12;

/** @typedef {Object} FamilyProvider
 * @property {() => boolean} on
 * @property {() => any} family
 * @property {() => number} lived
 * @property {() => any} [past]
 * @property {(pose:any) => Promise<{width:number, height:number, colors:Uint8Array, scale?:number}|null>} [faces]
 * @property {(id:number) => string|null} switchRefusal
 * @property {() => string|null} [mantleRefusal]
 * @property {(id:number) => {ok:boolean, why?:string}} switchTo
 * @property {() => {ok:boolean, why?:string}} [passMantle]
 * @property {() => any[]} [hall]
 * @property {(minutes:number) => string} [date]
 * @property {() => boolean} [inWorld]
 * @property {() => boolean} [livingWorld]
 * @property {(house:any) => boolean} [markHome]
 * @property {() => ({region:string, loc:string}|null)} [familySeatHere]
 * @property {() => {ok:boolean, why?:string}} [moveFamilySeat]
 * @property {() => (string|null)} [choice]
 * @property {() => boolean} [online] */
let _provider = /** @type {FamilyProvider|null} */ (null);
export function setFamilyProvider(p) { _provider = p ?? null; }
export const familyProvider = () => _provider;

let _sel = null;
let _zoom = 1;
let _pan = null;
let _said = null;
let _armed = null;
let _homeSaid = null;
let _seatSaid = null;
export const SEAT_HINT = 'To move the family seat, stand anywhere in another town, or at a home your family owns.';
export function resetFamilyPages() { resetAdoptPage(); _sel = null; _zoom = 1; _pan = null; _said = null; _armed = null; _homeSaid = null; _seatSaid = null; }
export function disarmFamilyPages() { _said = null; _armed = null; _seatSaid = null; }

export const FAMILY_CSS = `
.px-sys .fam-wrap { display: flex; gap: 12px; align-items: flex-start; min-height: 360px; }   /* AUDIT LEGACY U6: the tree no taller than its own height - the card scrolls, the tree's tools stay in view */
.px-sys .fam-view { position: relative; flex: 1 1 auto; min-width: 0; height: min(400px, 62vh); min-height: 260px; overflow: hidden; cursor: grab;
  border-width: 2px; border-style: solid; box-sizing: border-box; touch-action: none; user-select: none; }
.px-sys .fam-view.dragging { cursor: grabbing; }
.px-sys .fam-stage { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
.px-sys .fam-lines { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; }
.px-sys .fam-lines path { fill: none; stroke: #7a5424; stroke-width: 3; }
.px-sys .fam-lines path.wed { stroke: #c08a3e; stroke-dasharray: 2 4; }
.px-sys .fam-node { position: absolute; width: ${TREE_NODE_W}px; height: ${TREE_NODE_H}px; box-sizing: border-box; padding: 4px 3px 3px;
  display: flex; flex-direction: column; align-items: center; gap: 2px; cursor: pointer; border-width: 2px; border-style: solid; }
.px-sys .fam-node.on { outline: 2px solid var(--ui-accent-hi); outline-offset: 1px; }
/* AUDIT LEGACY II U5: the keyboard's place is seen - the kit's panel rule takes every outline, and a kin link wore none */
.px-sys .fam-node:focus-visible { outline: 2px dashed var(--ui-accent-hi); outline-offset: 2px; }
.px-sys .fam-kin button:focus-visible { outline: 1px solid var(--ui-accent-hi); outline-offset: 2px; }
.px-sys .fam-node.dead { filter: grayscale(1) brightness(0.62); }
.px-sys .fam-node.played .fam-nname { color: var(--ui-accent-hi); }
.px-sys .fam-face { width: 48px; height: 52px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.px-sys .fam-face canvas { image-rendering: pixelated; max-width: 100%; max-height: 100%; }
.px-sys .fam-face .fam-glyph { font-size: 22px; color: #8b8578; }
/* AUDIT PLAIN-UI U6: a long name on two lines - one line cut four names in seven at 12px */
.px-sys .fam-nname { font-size: var(--ui-fs-xs, 12px); line-height: 1.15; color: #e2d9c4; text-align: center; max-width: 100%; overflow: hidden; overflow-wrap: anywhere;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.px-sys .fam-mark { position: absolute; top: 2px; right: 3px; font-size: 13px; color: var(--ui-accent); }
.px-sys .fam-mark.dead { color: #b8b0a0; }
.px-sys .fam-tools { position: absolute; right: 6px; top: 6px; display: flex; gap: 4px; z-index: 1; }
.px-sys .fam-tools .act { min-width: 30px; padding: 2px 6px; }
/* AUDIT PLAIN-UI U7: beside the tree the card keeps its width - at 300px the tree kept three plates at 1280 */
.px-sys .fam-card { flex: 0 0 268px; max-width: 268px; box-sizing: border-box; padding: 9px 11px 10px; border-width: 2px; border-style: solid;
  display: flex; flex-direction: column; gap: 6px; text-align: left; overflow-y: auto; max-height: min(400px, 62vh); }
.px-sys .fam-card .fam-top { display: grid; grid-template-columns: 60px 1fr; gap: 9px; align-items: center; }
.px-sys .fam-card .fam-face { width: 60px; height: 64px; border-width: 2px; border-style: solid; box-sizing: border-box; }
.px-sys .fam-card h3 { margin: 0; font-size: 18px; color: var(--ui-accent-hi); overflow-wrap: anywhere; }
.px-sys .fam-sub { font-size: var(--ui-fs-sm, 14px); color: #b8b0a0; }
.px-sys .fam-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.px-sys .fam-chip { padding: 0 5px; border-width: 1px; border-style: solid; font-size: var(--ui-fs-xs, 12px); line-height: 1.5; letter-spacing: 0.1em; text-transform: uppercase; color: #8fc7a0; }
.px-sys .fam-chip.dead { color: #b8b0a0; }
.px-sys .fam-chip.elder { color: #e0b46a; }
.px-sys .fam-chip.blood { color: #e08a7a; }
.px-sys .fam-grid { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; font-size: var(--ui-fs-sm, 14px); }
.px-sys .fam-grid .k { color: #b8b0a0; } .px-sys .fam-grid .v { color: #e2d9c4; text-align: right; }
.px-sys .fam-h { margin: 4px 0 0; font-size: 13px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ui-accent); }
.px-sys .fam-kin { font-size: var(--ui-fs-sm, 14px); color: #e2d9c4; }
.px-sys .fam-kin button { all: unset; cursor: pointer; color: var(--ui-accent-hi); text-decoration: underline dotted; display: inline-block; padding: 5px 0; }   /* AUDIT LEGACY II U13: a finger's target */
.px-sys .fam-acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.px-sys .fam-said { color: #8fc7a0; font-size: var(--ui-fs-sm, 14px); } .px-sys .fam-why { color: #e08a7a; font-size: var(--ui-fs-sm, 14px); }
.px-sys .fam-hall { display: flex; flex-direction: column; gap: 8px; }
.px-sys .fam-hallrow { padding: 7px 10px 8px; border-width: 2px; border-style: solid; box-sizing: border-box; text-align: left; }
.px-sys .fam-hallrow .fam-makehome { margin-top: 6px; }
.px-sys .fam-howto { margin: 0 0 8px; }
.px-sys .fam-guide { margin: 0; padding: 0 0 0 22px; text-align: left; }
.px-sys .fam-guide li { margin: 0 0 10px; font-size: 15px; line-height: 1.5; color: #e2d9c4; }
.px-sys .fam-guide b { color: var(--ui-accent-hi); font-weight: normal; }
@media (max-width: 720px) { .px-sys .fam-wrap { flex-direction: column; align-items: stretch; } .px-sys .fam-card { max-width: none; flex-basis: auto; max-height: none; } }
/* AUDIT LEGACY III U3: STACKED BY THE PANE, never the viewport alone - beside the pause rail the detail pane is 380-550px
   wide from a 721px window up, and the card beside the tree left it a keyhole (74px at 721, its Zoom in clipped out of
   reach). Under 560px of pane the card goes below the tree, which keeps the whole width */
.px-sys .fam-page { container: fampage / inline-size; }
@container fampage (max-width: 560px) { .px-sys .fam-wrap { flex-direction: column; align-items: stretch; } .px-sys .fam-card { max-width: none; flex-basis: auto; max-height: none; } }
`;
export function ensureFamilyStyle(doc = typeof document === 'undefined' ? null : document) {
  if (!doc?.getElementById || doc.getElementById(FAMILY_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = FAMILY_STYLE_ID;
  st.textContent = FAMILY_CSS;
  (doc.head ?? doc.body)?.append(st);
}

const RACE_WORDS = Object.freeze({ Breton: 'Breton', Redguard: 'Redguard', Nord: 'Nord', DarkElf: 'Dark Elf', HighElf: 'High Elf', WoodElf: 'Wood Elf', Khajiit: 'Khajiit', Argonian: 'Argonian' });
export const raceWord = (race) => RACE_WORDS[race] ?? String(race ?? '');
export const modelWord = (m) => (m === MODELS.bloodline ? t('legacy.family.bloodline', 'Bloodline') : t('legacy.family.enduring', 'Enduring'));
export const houseTitle = (surname) => (houseWord(surname) ? t('legacy.family.houseOf', 'The House of {name}', { name: houseWord(surname) }) : t('legacy.family.house', 'The House'));
export const modelLine = (m) => (m === MODELS.bloodline
  ? t('legacy.family.modelBloodline', 'A Bloodline: every death is final. When one of the house falls, another of the blood carries on, or the line ends.')
  : t('legacy.family.modelEnduring', 'An Enduring line: a death is not the end, but it costs years. When a life’s span is spent, the mantle passes on.'));

export function personChips(family, p, livedNow) {
  const out = [];
  if (!p) return out;
  if (p.died) out.push({ cls: 'dead', text: p.died.cause === 'years' ? t('legacy.family.diedOfYears', 'Died of years') : p.died.cause === 'gone' ? t('legacy.family.goneRealm', 'Gone from the realm') : t('legacy.family.fallen', 'Fallen') });
  const rest = p.died ? (family.remains ?? []).find((r) => r.of === p.id) : null;
  if (rest?.state === 'rested') out.push({ cls: '', text: t('legacy.family.atPeace', 'At peace') });
  else if (rest) out.push({ cls: 'dead', text: rest.state === 'taken' ? t('legacy.family.carriedHome', 'Carried home') : t('legacy.family.lieUnclaimed', 'Lies unclaimed') });
  else if (p.id === family.currentId) out.push({ cls: '', text: 'Played' });
  else if (p.retired != null) out.push({ cls: 'elder', text: 'Retired' });
  if (!p.died && family.model === MODELS.enduring && isElder(p, p.id === family.currentId ? livedNow : p.lived)) out.push({ cls: 'elder', text: 'Elder' });
  if (p.kind === 'resident') out.push({ cls: '', text: t('legacy.family.wedInto', 'Wed into the house') });
  if (p.kind === 'player') out.push({ cls: '', text: t('legacy.family.wedFrom', 'Wed from another house') });
  if (!p.died && p.minor) out.push({ cls: '', text: t('legacy.family.child', 'A child') });
  if (!p.died && p.characterId == null && p.id !== family.currentId && p.kind === 'member') out.push({ cls: 'blood', text: t('legacy.family.notYetPlayed', 'Not yet played') });
  if (!p.died && p.kind === 'member' && family.model === MODELS.bloodline && p.heir === true) out.push({ cls: 'blood', text: t('legacy.family.hasHeir', 'Has an heir') });
  return out;
}

export function ageWord(family, p, lived) {
  if ((p.kind ?? 'member') !== 'member' || (p.minor && !p.died)) return null;
  if (p.died) return `${ageOf(p, lived)} at death`;
  return family.model === MODELS.enduring ? `${ageOf(p, lived)} of ${spanOf(p.race)}` : null;
}
const endedAtLabel = (cause) => (cause === 'fell' || cause === 'slain' ? t('legacy.family.fellAt', 'Fell at') : t('legacy.family.diedAt', 'Died at'));

export const SHEET_HOUSE_TEXT = Object.freeze({
  elder: 'An elder of the house. You can pass the mantle on from the Family tab.',
  spent: 'Your span is spent: your next death is your last.',
});

/** @returns {{ title: string, rows: [string, string][], word: string|null } | null} */
export function sheetHouse(prov = _provider) {
  if (!prov?.on?.()) return null;
  if (prov.past?.()) return null;
  const family = prov.family?.() ?? null;
  const p = family ? currentOf(family) : null;
  if (!p || p.died) return null;
  const lived = prov.lived?.() ?? 0;
  /** @type {[string, string][]} */
  const rows = [['Model', modelWord(family.model)], ['Generation', String((p.gen | 0) + 1)]];
  const age = ageWord(family, p, lived);
  if (age) rows.push(['Age', age]);
  let word = null;
  if (family.model === MODELS.enduring) {
    if ((p.toll | 0) > 0) rows.push([t('legacy.family.arkayToll', 'Arkay’s toll'), `${p.toll} years`]);
    word = isSpent(p, lived) ? SHEET_HOUSE_TEXT.spent : isElder(p, lived) ? SHEET_HOUSE_TEXT.elder : null;
  }
  return { title: houseTitle(family.surname), rows, word };
}

export const identityLine = (p) => ((p.kind ?? 'member') !== 'member'
  ? `${raceWord(p.race)}${p.kind === 'player' && houseLine(p.realm?.house) ? ` - ${houseLine(p.realm.house)}` : ''}`
  : `${raceWord(p.race)} ${p.className}${p.characterId || p.level > 1 ? `, level ${p.level}` : ''}`);

export function zoomAbout(view, factor, px, py) {
  const z = Math.max(TREE_ZOOM_MIN, Math.min(TREE_ZOOM_MAX, view.zoom * factor));
  const k = z / view.zoom;
  return { zoom: z, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
}
export function centreOn(node, w, h, zoom) {
  const cx = (node.x * TREE_SLOT_W + TREE_NODE_W / 2) * zoom;
  const cy = (node.y * TREE_ROW_H + TREE_NODE_H / 2) * zoom;
  return { x: w / 2 - cx, y: h / 2 - cy };
}

function faceBox(el, p, cls = 'fam-face') {
  const box = el('div', cls);
  const glyph = el('span', 'fam-glyph', p?.gender === 'female' ? '♀' : '♂');
  box.append(glyph);
  const faces = _provider?.faces;
  if (faces && p) {
    faces(facePose(p, { currentId: _provider?.family?.()?.currentId ?? null })).then((img) => {
      if (!img?.width || img.colors?.byteLength !== img.width * img.height * 4) return;
      const cv = /** @type {HTMLCanvasElement} */ (el('canvas'));
      const ctx = cv.getContext?.('2d');
      if (!ctx?.createImageData) return;
      cv.width = img.width; cv.height = img.height;
      const d = ctx.createImageData(img.width, img.height);
      d.data.set(new Uint8ClampedArray(img.colors.buffer, img.colors.byteOffset, img.colors.byteLength));
      ctx.putImageData(d, 0, 0);
      if (img.scale > 0) Object.assign(cv.style, { width: `${img.width / img.scale}px`, height: `${img.height / img.scale}px`, imageRendering: 'auto' });
      glyph.remove();
      box.append(cv);
    }).catch(() => { });
  }
  return box;
}

function kinButton(el, family, p, rerender) {
  const b = el('button', null, fullNameOf(p.given, p.surname));
  b.onclick = () => { _sel = p.id; _armed = null; _pan = null; _said = null; rerender(); };
  return b;
}

export function drawTreePage(detail, rerender, { el, divider, door = (fn) => fn(), goto = null } = /** @type {any} */ ({})) {
  ensureFamilyStyle();
  const prov = _provider;
  const family = prov?.on?.() ? prov.family() : null;
  detail.append(divider(t('legacy.family.tree', 'Family Tree')));
  if (goto) {
    const how = el('button', 'act fam-howto', FAMILY_HOWTO_WORDS);
    how.onclick = () => goto('guide');
    detail.append(how);
  }
  if (!family) { detail.append(el('p', 'px-note', noFamilyLine(prov))); return; }
  const layout = layoutTree(family);
  const livedNow = prov.lived?.() ?? 0;
  if (_sel == null || !personOf(family, _sel)) _sel = family.currentId;
  const wrap = el('div', 'fam-wrap');
  const view = el('div', 'fam-view');
  const stage = el('div', 'fam-stage');
  const W = layout.width * TREE_SLOT_W, H = layout.depth * TREE_ROW_H;
  stage.style.width = `${W}px`; stage.style.height = `${H}px`;
  const svgNs = 'http://www.w3.org/2000/svg';
  const doc = /** @type {any} */ (globalThis.document);
  const svg = doc?.createElementNS ? doc.createElementNS(svgNs, 'svg') : el('div');
  svg.setAttribute?.('class', 'fam-lines');
  svg.setAttribute?.('width', String(W)); svg.setAttribute?.('height', String(H));
  const at = new Map(layout.nodes.map((n) => [n.id, n]));
  const centreX = (id) => at.get(id).x * TREE_SLOT_W + TREE_NODE_W / 2;
  const top = (id) => at.get(id).y * TREE_ROW_H;
  const mid = (id) => at.get(id).y * TREE_ROW_H + TREE_NODE_H / 2;
  const path = (d, cls = '') => { if (!doc?.createElementNS) return; const p = doc.createElementNS(svgNs, 'path'); p.setAttribute('d', d); if (cls) p.setAttribute('class', cls); svg.append(p); };
  for (const c of layout.couples) { const [l, r] = centreX(c.a) <= centreX(c.b) ? [c.a, c.b] : [c.b, c.a]; path(`M ${centreX(l) + TREE_NODE_W / 2} ${mid(l)} H ${centreX(r) - TREE_NODE_W / 2}`, 'wed'); }
  for (const f of layout.families) {
    const px = f.parents.reduce((s, id) => s + centreX(id), 0) / f.parents.length;
    const py = top(f.parents[0]) + TREE_NODE_H;
    const bar = top(f.children[0]) - (TREE_ROW_H - TREE_NODE_H) / 2;
    const xs = f.children.map(centreX);
    path(`M ${px} ${py} V ${bar}`);
    if (xs.length > 1 || xs[0] !== px) path(`M ${Math.min(px, ...xs)} ${bar} H ${Math.max(px, ...xs)}`);
    for (const id of f.children) path(`M ${centreX(id)} ${bar} V ${top(id)}`);
  }
  stage.append(svg);
  for (const n of layout.nodes) {
    const p = personOf(family, n.id);
    if (!p) continue;
    const node = el('div', `fam-node${p.died ? ' dead' : ''}${p.id === family.currentId ? ' played' : ''}${p.id === _sel ? ' on' : ''}`);
    node.style.left = `${n.x * TREE_SLOT_W}px`; node.style.top = `${n.y * TREE_ROW_H}px`;
    node.setAttribute('role', 'button');
    node.setAttribute('tabindex', '0');
    node.setAttribute('aria-label', `${fullNameOf(p.given, p.surname)}${p.died ? t('legacy.family.deadSuffix', ', dead') : ''}`);
    node.setAttribute('aria-pressed', p.id === _sel ? 'true' : 'false');
    if (p.id === family.currentId) node.setAttribute('aria-current', 'true');
    node.setAttribute('data-focus', `fam-node-${p.id}`);
    const named = el('span', 'fam-nname', p.given || '?');
    named.setAttribute?.('title', fullNameOf(p.given, p.surname));
    node.append(faceBox(el, p), named);
    if (p.died) node.append(el('span', 'fam-mark dead', '✝'));
    else if (p.id === family.currentId) node.append(el('span', 'fam-mark', '◆'));
    const pick = () => { _sel = p.id; _armed = null; _said = null; rerender(); };
    node.onclick = (e) => { e.stopPropagation?.(); if (!moved) pick(); };
    node.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault?.(); pick(); } };
    stage.append(node);
  }
  view.append(stage);
  view.setAttribute('role', 'group');
  view.setAttribute('aria-label', `The family tree${houseWord(family.surname) ? ` of the house of ${houseWord(family.surname)}` : ''}`);
  view.onscroll = () => { if (view.scrollLeft || view.scrollTop) { view.scrollLeft = 0; view.scrollTop = 0; } };
  view.addEventListener?.('focusin', (e) => {
    const t = /** @type {any} */ (e.target);
    const id = Number(t?.getAttribute?.('data-focus')?.replace('fam-node-', ''));
    const n = Number.isInteger(id) ? at.get(id) : null;
    if (!n) return;
    const w = view.clientWidth || 520, h = view.clientHeight || 340;
    const sx = _pan ? _pan.x + n.x * TREE_SLOT_W * _zoom : 0, sy = _pan ? _pan.y + n.y * TREE_ROW_H * _zoom : 0;
    if (_pan && sx >= 0 && sy >= 0 && sx + TREE_NODE_W * _zoom <= w && sy + TREE_NODE_H * _zoom <= h) return;
    _pan = centreOn(n, w, h, _zoom);
    apply();
  });
  let moved = false;
  const apply = () => { stage.style.transform = `translate(${_pan.x}px, ${_pan.y}px) scale(${_zoom})`; };
  const ensurePan = () => {
    if (_pan) return;
    const w = view.clientWidth || 520, h = view.clientHeight || 340;
    const n = at.get(_sel) ?? at.get(family.currentId) ?? layout.nodes[0];
    _pan = n ? centreOn(n, w, h, _zoom) : { x: 12, y: 12 };
  };
  let drag = null;
  view.onpointerdown = (e) => { if (e.target?.closest?.('.fam-tools')) return; drag = { x: e.clientX, y: e.clientY, px: _pan?.x ?? 0, py: _pan?.y ?? 0, id: e.pointerId, held: false }; moved = false; };
  const endDrag = () => { drag = null; view.classList.remove('dragging'); setTimeout(() => { moved = false; }, 0); };
  view.onpointermove = (e) => {
    if (drag && e.buttons !== undefined && !(e.buttons & 1)) { endDrag(); return; }
    if (!drag || !_pan) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!moved && Math.abs(dx) + Math.abs(dy) <= 4) return;
    moved = true;
    if (!drag.held) { drag.held = true; view.classList.add('dragging'); capturePointer(view, drag.id); }
    _pan = { x: drag.px + dx, y: drag.py + dy };
    apply();
  };
  view.onpointerup = endDrag;
  view.onpointercancel = endDrag;
  view.onlostpointercapture = () => { if (drag?.held) endDrag(); };
  view.onwheel = (e) => {
    e.preventDefault?.();
    e.stopPropagation?.();
    ensurePan();
    const r = view.getBoundingClientRect?.() ?? { left: 0, top: 0 };
    const v = zoomAbout({ zoom: _zoom, x: _pan.x, y: _pan.y }, e.deltaY < 0 ? TREE_ZOOM_STEP : 1 / TREE_ZOOM_STEP, e.clientX - r.left, e.clientY - r.top);
    _zoom = v.zoom; _pan = { x: v.x, y: v.y };
    apply();
  };
  const tools = el('div', 'fam-tools');
  const tool = (label, title, fn) => { const b = el('button', 'act', label); b.title = title; b.setAttribute('aria-label', title); b.onclick = (e) => { e.stopPropagation?.(); fn(); }; return b; };
  const zoomCentre = (f) => { ensurePan(); const w = view.clientWidth || 520, h = view.clientHeight || 340; const v = zoomAbout({ zoom: _zoom, x: _pan.x, y: _pan.y }, f, w / 2, h / 2); _zoom = v.zoom; _pan = { x: v.x, y: v.y }; apply(); };
  tools.append(tool('+', t('legacy.family.zoomIn', 'Zoom in'), () => zoomCentre(TREE_ZOOM_STEP)), tool('−', t('legacy.family.zoomOut', 'Zoom out'), () => zoomCentre(1 / TREE_ZOOM_STEP)),
    tool('◎', t('legacy.family.centerOnPlayed', 'Center on the one you play'), () => { _sel = family.currentId; _pan = null; rerender(); }));
  view.append(tools);
  wrap.append(view, personCard(el, family, personOf(family, _sel), livedNow, rerender, door));
  const page = el('div', 'fam-page');
  page.append(wrap);
  detail.append(page);
  const lay = () => { ensurePan(); apply(); };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(lay); else lay();
}

function personCard(el, family, p, livedNow, rerender, door) {
  const card = el('div', 'fam-card');
  if (!p) return card;
  const played = p.id === family.currentId;
  const lived = played ? livedNow : p.lived;
  const top = el('div', 'fam-top');
  const who = el('div');
  who.append(el('h3', null, fullNameOf(p.given, p.surname)), el('div', 'fam-sub', identityLine(p)));
  if (p.kind === 'member') who.append(el('div', 'fam-sub', `Generation ${p.gen + 1} of the house${houseWord(family.surname) ? ` of ${houseWord(family.surname)}` : ''}`));
  top.append(faceBox(el, p), who);
  card.append(top);
  const chips = el('div', 'fam-chips');
  for (const c of personChips(family, p, livedNow)) chips.append(el('span', `fam-chip${c.cls ? ` ${c.cls}` : ''}`, c.text));
  if (chips.childNodes?.length || chips.children?.length) card.append(chips);
  const facts = el('div', 'fam-grid');
  const fact = (k, v) => facts.append(el('span', 'k', k), el('span', 'v', v));
  const age = ageWord(family, p, lived);
  if (age) fact('Age', age);
  if (_provider?.date && p.born) fact('Born', _provider.date(p.born));
  if (p.died && _provider?.date && p.died.cause !== 'gone') fact('Died', _provider.date(p.died.at));
  if (p.died?.place?.loc) fact(endedAtLabel(p.died.cause), String(p.died.place.loc));
  if (family.model === MODELS.enduring && (p.toll | 0) > 0) fact(t('legacy.family.arkayToll', 'Arkay’s toll'), `${p.toll} years`);
  const lives = _provider?.inWorld?.() === false ? null : livesLine(family, p);
  if (lives) fact('Lives', lives);
  card.append(facts);
  if (p.stats) {
    card.append(el('p', 'fam-h', t('legacy.family.attributes', 'Attributes')));
    const g = el('div', 'fam-grid');
    for (const k of STAT_KEYS_ORDER) g.append(el('span', 'k', k[0].toUpperCase() + k.slice(1)), el('span', 'v', String(p.stats[k] ?? '')));
    card.append(g);
  } else if (Object.values(p.blood ?? {}).some((v) => v > 0)) {
    card.append(el('p', 'fam-h', t('legacy.family.theBlood', 'The blood')));
    const g = el('div', 'fam-grid');
    for (const k of STAT_KEYS_ORDER) if (p.blood[k] > 0) g.append(el('span', 'k', k[0].toUpperCase() + k.slice(1)), el('span', 'v', `+${p.blood[k]}`));
    card.append(g);
  }
  for (const [label, ids] of [[t('legacy.family.primarySkills', 'Primary skills'), p.groups?.primary], [t('legacy.family.majorSkills', 'Major skills'), p.groups?.major], [t('legacy.family.minorSkills', 'Minor skills'), p.groups?.minor]]) {
    if (!ids?.length) continue;
    card.append(el('p', 'fam-h', label));
    const g = el('div', 'fam-grid');
    for (const id of ids) g.append(el('span', 'k', SKILL_NAMES[id] ?? `Skill ${id}`), el('span', 'v', p.skills ? String(p.skills[id] ?? '') : (p.hearth?.[id] ? `+${p.hearth[id]}` : '')));
    card.append(g);
  }
  const kinLine = (label, list) => {
    if (!list.length) return;
    const line = el('div', 'fam-kin');
    line.append(document.createTextNode?.(`${label}: `) ?? el('span', null, `${label}: `));
    list.forEach((k, i) => { if (i) line.append(document.createTextNode?.(', ') ?? el('span', null, ', ')); line.append(kinButton(el, family, k, rerender)); });
    card.append(line);
  };
  kinLine('Parents', parentsOf(family, p));
  kinLine('Spouse', p.spouse != null && personOf(family, p.spouse) ? [personOf(family, p.spouse)] : []);
  kinLine('Siblings', siblingsOf(family, p));
  kinLine('Children', childrenOf(family, p));
  if (_said) card.append(liveLine(el, _said));
  const acts = el('div', 'fam-acts');
  if (isAlive(p) && !played && p.kind === 'member' && p.retired == null) {
    const why = _provider?.switchRefusal?.(p.id) ?? null;
    const key = `switch:${p.id}`;
    const b = el('button', `act${_armed === key ? ' primary' : ''}`, _armed === key ? `Yes, play as ${p.given}` : `Play as ${p.given}`);
    b.setAttribute('data-focus', 'fam-act-switch');
    if (why && why !== 'none') { b.disabled = true; b.title = why; }
    b.onclick = () => {
      if (_armed !== key) { _armed = key; _said = { ok: true, text: p.characterId ? `${fullNameOf(p.given, p.surname)} picks up where they left off. Your game is saved where you stand.` : `${fullNameOf(p.given, p.surname)} sets out for the first time from the family seat. Your game is saved where you stand.` }; rerender(); return; }
      _armed = null;
      const r = door(() => _provider?.switchTo?.(p.id) ?? { ok: false, why: t('legacy.family.notHere', 'Not here.') });
      _said = r.ok ? { ok: true, text: `Playing as ${p.given}...` } : { ok: false, text: r.why ?? t('legacy.family.notNow', 'Not now.') };
      rerender();
    };
    acts.append(b);
    if (why && why !== 'none') card.append(el('p', 'fam-why', why));
  }
  if (played && family.model === MODELS.enduring && isElder(p, livedNow) && _provider?.passMantle) {
    const armed = _armed === 'mantle';
    const b = el('button', `act${armed ? ' primary' : ''}`, armed ? t('legacy.family.passMantleYes', 'Yes, pass the mantle') : t('legacy.family.passMantle', 'Pass the mantle'));
    b.setAttribute('data-focus', 'fam-act-mantle');
    b.title = `${p.given} retires to keep the house, and you choose who carries the line on.`;
    const why = _provider?.mantleRefusal?.() ?? null;
    if (why && why !== 'none') { /** @type {any} */ (b).disabled = true; b.title = why; card.append(el('p', 'fam-why', why)); }
    b.onclick = () => {
      if (!armed) { _armed = 'mantle'; _said = { ok: true, text: `${p.given} will retire for good, to keep the house. Press again to choose who carries the line on.` }; rerender(); return; }
      _armed = null;
      const r = door(() => _provider.passMantle());
      _said = r.ok ? null : { ok: false, text: r.why ?? t('legacy.family.notNow', 'Not now.') };
      rerender();
    };
    acts.append(b);
  }
  if (acts.childNodes?.length || acts.children?.length) card.append(acts);
  return card;
}

export function livesLine(family, p) {
  if (isAlive(p) && p.kind === 'player') return t('legacy.family.livesOwnHouse', 'With their own house, wherever its road leads');
  if (!isAlive(p) || p.kind !== 'member' || p.id === family.currentId) return null;
  const home = homeOf(family, p);
  if (!home) return t('legacy.family.livesTravels', 'Out on their own travels');
  if (home.lent) return t('legacy.family.livesAtSeat', 'In {place}, among its townsfolk', { place: family.seat?.loc ?? 'the family seat' });
  const h = (family.houses ?? []).find((x) => sameHouse(x, home));
  const where = h?.location ? ` in ${h.location}` : '';
  return sameHouse(home, familyHome(family)) ? `At the family home${where}` : `In their own house${where}`;
}

export function deedLine(family, h, holder = personOf(family, h?.by)) {
  if (!holder) return t('legacy.family.deedOfHouse', 'A deed of the house');
  const name = fullNameOf(holder.given, holder.surname);
  if (!isAlive(holder)) return `The late ${name}'s deed, which passes to whoever carries on the line`;
  const from = Number.isInteger(h?.from) ? personOf(family, h.from) : null;
  return from ? `${name}'s deed, left by ${fullNameOf(from.given, from.surname)}` : `${name}'s deed`;
}

function liveLine(el, said) {
  const n = el('p', said.ok ? 'fam-said' : 'fam-why', said.text);
  n.setAttribute('role', 'status');
  n.setAttribute('aria-live', 'polite');
  return n;
}

export const familyTabShown = (prov = _provider) => !!prov?.on?.() && !!(prov.family?.() || prov.past?.());

export const noFamilyLine = (prov) => (!prov ? t('legacy.family.openFromGame', 'Open this from a game to see your family.')
  : !prov.on?.() ? t('legacy.family.turnOnLegacy', 'Turn on Project Legacy ({path}) to found a family and carry your line on.', { path: optionPath('feat:mod-project-legacy') })
    : prov.choice?.() === NO_LINEAGE ? t('legacy.family.noHouseChose', 'This character chose to live without a house. Make a new character to found one.')
      : prov.online?.() ? t('legacy.family.noHouseOnline', 'This character has no house. Online, a house is founded only when a character is made. Make a new character to found one.')
        : t('legacy.family.foundedWhen', 'Your family is founded when your character is made, or the first time an older character is loaded.'));

/** @param {string|null} model
 * @param {number} tollShare */
export function familyGuide(model, tollShare) {
  const pct = (/** @type {number} */ f) => `${Math.round(f * 100)}%`;
  const enduring = `In an Enduring house a death is not the end, but it costs years: Arkay's toll takes ${pct(tollShare)} of your race's lifespan each time (vampires and werebeasts pay none). From ${pct(ELDER_SHARE)} of your lifespan you are an Elder, and once it is spent, your next death is final.`;
  const bloodline = t('legacy.family.bloodlineFinal', 'In a Bloodline house every death is final.');
  const death = model === MODELS.bloodline ? bloodline : model === MODELS.enduring ? enduring : `${enduring} ${bloodline} A house's model is chosen once, when its founder is made.`;
  return [
    [t('legacy.family.guideHouse', 'Your house'), t('legacy.family.guideHouseText', 'You belong to a family with a surname, a seat town and a family tree. Every member has their own face, age, stats and skills, and any grown, living member of the blood can be played.')],
    ['Death', death],
    ['Who carries on', 'At a final death you choose who carries the line: any grown, living member of the blood who has not retired, or a newborn heir of the fallen if one is born. In a Bloodline house, the tree shows Has an heir on a member who will leave one, and an Elder who passes the mantle can always choose a newborn. Heirs are born in the family seat. With nobody left, the line ends and goes to the Hall of Ancestors.'],
    ['What carries on', `Whoever carries the line on receives the estate: ${ESTATE_SHARE === 0.25 ? 'a quarter' : pct(ESTATE_SHARE)} of the gold the fallen carried, at most ${ESTATE_MAX.toLocaleString('en-US')}. A newborn is also born with the blood (up to +${BLOOD_MAX} on each stat, from the better parent's) and the hearth (up to +${HEARTH_MAX} on each of a parent's primary and major skills).`],
    ['Heirlooms and remains', `When one of the house dies for good, their best weapon or armor may stay where they fell as an heirloom, with their remains and ${REMAINS_GOLD_SHARE === 0.1 ? 'a tenth' : pct(REMAINS_GOLD_SHARE)} of their purse (at most ${REMAINS_GOLD_MAX.toLocaleString('en-US')}). The next of the line gets a quest to bring them home. An heirloom grows a step each time it is laid to rest beside the remains of the one who carried it (+${HEIRLOOM_DAMAGE_PER_GEN}% damage or +${HEIRLOOM_ARMOR_PER_GEN} armor a step, up to ${HEIRLOOM_GEN_MAX}). Laying the remains to rest also gives +${BLESSING_POINTS} to the fallen's best skill (at most +${BLESSING_SKILL_MAX} on one skill).`],
    ['Marriage and children', `With the Living World on, befriend a townsperson (a regard of +${FRIEND_AT}) - not one of the watch, a traveller or your own blood - by talking with them once a day; townsfolk take Blunt kindly and Polite ill, and a regard fades half a point for each of your days apart. Paying a compliment and giving a gift (${GIFT_GOLD} gold) raise it faster, each once a day under Tell me about. You are told when they count you a friend. Then court them under Tell me about, once a day - and a compliment, a gift, a hug, and from ${KISS_AT} affection a kiss, each once a day, warm the courtship too. At ${AFFECTION_MAX} affection you can propose, and you are wed at the temple in their town. While you both live, there is a ${CHILD_CHANCE === 0.25 ? '1 in 4' : pct(CHILD_CHANCE)} chance of a child every ${CHILD_DAYS} days you play as the married one, up to ${CHILDREN_MAX} children. You can only play a child once the line passes to them.`],
    ['Playing another', 'Click anyone on the Family Tree to see their card. A grown, living member of the blood can be played from it with Play as, but not during a fight or while a Succession waits. An Enduring Elder can Pass the mantle and retire. With the Living World and Family In World on, your family lives in the world, and you can meet one of them there to play them.'],
    ['The tree', 'Each plate is a person. ◆ marks the one you play, and ✝ with a gray face marks the dead. A dotted line joins a married couple, and a solid line runs from parents to their children. Drag to move, and use the mouse wheel or + and − to zoom.'],
  ];
}

export function drawGuidePage(detail, rerender, { el, divider } = /** @type {any} */ ({})) {
  ensureFamilyStyle();
  const prov = _provider;
  const family = prov?.on?.() ? prov.family() : null;
  detail.append(divider(t('legacy.family.howItWorks', 'How it works')));
  if (!family) detail.append(el('p', 'px-note', noFamilyLine(prov)));
  let toll = 0.06;
  try { toll = legacySettings().tollShare; } catch { }
  const ol = el('ol', 'fam-guide');
  for (const [name, words] of familyGuide(family?.model ?? null, toll)) { const li = el('li'); li.append(el('b', null, `${name}. `), words); ol.append(li); }
  detail.append(ol);
}

export function drawHousePage(detail, rerender, { el, divider } = /** @type {any} */ ({})) {
  ensureFamilyStyle();
  const prov = _provider;
  const family = prov?.on?.() ? prov.family() : null;
  detail.append(divider(houseTitle(family?.surname)));
  if (!family) { detail.append(el('p', 'px-note', noFamilyLine(prov))); return; }
  const me = currentOf(family);
  const g = el('div', 'fam-grid');
  const fact = (k, v) => g.append(el('span', 'k', k), el('span', 'v', v));
  fact('Model', modelWord(family.model));
  fact('Seat', family.seat?.loc ? `${family.seat.loc}, ${family.seat.region}` : t('legacy.family.seatNone', 'None yet (the first town you stand in)'));
  fact('Generations', String(1 + family.people.reduce((m, p) => Math.max(m, p.gen | 0), 0)));
  fact('Living', String(family.people.filter((p) => isAlive(p) && p.kind === 'member').length));
  fact('Fallen', String(fallenOfHouse(family).length));
  if (me) fact(t('legacy.family.headOfHouse', 'Head of the house'), fullNameOf(me.given, me.surname));
  if (prov.date && family.founded) fact('Founded', prov.date(family.founded));
  detail.append(g, el('p', 'px-note', modelLine(family.model)));
  const here = prov.moveFamilySeat ? prov.familySeatHere?.() ?? null : null;
  if (here) {
    const armed = _armed === 'seat';
    const b = el('button', `act fam-moveseat${armed ? ' primary' : ''}`, armed ? `Yes, make ${here.loc} the family seat` : (family.seat ? `Make ${here.loc} the family seat` : `Establish the family seat in ${here.loc}`));
    b.setAttribute('data-focus', 'fam-act-seat');
    b.onclick = () => {
      if (!armed) { _armed = 'seat'; _seatSaid = { ok: true, text: `The house's heirs will be born in ${here.loc}, and its fallen laid to rest there. Press again to ${family.seat ? 'move' : 'establish'} the seat.` }; rerender(); return; }
      _armed = null;
      const r = prov.moveFamilySeat();
      _seatSaid = r.ok ? { ok: true, text: `${here.loc} is your family's seat now.` } : { ok: false, text: r.why ?? t('legacy.family.notNow', 'Not now.') };
      rerender();
    };
    detail.append(b);
  } else if (prov.moveFamilySeat && !family.seat?.loc && !family.pending && me && isAlive(me) && !prov.past?.()) {
    detail.append(el('p', 'px-note fam-seathint', t('legacy.family.noSeatYet', 'The house has no seat yet. Stand in the town you choose and open this page to establish it.')));
  } else if (prov.moveFamilySeat && family.seat?.loc && !family.pending && me && isAlive(me) && !prov.past?.()) {
    detail.append(el('p', 'px-note fam-seathint', SEAT_HINT));
  }
  if (_seatSaid) {
    const n = liveLine(el, _seatSaid);
    if (_armed !== 'seat') { n.setAttribute('tabindex', '-1'); n.setAttribute('data-focus', 'fam-seat-said'); setTimeout(() => n.focus?.({ preventScroll: true }), 0); _seatSaid = null; }
    detail.append(n);
  }
  detail.append(el('p', 'fam-h', t('legacy.family.theHomes', 'The homes')));
  const houses = family.houses ?? [];
  if (!houses.length) {
    detail.append(el('p', 'px-note', family.seat?.loc ? `Your family owns no house, so its members live among the townsfolk of ${family.seat.loc}. Buy a house at a bank and they will move in.` : t('legacy.family.ownsNoHouse', 'Your family owns no house and has no seat yet.')));
  } else {
    const home = familyHome(family);
    const list = el('div', 'fam-hall');
    for (const h of houses) {
      const row = el('div', 'fam-hallrow');
      const holder = personOf(family, h.by);
      row.append(el('div', 'fam-kin', `${h.location || t('legacy.family.aHouse', 'A house')}${sameHouse(h, home) ? t('legacy.family.familyHomeSuffix', ' · the family home') : ''}`),
        el('div', 'fam-sub', deedLine(family, h, holder)));
      if (!sameHouse(h, home) && prov.markHome) {
        const b = el('button', 'act fam-makehome', t('legacy.family.makeHome', 'Make this the family home'));
        b.setAttribute('aria-label', t('legacy.family.makeNamedHome', 'Make {name} the family home', { name: h.location || 'this house' }));
        b.onclick = () => {
          const ok = prov.markHome(h);
          _homeSaid = ok ? { ok: true, text: t('legacy.family.isFamilyHome', '{name} is the family home now.', { name: h.location || 'That house' }) } : { ok: false, text: t('legacy.family.notFamilys', 'That house is not the family\'s.') };
          rerender();
        };
        row.append(b);
      }
      list.append(row);
    }
    detail.append(list);
    if (_homeSaid) { const n = liveLine(el, _homeSaid); n.setAttribute('tabindex', '-1'); n.setAttribute('data-focus', 'fam-home-said'); detail.append(n); setTimeout(() => n.focus?.({ preventScroll: true }), 0); _homeSaid = null; }
  }
  if (prov.livingWorld && !prov.livingWorld()) detail.append(el('p', 'px-note', t('legacy.family.turnOnLiving', 'Your family lives in the Living World\u2019s towns. Turn on Living world ({path}) to meet them there.', { path: optionPath('feat:living-world') })));
  else if (prov.inWorld && !prov.inWorld()) detail.append(el('p', 'px-note', t('legacy.family.hiddenInWorld', 'Your family is hidden because "Family In World" is off in Project Legacy\'s settings.')));
  else detail.append(el('p', 'px-note', t('legacy.family.livesInWorld', 'Your family lives in the world while you play one of them. Talk to one to play as them.')));
  drawAdoptSection(detail, rerender, { el, prov, raceWord });
  const fallen = family.people.filter((p) => p.died && p.died.cause !== 'gone').sort((a, b) => (b.died.at ?? 0) - (a.died.at ?? 0));
  if (fallen.length) {
    detail.append(el('p', 'fam-h', t('legacy.family.theFallen', 'The fallen')));
    const list = el('div', 'fam-hall');
    for (const p of fallen) {
      const row = el('div', 'fam-hallrow');
      const how = p.died.cause === 'years' ? t('legacy.family.diedOfTheirYears', 'died of their years') : p.died.cause === 'slain' ? `was slain${p.died.by ? ` by ${p.died.by}` : ''}` : `fell${p.died.by ? ` to ${p.died.by}` : ''}`;
      row.append(el('div', 'fam-kin', `${fullNameOf(p.given, p.surname)} - ${identityLine(p)}${p.kind === 'member' ? '' : t('legacy.family.wedIntoParen', ' (wed into the house)')}`),
        el('div', 'fam-sub', [how, p.died.place?.loc ? `at ${p.died.place.loc}` : '', prov.date ? `on ${prov.date(p.died.at)}` : ''].filter(Boolean).join(' ')));
      list.append(row);
    }
    detail.append(list);
  }
}

export const fallenOfHouse = (family) => (family?.people ?? []).filter((p) => p.died && p.kind === 'member');

export function drawHallPage(detail, rerender, { el, divider } = /** @type {any} */ ({})) {
  ensureFamilyStyle();
  const prov = _provider;
  detail.append(divider(t('legacy.family.hallOfAncestors', 'Hall of Ancestors')));
  const all = prov?.hall?.() ?? [];
  if (!all.length) { detail.append(el('p', 'px-note', t('legacy.family.noHouseFounded', 'No house has been founded here yet.'))); return; }
  const list = el('div', 'fam-hall');
  const playing = prov?.family?.()?.id ?? null;
  for (const f of all) {
    const row = el('div', 'fam-hallrow');
    const gens = 1 + f.people.reduce((m, p) => Math.max(m, p.gen | 0), 0);
    const head = currentOf(f);
    row.append(el('div', 'fam-kin', `${houseTitle(f.surname)}${f.id === playing ? ' (yours)' : ''}`),
      el('div', 'fam-sub', `${modelWord(f.model)} - ${gens} ${gens === 1 ? 'generation' : 'generations'}, ${f.people.length} remembered, ${fallenOfHouse(f).length} fallen`),
      el('div', 'fam-sub', f.ended != null ? `The line ended${prov.date ? ` on ${prov.date(f.ended)}` : ''}.` : head ? `Carried by ${fullNameOf(head.given, head.surname)}.` : ''));
    list.append(row);
  }
  detail.append(list);
}
