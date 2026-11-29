import { isEnhanced } from './uiSkin.js';
import { itemNameParts } from '../items/itemInfo.js';
import { rarityAttr } from '../items/lootRarity.js';
import { announces, isAcquired } from '../items/acquireWatch.js';
import { isGoldPieces } from '../items/inventory.js';
import { inventoryItemImage } from '../items/itemTemplates.js';
import { requestFittedIcon, fittedImg } from './textureCanvas.js';
import { screenDpr } from './iconFit.js';
import { PIXEL_STACK, PIXEL_FONT_CSS, PIXELIFY_FIVE_FACE, PIXEL_TEXT_SHADOW } from './pixelifyFive.js';
import { rarityVarsCss } from './enhancedPlusStyle.js';
import { FRAME_TONES, PLUS_THEMES, hudVeil, HUD_VEIL_LIGHT } from './enhancedFrame.js';
import { midScreenText } from './midScreenText.js';
import { ENHANCED_MID_TEXT_ID, midTextTopPx } from './enhancedHudText.js';
import { crosshairCentreY, CROSSHAIR_ARM } from './hudCrosshair.js';
import { hudReticle } from './hud.js';
import { armDrawWatchdog, disarmDraw } from './drawWatchdog.js';
import { haulWords, HAUL_ICON_BOX, LODE_ICON_BOX } from './haulCards.js';
import { argentUrl } from '../trade/currencyUrls.js';

export const PICKUP_FEED_MAX = 4;
export const PICKUP_FEED_HOLD_MS = 2500;
export const PICKUP_FEED_FADE_MS = 400;
export const PICKUP_FEED_GAP = 8;
export const PICKUP_FEED_MARGIN = 8;
export const PICKUP_CROSS_GAP = 18;
export const PICKUP_CARD_GAP = 3;
export const PICKUP_ICON_BOX = 20;
export const PICKUP_WATCHDOG_MS = 400;

export const PICKUP_FEED_ID = 'enhanced-pickupfeed';
export const PICKUP_FEED_STYLE_ID = 'enhanced-pickupfeed-style';

export const PICKUP_KEEP_ABOVE = Object.freeze(['.wplaque.on', '.wplaque.on .wplaque-stats', '.prof-meter:not([hidden])']);
export const PICKUP_KEEP_BELOW = Object.freeze(['.hud .hud-bottom', '.prof-prompt']);

export const pickupCardText = (line) => (line.gold ? `+${line.count} Gold` : `+${line.name}`);
export const pickupCountText = (line) => (!line.gold && line.count > 1 ? `×${line.count}` : '');
const nameText = (line) => (line.gold ? pickupCardText(line) : line.name);

export function pickupEntry(item, count = 1, identity = undefined) {
  if (!item) return null;
  const n = Math.max(0, Math.trunc(Number(count) || 0));
  if (!n) return null;
  if (isGoldPieces(item)) return { key: 'gold', name: 'Gold', rarity: null, exalted: false, gold: true, count: n, image: imageOf(item, identity) };
  let name = '';
  try { name = itemNameParts(item).name; } catch { name = ''; }
  name = name || item.name || 'Item';
  const rarity = rarityAttr(item);
  return { key: `item\u0002${name}\u0002${rarity ?? ''}`, name, rarity, exalted: rarity === 'legendary' && item.exalted === true, gold: false, count: n, image: imageOf(item, identity) };
}
function imageOf(item, identity) {
  try { return inventoryItemImage(item, identity) ?? null; } catch { return null; }
}

