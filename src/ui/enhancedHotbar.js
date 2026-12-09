import { abilityIcon, abilityIconsPixel } from './abilityIcon.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { PIXEL_STACK } from './pixelifyFive.js';
import { getPref } from './uiPrefs.js';
import { HOTBAR_STYLES } from './hotbarStyle.js';
import { isTextEntryTarget, bindings, eventActions, mouseCode, hostPaused } from './input.js';
import { t } from './textManager.js';
import { uiButton } from './kit/kit.js';
import { abilityCooldown, abilityRefusalText, requestHotbarAbility } from '../combat/abilities/rig.js';
import { learnedAbility, abilitiesEnabled } from '../combat/abilities/progress.js';
import { HOTBAR_SLOT_ACTIONS, LEFT_SKILL_ACTIONS } from './inputActions.js';
import { quickslotTag } from './quickslotTags.js';
import {
  activeRankAbility, HOTBAR_SIZE, HOTBAR_TEXT, hotbarView, hotbarRevision, hotbarPress, hotbarReady,
  hotbarEntryForItem, hotbarEntryForSpell, setHotbarSlot, clearHotbarSlot, swapHotbarSlots, hotbarEntry,
  hotbarSlotOf, firstFreeHotbarSlot, hotbarKindOf,
  switchHotbarPreset, hotbarPreset, HOTBAR_PRESETS, hotbarPressInSet, hotbarViewInSet,
} from '../items/quickslots.js';
import { modifierSet, slotOfActions, hotbarRoute, slotSetsHeld, heldModifiers } from './hotbarRoute.js';
import { shownSpellName } from '../items/loot.js';
import { modelIconUrl } from './itemIconUrl.js';
import { fpArm } from '../combat/fpArm.js';
import { requestFittedIcon, showFitted, fittedImg, iconName } from './textureCanvas.js';
import { spellIconPicture } from './enhancedArt.js';
import { clampDpr, screenDpr } from './iconFit.js';
import { inventoryItemImage } from '../items/itemTemplates.js';
import { itemDyeColor } from '../items/itemDye.js';
import { cursorActive } from '../player/pointerLock.js';
import { overlayOpen } from './enhancedOverlays.js';
import { controllerLook } from '../player/lookFilter.js';
import { HOTBAR_CAPACITY } from '../items/quickslots.js';
import { rarityAttr } from '../items/lootRarity.js';
import { validSigil } from '../items/sigil.js';
import { markSetFrame } from './setCard.js';
import { setIdOf } from '../items/sigilSets.js';
import { padFamily } from './padGlyphs.js';
import { hdGlyphSvg, hdGlyphName } from './padGlyphsHD.js';
import { registerCrossbar, plusCrossbarMode, crossbarCodeOf, CROSSBAR_SET, CROSSBAR_HOLD } from './plusPad.js';
import { noteFirstUse } from './tutorials.js';

export const HOTBAR_PREF = 'quickbarStyle';
export const hotbarMode = () => HOTBAR_STYLES.includes(getPref(HOTBAR_PREF));
export const DIAMOND_SIZE = 4;
export const hotbarDiamond = () => getPref(HOTBAR_PREF) === 'diamond';
export const HOTBAR_SHAPE_PREF = 'hotbarShape';
export const hotbarGems = () => getPref(HOTBAR_PREF) === 'hotbar' && getPref(HOTBAR_SHAPE_PREF) === 'diamond';
export const DIAMOND_POS = Object.freeze(['top', 'bottom', 'left', 'right']);
export const hotbarSize = () => (xbOn ? HOTBAR_CAPACITY : hotbarDiamond() ? DIAMOND_SIZE : HOTBAR_SIZE);

const CAPTION_MS = 1100;
const MOUSE_SLOP = 4;
const TOUCH_HOLD_MS = 320;
const TOUCH_SLOP = 12;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const entryName = (e) => (e?.type === 'spell' ? shownSpellName(e) : e?.name);

let bar = null;
let hbTook = null;
let slots = [];
let caption = null;
let setBtn = null;
let hint = null;
let dock = null;
let quadDock = null;
let barShape = 'row';
let gemKey = '';
const pickers = new Map();
let pointerAt = null;
let dropLayer = null;
const dropOwners = new Set();
let dropEntity = null;
let liveOpts = {};
let liveEntity = null;
let lastHidden = true;
let lastPaused = true;
const keysPaused = () => hostPaused() ?? lastPaused;
let keysRev = -1;
let lastSig = null;
let keysBound = false;
let captionTimer = null;
const iconKeys = [];

let extDragging = false;
export function setHotbarDragging(on) {
  extDragging = !!on;
  raiseSync();
}

let hand = null;
let arranging = false;
let handPress = -1;
const padInHand = () => { try { return controllerLook(); } catch { return false; } };
export const PAD_ARRANGE_TEXT = Object.freeze({
  choose: (name) => `Choose a hotbar slot for ${name}.`,
  picked: (name) => `${name} is in hand. Choose a slot for it.`,
  hint: 'Select a slot to take it in hand, then another to put it there. Options clears a slot.',
  hintHand: 'Choose a slot, or hold a bumper and press the slot\'s button.',
  hintHandRow: 'Select a slot to choose it.',
});
function raiseSync() {
  if (!bar) return;
  bar.classList.toggle('dragging', extDragging || !!hbDrag?.moved || arranging || !!hand);
  bar.classList.toggle('arranging', arranging || !!hand);
  slots.forEach((s, i) => s.node.classList.toggle('hb-inhand', hand?.kind === 'slot' && hand.slot === i));
}
export const hotbarHand = () => (hand ? { kind: hand.kind, name: hand.name, slot: hand.kind === 'slot' ? hand.slot : null } : null);
export const hotbarArranging = () => arranging || !!hand;
export function toggleHotbarArrange() {
  if (!hotbarAcceptsDrops()) return false;
  if (arranging || hand) { arranging = false; hand = null; } else arranging = true;
  raiseSync(); lastSig = null; paint();
  return arranging;
}
export function placeHotbarHand(i) {
  if (!hand || !(i >= 0 && i < HOTBAR_CAPACITY)) return false;
  const h = hand;
  hand = null;
  handPress = -1;
  let ok = true;
  if (h.kind === 'slot') {
    if (i !== h.slot) { swapHotbarSlots(h.slot, i); strike(i, true); showCaption(HOTBAR_TEXT.added(h.name, i + 1)); }
  } else ok = h.kind === 'item' ? hotbarDropItem(i, h.item) : hotbarDropSpell(i, h.spell);
  lastSig = null; raiseSync(); paint();
  return ok;
}
function takeHotbarHand(i) {
  const e = hotbarEntry(i);
  if (!e) return false;
  hand = { kind: 'slot', slot: i, name: e.name };
  raiseSync(); showCaption(PAD_ARRANGE_TEXT.picked(e.name));
  return true;
}

const mouseMode = () => !!bar && hotbarMode() && !lastHidden && !dropOwners.size && cursorActive() && !overlayOpen()
  && !controllerLook();
const editable = () => hotbarAcceptsDrops() || mouseMode();
const HINT_DROP = 'Drag any item or a spell onto a slot. Drag a slot off the bar to clear it.';
const HINT_EDIT = 'Click a slot to use it. Drag to move it, drag it off the bar or right-click to clear it.';
const HINT_XB = 'Drag onto a slot. In play, hold LB or RB and press the button the slot shows. The d-pad alone never uses a slot.';

const tuckUnderWindows = () => { try { return true; } catch { return false; } };

export function crossbarMode() {
  try {
    if (getPref(HOTBAR_PREF) !== 'hotbar') return false;
    const m = plusCrossbarMode();
    return m === 'on' || (m === 'auto' && padFamily() != null);
  } catch { return false; }
}
let xbOn = false;
let xbFamily = null;
let xbWrap = null;
let rowHold = null;
let mainRow = null;
const xbSets = [];
const XB_GRID = Object.freeze([['dpad', 1, 2], ['dpad', 3, 2], ['dpad', 2, 1], ['dpad', 2, 3],
  ['face', 1, 2], ['face', 2, 3], ['face', 3, 2], ['face', 2, 1]]);
