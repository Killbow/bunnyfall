// @ts-check
import { HOLD_NAME, HOLD_DAILY_CAP, SUPPLY_TARGET_3 } from '../net/hopersHold.js';
import { registerOverlay } from './enhancedOverlays.js';
import { itemIconUrl } from './enhancedArt.js';
import { nyxCoins } from '../world/wild/nyxShop.js';
import { mintMaterialItem } from '../professions/profItems.js';
import { dialFileUrl } from './grimoireArt.js';
import { pauseFlowShowing } from './pauseDoor.js';
import { loadingHeld } from './loadingScreen.js';
import { hudArranging } from './hudLayout.js';
import { t } from './textManager.js';

export const DISCORD_URL = 'https://discord.gg/eNGsgr8BZt';
const ID = 'bf-events-board', TAB_ID = 'bf-events-tab', SEEN_KEY = 'bunnyfall.eventsBoard.shown';
const WOOD = () => dialFileUrl('grimoire-wood.jpg'), PARCH = () => dialFileUrl('grimoire-loot-parchment.png');
const CSS = () => `
#${ID} { position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center;
  background: rgba(8, 5, 2, 0.55); }
#${ID} .board { position: relative; width: min(1080px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow-y: auto;
  padding: 26px 26px 22px; box-sizing: border-box; border-radius: 6px; border: 3px solid rgb(58, 38, 18);
  background: url(${WOOD()}) center / 301px 567px repeat, rgb(74, 48, 24);
  box-shadow: inset 0 0 0 2px rgb(120, 84, 40), inset 0 0 40px rgba(0,0,0,0.6), 0 18px 60px rgba(0,0,0,0.7);
  font-family: Georgia, 'Times New Roman', serif; color: rgb(48, 30, 12); }
#${ID} h1 { margin: 0 0 4px; text-align: center; color: rgb(243, 226, 150); font-size: 30px; letter-spacing: 0.12em;
  text-transform: uppercase; text-shadow: 2px 2px 0 rgb(40, 24, 8), 0 0 18px rgba(243, 200, 90, 0.35); }
#${ID} .sub { text-align: center; color: rgb(226, 206, 160); margin: 0 0 18px; font-style: italic; text-shadow: 1px 1px 0 #000; }
#${ID} .notes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)); gap: 18px; }
#${ID} .note { position: relative; padding: 22px 18px 16px; border-radius: 3px;
  background: url(${PARCH()}) center / cover, rgb(222, 200, 152);
  box-shadow: 0 6px 16px rgba(0,0,0,0.5); transform: rotate(var(--tilt, 0deg)); }
#${ID} .note::before { content: ''; position: absolute; top: 7px; left: 50%; width: 14px; height: 14px; margin-left: -7px;
  border-radius: 50%; background: radial-gradient(circle at 35% 35%, rgb(230, 90, 70), rgb(110, 20, 12));
  box-shadow: 0 2px 3px rgba(0,0,0,0.6); }
#${ID} .note h2 { margin: 4px 0 6px; font-size: 19px; color: rgb(92, 24, 14); letter-spacing: 0.04em; }
#${ID} .note p { margin: 6px 0; font-size: 14.5px; line-height: 1.4; color: rgb(48, 30, 12) !important; opacity: 1 !important;
  text-shadow: none !important; font-weight: 500; }
/* BUNNYFALL (2026-11-06, "the notice board is bugged for some users"): the game's own skin colours every p and h a pale
   ink for dark windows; on parchment the board says its own, and nothing the skin says may wash it out */
#${ID} .note h2 { color: rgb(92, 24, 14) !important; opacity: 1 !important; text-shadow: none !important; }
#${ID} .note .where { color: rgb(84, 60, 30) !important; }
#${ID} .sub { color: rgb(226, 206, 160) !important; opacity: 1 !important; }
#${ID} .discord b, #${ID} .discord span { color: #fff !important; opacity: 1 !important; text-shadow: none !important; }
#${ID} .note .where { font-size: 13px; color: rgb(84, 60, 30); font-style: italic; }
#${ID} .icons { display: flex; gap: 6px; float: right; margin: 0 0 4px 8px; }
#${ID} .icons img { width: 40px; height: 40px; image-rendering: pixelated; filter: drop-shadow(0 2px 2px rgba(0,0,0,0.45)); }
#${ID} .bar { height: 10px; border-radius: 5px; background: rgba(60, 36, 12, 0.25); overflow: hidden; margin: 8px 0 2px; }
#${ID} .bar > i { display: block; height: 100%; background: linear-gradient(90deg, rgb(140, 60, 18), rgb(232, 160, 72)); }
#${ID} .discord { margin: 20px 0 0; padding: 16px 18px; border-radius: 6px; display: flex; align-items: center; gap: 16px;
  flex-wrap: wrap; background: linear-gradient(135deg, rgb(88, 101, 242), rgb(64, 72, 190)); color: #fff;
  border: 2px solid rgb(180, 190, 255); box-shadow: 0 6px 18px rgba(0,0,0,0.5); }
#${ID} .discord .t { flex: 1 1 280px; }
#${ID} .discord b { display: block; font-size: 20px; letter-spacing: 0.03em; }
#${ID} .discord span { font-size: 14.5px; opacity: 0.95; }
#${ID} .discord a { flex: 0 0 auto; padding: 12px 22px; border-radius: 6px; background: #fff; color: rgb(64, 72, 190);
  font: 700 16px system-ui, sans-serif; text-decoration: none; box-shadow: 0 3px 0 rgba(0,0,0,0.25); }
#${ID} .discord a:hover { transform: translateY(-1px); }
#${ID} .close { display: block; margin: 18px auto 0; padding: 9px 26px; border-radius: 4px; cursor: pointer;
  border: 2px solid rgb(201, 164, 74); background: rgb(48, 30, 12); color: rgb(243, 226, 150); font: 700 15px Georgia, serif; }
#${TAB_ID} { position: fixed; right: 14px; top: calc(38% - 56px); z-index: 40; width: 44px; height: 44px; padding: 0;
  border-radius: 6px; border: 2px solid rgb(201, 164, 74); cursor: pointer; font-size: 22px; line-height: 40px;
  background: url(${WOOD()}) center / 120px auto, rgb(74, 48, 24); color: rgb(243, 226, 150);
  box-shadow: 0 0 0 1px rgb(40,28,10), 0 4px 14px rgba(0,0,0,0.55); }
#${TAB_ID}:hover { transform: scale(1.08); }
@media (max-width: 560px) { #${ID} h1 { font-size: 22px; } #${ID} .board { padding: 18px 14px; display: flex; flex-direction: column; }
  #${ID} h1, #${ID} .sub { order: -2; } #${ID} .discord { order: -1; margin: 0 0 16px; } }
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

/** @param {{ cannon?: () => ({ round: number, share: number } | null), askCannon?: () => any, sentinel?: () => any, askSentinel?: () => any, ready?: () => boolean, }} deps */
export function createWorldEventsBoard(deps = {}) {
  if (typeof document === 'undefined') return { frame() {}, open() {}, close() {} };
  let root = null, offOverlay = null, tick = null, tab = null, tabShown = null, seen = false;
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
  function render() {
    if (!root) return;
    const board = root.querySelector('.board');
    if (!board) return;
    const p = pics();
    board.replaceChildren();
    board.append(el('h1', null, t('events.notice.title', 'Notices of the Realm')), el('p', 'sub', t('events.notice.sub', 'What stirs in the Iliac Bay. Read, then go and make your mark.')));
    const notes = el('div', 'notes');
    {
      // BUNNYFALL (2026-11-20): replaces the Purple Haze's notice - the Sentinel garrison's month (world/wild/sentinelHost.js)
      const n = el('section', 'note'); n.style.setProperty('--tilt', '-1.2deg');
      const s = deps.sentinel?.() ?? null;
      n.append(el('h2', null, t('events.notice.sentinelTitle', "Sentinel's Warriors at the Reach")),
        el('p', null, t('events.notice.sentinelBody1', 'The soldiers Sentinel left at the edge of Cromwark have gone months without pay or a full ration. They can be armed to stay and press the war, or fitted for the road home.')),
        el('p', null, t('events.notice.sentinelBody2', "Give arms and armor to Sentinel's envoy and choose a side. Every gift moves the bar, and the garrison's choice cannot be undone.")));
      if (s && !s.over && s.pct) {
        const bar = el('div', 'bar'); const fill = el('i'); fill.style.width = `${s.pct.stay}%`; bar.append(fill);
        n.append(bar, el('p', 'where', `Stay ${s.pct.stay}% · Go home ${s.pct.leave}%. ${s.daysLeft} days left.`));
      } else if (s && !s.over) n.append(el('p', 'where', `The count is secret in the last days. ${s.daysLeft} left.`));
      else if (s?.over) n.append(el('p', 'where', s.outcome === 'stay' ? 'The garrison has chosen to stay.' : s.outcome === 'leave' ? 'The garrison has gone home.' : 'The garrison has divided.'));
      n.append(el('p', 'where', t('events.notice.sentinelWhere', "Where: Sentinel's warriors, at the reach's edge, marked on your map.")));
      notes.append(n);
    }
    {
      const n = el('section', 'note'); n.style.setProperty('--tilt', '1deg');
      const c = deps.cannon?.() ?? null;
      n.append(icons([p.ingot, p.plank]), el('h2', null, t('events.notice.cannonTitle', 'The Great Cannon of Wayrest')),
        el('p', null, t('events.notice.cannonBody1', 'The realm is building a cannon to fire on Cromwark, and every pair of hands counts. Bring ingots and planks, from iron and pine up to ebony and ironwood.')),
        el('p', null, t('events.notice.cannonBody2', 'Every gift pays Dusk Tokens, the rarer the material the more. When the cannon is whole it fires, and a new one is begun.')));
      if (c) {
        const bar = el('div', 'bar'); const fill = el('i'); fill.style.width = `${Math.round(c.share * 100)}%`; bar.append(fill);
        n.append(bar, el('p', 'where', `Cannon ${c.round}: ${Math.floor(c.share * 100)}% built.`));
      }
      n.append(el('p', 'where', t('events.notice.cannonWhere', 'Where: the open ground beside Wayrest, marked on your map. Any level.')));
      notes.append(n);
    }
    const hold = el('section', 'note');
    hold.style.setProperty('--tilt', '-0.6deg');
    hold.append(el('h2', null, HOLD_NAME),
      el('p', null, `The Lungaris are developing their camp into an outpost. Bring Theja building materials and food you gathered or made yourself: ores and metals, wood, stone, hides, leather and cloth. More valuable goods earn more supply points, up to ${HOLD_DAILY_CAP.toLocaleString('en-US')} an account a day.`),
      el('p', null, `The outpost's count started again from zero and needs ${SUPPLY_TARGET_3.toLocaleString('en-US')} points. Spend yours on titles, Lungari weapon imprints, or the Island Hero aura.`),
      el('p', 'where', 'Find Theja at map pixel 650, 193.'));
    notes.append(hold);
    board.append(notes);
    const d = el('div', 'discord');
    const tx = el('div', 't');
    tx.append(el('b', null, t('events.notice.discordTitle', 'Join us on Discord')), el('span', null, t('events.notice.discordBody', 'Event news first, groups for the Cromwark reach, trades, help, and the people you play with. Come say hello.')));
    const a = /** @type {HTMLAnchorElement} */ (el('a', null, t('events.notice.discordLink', 'Join the Discord')));
    a.href = DISCORD_URL; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.addEventListener('click', (e) => e.stopPropagation());
    d.append(tx, a);
    board.append(d);
    const close = /** @type {HTMLButtonElement} */ (el('button', 'close', t('events.notice.close', 'To the road')));
    close.type = 'button';
    close.addEventListener('click', (e) => { e.stopPropagation(); closeBoard(); });
    board.append(close);
  }
  function openBoard() {
    if (root) return;
    style();
    root = el('div');
    root.id = ID;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', t('events.notice.title', 'Notices of the Realm'));
    const board = el('div', 'board');
    root.append(board);
    for (const ty of ['pointerdown', 'mousedown', 'mouseup', 'wheel', 'contextmenu', 'touchstart', 'keydown']) root.addEventListener(ty, (e) => e.stopPropagation());
    root.addEventListener('click', (e) => { if (e.target === root) closeBoard(); else e.stopPropagation(); });
    document.body.append(root);
    globalThis.addEventListener?.('keydown', onKey, { capture: true });
    offOverlay = registerOverlay(closeBoard);
    try { deps.askCannon?.(); } catch { }
    try { deps.askSentinel?.(); } catch { /* the board stands without the bar */ }
    render();
    tick = setInterval(render, 1500);
  }
  function closeBoard() {
    if (!root) return;
    clearInterval(tick); tick = null;
    globalThis.removeEventListener?.('keydown', onKey, { capture: true });
    try { offOverlay?.(); } catch { }
    offOverlay = null;
    root.remove(); root = null;
  }
  function onKey(/** @type {KeyboardEvent} */ e) { if (root && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeBoard(); } }
  function drawTab(show) {
    if (!tab?.isConnected) { tab = document.getElementById(TAB_ID); tabShown = null; }
    const want = show && !root;
    if (tab && want === tabShown) return;
    let b = tab;
    if (!show) { if (b) { b.style.display = 'none'; tabShown = false; } return; }
    if (!b) {
      style();
      b = el('button', null, '📜');
      b.id = TAB_ID; b.setAttribute('type', 'button');
      b.title = t('events.notice.tabTitle', 'Notices of the Realm: events and our Discord');
      b.setAttribute('aria-label', t('events.notice.tabLabel', 'Open the notices of the realm'));
      for (const ty of ['pointerdown', 'mousedown', 'mouseup', 'touchstart']) b.addEventListener(ty, (e) => { if (!hudArranging()) e.stopPropagation(); });
      b.addEventListener('click', (e) => { e.preventDefault(); if (hudArranging()) return; e.stopPropagation(); openBoard(); });
      document.body.append(b);
      tab = b;
    }
    b.style.display = root ? 'none' : '';
    tabShown = want;
  }
  return {
    frame() {
      const ok = (deps.ready?.() ?? true) && !pauseFlowShowing() && !loadingHeld();
      drawTab(ok);
      if (ok && !seen && store.get(SEEN_KEY) !== '1') { store.set(SEEN_KEY, '1'); openBoard(); }
      if (ok) seen = true;
    },
    open: openBoard,
    close: closeBoard,
  };
}