export function createPickupQueue({ max = PICKUP_FEED_MAX, hold = PICKUP_FEED_HOLD_MS, fade = PICKUP_FEED_FADE_MS } = {}) {
  const holdOf = (c) => (Number.isFinite(c.hold) && c.hold > 0 ? c.hold : hold);
  let seq = 0;
  /** @type {any[]} */
  let cards = [];
  const tick = (now) => {
    const before = cards.length;
    cards = cards.filter((c) => now - c.at < holdOf(c) + fade);
    return cards.length !== before;
  };
  const merge = (c, e) => {
    for (const f of e.adds ?? []) if (f !== 'count') c[f] = (Number(c[f]) || 0) + (Number(e[f]) || 0);
    for (const f of e.latest ?? []) if (e[f] !== undefined) c[f] = e[f];
  };
  return {
    push(entries, now) {
      tick(now);
      const block = [];
      for (const e of entries ?? []) {
        if (!e || !(e.count > 0) || !e.key) continue;
        const mine = block.find((c) => c.key === e.key);
        if (mine) { mine.count += e.count; merge(mine, e); continue; }
        const i = cards.findIndex((c) => c.key === e.key);
        if (i >= 0) {
          const c = cards.splice(i, 1)[0];
          c.count += e.count;
          merge(c, e);
          c.at = now;
          c.bumps += 1;
          block.push(c);
          continue;
        }
        block.push({ ...e, id: ++seq, at: now, born: now, bumps: 0 });
      }
      if (!block.length) return false;
      cards = [...block, ...cards].slice(0, Math.max(1, max));
      return true;
    },
    tick,
    standing(now) { return cards.map((c) => ({ ...c, fading: now - c.at >= holdOf(c) })); },
    get size() { return cards.length; },
    clear() { cards = []; },
  };
}

export function pickupFeedLayout({ base, upper = 0, lower = Infinity, cardH = 0, cardGap = 0, count = 0, heights = null } = {}) {
  const hOf = (i) => (Array.isArray(heights) && Number.isFinite(heights[i]) ? heights[i] : cardH);
  const height = (n) => { let h = 0; for (let i = 0; i < n; i++) h += hOf(i); return n > 0 ? h + (n - 1) * cardGap : 0; };
  const up = Number.isFinite(upper) ? upper : 0;
  let top = Math.max(Number.isFinite(base) ? base : up, up);
  let shown = Math.max(0, Math.trunc(count) || 0);
  if (Number.isFinite(lower)) {
    if (top + height(shown) > lower) top = Math.max(up, lower - height(shown));
    while (shown > 1 && top + height(shown) > lower) shown -= 1;
  }
  return { top, shown };
}

const T = FRAME_TONES;
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16)).join(',');
export const PICKUP_VEIL_LIGHT = HUD_VEIL_LIGHT;
const THEME_TINTS = Object.entries(PLUS_THEMES).filter(([, th]) => th.panel)
  .map(([id, th]) => `:root[data-plus-theme="${id}"] .pickfeed-card { background-color: rgba(${rgbOf(hudVeil(th))}, 0.9); }`).join('\n');