function setActiveSet(set) {
  if (!bar) return;
  bar.dataset.xbset = set == null ? '' : String(set);
}
registerCrossbar({
  inForce: () => !!bar && xbOn && crossbarMode() && !keysPaused() && !dropOwners.size,
  press: (i) => { if (i >= 0 && i < HOTBAR_CAPACITY) pressHotbar(i); },
  setActive: setActiveSet,
  canArrange: () => hotbarAcceptsDrops(),
  arranging: hotbarArranging,
  arrange: toggleHotbarArrange,
  holding: () => !!hand,
  crossbar: () => xbOn,
  place: placeHotbarHand,
});
function buildCrossbar() {
  xbWrap = el('div', 'xb-wrap');
  for (let set = 0; set < 2; set++) {
    if (set) xbWrap.append(el('i', 'xb-sep'));
    const sec = el('section', 'xb-set');
    sec.dataset.set = String(set);
    const head = el('div', 'xb-head');
    const g = el('img', 'xb-headglyph'); g.alt = ''; g.draggable = false;
    head.append(g, el('span', 'xb-headword', 'Hold'));
    const body = el('div', 'xb-body');
    const clusters = { dpad: el('div', 'xb-cluster xb-dpad'), face: el('div', 'xb-cluster xb-face') };
    body.append(clusters.dpad, clusters.face);
    sec.append(head, body);
    sec._clusters = clusters; sec._glyph = g;
    xbSets.push(sec);
    xbWrap.append(sec);
  }
}
function layout(shape) {
  if (!bar) return;
  refit();
  const row = mainRow;
  const on = shape === 'xb';
  if (on) {
    if (!xbWrap) buildCrossbar();
    for (let i = 0; i < HOTBAR_CAPACITY; i++) {
      const set = Math.floor(i / CROSSBAR_SET), [cl, r, c] = XB_GRID[i % CROSSBAR_SET];
      const n = slots[i].node;
      n.style.gridRow = String(r); n.style.gridColumn = String(c);
      xbSets[set]._clusters[cl].append(n);
    }
    if (xbWrap.parentNode !== bar) row.after(xbWrap);
  } else {
    const shown = shape === 'quad' ? DIAMOND_SIZE : HOTBAR_SIZE;
    for (let i = 0; i < HOTBAR_CAPACITY; i++) {
      const n = slots[i].node;
      n.style.gridRow = ''; n.style.gridColumn = '';
      if (shape === 'quad' && i < DIAMOND_SIZE) n.dataset.pos = DIAMOND_POS[i]; else delete n.dataset.pos;
      (i < shown ? row : rowHold).append(n);
    }
    xbWrap?.remove();
  }
  bar.classList.toggle('xb', on);
  bar.classList.toggle('hb-quad', shape === 'quad');
  xbFamily = null;
  lastSig = null;
}
function paintBadges() {
  const fam = padFamily() ?? 'xbox';
  if (xbFamily === fam) return;
  xbFamily = fam;
  for (let i = 0; i < HOTBAR_CAPACITY; i++) {
    const code = crossbarCodeOf(i);
    const b = slots[i].badge;
    b.src = code ? (hdGlyphSvg(fam, code, { size: 40 }) ?? '') : '';
    b.alt = code ? hdGlyphName(fam, code) : '';
  }
  xbSets.forEach((sec, set) => { sec._glyph.src = hdGlyphSvg(fam, CROSSBAR_HOLD[set], { size: 48 }) ?? ''; sec._glyph.alt = hdGlyphName(fam, CROSSBAR_HOLD[set]); });
}

export function spellSigil(name) {
  const words = String(name ?? '').replace(/['\u2019]s\b/gi, '').split(/[\s-]+/).filter((w) => /[a-z0-9]/i.test(w));
  if (!words.length) return '?';
  if (words.length === 1) {
    const w = words[0].replace(/[^a-z0-9]/gi, '');
    return (w[0] ?? '?').toUpperCase() + (w[1] ?? '').toLowerCase();
  }
  return words.slice(0, 3).map((w) => w.replace(/[^a-z0-9]/gi, '')[0] ?? '').join('').toUpperCase();
}
export function spellInitials(name) {
  const words = String(name ?? '').split(/[\s-]+/).map((w) => w.replace(/[^a-z0-9]/gi, '')).filter(Boolean);
  return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
}
const ELEMENT_CLASS = ['fire', 'frost', 'poison', 'shock', 'magic'];
const RANGE_MARK = ['\u25cf', '\u270b', '\u2192', '\u25ce', '\u2735'];
const RANGE_WORD = ['Caster only', 'Touch', 'Target at range', 'Area around caster', 'Area at range'];

let leftBank;
const leftButtons = [];
function useLeftSkill(index) {
  const ability = activeRankAbility(liveEntity, { rank: 25 * (index + 1), hand: 'L' });
  if (!ability) return;
  const result = requestHotbarAbility(liveEntity, ability.id, 'L');
  showCaption(result.ok ? ability.name : abilityRefusalText(result.why), !result.ok);
}

function paintLeftBank(entity) {
  for (const [index, button] of leftButtons.entries()) {
    const ability = abilitiesEnabled() && activeRankAbility(entity, { rank: (index + 1) * 25, hand: 'L' });
    button.hidden = !ability;
    if (!ability) continue;
    const tag = quickslotTag(LEFT_SKILL_ACTIONS[index], { bindings: bindings() });
    const text = [tag?.text, ability.name].filter(Boolean).join(' · ');
    const label = button.querySelector('.ui-btn-label');
    if (label && label.textContent !== text) label.textContent = text;
    button.disabled = !learnedAbility(entity, ability.id) || abilityCooldown(entity, ability.id) > 0;
  }
  leftBank.hidden = leftButtons.every(button => button.hidden);
}

// One slot's picture; `at` keys its icon cache (the bar's own slots are 0-15, the extra rows' follow).
function makeSlot(i, at) {
  const node = el('div', 'hb-slot hb-empty');
  node.dataset.slot = String(i);
  const frame = el('i', 'hb-frame');
  const face = el('div', 'hb-face');
  const icon = el('img', 'hb-icon');
  icon.alt = '';
  icon.draggable = false;
  const glyph = el('span', 'hb-glyph');
  face.append(icon, glyph);
  const key = el('span', 'hb-key', hotbarKeyOf(i) ?? '');
  const count = el('span', 'hb-count');
  const pip = el('span', 'hb-pip');
  const wear = el('span', 'hb-wear');
  const wearFill = el('i', 'hb-wearfill');
  wear.append(wearFill);
  const flash = el('i', 'hb-flash');
  const badge = el('img', 'xb-badge');
  badge.alt = ''; badge.draggable = false;
  node.append(frame, face, wear, count, pip, key, flash, badge);
  iconKeys[at] = null;
  return { node, face, icon, glyph, count, key, wear, wearFill, pip, badge, at };
}

function build() {
  injectEnhancedStyle();
  injectEnhancedFonts();
  injectHotbarStyle();
  bar = el('div', 'hb');
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Hotbar');
  caption = el('div', 'hb-caption');
  caption.setAttribute('aria-live', 'polite');
  const row = mainRow = el('div', 'hb-row');
  slots = [];
  for (let i = 0; i < HOTBAR_CAPACITY; i++) {
    const s = makeSlot(i, i);
    bindSlot(s.node, i);
    if (i < HOTBAR_SIZE) row.append(s.node);
    slots.push(s);
  }
  setBtn = el('button', 'hb-set');
  setBtn.type = 'button';
  setBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  setBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); nextHotbarPreset(); });
  row.append(setBtn);
  rowHold = el('div', 'xb-hold');
  for (let i = HOTBAR_SIZE; i < HOTBAR_CAPACITY; i++) rowHold.append(slots[i].node);
  hint = el('div', 'hb-hint', HINT_DROP);
  leftBank = el('div', 'hb-left-skills');
  leftBank.hidden = true;
  leftBank.setAttribute('role', 'group');
  leftBank.setAttribute('aria-label', t('combat.leftSkills', 'Left-hand skills'));
  leftButtons.length = 0;
  LEFT_SKILL_ACTIONS.forEach((_, index) => {
    const button = uiButton({ className: 'hb-set', onPress: () => {
      if (!keysPaused() && !dropOwners.size) useLeftSkill(index);
    } });
    leftButtons.push(button);
    leftBank.append(button);
  });
  bar.append(caption, leftBank, row, hint);
}

export function mountHotbarDock(dockEl, diamondEl = null) {
  if (typeof document === 'undefined') return;
  if (!bar) build();
  dock = dockEl;
  quadDock = diamondEl;
  const home = homeDock();
  if (!dropOwners.size && home && bar.parentNode !== home) home.append(bar);
  bindKeys();
}
const homeDock = () => (hotbarDiamond() && quadDock ? quadDock : dock);

