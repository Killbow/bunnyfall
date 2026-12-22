// @ts-check
import { HOLD_NAME, HOLD_DAILY_CAP, SUPPLY_TARGET_3 } from '../net/hopersHold.js';
import { registerOverlay } from './enhancedOverlays.js';
import { itemIconUrl } from './enhancedArt.js';
import { nyxCoins } from '../world/wild/nyxShop.js';
import { mintMaterialItem } from '../professions/profItems.js';
import { pauseFlowShowing } from './pauseDoor.js';
import { loadingHeld } from './loadingScreen.js';
import { hudArranging } from './hudLayout.js';
import { t } from './textManager.js';
import { h, openWindow, uiButton, uiChip, uiMeter, uiNote, uiPanel } from './kit/kit.js';
import { featuredNotice, featuredUnseen, featuredWords, markFeaturedSeen } from './realmFeatured.js';
import { realmPanelNodes, realmPanelsOpened } from './realmPanels.js';

export const DISCORD_URL = 'https://discord.gg/eNGsgr8BZt';
const ID = 'bf-events-board', TAB_ID = 'bf-events-tab', SEEN_KEY = 'bunnyfall.eventsBoard.shown';
// Build only: the board is a kit window and its notes are kit panels, so the theme the player wears paints them.
const CSS = () => `
#${ID} .notes { --ui-grid-min: 250px; align-items: start; }
#${ID} .ui-panel p { margin: 0; }
#${ID} .icons { display: flex; gap: 6px; }
#${ID} .icons img { width: 40px; height: 40px; image-rendering: pixelated; }
#${ID} .featured { margin-bottom: var(--ui-gap, 12px); border-left: 4px solid var(--ui-accent); }
#${ID} .featured .kick { align-self: flex-start; }
#${ID} .featured .acts { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
#${ID} .discord { flex-direction: row; flex-wrap: wrap; align-items: center; }
#${ID} .discord .t { flex: 1 1 280px; display: flex; flex-direction: column; gap: 4px; }
#${TAB_ID} { position: fixed; right: 14px; top: calc(38% - 56px); z-index: calc(var(--ui-z-hud) - 2); width: 44px; height: 44px; padding: 0;
  font-size: 22px; }
`;