export const PICKUP_FEED_CSS = `${PIXELIFY_FIVE_FACE}
/* PICKUP-FEED: what a press put in the pack, under the crosshair (ui/pickupFeed.js) */
.pickfeed { position: fixed; left: 50%; top: var(--pf-top, 73%); z-index: 4; pointer-events: none;
  transform: translateX(-50%) scale(var(--hud-scale, 1)); transform-origin: top center;
  display: flex; flex-direction: column; align-items: stretch; gap: ${PICKUP_CARD_GAP}px; width: max-content; min-width: 168px; max-width: calc(92vw / var(--hud-scale, 1));
  ${PIXEL_FONT_CSS} }
.pickfeed:empty { display: none; }
.pickfeed-card.pf-over { display: none; }
.pickfeed-card { display: flex; align-items: center; gap: 6px; box-sizing: border-box; max-width: min(440px, calc(88vw / var(--hud-scale, 1)));
  padding: 2px 10px 2px 2px; font-size: 14px; line-height: 20px; white-space: nowrap; color: #d8cfae;
  background-color: rgba(10,12,17,0.9); border: 2px solid;
  border-color: ${T.stoneLit} ${T.stoneDim} ${T.stoneDark} ${T.stoneMid};
  box-shadow: 0 0 0 1px ${T.outline}, inset 2px 0 0 var(--pf-edge, transparent), 2px 2px 0 1px rgba(0,0,0,0.25);
  text-shadow: ${PIXEL_TEXT_SHADOW};
  animation: pickfeed-in 150ms ease-out; transition: opacity ${PICKUP_FEED_FADE_MS}ms linear; }
.pickfeed-card.fading { opacity: 0; }
.pickfeed-card.no-icon { padding-left: 10px; }
.pickfeed-icon { flex: 0 0 auto; box-sizing: border-box; width: ${PICKUP_ICON_BOX + 2}px; height: ${PICKUP_ICON_BOX + 2}px;
  display: inline-flex; align-items: center; justify-content: center; border: 1px solid;
  border-color: ${T.stoneMid} ${T.stoneDark} ${T.stoneDark} ${T.stoneMid}; background: rgba(0,0,0,0.45); }
.pickfeed-icon img { display: block; max-width: ${PICKUP_ICON_BOX}px; max-height: ${PICKUP_ICON_BOX}px; image-rendering: pixelated; }
.pickfeed-plus { color: ${T.brassHi}; margin-right: -2px; }
.pickfeed-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.pickfeed-count { color: ${T.brass}; font-size: 12px; margin-left: auto; padding-left: 6px; }
.pickfeed-count:empty { display: none; }
/* the tier: the name in its colour, the icon framed in it (lit top-left, shaded bottom-right) with its glow sunk inside,
   and its edge down the card's left side - never by colour alone: the name is the item's own word */
${rarityVarsCss('.pickfeed ')}
.pickfeed-card[data-rarity] { --pf-edge: var(--rar); }
.pickfeed-card[data-rarity] .pickfeed-name { color: var(--rar); }
.pickfeed-card[data-rarity] .pickfeed-icon { border-color: var(--rar-hi) var(--rar-lo) var(--rar-lo) var(--rar-hi);
  background: radial-gradient(ellipse at 50% 115%, rgba(var(--rar-rgb),0.4), transparent 70%), rgba(0,0,0,0.45); }
.pickfeed-card.is-gold { --pf-edge: ${T.brass}; }
.pickfeed-card.is-gold .pickfeed-name { color: ${T.brassHi}; }
/* a bump: the count says so (two names, so a second bump restarts it) */
.pickfeed-count.bump-a { animation: pickfeed-bump-a 180ms ease-out; }
.pickfeed-count.bump-b { animation: pickfeed-bump-b 180ms ease-out; }
.pickfeed-card.is-gold .pickfeed-name.bump-a { animation: pickfeed-bump-a 180ms ease-out; }
.pickfeed-card.is-gold .pickfeed-name.bump-b { animation: pickfeed-bump-b 180ms ease-out; }
@keyframes pickfeed-in { from { opacity: 0; transform: translateY(-5px); } to { opacity: 1; transform: none; } }
@keyframes pickfeed-bump-a { from { color: ${T.brassHi}; transform: scale(1.3); } to { transform: none; } }
@keyframes pickfeed-bump-b { from { color: ${T.brassHi}; transform: scale(1.3); } to { transform: none; } }
.pickfeed-count, .pickfeed-name { display: inline-block; transform-origin: center; }
/* HAUL-CARDS (ui/haulCards.js): a gather's goods, a strike's silver, a claim's deed and contracts - the card's family, two
   lines: a head over the line where there is one, the XP or the day's combat Imperial Argents a bar under it */
.pickfeed-card.haul { align-items: center; line-height: 18px; padding-top: 3px; padding-bottom: 3px; }
.pickfeed-card.haul .pickfeed-icon { width: 36px; height: 36px; }
.pickfeed-card.haul .pickfeed-icon img { max-width: 32px; max-height: 32px; }
.haul-body { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 1px; }
.haul-head { font-size: 11px; line-height: 12px; letter-spacing: 1px; text-transform: uppercase; color: ${T.brass}; }
.haul-head:empty { display: none; }
.haul-line { display: flex; align-items: baseline; gap: 5px; white-space: nowrap; min-width: 0; }
.pickfeed-card.haul .pickfeed-plus { margin-right: 0; }
.haul-sub { flex: 0 1000 auto; min-width: 0; font-size: 11px; color: ${T.stoneHi}; overflow: hidden; text-overflow: ellipsis; }   /* AUDIT HAUL-CARDS C3/C5: the sub gives way first */
.pickfeed-card.haul .pickfeed-name { flex: 0 1 auto; }
.pickfeed-card.haul.is-silver .pickfeed-name, .pickfeed-card.haul.is-treasury .pickfeed-name { flex-shrink: 0; }
.haul-sub:empty, .haul-end:empty, .haul-tag:empty { display: none; }
.haul-tag { margin-left: auto; padding: 0 4px; font-size: 11px; line-height: 14px; letter-spacing: 1px; text-transform: uppercase;
  color: ${T.stoneHi}; border: 1px solid ${T.stoneLit}; }
.haul-end { margin-left: auto; padding-left: 6px; font-size: 11px; color: ${T.stoneHi}; }
.haul-row { display: flex; align-items: center; gap: 6px; font-size: 11px; line-height: 14px; color: ${T.stoneHi}; }
.haul-row[hidden] { display: none; }
.haul-bar { flex: 1 1 auto; min-width: 36px; height: 4px; background: rgba(5,6,8,0.9); box-shadow: 0 0 0 1px ${T.outline}; }
.haul-fill { display: block; height: 4px; width: 0; background: ${T.brass}; transition: width 300ms ease-out; }
.haul-coin { flex: 0 0 auto; display: inline-block; box-sizing: border-box; width: 18px; height: 18px;
  background: url("${argentUrl()}") center / contain no-repeat; image-rendering: pixelated; }   /* BUNNYFALL: the Imperial Argent's own coin */
.haul-row .haul-coin { width: 12px; height: 12px; }
.haul-chest { flex: 0 0 auto; display: inline-block; width: 18px; height: 14px; background: ${T.brass};
  box-shadow: inset 0 4px 0 ${T.brassHi}, inset 0 -2px 0 ${T.brassLo}, 0 0 0 1px ${T.outline}; }
.pickfeed-card.haul.is-silver { --pf-edge: #c9d1d9; }
.pickfeed-card.haul.is-silver .pickfeed-name, .pickfeed-card.haul.is-silver .pickfeed-plus { color: #eef2f5; }
.pickfeed-card.haul.is-silver .haul-fill { background: #c9d1d9; }
.pickfeed-card.haul.is-treasury { --pf-edge: ${T.brass}; }
.pickfeed-card.haul.is-treasury .pickfeed-name { color: ${T.brassHi}; }
.pickfeed-card.haul.is-note { color: ${T.stoneHi}; font-size: 13px; padding-left: 10px; white-space: normal; }   /* AUDIT HAUL-CARDS A2/C1: it wraps (59 letters ran 96 px past a phone's card); A5: its veil the theme's */
.haul-note { min-width: 0; }
.pickfeed-card.haul.is-lode { padding-top: 5px; padding-bottom: 5px;
  box-shadow: 0 0 0 1px ${T.outline}, inset 3px 0 0 var(--pf-edge, transparent), 0 0 14px rgba(var(--rar-rgb, 192,138,62),0.4); }
.pickfeed-card.haul.is-lode .haul-head { color: var(--rar-hi, ${T.brassHi}); }
.pickfeed-card.haul.is-lode .pickfeed-icon { width: 42px; height: 42px; }
.pickfeed-card.haul.is-lode .pickfeed-icon img { max-width: 38px; max-height: 38px; }
.haul-lode .haul-silver { color: #eef2f5; }
.haul-lode .haul-coin[hidden] { display: none; }   /* AUDIT HAUL-CARDS A5: no silver struck, no coin */
.pickfeed-card.haul .pickfeed-plus { display: inline-block; transform-origin: center; }
.pickfeed-card.haul .pickfeed-plus.bump-a { animation: pickfeed-bump-a 180ms ease-out; }
.pickfeed-card.haul .pickfeed-plus.bump-b { animation: pickfeed-bump-b 180ms ease-out; }
/* no slide, no pop, no fade under reduced motion: a card is there, and then it is not */
@media (prefers-reduced-motion: reduce) {
  .pickfeed-card, .pickfeed-count, .pickfeed-name, .pickfeed-plus, .haul-fill { animation: none !important; transition: none !important; } }
@media (max-width: 720px) { .pickfeed-card { font-size: 13px; max-width: calc(88vw / var(--hud-scale, 1)); } }   /* AUDIT HAUL-CARDS C2: the width before the HUD's scale, so a scaled card keeps to the screen */
${THEME_TINTS}
/* font: ${PIXEL_STACK} */`;