function bindKeys() {
  if (keysBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  keysBound = true;
  for (const type of ['keydown', 'keyup']) window.addEventListener(type, onModifiers, true);
  window.addEventListener('blur', onModifiers);
  document.addEventListener('visibilitychange', onModifiers);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('mousedown', onMouse, true);
  window.addEventListener('pointermove', onPointerAt, { capture: true, passive: true });
}
const onPointerAt = (e) => { pointerAt = { x: e.clientX, y: e.clientY }; onModifiers(e); };

export function drawEnhancedHotbar(entity, opts = {}) {
  if (!bar) return;
  lastHidden = !!opts.hidden;
  lastPaused = opts.paused ?? !!opts.hidden;
  if (!lastPaused) { liveOpts = opts; liveEntity = entity ?? null; }
  paintLeftBank(entity);
  paint();
}

function paint() {
  if (!bar) return;
  if ((hand || arranging) && !padInHand()) { hand = null; arranging = false; handPress = -1; raiseSync(); }
  const on = hotbarMode();
  const dropping = on && dropOwners.size > 0;
  const shown = on && !hotbarHeld() && (dropping || !lastHidden);
  if (dropping) {
    if (!dropLayer) { dropLayer = el('div', 'hb-droplayer'); document.body.append(dropLayer); }
    if (bar.parentNode !== dropLayer) { dropLayer.append(bar); refit(); }
  } else {
    const home = homeDock();
    if (home && bar.parentNode !== home) {
      home.append(bar);
      refit();
      dropLayer?.remove(); dropLayer = null;
    }
  }
  bar.classList.toggle('on', shown);
  bar.classList.toggle('dropping', dropping);
  bar.classList.toggle('tuck', dropping && tuckUnderWindows());
  const xb = crossbarMode();
  const shape = xb ? 'xb' : on && hotbarDiamond() ? 'quad' : 'row';
  if (shape !== barShape) { barShape = shape; xbOn = xb; layout(shape); }
  if (xb) paintBadges();
  const gems = shape === 'quad' ? 'quad' : shape === 'row' && hotbarGems() ? 'row' : '';
  if (gems !== gemKey) {
    gemKey = gems;
    bar.classList.toggle('hb-gem', !!gems);
    bar.classList.toggle('hb-gemrow', gems === 'row');
    refit(); lastSig = null;
    for (let k = 0; k < iconKeys.length; k++) iconKeys[k] = null;
  }
  const editing = shown && !dropping && mouseMode();
  if (bar.classList.contains('editing') !== editing) {
    bar.classList.toggle('editing', editing);
    if (!editing && hbDrag) dragEnd(false);
  }
  const hintText = hand ? (xbOn ? PAD_ARRANGE_TEXT.hintHand : PAD_ARRANGE_TEXT.hintHandRow) : arranging ? PAD_ARRANGE_TEXT.hint
    : xbOn ? HINT_XB : editing ? HINT_EDIT : HINT_DROP;
  if (hint && hint.textContent !== hintText) hint.textContent = hintText;
  paintPresetButton();
  if (!shown) return;
  const entity = dropping ? (dropEntity ?? liveEntity) : liveEntity;
  const readiedIndex = liveOpts.readied?.index ?? null;
  const view = hotbarView(entity, { readiedIndex, size: HOTBAR_CAPACITY });
  const fit = slotFit();
  const rev = bindings().rev;
  const rowKeys = rev !== keysRev;
  if (rowKeys) { keysRev = rev; slots.forEach((sl, i) => { const t = hotbarKeyOf(i) ?? ''; if (sl.key.textContent !== t) sl.key.textContent = t; }); }
  // HOTBAR-HELD: while Shift, Ctrl, or Alt sends the bar's keys to another set, the bar shows that set; with the extra
  // rows on, the row of the held set lights instead.
  const preset = hotbarPreset();
  const held = dropping ? null : heldSetsNow();
  const heldSet = held ? modifierSet(modsHeld) : -1;
  const rowSets = !dropping && shape === 'row' ? extraRowSets(preset) : [];
  const rowHeld = rowSets.includes(heldSet);
  const lent = new Map();
  const setView = (k) => { let w = lent.get(k); if (!w) lent.set(k, w = hotbarViewInSet(k, entity, { readiedIndex, size: HOTBAR_CAPACITY })); return w; };
  const shownView = held && !rowHeld ? view.map((v, i) => (held[i] && held[i].set !== preset ? setView(held[i].set)[i] : v)) : view;
  // dimmed: on the bar, a slot no key reaches under the held modifiers; on the held set's row, one its key does not reach
  const reachedOff = (i, k) => !!held && heldSet === k && !(held[i]?.reached && held[i].set === k);
  bar.classList.toggle('hb-held', heldSet >= 0 && heldSet !== preset && !rowHeld);
  paintPresetButton(bar.classList.contains('hb-held') ? heldSet : -1);
  const sig = `${hotbarRevision()}|${dropping ? 1 : 0}|${fit.box}x${fit.dpr}|${heldSet}|${rowSets.join(',')}|${viewSig(shownView)}`
    + `|${held ? held.map((h) => `${h.set}${h.reached ? '' : 'x'}`).join('') : ''}|${rowSets.map((k) => viewSig(setView(k).slice(0, HOTBAR_SIZE))).join('/')}`;
  if (sig === lastSig) return;
  lastSig = sig;
  shownView.forEach((v) => {
    paintSlot(slots[v.slot], v, entity);
    slots[v.slot].node.classList.toggle('hb-unreached', !!held && !held[v.slot]?.reached && !rowHeld);
  });
  paintExtraRows(rowSets, heldSet, setView, (i, k) => reachedOff(i, k), entity, rowKeys);
  mainRow.classList.toggle('hb-dim', rowHeld);
}
const viewSig = (view) => view.map((v) => (v.empty ? '-'
  : `${v.name}|${v.count ?? ''}|${Number.isFinite(v.condition) ? Math.round(v.condition) : ''}|${v.ghost ? 1 : 0}|${v.active ? 1 : 0}|${v.item ? 1 : 0}|${v.icon ?? ''}|${v.noIcon ? 'n' : ''}`
    + `|${v.item && v.type !== 'spell' ? `${rarityAttr(v.item) ?? ''}${validSigil(v.item.sigil) ? '*' : ''}${setIdOf(v.item) ?? ''}` : ''}`
    + `|${v.item && v.type !== 'spell' ? itemDyeColor(v.item) ?? '' : ''}`)).join('~');

// HOTBAR-HELD: the modifiers held now, from every key and pointer event; let go when the window loses the keyboard.
let modsHeld = heldModifiers(null);
let heldSets = null, heldSetsKey = '';
function onModifiers(e) {
  const gone = e.type === 'blur' || (e.type === 'visibilitychange' && document.visibilityState !== 'visible');
  const m = gone || (e.type.startsWith('key') && isTextEntryTarget(e.target)) ? heldModifiers(null) : heldModifiers(e);
  if (m.shiftKey === modsHeld.shiftKey && m.ctrlKey === modsHeld.ctrlKey && m.altKey === modsHeld.altKey) return;
  modsHeld = m;
  if (bar) paint();
}
function heldSetsNow() {
  if (modifierSet(modsHeld) < 0) return null;
  const key = `${+modsHeld.shiftKey}${+modsHeld.ctrlKey}${+modsHeld.altKey}|${hotbarPreset()}|${hotbarSize()}|${bindings().rev}|${leftBank.hidden ? 0 : 1}`;
  if (key !== heldSetsKey) {
    heldSetsKey = key;
    heldSets = slotSetsHeld(modsHeld, { leftShown: !leftBank.hidden, preset: hotbarPreset(), size: hotbarSize() });
  }
  return heldSets;
}

// HOTBAR-ROWS: the Shift and Ctrl sets as rows above the bar (Ctrl's on top), each a picture: its slots are pressed
// with the modifier, or edited by switching to the set.
const extraRows = [];
export const HOTBAR_ROWS_PREF = 'hotbarRows';
const extraRowSets = (preset) => (getPref(HOTBAR_ROWS_PREF) === true && getPref('hotbarModifiers') === true ? [2, 1].filter((k) => k !== preset) : []);
const hotbarRowTitle = (k) => (k === 1 ? t('hotbar.row.shift', 'Set II: hold Shift with a slot key') : t('hotbar.row.ctrl', 'Set III: hold Ctrl with a slot key'));
function paintExtraRows(sets, heldSet, setView, reachedOff, entity, relabel) {
  const row = mainRow;
  for (const r of extraRows) if (!sets.includes(r.set)) r.node.remove();
  sets.forEach((k, n) => {
    let r = extraRows.find((x) => x.set === k);
    if (!r) {
      const node = el('div', 'hb-row hb-xrow');
      node.dataset.set = String(k);
      node.setAttribute('aria-hidden', 'true');
      const rs = [];
      for (let i = 0; i < HOTBAR_SIZE; i++) { const s = makeSlot(i, HOTBAR_CAPACITY + k * HOTBAR_SIZE + i); rs.push(s); node.append(s.node); }
      const tag = el('span', 'hb-set hb-rowtag', HOTBAR_SET_NAMES[k] ?? String(k + 1));
      tag.title = hotbarRowTitle(k);
      node.append(tag);
      extraRows.push(r = { set: k, node, slots: rs });
    }
    if (relabel) r.slots.forEach((s, i) => { const t = hotbarKeyOf(i) ?? ''; if (s.key.textContent !== t) s.key.textContent = t; });
    const before = n + 1 < sets.length ? extraRows.find((x) => x.set === sets[n + 1])?.node ?? row : row;
    if (r.node.parentNode !== bar || r.node.nextSibling !== before) bar.insertBefore(r.node, before);
    r.node.classList.toggle('hb-rowheld', heldSet === k);
    setView(k).slice(0, HOTBAR_SIZE).forEach((v) => {
      paintSlot(r.slots[v.slot], v, entity);
      r.slots[v.slot].node.classList.toggle('hb-unreached', reachedOff(v.slot, k));
    });
  });
}

function paintSlot(s, v, entity) {
  const n = s.node;
  const at = s.at ?? v.slot;
  const it = !v.empty && v.type !== 'spell' ? v.item : null;
  const rar = it ? rarityAttr(it) : null;
  if (rar) n.dataset.rarity = rar; else delete n.dataset.rarity;
  if (it && validSigil(it.sigil)) n.dataset.sigil = ''; else delete n.dataset.sigil;
  markSetFrame(n, it);
  n.classList.toggle('hb-empty', !!v.empty);
  n.classList.toggle('hb-gone', !!v.ghost);
  n.classList.toggle('hb-active', !!v.active);
  n.classList.toggle('hb-spell', v.type === 'spell');
  for (const c of ELEMENT_CLASS) n.classList.toggle(`el-${c}`, v.type === 'spell' && ELEMENT_CLASS[v.element] === c);
  n.title = v.empty ? `Slot ${v.slot + 1}` : `${v.name}${v.type === 'spell' && RANGE_WORD[v.rangeType] ? ` (${RANGE_WORD[v.rangeType]})` : ''}`;
  if (v.empty) {
    iconFor(s, at, null, entity);
    s.glyph.textContent = '';
    s.count.textContent = '';
    s.pip.textContent = '';
    n.classList.remove('hb-hasbar', 'hb-worn');
    return;
  }
  if (v.type === 'ability') {
    const pixel = abilityIconsPixel(), key = (v.id ?? 'weapon-rank') + (pixel ? ':px' : '');
    if (iconKeys[at] !== key) {
      iconKeys[at] = key;
      const size = slotFit(true).box;
      if (v.id) showFitted(s.icon, { src: abilityIcon(v.id), w: size, h: size, smooth: !pixel });
      s.icon.style.display = v.id ? '' : 'none';
    }
    s.glyph.textContent = v.id ? '' : '–';
    s.count.textContent = v.count ? v.count + 's' : '';
    s.pip.textContent = v.rank ? String(v.rank) : '';
    n.classList.remove('hb-hasbar', 'hb-worn');
    return;
  }
  if (v.type === 'spell') {
    const drew = iconFor(s, at, null, entity, v.noIcon ? null : v.icon);
    const sig = v.noIcon ? spellInitials(v.name) : spellSigil(v.name);
    s.glyph.textContent = drew ? '' : sig;
    s.glyph.dataset.len = String(sig.length);
    s.count.textContent = '';
    s.pip.textContent = RANGE_MARK[v.rangeType] ?? '';
    n.classList.remove('hb-hasbar', 'hb-worn');
    return;
  }
  const drew = iconFor(s, at, v.item, entity);
  s.glyph.textContent = drew ? '' : initialsOf(v.name);
  s.glyph.dataset.len = '2';
  s.count.textContent = v.count != null ? String(v.count) : '';
  s.pip.textContent = '';
  const hasBar = Number.isFinite(v.condition);
  n.classList.toggle('hb-hasbar', hasBar);
  if (hasBar) {
    const pct = Math.max(0, Math.min(100, v.condition));
    s.wearFill.style.width = `${pct}%`;
    n.classList.toggle('hb-worn', pct < 40);
  }
}

const initialsOf = (name) => String(name ?? '').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function iconFor(s, i, item, entity, spellIcon = null) {
  const fit = slotFit(!item && spellIcon != null);
  const image = item ? inventoryItemImage(item, entity ?? undefined) : null;
  const kind = item ? `${hotbarEntryForItem(item)?.key ?? ''}${image ? `#${iconName(image.archive, image.record, image.dye, image.dyeTarget)}` : ''}` : spellIcon != null ? `spell:${spellIcon}` : '';
  const key = kind ? `${kind}@${fit.box}x${fit.dpr}` : '';
  if (iconKeys[i] === key) return !!s.icon.getAttribute('src');
  iconKeys[i] = key;
  const again = () => { iconKeys[i] = null; lastSig = null; paint(); };
  let pic = null;
  if (item) {
    const mw = modelIconUrl(item, Math.round(fit.box * fit.dpr), fpArm);
    if (mw) pic = { src: mw, w: fit.box, h: fit.box, smooth: true };
    else {
      pic = image ? requestFittedIcon(image.archive, image.record, { box: fit.box, dpr: fit.dpr, dye: image.dye, dyeTarget: image.dyeTarget, onReady: again }) : null;
    }
  } else if (spellIcon != null) {
    pic = spellIconPicture(spellIcon, { box: fit.box, dpr: fit.dpr, onReady: again });
  }
  if (pic) { showFitted(s.icon, pic); s.icon.style.display = ''; }
  else { s.icon.removeAttribute('src'); s.icon.style.display = 'none'; }
  return !!pic;
}

const FIT_TTL = 60;
const FIT_DEFAULT_BOX = 38, FIT_DEFAULT_SPELL_BOX = 34;
const faceFit = { item: null, spell: null }, faceFitAge = { item: 0, spell: 0 };
function slotFit(spell = false) {
  const k = spell ? 'spell' : 'item';
  if (faceFit[k] && faceFitAge[k]-- > 0) return faceFit[k];
  faceFitAge[k] = FIT_TTL;
  const s = slots.find((x) => x.face?.offsetWidth > 0 && !!x.node.classList?.contains('hb-spell') === spell);
  const barLayout = bar?.offsetWidth ?? 0;
  const barShown = barLayout > 0 ? (bar.getBoundingClientRect?.().width ?? barLayout) : 0;
  const scale = barLayout > 0 && barShown > 0 ? barShown / barLayout : 1;
  const dpr = Math.round(clampDpr(screenDpr() * scale) * 1000) / 1000;
  if (!s) { faceFitAge[k] = 0; faceFit[k] = { box: spell ? FIT_DEFAULT_SPELL_BOX : FIT_DEFAULT_BOX, dpr }; return faceFit[k]; }
  const layout = s.face.offsetWidth;
  faceFit[k] = { box: Math.max(8, layout - 4), dpr };
  return faceFit[k];
}
function refit() { faceFit.item = null; faceFit.spell = null; }
function slotPicture(img) {
  const src = img?.getAttribute?.('src');
  const w = parseFloat(img?.style?.width), h = parseFloat(img?.style?.height);
  return src && w > 0 && h > 0 ? { src, w, h, smooth: !!img.classList?.contains('smooth') } : null;
}

export { modifierSet };
function pressHotbarInSet(k, i) {
  if (!bar) return;
  if (k === hotbarPreset()) { pressHotbar(i); return; }
  let said = null;
  const res = hotbarPressInSet(k, i, { entity: liveEntity, doors: liveOpts, say: (l) => { said = l; } });
  const good = res.kind !== 'none' && res.kind !== 'refused' && res.kind !== 'empty';
  showCaption(`${presetLabel(k)}: ${said ?? res.name ?? HOTBAR_TEXT.emptySlot}`, !good);
  lastSig = null;
  paint();
}

export function pressHotbar(i) {
  noteFirstUse('quickslots');
  if (!bar) return;
  const entity = liveEntity;
  const ok = hotbarReady(entity, i);
  let said = null;
  const res = hotbarPress(i, { entity, doors: liveOpts, say: (l) => { said = l; } });
  const good = ok && res.kind !== 'none' && res.kind !== 'refused' && res.kind !== 'empty';
  strike(i, good);
  const e = hotbarEntry(i);
  showCaption(said ?? (e ? entryName(e) : HOTBAR_TEXT.emptySlot), !good);
  lastSig = null;
  paint();
}

function strike(i, good) {
  const s = slots[i];
  if (!s) return;
  const n = s.node;
  n.classList.remove('hb-strike', 'hb-deny');
  void n.offsetWidth;
  n.classList.add(good ? 'hb-strike' : 'hb-deny');
  if (good) {
    const ring = el('i', 'hb-ring');
    n.append(ring);
    ring.addEventListener('animationend', () => ring.remove(), { once: true });
    setTimeout(() => ring.remove(), 700);
  }
  clearTimeout(n._hbT);
  n._hbT = setTimeout(() => n.classList.remove('hb-strike', 'hb-deny'), 460);
}

export const CAPTION_ON = 'hb-cap-on';
export const CAPTION_FADE = Object.freeze([{ opacity: 0, offset: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.75 }, { opacity: 0, offset: 1 }]);
let captionFade = null;
export const HOTBAR_SET_NAMES = Object.freeze(['I', 'II', 'III', 'IV', 'V', 'VI']);
const presetLabel = (k = hotbarPreset()) => HOTBAR_SET_NAMES[k] ?? String(k + 1);
function paintPresetButton(held = -1) {
  if (!setBtn) return;
  const word = presetLabel(held >= 0 ? held : hotbarPreset());
  if (setBtn.textContent !== word) setBtn.textContent = word;
  const tag = hotbarPresetKey();
  const title = `Hotbar set ${hotbarPreset() + 1} of ${HOTBAR_PRESETS}. Click${tag ? ` or press ${tag}` : ''} for the next set.`;
  if (setBtn.title !== title) { setBtn.title = title; setBtn.setAttribute('aria-label', title); }
}
// The key's name for a sentence: a tag bound only to the pad has a glyph and no words.
const hotbarPresetKey = () => { const tag = quickslotTag('HotbarPreset', { bindings: bindings() }); return tag?.kind === 'key' ? tag.text : ''; };
export function nextHotbarPreset() {
  if (!switchHotbarPreset()) return false;
  lastSig = null;
  paint();
  showCaption(`Hotbar set ${presetLabel()}`);
  return true;
}

function showCaption(text, bad = false) {
  if (!caption) return;
  caption.textContent = text ?? '';
  caption.classList.toggle('bad', !!bad);
  clearTimeout(captionTimer);
  if (typeof caption.animate === 'function') {
    captionFade?.cancel?.();
    captionFade = caption.animate(CAPTION_FADE, { duration: CAPTION_MS, easing: 'linear', fill: 'forwards' });
    return;
  }
  caption.classList.remove(CAPTION_ON);
  void caption.offsetWidth;
  caption.classList.add(CAPTION_ON);
  captionTimer = setTimeout(() => caption?.classList.remove(CAPTION_ON), CAPTION_MS);
}

const keyHolds = new Set();
const visibilityHolds = new Set();
export const hotbarHeld = () => visibilityHolds.size > 0;
export function holdHotbar() {
  const hold = {}; visibilityHolds.add(hold); const releaseKeys = holdHotbarKeys(); paint();
  return () => { visibilityHolds.delete(hold); releaseKeys(); paint(); };
}
export function holdHotbarKeys() {
  const hold = {};
  keyHolds.add(hold);
  return () => { keyHolds.delete(hold); };
}
export function coverHotbar(on) {
  if (!bar) return null;
  bar.style.display = on ? 'none' : '';
  return on ? (dock ?? bar.parentNode ?? null) : null;
}
export function ensureHotbarSkin(doc) { injectHotbarStyle(doc); }
function onKey(e) {
  if (!bar || !hotbarMode()) return;
  if (dropOwners.size) { pickKey(e); return; }
  if (keysPaused()) return;
  if (keyHolds.size) return;
  if (e.metaKey || isTextEntryTarget(e.target)) return;
  const r = hotbarRoute(e, { leftShown: !leftBank.hidden, preset: hotbarPreset(), size: hotbarSize() });
  if (!r) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.repeat) return;
  if (r.kind === 'left') useLeftSkill(r.left);
  else if (r.kind === 'preset') nextHotbarPreset();
  else pressHotbarInSet(r.set, r.slot);
}