const store = {
  get(k) { try { return globalThis.sessionStorage?.getItem(k) ?? null; } catch { return null; } },
  set(k, v) { try { globalThis.sessionStorage?.setItem(k, v); } catch { } },
};
const el = (/** @type {string} */ tag, /** @type {string|null} */ cls = null, /** @type {string|null} */ text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const where = (/** @type {string} */ text) => uiNote(text);
/** The Sentinel notice once the garrison has chosen (the court's own line: net/sentinelLaw.js SENTINEL_AFTERMATH), or null. */
function aftermathNotice(/** @type {any} */ outcome) {
  if (outcome === 'stay') return t('events.notice.sentinelAfterStay', "The garrison voted to stay. Sentinel's warriors hold a shield line across the road at the edge of Cromwark, and travellers can shelter behind it.");
  if (outcome === 'leave') return t('events.notice.sentinelAfterLeave', 'The garrison voted to go home. Their camp at the edge of Cromwark is empty now, but a guide who knows the covered paths stayed to help travellers through.');
  if (outcome === 'divided') return t('events.notice.sentinelAfterDivided', "The garrison couldn't agree, so it split. Most went home, but a small rear guard holds the edge of Cromwark. A scout on the ridge signals when the road is safe to cross.");
  return null;
}
const bar = (/** @type {number} */ share) => uiMeter({ value: share, max: 1 }).node;

/** @param {{ cannon?: () => ({ round: number, share: number } | null), askCannon?: () => any, sentinel?: () => any, askSentinel?: () => any, ready?: () => boolean, }} deps */
export function createWorldEventsBoard(deps = {}) {
  if (typeof document === 'undefined') return { frame() {}, open() {}, close() {} };
  /** @type {any} */ let win = null;
  let offOverlay = null, tick = null, tab = null, tabShown = null, seen = false;
  const pics = (() => {
    const mk = () => ({ coin: itemIconUrl(nyxCoins(1)), ingot: itemIconUrl(mintMaterialItem('ingot:iron')), plank: itemIconUrl(mintMaterialItem('plank:oak')) });
    let got = mk();
    return () => { if (!got.coin || !got.ingot || !got.plank) got = mk(); return got; };
  })();
  function style() {
    if (document.getElementById(`${ID}-style`)) return;
    const st = document.createElement('style'); st.id = `${ID}-style`; st.textContent = CSS(); document.head.append(st);
  }
  function icons(/** @type {Array<string|null>} */ urls) {
    const box = el('div', 'icons');
    for (const u of urls) if (u) { const i = /** @type {HTMLImageElement} */ (el('img')); i.src = u; i.alt = ''; box.append(i); }
    return box;
  }
  /** The featured note (ui/realmFeatured.js) across the top of the board, or null when none is switched on. */
  function featuredPanel() {
    const f = featuredNotice();
    if (!f) return null;
    const w = featuredWords(f, { sentinel: deps.sentinel?.() ?? null, cannon: deps.cannon?.() ?? null });
    const chip = uiChip(w.kicker || t('events.notice.featured', 'Now in the realm'), 'info');
    chip.classList.add('kick');
    const n = uiPanel({ className: 'featured' }, chip, h('h3', { class: 'ui-heading' }, w.heading));
    for (const para of w.body) n.append(el('p', null, para));
    if (w.line) n.append(where(w.line));
    if (w.action) {
      const go = w.action.onPress;
      n.append(h('div', { class: 'acts' }, uiButton({ label: w.action.label, kind: 'primary', onPress: async () => { await go(); closeBoard(); } })));
    }
    n.dataset.featured = f.id;
    return n;
  }
  function render() {
    const board = win?.body;
    if (!board) return;
    // A press in flight keeps its button: the board redraws every 1.5 s, so it waits until no press is held.
    if (board.querySelector('[aria-busy="true"]')) return;
    const p = pics();
    const featured = featuredPanel();
    const notes = el('div', 'notes ui-grid');
    {
      // BUNNYFALL (2026-11-20): replaces the Purple Haze's notice - the Sentinel garrison's month (world/wild/sentinelHost.js)
      const s = deps.sentinel?.() ?? null;
      const after = s?.over ? aftermathNotice(s.outcome) : null;
      // Once the month is over the notice says what the garrison chose (net/sentinelLaw.js SENTINEL_AFTERMATH).
      const n = after
        ? uiPanel({ heading: t('events.notice.sentinelTitle', "Sentinel's Warriors at the Reach") }, el('p', null, after))
        : uiPanel({ heading: t('events.notice.sentinelTitle', "Sentinel's Warriors at the Reach") },
          el('p', null, t('events.notice.sentinelBody1', 'The soldiers Sentinel left at the edge of Cromwark have gone months without pay or a full ration. They can be armed to stay and press the war, or fitted for the road home.')),
          el('p', null, t('events.notice.sentinelBody2', "Give arms and armor to Sentinel's envoy and choose a side. Every gift moves the bar, and the garrison's choice cannot be undone.")));
      if (s && !s.over && s.pct) n.append(bar(s.pct.stay / 100), where(`Stay ${s.pct.stay}% · Go home ${s.pct.leave}%. ${s.daysLeft} days left.`));
      else if (s && !s.over) n.append(where(`The count is secret in the last days. ${s.daysLeft} left.`));
      else if (s?.over) n.append(where(t('events.notice.sentinelEnvoyShop', 'The envoy still trades Garrison Tokens for his stores.')));
      n.append(where(t('events.notice.sentinelWhere', "Where: Sentinel's warriors, at the reach's edge, marked on your map.")));
      notes.append(n);
    }
    {
      const c = deps.cannon?.() ?? null;
      const n = uiPanel({ heading: t('events.notice.cannonTitle', 'The Great Cannon of Wayrest') }, icons([p.ingot, p.plank]),
        el('p', null, t('events.notice.cannonBody1', 'The realm is building a cannon to fire on Cromwark, and every pair of hands counts. Bring ingots and planks, from iron and pine up to ebony and ironwood.')),
        el('p', null, t('events.notice.cannonBody2', 'Every gift pays Dusk Tokens, and rarer materials pay more. When the cannon is whole it fires, and a new one is begun.')));
      if (c) n.append(bar(c.share), where(`Cannon ${c.round}: ${Math.floor(c.share * 100)}% built.`));
      if (c && c.round > 1) n.append(where(c.round === 2 ? t('events.notice.cannonFiredOnce', 'The realm has fired on Cromwark once.') : t('events.notice.cannonFired', 'The realm has fired on Cromwark {n} times.', { n: c.round - 1 })));
      n.append(where(t('events.notice.cannonWhere', 'Where: the open ground beside Wayrest, marked on your map. Any level.')));
      notes.append(n);
    }
    notes.append(uiPanel({ heading: HOLD_NAME },
      el('p', null, `The Lungaris are developing their camp into an outpost. Bring Theja building materials and food you gathered or made yourself: ores and metals, wood, stone, hides, leather and cloth. More valuable goods earn more supply points, up to ${HOLD_DAILY_CAP.toLocaleString('en-US')} an account a day.`),
      el('p', null, `The outpost's count started again from zero and needs ${SUPPLY_TARGET_3.toLocaleString('en-US')} points. Spend yours on titles, Lungari weapon imprints, or the Island Hero aura.`),
      where('Find Theja at map pixel 650, 193.')));
    const a = h('a', { class: featured?.querySelector('.ui-btn--primary') ? 'ui-btn' : 'ui-btn ui-btn--primary', href: DISCORD_URL, target: '_blank', rel: 'noopener noreferrer',
      onclick: (/** @type {Event} */ e) => e.stopPropagation() }, t('events.notice.discordLink', 'Join the Discord'));
    const d = uiPanel({ className: 'discord' },
      h('div', { class: 't' }, h('b', null, t('events.notice.discordTitle', 'Join us on Discord')),
        uiNote(t('events.notice.discordBody', 'Event news first, groups for the Cromwark reach, trades, help, and the people you play with. Come say hello.'))), a);
    board.replaceChildren(uiNote(t('events.notice.sub', 'News from around the Iliac Bay. Read on, then go and make your mark.')), ...(featured ? [featured] : []), ...realmPanelNodes(), notes, d);
  }
  function openBoard() {
    if (win) return;
    style();
    // A kit window: Escape, the pad's back, a press outside and the button all close it, and focus goes back.
    win = openWindow({
      modal: true, outside: true, size: 'lg', id: ID, title: t('events.notice.title', 'Notices of the Realm'),
      // One primary a window: a featured note's action takes it, and the way out steps down.
      foot: uiButton({ label: t('events.notice.close', 'To the road'), kind: featuredHasAction() ? null : 'primary', onPress: () => closeBoard() }),
      onClose: () => {
        clearInterval(tick); tick = null;
        try { offOverlay?.(); } catch { }
        offOverlay = null; win = null;
      },
    });
    for (const ty of ['pointerdown', 'mousedown', 'mouseup', 'wheel', 'contextmenu', 'touchstart']) win.shell.addEventListener(ty, (/** @type {Event} */ e) => e.stopPropagation());
    offOverlay = registerOverlay(closeBoard);
    markFeaturedSeen(featuredNotice());
    try { deps.askCannon?.(); } catch { }
    realmPanelsOpened();
    try { deps.askSentinel?.(); } catch { /* the board stands without the bar */ }
    render();
    tick = setInterval(render, 1500);
  }
  function closeBoard() { win?.close(); }
  function featuredHasAction() { const f = featuredNotice(); return !!(f && featuredWords(f).action); }
  function drawTab(show) {
    if (!tab?.isConnected) { tab = document.getElementById(TAB_ID); tabShown = null; }
    const want = show && !win;
    if (tab && want === tabShown) return;
    let b = tab;
    if (!show) { if (b) { b.style.display = 'none'; tabShown = false; } return; }
    if (!b) {
      style();
      b = el('button', 'ui-btn', '📜');
      b.id = TAB_ID; b.setAttribute('type', 'button');
      b.title = t('events.notice.tabTitle', 'Notices of the Realm: events and our Discord');
      b.setAttribute('aria-label', t('events.notice.tabLabel', 'Open the notices of the realm'));
      for (const ty of ['pointerdown', 'mousedown', 'mouseup', 'touchstart']) b.addEventListener(ty, (e) => { if (!hudArranging()) e.stopPropagation(); });
      b.addEventListener('click', (e) => { e.preventDefault(); if (hudArranging()) return; e.stopPropagation(); openBoard(); });
      document.body.append(b);
      tab = b;
    }
    b.style.display = win ? 'none' : '';
    tabShown = want;
  }
  return {
    frame() {
      const ok = (deps.ready?.() ?? true) && !pauseFlowShowing() && !loadingHeld();
      drawTab(ok);
      // Once a session, and once more on each device whenever a new featured note appears.
      if (ok && !seen && (store.get(SEEN_KEY) !== '1' || featuredUnseen(featuredNotice()))) { store.set(SEEN_KEY, '1'); openBoard(); }
      if (ok) seen = true;
    },
    open: openBoard,
    close: closeBoard,
  };
}