const queue = createPickupQueue();
let node = null;
const drawn = new Map();
let shownOrder = '';
let lastTop = null, lastScale = null;
let _watchdog = null;
let _ticking = false;
let _tickGen = 0;
let _faultSaid = false;
let _now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
let _raf = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : null);
let _schedule = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : null);
let _cancel = (t) => { if (t != null && typeof clearTimeout === 'function') clearTimeout(t); };
let _icon = (line, onReady) => {
  const img = line.image;
  if (!img || img.archive == null) return null;
  const box = line.lode ? LODE_ICON_BOX : line.haul ? HAUL_ICON_BOX : PICKUP_ICON_BOX;
  return requestFittedIcon(img.archive, img.record, { box, dpr: screenDpr(), dye: img.dye, dyeTarget: img.dyeTarget, onReady });
};

export function _setPickupFeedForTests({ now, raf, schedule, cancel, icon } = {}) {
  if (now !== undefined) _now = now ?? (() => Date.now());
  if (raf !== undefined) { _raf = raf ?? (() => null); _ticking = false; _tickGen += 1; }
  if (schedule !== undefined) _schedule = schedule;
  if (cancel !== undefined) _cancel = cancel;
  if (icon !== undefined) _icon = icon;
}
export const _pickupFeedLines = () => queue.standing(_now());