function onMouse(e) {
  hbTook = null;
  if (!bar || !hotbarMode() || dropOwners.size || keysPaused()) return;
  if (typeof document === 'undefined' || !document.pointerLockElement) return;
  const code = mouseCode(e.button);
  if (!code) return;
  const actions = eventActions({ code, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey });
  const left = LEFT_SKILL_ACTIONS.findIndex(action => actions.includes(action));
  if (left >= 0 && !leftBank.hidden) {
    e.preventDefault(); e.stopImmediatePropagation();
    useLeftSkill(left);
    return;
  }
  const i = slotOfActions(actions);
  if (i < 0 || i >= hotbarSize()) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  pressHotbar(i);
}

export function setHotbarPick(owner, picker) {
  if (picker && typeof picker.selected === 'function') pickers.set(owner, picker);
  else pickers.delete(owner);
}
export function hotbarPointedThing(at = pointerAt) {
  if (!at || typeof document === 'undefined') return null;
  for (let n = document.elementFromPoint?.(at.x, at.y) ?? null; n && n !== document.body; n = n.parentNode) {
    if (n._hotbarItem) return { kind: 'item', item: n._hotbarItem };
    if (n._hotbarSpell) return { kind: 'spell', spell: n._hotbarSpell };
    if (n._hotbarEntry) return { kind: 'entry', entry: n._hotbarEntry };
  }
  return null;
}
export function hotbarPickNow() {
  const pointed = hotbarPointedThing();
  if (pointed) return pointed;
  for (const p of [...pickers.values()].reverse()) {
    let got = null;
    try { got = p.selected(); } catch { got = null; }
    if (got && (got.kind === 'item' ? !!got.item : got.kind === 'entry' ? !!got.entry : got.kind === 'spell' && !!got.spell)) return got;
  }
  return null;
}
function pickKey(e) {
  if (keyHolds.size || hbDrag || e.metaKey || isTextEntryTarget(e.target)) return;
  const i = slotOfActions(eventActions(e));
  if (i < 0 || i >= hotbarSize()) return;
  const pick = hotbarPickNow();
  if (!pick) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.repeat) return;
  const ok = pick.kind === 'entry' ? hotbarDropEntry(i, pick.entry)
    : pick.kind === 'spell' ? hotbarDropSpell(i, pick.spell) : hotbarDropItem(i, pick.item);
  if (ok) pickedChanged();
}
function pickedChanged() {
  for (const p of pickers.values()) { try { p.changed?.(); } catch (err) { console.warn('[hotbar] pick', err?.message ?? err); } }
}