const doc = () => (typeof document === 'undefined' ? null : document);

function ensure(d) {
  if (node) return node;
  if (!d.getElementById?.(PICKUP_FEED_STYLE_ID)) {
    const st = d.createElement('style');
    st.id = PICKUP_FEED_STYLE_ID;
    st.textContent = PICKUP_FEED_CSS;
    (d.head ?? d.body).append(st);
  }
  node = d.createElement('div');
  node.id = PICKUP_FEED_ID;
  node.className = 'pickfeed';
  node.setAttribute('aria-hidden', 'true');
  d.body.append(node);
  return node;
}

export function showPickups(moved, identity = undefined) {
  try {
    if (!isEnhanced()) return false;
    const d = doc();
    if (!d?.body || !d.createElement) return false;
    const fresh = (m) => !!m?.item && announces(m.item) && !isAcquired(m.item);
    const banners = (moved ?? []).some(fresh);
    const entries = (moved ?? []).filter((m) => !fresh(m)).map((m) => pickupEntry(m?.item, m?.count, identity)).filter(Boolean);
    if (!entries.length) return banners;
    if (!queue.push(entries, _now())) return banners;
    ensure(d);
    draw();
    return true;
  } catch (e) {
    if (!_faultSaid) { _faultSaid = true; console.warn(`[pickup-feed] the cards could not be drawn; the line is said instead: ${e?.message ?? e}`); }
    return false;
  }
}

/** @param {any[]} entries */
export function showHaul(entries) {
  try {
    if (!isEnhanced()) return false;
    const d = doc();
    if (!d?.body || !d.createElement) return false;
    const list = (entries ?? []).filter((e) => e && e.key && e.haul && e.count > 0);
    if (!list.length) return false;
    if (!queue.push(list, _now())) return false;
    ensure(d);
    draw();
    return true;
  } catch (e) {
    if (!_faultSaid) { _faultSaid = true; console.warn(`[pickup-feed] the haul's cards could not be drawn; the lines are said instead: ${e?.message ?? e}`); }
    return false;
  }
}

function draw() {
  if (!node) return;
  const now = _now();
  queue.tick(now);
  const lines = queue.standing(now);
  paint(lines);
  disarmDraw(_watchdog);
  _watchdog = null;
  if (!lines.length) return;
  place(lines.length);
  _watchdog = armDrawWatchdog(PICKUP_WATCHDOG_MS, () => { _watchdog = null; clearPickupFeed(); }, { schedule: _schedule, cancel: _cancel });
  if (!_ticking) { const gen = _tickGen; _ticking = _raf(() => frame(gen)) != null; }
}
function frame(gen) {
  // A frame requested before a teardown is stale, or two frame chains would run while a card is showing.
  if (gen !== _tickGen) return;
  _ticking = false;
  try { draw(); } catch (e) {
    if (!_faultSaid) { _faultSaid = true; console.warn(`[pickup-feed] a frame failed; the watchdog takes the cards down: ${e?.message ?? e}`); }
  }
}

function paint(lines) {
  const d = doc();
  if (!d) return;
  const live = new Set(lines.map((l) => l.id));
  for (const [id, c] of drawn) if (!live.has(id)) { try { c.el.remove(); } catch { } drawn.delete(id); }
  for (const l of lines) {
    let c = drawn.get(l.id);
    if (!c) { c = build(d, l); drawn.set(l.id, c); }
    if (c.haul) {
      if (c.bumps !== l.bumps) { c.bumps = l.bumps; c.count = l.count; sayHaul(c, l); pop(c.plus, l.bumps); }
    } else if (c.count !== l.count) {
      c.count = l.count;
      c.name.textContent = nameText(l);
      c.num.textContent = pickupCountText(l);
    }
    if (!c.haul && c.bumps !== l.bumps) {
      c.bumps = l.bumps;
      const target = l.gold ? c.name : c.num;
      target.classList.remove('bump-a', 'bump-b');
      target.classList.add(l.bumps % 2 ? 'bump-a' : 'bump-b');
    }
    if (c.fading !== l.fading) { c.fading = l.fading; c.el.classList.toggle('fading', l.fading); }
  }
  const order = lines.map((l) => l.id).join(',');
  // Nodes move only when the order changes, because a moved node restarts its entrance in some engines.
  if (order !== shownOrder) {
    shownOrder = order;
    for (let i = 0; i < lines.length; i++) {
      const el = drawn.get(lines[i].id).el;
      if (node.children[i] !== el) node.insertBefore(el, node.children[i] ?? null);
    }
  }
}