export function setHotbarDropMode(owner, on, entity = null) {
  if (on) { dropOwners.add(owner); if (entity) dropEntity = entity; }
  else { dropOwners.delete(owner); pickers.delete(owner); }
  if (!dropOwners.size) { dropEntity = null; dragEnd(false); hand = null; arranging = false; handPress = -1; raiseSync(); }
  lastSig = null;
  if (!bar && on && hotbarMode() && typeof document !== 'undefined') build();
  if (bar && on) bindKeys();
  paint();
}

export const hotbarAcceptsDrops = () => !!bar && hotbarMode() && dropOwners.size > 0;

export function hotbarSlotAt(x, y) {
  if (!editable()) return -1;
  const n = document.elementFromPoint?.(x, y)?.closest?.('.hb-slot');
  return n && bar.contains(n) ? Number(n.dataset.slot) : -1;
}
export function hotbarSlotNode(target) {
  if (!hotbarAcceptsDrops()) return null;
  const n = target?.closest?.('.hb-slot');
  return n && bar.contains(n) ? n : null;
}

export const hotbarTakesItem = (item) => !!hotbarKindOf(item);

export function hotbarDropItem(i, item) {
  const e = hotbarEntryForItem(item);
  if (!e || !setHotbarSlot(i, e)) return false;
  lastSig = null; paint(); strike(i, true);
  showCaption(HOTBAR_TEXT.added(e.name, i + 1));
  return true;
}
export function hotbarDropEntry(i, e) {
  if (!e || !setHotbarSlot(i, e)) return false;
  lastSig = null; paint(); strike(i, true);
  showCaption(HOTBAR_TEXT.added(entryName(e), i + 1));
  return true;
}
export function hotbarDropSpell(i, sp) {
  const e = hotbarEntryForSpell(sp);
  if (!e || !setHotbarSlot(i, e)) return false;
  lastSig = null; paint(); strike(i, true);
  showCaption(HOTBAR_TEXT.added(entryName(e), i + 1));
  return true;
}

export function hotbarShownSlotOf(thing, opts = {}) {
  const at = hotbarSlotOf(thing, opts);
  return at >= 0 && at < hotbarSize() ? at : -1;
}

export function toggleHotbarItem(item) {
  const at = hotbarShownSlotOf(item);
  if (at >= 0) { clearHotbarSlot(at); lastSig = null; paint(); return HOTBAR_TEXT.removed(hotbarEntryForItem(item)?.name ?? 'It'); }
  const e = padInHand() && hotbarAcceptsDrops() ? hotbarEntryForItem(item) : null;
  if (e) { hand = { kind: 'item', item, name: e.name }; lastSig = null; raiseSync(); paint(); return PAD_ARRANGE_TEXT.choose(e.name); }
  const free = firstFreeHotbarSlot(hotbarSize());
  if (free < 0) return HOTBAR_TEXT.full;
  hotbarDropItem(free, item);
  return HOTBAR_TEXT.added(hotbarEntryForItem(item)?.name ?? 'It', free + 1);
}
export function toggleHotbarSpell(sp) {
  const at = hotbarShownSlotOf(sp, { spell: true });
  if (at >= 0) { clearHotbarSlot(at); lastSig = null; paint(); return HOTBAR_TEXT.removed(shownSpellName(sp) ?? 'It'); }
  const e = padInHand() && hotbarAcceptsDrops() ? hotbarEntryForSpell(sp) : null;
  if (e) { hand = { kind: 'spell', spell: sp, name: e.name }; lastSig = null; raiseSync(); paint(); return PAD_ARRANGE_TEXT.choose(entryName(e)); }
  const free = firstFreeHotbarSlot(hotbarSize());
  if (free < 0) return HOTBAR_TEXT.full;
  hotbarDropSpell(free, sp);
  return HOTBAR_TEXT.added(shownSpellName(sp) ?? 'It', free + 1);
}
export const hotbarKeyOf = (i) => {
  if (!(i >= 0 && i < HOTBAR_SLOT_ACTIONS.length)) return null;
  const t = quickslotTag(HOTBAR_SLOT_ACTIONS[i], { bindings: bindings() });
  return t?.kind === 'key' ? t.text : null;
};

let hbDrag = null;
let hbDragged = false;
export const takeHotbarDragClick = () => { const was = hbDragged; hbDragged = false; return was; };

export function beginHotbarDrag(e, payload, { label = '', sigil = null, element = null, iconSrc = null, icon = null } = {}) {
  if (hbDrag || (e.button ?? 0) > 0) return;
  const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
  hbDrag = { id: e.pointerId, payload, label, sigil, element, iconSrc, icon, ox: e.clientX, oy: e.clientY,
    x: e.clientX, y: e.clientY, moved: false, touch, hold: null, ghost: null };
  if (touch) hbDrag.hold = setTimeout(() => { if (hbDrag && !hbDrag.moved) arm(); }, TOUCH_HOLD_MS);
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onCancel, true);
  window.addEventListener('touchmove', onTouchHold, { passive: false, capture: true });
  window.addEventListener('dragstart', onNativeDrag, true);
}
const onNativeDrag = (e) => { if (hbDrag && e.cancelable) e.preventDefault(); };

function arm() {
  if (!hbDrag) return;
  hbDrag.moved = true;
  bar?.classList.add('dragging');
  const g = el('div', 'hb-ghost');
  const tile = el('div', 'hb-ghosttile');
  if (hbDrag.icon?.src) tile.append(fittedImg(hbDrag.icon));
  else if (hbDrag.iconSrc) { const im = el('img'); im.src = hbDrag.iconSrc; tile.append(im); }
  else { const s = el('span', 'hb-glyph', hbDrag.sigil ?? ''); s.dataset.len = String((hbDrag.sigil ?? '').length); tile.append(s); }
  if (hbDrag.element != null && ELEMENT_CLASS[hbDrag.element]) g.classList.add(`el-${ELEMENT_CLASS[hbDrag.element]}`);
  const verb = el('span', 'hb-ghostverb', '');
  g.append(tile, verb);
  document.body.append(g);
  hbDrag.ghost = g;
  track(hbDrag.x, hbDrag.y);
}

function track(x, y) {
  if (!hbDrag?.ghost) return;
  hbDrag.x = x; hbDrag.y = y;
  const lift = hbDrag.touch ? 52 : 0;
  hbDrag.ghost.style.left = `${x}px`;
  hbDrag.ghost.style.top = `${y - lift}px`;
  for (const s of slots) s.node.classList.remove('dragover');
  const i = hotbarSlotAt(x, y);
  const verb = hbDrag.ghost.querySelector('.hb-ghostverb');
  let text = '';
  if (i >= 0) {
    slots[i].node.classList.add('dragover');
    text = hbDrag.payload.kind === 'slot' ? (i === hbDrag.payload.slot ? '' : `Move to ${i + 1}`) : `Hotbar ${i + 1}`;
  } else if (hbDrag.payload.kind === 'slot') text = 'Clear';
  verb.textContent = text;
  verb.classList.toggle('on', !!text);
  hbDrag.ghost.classList.toggle('clearing', i < 0 && hbDrag.payload.kind === 'slot');
}