const pop = (target, bumps) => { if (!target) return; target.classList.remove('bump-a', 'bump-b'); target.classList.add(bumps % 2 ? 'bump-a' : 'bump-b'); };
const span = (d, cls, text = '') => { const s = d.createElement('span'); s.className = cls; s.textContent = text; return s; };
function buildHaul(d, l) {
  const el = d.createElement('div');
  el.className = `pickfeed-card haul is-${l.lode ? 'lode' : l.haul === 'note' ? 'note' : l.tone === 'treasury' ? 'treasury' : l.haul === 'silver' ? 'silver' : 'stores'}`;
  if (l.rarity) el.dataset.rarity = l.rarity;
  const c = { el, haul: true, count: l.count, bumps: l.bumps, fading: false };
  if (l.haul === 'note') { c.note = span(d, 'haul-note'); el.append(c.note); sayHaul(c, l); return c; }
  c.icon = span(d, 'pickfeed-icon');
  if (l.haul === 'silver') c.icon.append(span(d, l.tone === 'treasury' ? 'haul-chest' : 'haul-coin'));
  const body = d.createElement('div');
  body.className = 'haul-body';
  c.head = d.createElement('div'); c.head.className = 'haul-head';
  const line = d.createElement('div'); line.className = 'haul-line';
  c.plus = span(d, 'pickfeed-plus'); c.name = span(d, 'pickfeed-name'); c.sub = span(d, 'haul-sub'); c.tag = span(d, 'haul-tag'); c.end = span(d, 'haul-end');
  line.append(c.plus, c.name, c.sub, c.tag, c.end);
  c.row = d.createElement('div'); c.row.className = 'haul-row';
  c.rowText = span(d, 'haul-text'); c.bar = span(d, 'haul-bar'); c.fill = span(d, 'haul-fill'); c.rowEnd = span(d, 'haul-rank');
  c.bar.append(c.fill);
  c.row.append(c.rowText, c.bar, c.rowEnd);
  body.append(c.head, line, c.row);
  if (l.lode) {
    c.lode = d.createElement('div'); c.lode.className = 'haul-row haul-lode';
    c.lodeSilver = span(d, 'haul-silver'); c.lodeHeld = span(d, 'haul-sub'); c.miners = span(d, 'haul-end');
    c.lodeCoin = span(d, 'haul-coin');
    c.lode.append(c.lodeCoin, c.lodeSilver, c.lodeHeld, c.miners);
    body.append(c.lode);
  }
  el.append(c.icon, body);
  sayHaul(c, l);
  if (l.haul === 'stores') setIcon(c, l);
  return c;
}
function sayHaul(c, l) {
  const w = haulWords(l);
  if (c.note) { c.note.textContent = w.note; return; }
  c.head.textContent = w.head ?? '';
  c.plus.textContent = w.plus;
  c.name.textContent = w.name;
  c.sub.textContent = w.sub ?? '';
  c.tag.textContent = w.tag ?? '';
  c.end.textContent = w.end ?? '';
  c.row.hidden = !w.row;
  if (w.row) {
    c.rowText.textContent = w.row.text;
    c.fill.style.width = `${Math.round(w.row.fill * 100)}%`;
    c.rowEnd.textContent = w.row.end ?? '';
  }
  if (c.lode && w.lode) { c.lodeSilver.textContent = w.lode.silver; c.lodeHeld.textContent = w.lode.held ?? ''; c.miners.textContent = w.lode.miners; c.lodeCoin.hidden = !w.lode.silver; }
}

function build(d, l) {
  if (l.haul) return buildHaul(d, l);
  const el = d.createElement('div');
  el.className = 'pickfeed-card';
  if (l.gold) el.classList.add('is-gold');
  if (l.rarity) el.dataset.rarity = l.rarity;
  if (l.exalted) el.dataset.exalted = '';
  const icon = d.createElement('span');
  icon.className = 'pickfeed-icon';
  const name = d.createElement('span');
  name.className = 'pickfeed-name';
  const num = d.createElement('span');
  num.className = 'pickfeed-count';
  name.textContent = nameText(l);
  num.textContent = pickupCountText(l);
  const c = { el, icon, name, num, count: l.count, bumps: l.bumps, fading: false };
  el.append(icon);
  if (!l.gold) {
    const plus = d.createElement('span');
    plus.className = 'pickfeed-plus';
    plus.textContent = '+';
    el.append(plus);
  }
  el.append(name, num);
  setIcon(c, l);
  return c;
}
function setIcon(c, l) {
  const put = (pic) => {
    if (!pic?.src) return false;
    const img = fittedImg(pic);
    if (c.icon.replaceChildren) c.icon.replaceChildren(img);
    else c.icon.append(img);
    return true;
  };
  let pic = null;
  try { pic = _icon(l, () => { if (drawn.get(l.id) === c) { try { put(_icon(l, null)); } catch { } } }); } catch { pic = null; }
  let shown = false;
  try { shown = put(pic); } catch { shown = false; }
  if (!shown && !l.image) { c.icon.remove(); c.el.classList.add('no-icon'); }
}