function onMove(e) {
  if (!hbDrag || e.pointerId !== hbDrag.id) return;
  const dx = e.clientX - hbDrag.ox; const dy = e.clientY - hbDrag.oy;
  if (!hbDrag.moved) {
    if (hbDrag.touch) {
      if (Math.abs(dy) > TOUCH_SLOP || Math.abs(dx) > TOUCH_SLOP * 2) { dragEnd(false); return; }
      hbDrag.x = e.clientX; hbDrag.y = e.clientY;
      return;
    }
    if (Math.abs(dx) + Math.abs(dy) <= MOUSE_SLOP) return;
    arm();
  }
  track(e.clientX, e.clientY);
}
const onUp = (e) => { if (hbDrag && e.pointerId === hbDrag.id) dragEnd(true); };
const onCancel = (e) => { if (hbDrag && (e.pointerId === undefined || e.pointerId === hbDrag.id)) dragEnd(false); };
const onTouchHold = (e) => { if (hbDrag?.moved && hbDrag.touch && e.cancelable) e.preventDefault(); };

function dragEnd(commit) {
  const d = hbDrag;
  hbDrag = null;
  if (!d) return;
  clearTimeout(d.hold);
  d.ghost?.remove();
  for (const s of slots) s.node.classList.remove('dragover');
  window.removeEventListener('pointermove', onMove, true);
  window.removeEventListener('pointerup', onUp, true);
  window.removeEventListener('pointercancel', onCancel, true);
  window.removeEventListener('touchmove', onTouchHold, { capture: true });
  window.removeEventListener('dragstart', onNativeDrag, true);
  const dropAt = d.moved && commit ? hotbarSlotAt(d.x, d.y) : -1;
  raiseSync();
  if (!d.moved) {
    if (commit && d.payload.tapPress) pressHotbar(d.payload.slot);
    else if (commit && d.payload.tapPick) takeHotbarHand(d.payload.slot);
    return;
  }
  hbDragged = true;
  if (!commit) return;
  const i = dropAt;
  if (d.payload.kind === 'spell') { if (i >= 0 && hotbarDropSpell(i, d.payload.spell)) pickedChanged(); return; }
  if (d.payload.kind === 'entry') { if (i >= 0 && hotbarDropEntry(i, d.payload.entry)) pickedChanged(); return; }
  if (d.payload.kind === 'slot') {
    const from = d.payload.slot;
    if (i < 0) {
      const name = entryName(hotbarEntry(from));
      clearHotbarSlot(from);
      if (name) showCaption(HOTBAR_TEXT.removed(name));
    } else if (i !== from) { swapHotbarSlots(from, i); strike(i, true); }
    lastSig = null; paint();
    pickedChanged();
  }
}

function bindSlot(node, i) {
  node.addEventListener('pointerdown', (e) => {
    if (editable()) {
      if (hand && (e.button ?? 0) === 0) { e.preventDefault(); handPress = i; return; }
      if (!hotbarEntry(i)) return;
      const s = slots[i];
      e.preventDefault();
      beginHotbarDrag(e, { kind: 'slot', slot: i, tapPress: mouseMode(), tapPick: !mouseMode() && padInHand() }, {
        sigil: s.glyph.textContent || null, iconSrc: s.icon.getAttribute('src'), icon: slotPicture(s.icon),
        element: ELEMENT_CLASS.findIndex((c) => node.classList.contains(`el-${c}`)),
      });
      return;
    }
    const finger = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (!finger) return;
    e.preventDefault();
    pressHotbar(i);
  });
  node.addEventListener('mousedown', (e) => {
    if (!editable()) return;
    hbTook = { node, button: e.button };
    e.stopPropagation();
  });
  node.addEventListener('mouseup', (e) => { if (hbTook?.node === node && hbTook.button === e.button) e.stopPropagation(); });
  node.addEventListener('click', (e) => {
    if (!hand || handPress !== i) return;
    e.stopPropagation?.();
    placeHotbarHand(i);
  });
  node.addEventListener('contextmenu', (e) => {
    if (!editable()) return;
    e.preventDefault();
    const name = entryName(hotbarEntry(i));
    if (!name) return;
    clearHotbarSlot(i);
    if (hand?.kind === 'slot' && hand.slot === i) { hand = null; handPress = -1; raiseSync(); }
    showCaption(HOTBAR_TEXT.removed(name));
    lastSig = null; paint();
  });
}

export function detachHotbarDock() {
  dragEnd(false);
  if (bar && bar.parentNode === dock) bar.remove();
  if (bar && bar.parentNode === quadDock) bar.remove();
  dock = null; quadDock = null;
  liveOpts = {}; liveEntity = null; lastHidden = true; lastSig = null;
}

const HOTBAR_STYLE_ID = 'enhanced-hotbar-style';
function injectHotbarStyle(doc = document) {
  if (doc.getElementById(HOTBAR_STYLE_ID)) return;
  const s = doc.createElement('style');
  s.id = HOTBAR_STYLE_ID;
  s.textContent = HOTBAR_CSS;
  doc.head.append(s);
}

const CROSSBAR_CSS = `
/* PAD-ARRANGE: the slot in hand */
.hb.arranging .hb-slot { cursor: pointer; }
.hb-slot.hb-inhand .hb-frame { border-color: var(--ui-accent-hi); border-style: solid; }
.hb-slot.hb-inhand { transform: translateY(-3px); }
/* PADPLUS5: tucked under a window, up while a drag is on */
:root[data-plus-theme] .hb-droplayer { bottom: calc(58px + env(safe-area-inset-bottom, 0px)); }   /* clear of the pad's prompt bar */
.hb.dropping.tuck { opacity: 0; visibility: hidden; pointer-events: none; transform: translateY(12px);
  transition: opacity 140ms ease-in, transform 140ms ease-in, visibility 0s linear 140ms; }
.hb.dropping.tuck.dragging { opacity: 1; visibility: visible; pointer-events: auto; transform: none;
  transition: opacity 120ms ease-out, transform 120ms ease-out, visibility 0s; }
@media (prefers-reduced-motion: reduce) { .hb.dropping.tuck, .hb.dropping.tuck.dragging { transition: none; transform: none; } }
.xb-hold { display: none; }
.hb.xb { --xb-cell: 46px; }
.hb.xb .hb-row { display: none; }
.xb-wrap { display: flex; align-items: flex-end; gap: 22px; }
.xb-set { display: flex; flex-direction: column; align-items: center; gap: 6px;
  transition: transform 120ms ease-out, opacity 120ms, filter 120ms; transform-origin: 50% 100%; }
.xb-head { display: flex; align-items: center; gap: 6px; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase;
  color: #cbbf9e; text-shadow: 1px 1px 0 #000; }
.xb-headglyph { width: 28px; height: 28px; display: block; filter: drop-shadow(0 1px 0 #000); }
.xb-body { display: flex; gap: 10px; }
.xb-cluster { display: grid; grid-template-columns: repeat(3, var(--xb-cell)); grid-template-rows: repeat(3, var(--xb-cell));
  gap: 0; position: relative; }
.xb-cluster::before { content: ''; grid-row: 2; grid-column: 2; align-self: center; justify-self: center; width: 12px; height: 12px;
  transform: rotate(45deg); border: 2px solid rgba(176,138,74,0.55); background: rgba(10,10,10,0.55); }
.hb.xb .hb-slot { width: calc(var(--xb-cell) - 4px); height: calc(var(--xb-cell) - 4px); margin: 2px; }
.hb.xb .hb-key { display: none; }
.xb-badge { display: none; position: absolute; left: -7px; top: -7px; width: 20px; height: 20px; pointer-events: none; z-index: 2;
  filter: drop-shadow(1px 1px 0 rgba(0,0,0,0.9)); }
.hb.xb .xb-badge { display: block; }
.hb.xb .hb-slot.hb-active::after { top: auto; bottom: -4px; }
.xb-sep { align-self: stretch; width: 2px; margin: 26px 0 4px; background: linear-gradient(180deg, transparent, rgba(176,138,74,0.7) 20%, rgba(176,138,74,0.7) 80%, transparent);
  box-shadow: 1px 0 0 rgba(0,0,0,0.7); }
/* the held set */
.hb.xb[data-xbset="0"] .xb-set[data-set="0"], .hb.xb[data-xbset="1"] .xb-set[data-set="1"] { transform: translateY(-4px) scale(1.06); }
.hb.xb[data-xbset="0"] .xb-set[data-set="0"] .hb-frame, .hb.xb[data-xbset="1"] .xb-set[data-set="1"] .hb-frame {
  border-color: #e8c374 #b08a4a #6b5129 #d6ad5c; box-shadow: 0 0 10px rgba(232,195,116,0.35); }
.hb.xb[data-xbset="0"] .xb-set[data-set="0"] .xb-head, .hb.xb[data-xbset="1"] .xb-set[data-set="1"] .xb-head { color: #f4d98e; }
.hb.xb[data-xbset="0"] .xb-set[data-set="1"], .hb.xb[data-xbset="1"] .xb-set[data-set="0"] { opacity: 0.42; filter: saturate(0.4); transform: scale(0.94); }
.hb.xb.dropping .xb-set { opacity: 1; filter: none; transform: none; }
@media (max-width: 900px) { .hb.xb { --xb-cell: 38px; } .xb-wrap { gap: 12px; } .xb-body { gap: 6px; } .xb-badge { width: 16px; height: 16px; left: -5px; top: -5px; } }
@media (max-width: 560px) { .hb.xb { --xb-cell: 30px; } .xb-headglyph { width: 22px; height: 22px; } .xb-head { font-size: 11px; } }
@media (prefers-reduced-motion: reduce) { .xb-set { transition: none; } }
`;

const GEM_RING = 'polygon(evenodd, 50% 0, 100% 50%, 50% 100%, 0 50%, 50% 0, 50% 3px, 3px 50%, 50% calc(100% - 3px), calc(100% - 3px) 50%, 50% 3px)';
const GEM_CSS = `
.hb.hb-gem .hb-slot { clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%); box-shadow: none; }
.hb.hb-gem .hb-frame { border: 0 !important; box-shadow: none !important; clip-path: ${GEM_RING};
  background: var(--gem-rim, rgba(125,116,96,0.6)); }
.hb.hb-gem .hb-slot.hb-empty .hb-frame { background: var(--gem-rim-empty, rgba(125,116,96,0.3)); }
.hb.hb-gem .hb-slot[data-rarity] .hb-frame { background: linear-gradient(135deg, var(--rar-hi) 0%, var(--rar) 45%, var(--rar-lo) 100%); }
.hb.hb-gem .hb-slot.hb-active .hb-frame { background: var(--gem-rim-active, var(--brass, var(--ui-accent))); }
.hb.hb-gem .hb-slot.hb-inhand .hb-frame { background: var(--ui-accent-hi); }
.hb.hb-gem .hb-slot.dragover .hb-frame { background: var(--verdigris, #4e7f72); }
.hb.hb-gem .hb-slot.hb-strike .hb-frame { background: var(--gem-rim-strike, #f1d49a); }
.hb.hb-gem .hb-slot.hb-deny .hb-frame { background: var(--blood, #8c3a32); }
.hb.hb-gem.editing .hb-slot:not(.hb-empty):hover .hb-frame { background: color-mix(in srgb, var(--ui-accent) 85%, transparent); }
.hb.hb-gem .hb-slot.hb-active::after { display: none; }   /* the brass ring says it; a gem over the point would be clipped */
.hb.hb-gem .hb-face { inset: 24%; }
.hb.hb-gem .hb-slot.hb-spell .hb-face { inset: 26%; }
.hb.hb-gem .hb-key { left: 50%; top: 5%; transform: translateX(-50%); }
.hb.hb-gem .hb-count { left: 50%; right: auto; bottom: 4%; transform: translateX(-50%); }
.hb.hb-gem .hb-pip { right: 16%; top: 24%; }
.hb.hb-gem .hb-wear { left: 30%; right: 30%; bottom: 25%; }
.hb.hb-gem .hb-slot[data-sigil]::before, .hb.hb-gem .hb-slot[data-set]::before { right: 22%; bottom: 30%; }
/* Diamonds: slightly larger cells than the squares so icons stay the same size */
.hb.hb-gemrow { --hb-cell: 64px; --hb-gap: 3px; }
/* under a window the diamond keeps its shape, at the phone size (the bar only shows there while dragging) */
.hb-droplayer .hb.hb-quad { --qs-cell: 60px; --qs-box: 124px; }
/* the 4-slot diamond in play, same size as the old diamond */
.hb.hb-quad { align-items: flex-start; }
.hb.hb-quad .hb-row { position: relative; display: block; width: var(--qs-box, 172px); height: var(--qs-box, 172px); margin-top: 8px; }
.hb.hb-quad .hb-slot { position: absolute; width: var(--qs-cell, 84px); height: var(--qs-cell, 84px); }
.hb.hb-quad .hb-slot[data-pos="top"] { left: calc((var(--qs-box, 172px) - var(--qs-cell, 84px)) / 2); top: 0; }
.hb.hb-quad .hb-slot[data-pos="bottom"] { left: calc((var(--qs-box, 172px) - var(--qs-cell, 84px)) / 2); top: calc(var(--qs-box, 172px) - var(--qs-cell, 84px)); }
.hb.hb-quad .hb-slot[data-pos="left"] { left: 0; top: calc((var(--qs-box, 172px) - var(--qs-cell, 84px)) / 2); }
.hb.hb-quad .hb-slot[data-pos="right"] { left: calc(var(--qs-box, 172px) - var(--qs-cell, 84px)); top: calc((var(--qs-box, 172px) - var(--qs-cell, 84px)) / 2); }
.hb.hb-quad .hb-face { inset: 25%; }
.hb.hb-quad .hb-key { font-size: 12px; }
/* each key at its slot's outer point, where the old diamond had its key tags */
.hb.hb-quad .hb-slot[data-pos="top"] .hb-key { left: 50%; top: 6px; transform: translateX(-50%); }
.hb.hb-quad .hb-slot[data-pos="bottom"] .hb-key { left: 50%; top: auto; bottom: 6px; transform: translateX(-50%); }
.hb.hb-quad .hb-slot[data-pos="left"] .hb-key { left: 7px; top: 50%; transform: translateY(-50%); }
.hb.hb-quad .hb-slot[data-pos="right"] .hb-key { left: auto; right: 7px; top: 50%; transform: translateY(-50%); }
.hb.hb-quad .hb-count { left: auto; right: 22%; bottom: 36%; transform: none; font-size: 12px; }
.hb.hb-quad .hb-pip { right: 26%; top: 24%; }
.hb.hb-quad .hb-wear { left: 32%; right: 32%; bottom: 30%; }
/* caption to the right of the diamond; the row above it holds the mode word */
.hb.hb-quad .hb-caption { bottom: auto; top: 50%; left: 100%; margin: 0 0 0 10px; transform: translateY(-50%); }
.hb.hb-quad .hb-hint { max-width: calc(var(--qs-box, 172px) + 80px); }
.hud-gemdock { display: contents; }
@media (max-width: 760px) { .hb.hb-gemrow { --hb-cell: 50px; --hb-gap: 2px; } }
@media (max-width: 480px) { .hb.hb-gemrow { --hb-cell: 38px; --hb-gap: 1px; }
  .hb.hb-gemrow .hb-glyph { font-size: 11px; } }
`;