function place(count) {
  const d = doc();
  if (!d || !node) return;
  const win = globalThis;
  const vw = Number(win.innerWidth) || 0, vh = Number(win.innerHeight) || 0;
  const scale = Number.parseFloat(d.querySelector?.('.hud')?.style?.getPropertyValue?.('--hud-scale')) || 1;
  const dpr = Number(win.devicePixelRatio) || 1;
  const canvas = { width: Math.round(vw * dpr), height: Math.round(vh * dpr), clientWidth: vw };
  const px = canvas.clientWidth > 0 ? canvas.width / canvas.clientWidth : 1;
  const base = midTextTopPx(canvas, midScreenText.y) ?? vh * 0.73;
  const { scale: reticle, largeHudHeight } = hudReticle(canvas);
  const gap = PICKUP_FEED_GAP * scale;
  let upper = (crosshairCentreY(canvas.height, largeHudHeight) + CROSSHAIR_ARM * reticle) / px + PICKUP_CROSS_GAP;
  const rect = (n) => { const r = n?.getBoundingClientRect?.(); return r && r.height > 0 ? r : null; };
  for (const sel of PICKUP_KEEP_ABOVE) { const r = rect(d.querySelector?.(sel)); if (r) upper = Math.max(upper, r.bottom + gap); }
  const mid = d.getElementById?.(ENHANCED_MID_TEXT_ID);
  if (mid && mid.style?.display !== 'none' && mid.textContent) { const r = rect(mid); if (r) upper = Math.max(upper, r.bottom + gap); }
  let lower = vh - PICKUP_FEED_MARGIN;
  if (largeHudHeight > 0) lower = Math.min(lower, (canvas.height - largeHudHeight) / px - gap);
  for (const sel of PICKUP_KEEP_BELOW) {
    const n = d.querySelector?.(sel);
    const r = n?.textContent ? rect(n) : null;
    if (r) lower = Math.min(lower, r.top - gap);
  }
  const first = rect(node.firstElementChild);
  const heights = [];
  for (let i = 0; i < count && i < (node.children?.length ?? 0); i++) {
    const kid = node.children[i], r = rect(kid);
    // A card the band hides measures nothing, so it keeps its last height, or it flickers for its whole hold.
    if (r) kid._pfH = r.height;
    heights.push(r?.height ?? kid._pfH ?? first?.height ?? 0);
  }
  const { top, shown } = pickupFeedLayout({ base, upper, lower, cardH: first?.height ?? 0, cardGap: PICKUP_CARD_GAP * scale, count, heights });
  const t = `${top.toFixed(1)}px`;
  if (t !== lastTop) { lastTop = t; node.style.setProperty('--pf-top', t); }
  const s = String(scale);
  if (s !== lastScale) { lastScale = s; node.style.setProperty('--hud-scale', s); }
  const kids = node.children ?? [];
  for (let i = 0; i < kids.length; i++) kids[i].classList.toggle('pf-over', i >= shown);
}

export function clearPickupFeed() {
  disarmDraw(_watchdog);
  _watchdog = null;
  queue.clear();
  for (const c of drawn.values()) { try { c.el.remove(); } catch { } }
  drawn.clear();
  shownOrder = '';
}

export function destroyPickupFeed() {
  clearPickupFeed();
  try { node?.remove(); } catch { }
  node = null;
  lastTop = null;
  lastScale = null;
  _ticking = false;
  _tickGen += 1;
  _faultSaid = false;
}