export const HOTBAR_CSS = `
.hud-hotdock { display: contents; }
.hb { --hb-cell: 50px; --hb-gap: 5px; display: none; position: relative; flex-direction: column; align-items: center;
  font-family: ${PIXEL_STACK}; -webkit-font-smoothing: none; font-variant-ligatures: none;
  color: var(--bone, var(--ui-text)); pointer-events: none; }
.hb.on { display: flex; }
/* HB1b (Discord: "make only the blocks 1-0 visible, not the whole frame"):
   NO PANEL. The ten sockets stand on the world by themselves, each with
   its own shadow so it reads over snow and grass alike. */
.hb-row { display: flex; gap: var(--hb-gap); padding: 0; background: none; border: 0; box-shadow: none; }
.hb-slot { position: relative; box-sizing: border-box; width: var(--hb-cell); height: var(--hb-cell); flex: 0 0 auto;
  margin: 0; padding: 0; border: 0;
  background: rgba(10,12,17,0.78);
  background-image: radial-gradient(rgba(255,255,255,0.035) 1px, transparent 1px); background-size: 4px 4px;
  box-shadow: 0 2px 0 rgba(0,0,0,0.6), 0 0 8px rgba(0,0,0,0.35);
  transition: transform 70ms steps(2), background-color 120ms; touch-action: none; user-select: none; -webkit-user-drag: none; }
.hb-frame { position: absolute; inset: 0; border: 2px solid color-mix(in srgb, var(--ui-edge-mid) 55%, transparent); pointer-events: none; }
.hb-slot.hb-empty .hb-frame { border-color: color-mix(in srgb, var(--ui-edge-mid) 22%, transparent); border-style: dashed; }
.hb-face { position: absolute; inset: 4px; display: grid; place-items: center; overflow: hidden; }
.hb-icon { max-width: 100%; max-height: 100%; image-rendering: pixelated; filter: drop-shadow(1px 1px 0 rgba(0,0,0,0.8)); }
.hb-glyph { font-size: 15px; letter-spacing: 0.04em; color: #d8cfae; text-shadow: 2px 2px 0 rgba(0,0,0,0.9); line-height: 1; }
.hb-glyph[data-len="3"] { font-size: 12px; letter-spacing: 0; }
.hb-key { position: absolute; left: 3px; top: 1px; font-size: 11px; color: #a89f88;
  text-shadow: 1px 1px 0 #000; pointer-events: none; }
.hb-count { position: absolute; right: 3px; bottom: 1px; font-size: 11px; color: var(--bone, var(--ui-text));
  font-variant-numeric: tabular-nums; text-shadow: 1px 1px 0 #000, -1px 0 0 #000; pointer-events: none; }
.hb-pip { position: absolute; right: 3px; top: 1px; font-size: 11px; opacity: 0.85; pointer-events: none; }
.hb-wear { display: none; position: absolute; left: 5px; right: 5px; bottom: 4px; height: 3px; background: rgba(0,0,0,0.65); }
.hb-slot.hb-hasbar .hb-wear { display: block; }
.hb-wearfill { display: block; height: 100%; background: #74d9a0; }
.hb-slot.hb-worn .hb-wearfill { background: #d98074; }
.hb-slot.hb-gone .hb-face { opacity: 0.32; filter: grayscale(1); }
.hb-slot.hb-gone .hb-count { color: #d98074; }

/* IN HAND: the equipped weapon, the lit light, the readied spell. */
.hb-slot.hb-active .hb-frame { border-color: var(--brass, var(--ui-accent));
  box-shadow: inset 0 0 0 1px rgba(0,0,0,0.6), inset 0 0 14px color-mix(in srgb, var(--ui-accent) 35%, transparent); }
.hb-slot.hb-active::after { content: ''; position: absolute; left: 50%; top: -4px; width: 7px; height: 7px;
  background: var(--brass, var(--ui-accent)); transform: translateX(-50%) rotate(45deg); box-shadow: 1px 1px 0 #000; }

/* SPELLS: the sigil on a DARK BLUE stone (HB1b, Discord: "violet isn't
   great, make them darker blueish"), every spell alike - the element is
   a thin accent on the stone's rim and on the range pip, not its colour. */
.hb-slot.hb-spell .hb-face { inset: 6px; border: 1px solid var(--hb-acc, #6f93c4);
  box-shadow: inset 0 0 0 1px rgba(0,0,0,0.55);
  background: radial-gradient(circle at 35% 30%, #2c4a72, #15253d 62%, #0c1626); }
.hb-slot.hb-spell .hb-glyph { color: #e6eefa; }
.hb-slot.hb-spell .hb-pip { color: var(--hb-acc, #6f93c4); }
.el-fire   { --hb-acc: #d9643a; }
.el-frost  { --hb-acc: #7fcbe6; }
.el-poison { --hb-acc: #86c255; }
.el-shock  { --hb-acc: #e2cf6a; }
.el-magic  { --hb-acc: #8fb4e8; }

/* THE STRIKE. */
.hb-flash { position: absolute; inset: 0; pointer-events: none; opacity: 0;
  background: radial-gradient(circle, rgba(255,236,190,0.9), color-mix(in srgb, var(--ui-accent) 45%, transparent) 55%, transparent 75%); mix-blend-mode: screen; }
.hb-slot.hb-strike { transform: translateY(2px); }
.hb-slot.hb-strike .hb-frame { border-color: #f1d49a; }
.hb-slot.hb-strike .hb-flash { animation: hb-flash 380ms ease-out; }
.hb-slot.hb-strike .hb-key { color: #fff3d0; }
.hb-ring { position: absolute; left: 50%; top: 50%; width: 100%; height: 100%; pointer-events: none;
  border: 2px solid rgba(241,212,154,0.95); transform: translate(-50%,-50%) rotate(45deg) scale(0.55);
  animation: hb-ring 420ms cubic-bezier(.2,.7,.3,1) forwards; }
@keyframes hb-flash { 0% { opacity: 1; } 100% { opacity: 0; } }
@keyframes hb-ring { 0% { opacity: 1; transform: translate(-50%,-50%) rotate(45deg) scale(0.55); }
  100% { opacity: 0; transform: translate(-50%,-50%) rotate(45deg) scale(1.35); border-width: 1px; } }
.hb-slot.hb-deny .hb-frame { border-color: var(--blood, #8c3a32); }
.hb-slot.hb-deny { animation: hb-deny 260ms steps(6); }
@keyframes hb-deny { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-3px); } 40% { transform: translateX(3px); }
  60% { transform: translateX(-2px); } 80% { transform: translateX(2px); } }

/* THE CAPTION: what the press did, over the bar. */
.hb-caption { position: absolute; bottom: 100%; margin-bottom: 6px; left: 50%; transform: translateX(-50%);
  white-space: nowrap; font-size: 12px; letter-spacing: 0.08em; padding: 3px 10px;
  background: rgba(14,16,19,0.88); border: 1px solid color-mix(in srgb, var(--ui-accent) 45%, transparent); color: #e9d9b0;
  text-shadow: 1px 1px 0 #000; opacity: 0; pointer-events: none; }
.hb-caption.bad { border-color: var(--blood, #8c3a32); color: #f0b8ae; }
.hb-caption.${CAPTION_ON} { animation: hb-cap ${CAPTION_MS}ms linear forwards; }   /* HOTBAR-LAG: the fade's door where there is no animate() */
@keyframes hb-cap { 0% { opacity: 0; } 8% { opacity: 1; } 75% { opacity: 1; } 100% { opacity: 0; } }
.hb-hint { display: none; margin-top: 7px; font-size: 11px; letter-spacing: 0.06em; color: #a89f88;
  text-shadow: 1px 1px 0 #000; }

/* UNDER A WINDOW: the drop target. Body-level, under the drag ghosts (16)
   and over every door host (11-14), anchored to the gap the windows
   leave at the foot of the screen. */
.hb-droplayer { position: fixed; left: 0; right: 0; bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  z-index: 15; display: flex; justify-content: center; pointer-events: none; }
.hb.dropping { pointer-events: auto; }
.hb.dropping .hb-hint { display: block; }
.hb.dropping .hb-slot { background-color: rgba(10,12,17,0.92); }
.hb.dropping .hb-slot { cursor: grab; }
.hb.dropping .hb-slot.hb-empty { cursor: default; }
.hb-slot.dragover { background-color: rgba(78,127,114,0.35); }
.hb-slot.dragover .hb-frame { border-color: var(--verdigris, #4e7f72); border-style: solid; }

/* HB1c: MOUSE MODE - the freed cursor edits the bar where it stands. */
.hb.editing .hb-slot { pointer-events: auto; cursor: grab; }
.hb.editing .hb-slot.hb-empty { cursor: default; }
.hb.editing .hb-slot:not(.hb-empty):hover .hb-frame { border-color: color-mix(in srgb, var(--ui-accent) 85%, transparent); }
.hb.editing .hb-hint { display: block; }

/* A FINGER IN PLAY: the slots are the phone's digit row. */
@media (pointer: coarse) { .hb.on .hb-slot { pointer-events: auto; } }

/* THE CARRIED SPELL OR SLOT. */
.hb-ghost { position: fixed; z-index: 16; pointer-events: none; transform: translate(-50%, -60%);
  display: grid; justify-items: center; gap: 4px; font-family: ${PIXEL_STACK};
  filter: drop-shadow(0 6px 10px rgba(0,0,0,0.55)); }
.hb-ghosttile { width: 46px; height: 46px; display: grid; place-items: center; border: 2px solid var(--brass, var(--ui-accent));
  background: rgba(23,27,33,0.94); }
.hb-ghost[class*="el-"] .hb-ghosttile { border-color: var(--hb-acc); background: radial-gradient(circle at 35% 30%, #2c4a72, #15253d 62%, #0c1626); }
.hb-ghosttile img { max-width: 40px; max-height: 40px; image-rendering: pixelated; }
.hb-ghostverb { font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--slate, #171b21);
  background: var(--brass, var(--ui-accent)); padding: 2px 6px; white-space: nowrap; opacity: 0; }
.hb-ghostverb.on { opacity: 1; }
.hb-ghost.clearing .hb-ghosttile { border-color: var(--blood, #8c3a32); opacity: 0.7; }
.hb-ghost.clearing .hb-ghostverb { background: var(--blood, #8c3a32); color: var(--bone, var(--ui-text)); }

${CROSSBAR_CSS}
${GEM_CSS}
/* THE DIAMOND STANDS DOWN while the hotbar is up (one bar or the other). */
.hud-quick.hotbarmode .hud-qdiamond, .hud-quick.hotbarmode .hud-qspell { display: none; }

@media (max-width: 760px) { .hb { --hb-cell: 40px; --hb-gap: 3px; } .hb-glyph { font-size: 12px; } .hb-hint { display: none !important; } }
@media (max-width: 480px) { .hb { --hb-cell: 32px; --hb-gap: 2px; } .hb-key { font-size: 11px; } .hb-count { font-size: 11px; }
  /* AUDIT FONT3 L3: at the floor the corner words keep to their corners - a 1.0 line and no tracking in a 32px cell */
  .hb-key, .hb-count, .hb-pip { line-height: 1; letter-spacing: 0; } }
@media (prefers-reduced-motion: reduce) {
  .hb-slot, .hb-slot.hb-strike, .hb-slot.hb-deny { animation: none; transition: none; transform: none; }
  .hb-ring { display: none; }
  .hb-slot.hb-strike .hb-flash { animation: none; opacity: 0.6; }
}

/* BUNNYFALL HOTBAR-PRESETS: the set's button at the row's end */
.hb-set { align-self: center; min-width: 26px; height: 26px; margin-left: 4px; padding: 0 5px; border: 1px solid #8a7a52;
  background: rgba(12,14,18,0.72); color: var(--ui-accent-hi); font: inherit; font-size: 12px; letter-spacing: 0.06em; cursor: pointer;
  pointer-events: auto; text-shadow: 1px 1px 0 #000; }
.hb-set:hover, .hb-set:focus-visible { border-color: var(--ui-accent-hi); color: #fff3cf; }
.hb-left-skills { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--hb-gap); }
.hb-left-skills[hidden], .hb.xb .hb-row .hb-set { display: none; }
/* HOTBAR-HELD: a held modifier's set on the bar (its button lit), and a slot its key does not reach under it dimmed */
.hb.hb-held .hb-row .hb-set { border-color: var(--ui-accent-hi); color: var(--ui-text); }
.hb.hb-held .hb-row:not(.hb-xrow) .hb-frame { border-color: color-mix(in srgb, var(--ui-accent-hi) 70%, transparent); }
.hb-slot.hb-unreached { opacity: 0.4; }
/* HOTBAR-ROWS: the Shift and Ctrl sets above the bar, quieter until their modifier is held */
.hb-xrow { margin-bottom: var(--hb-gap); opacity: 0.62; }
.hb-xrow .hb-rowtag { cursor: default; pointer-events: none; }
.hb-xrow.hb-rowheld { opacity: 1; }
.hb-xrow.hb-rowheld .hb-frame, .hb-xrow.hb-rowheld .hb-rowtag { border-color: var(--ui-accent-hi); }
.hb-row.hb-dim { opacity: 0.55; }
`;
