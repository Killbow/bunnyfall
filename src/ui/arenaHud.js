// @ts-check
import { ARENA_TEXT } from '../arena/arenaText.js';
import { boutTimeLeft, fighterShare, YIELD_SHARE } from '../arena/arenaBout.js';
import { moodBand, darlingOf, villainOf } from '../arena/arenaCrowd.js';
import { PIXELIFY_FIVE_FACE, PIXEL_FONT_CSS } from './pixelifyFive.js';

export const ARENA_HUD_TOP = 'calc(18px + 28px * var(--hud-scale, 1) + 12px)';
export const ARENA_HUD_WIDTH = 560;
export const HUD_ROWS_MAX = 3;
export const STANDS_KEYS = Object.freeze({ Equal: 1, Minus: -1 });

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function arenaHudModel(bout, crowd, now, { you = null, stamina = null, bark = '', quiet = false, teams = null, stands = null } = {}) {
  if (!bout || bout.phase === 'done' || !Array.isArray(bout.fighters)) return null;
  const mine = you != null ? bout.fighters.find((f) => f.id === String(you)) ?? null : null;
  const leftSide = mine ? mine.side : bout.fighters[0].side;
  const darling = darlingOf(crowd), villain = villainOf(crowd);
  const row = (f) => ({
    id: f.id, name: f.name, frac: Math.round(fighterShare(f) * 1000) / 1000,
    out: f.out ? ARENA_TEXT.hud.out[f.out] ?? '' : '', you: !!mine && f.id === mine.id,
    tag: f.id === darling ? ARENA_TEXT.hud.darling : f.id === villain ? ARENA_TEXT.hud.villain : '',
    banner: f.side === leftSide ? (mine ? 'you' : 'a') : (mine ? 'them' : 'b'),
    team: teams?.[f.id] === 'red' || teams?.[f.id] === 'blue' ? teams[f.id] : '',
  });
  const melee = bout.fighters.length > 2 && new Set(bout.fighters.map((f) => f.side | 0)).size === bout.fighters.length;
  const left = bout.fighters.filter((f) => f.side === leftSide).slice(0, HUD_ROWS_MAX).map(row);
  const right = bout.fighters.filter((f) => f.side !== leftSide).slice(0, HUD_ROWS_MAX).map(row);
  const secs = Math.ceil(boutTimeLeft(bout, now) / 1000);
  const mood = Math.max(-1, Math.min(1, crowd?.mood ?? 0));
  const band = moodBand(mood);
  const live = bout.phase === 'fight';
  return {
    phase: bout.phase, left, right, timer: ARENA_TEXT.hud.timeLeft(Math.max(0, secs)), vs: melee ? ARENA_TEXT.hud.eachAlone : ARENA_TEXT.hud.vs,
    crowd: quiet ? null : { frac: Math.round(((mood + 1) / 2) * 1000) / 1000, band, word: ARENA_TEXT.mood[band] },
    stamina: mine && Number.isFinite(stamina) ? Math.round(clamp01(/** @type {number} */ (stamina)) * 1000) / 1000 : null,
    hint: mine && live && !mine.out && fighterShare(mine) <= YIELD_SHARE ? ARENA_TEXT.hud.yieldHint : '',
    bark: typeof bark === 'string' ? bark : '',
    stands: stands && !mine && !quiet ? { cheer: ARENA_TEXT.online.cheer, boo: ARENA_TEXT.online.boo, cheerKey: ARENA_TEXT.online.cheerKey, booKey: ARENA_TEXT.online.booKey, ready: !!stands.ready } : null,
  };
}

export const ARENA_HUD_STYLE_ID = 'dagger-arena-hud-style';
export const ARENA_HUD_CSS = `${PIXELIFY_FIVE_FACE}
.arena-hud { position: fixed; left: 50%; top: ${ARENA_HUD_TOP}; transform: translateX(-50%);
  width: ${ARENA_HUD_WIDTH}px; max-width: 94vw; pointer-events: none; z-index: 30; ${PIXEL_FONT_CSS}
  font-size: 13px; letter-spacing: 0.04em; color: var(--ui-text); text-shadow: 1px 1px 0 var(--ui-text-edge), 2px 2px 0 rgba(0,0,0,0.7);
  font-variant-numeric: lining-nums tabular-nums; }
/* AUDIT PRE-MERGE 1003 U3: THE TARGET FRAME stands under the compass while a struck foe's bar shows (ui/enhanced/enhancedHud.js
   .hud-foe) - the bar steps under it as the travel panel and the helm panel do (ui/enhanced/enhancedPlusStyle.js TRAVEL_CSS,
   ui/enhanced/enhancedHelm.js), the blade face's taller frame its own step; it stood on the frame's name and track */
body:has(.hud-foe.on) .arena-hud { top: calc(18px + 28px * var(--hud-scale, 1) + 20px + 46px * var(--hud-scale, 1)); }
body:has(.hud-foe.on.blade) .arena-hud { top: calc(18px + 28px * var(--hud-scale, 1) + 20px + 76px * var(--hud-scale, 1)); }
.arena-plate { padding: 6px 10px 7px; background: rgba(12,14,18,0.78); border: 2px solid var(--ui-edge-lo); }
.arena-row { display: grid; grid-template-columns: 1fr auto 1fr; align-items: start; gap: 10px; }
.arena-side { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.arena-side.right { text-align: right; }
.arena-ftr { min-width: 0; }
.arena-ftr-head { display: flex; align-items: baseline; gap: 6px; white-space: nowrap; }
.arena-side.right .arena-ftr-head { flex-direction: row-reverse; }
.arena-ftr-name { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.arena-ftr[data-you="1"] .arena-ftr-name { color: var(--ui-accent-hi); }
.arena-ftr[data-out]:not([data-out=""]) .arena-ftr-name { opacity: 0.6; }
.arena-tag { flex: 0 0 auto; font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; padding: 0 4px; border: 1px solid var(--ui-accent-lo); }
.arena-tag:empty { display: none; }
.arena-team { flex: 0 0 auto; display: none; width: 8px; height: 11px; align-self: center; box-shadow: 1px 1px 0 var(--ui-outline);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%); }
.arena-team[data-team="red"] { display: inline-block; background: linear-gradient(180deg, #f2a597 0 2px, #c23a2b 2px); }
.arena-team[data-team="blue"] { display: inline-block; background: linear-gradient(180deg, #a9c8f2 0 2px, #3768b8 2px); }
.arena-out { flex: 0 0 auto; font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #d98074; }
.arena-out:empty { display: none; }
.arena-track { position: relative; height: 10px; margin-top: 2px; background: rgba(5,6,8,0.75); border: 1px solid var(--ui-edge-dim); }
.arena-fill { position: absolute; top: 0; bottom: 0; left: 0; width: 100%; background: #b53a2e; transition: width 160ms linear; }
.arena-side.right .arena-fill { left: auto; right: 0; }
.arena-mid { display: flex; flex-direction: column; align-items: center; gap: 2px; padding-top: 1px; }
.arena-timer { font-size: var(--ui-fs-md, 16px); letter-spacing: 0.08em; padding: 0 6px; border: 1px solid var(--ui-edge-lo); }
.arena-vs { font-size: 10px; letter-spacing: 0.24em; text-transform: uppercase; opacity: 0.85; }
.arena-stam { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 6px; margin-top: 4px; font-size: 10px;
  letter-spacing: 0.1em; text-transform: uppercase; }
.arena-stam .arena-track { height: 6px; margin: 0; }
.arena-stam .arena-fill { background: #2f9152; }
.arena-crowd { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 8px; margin-top: 5px; font-size: 10px;
  letter-spacing: 0.1em; text-transform: uppercase; }
.arena-crowd .arena-track { height: 8px; margin: 0; }
.arena-crowd .arena-fill { background: var(--ui-accent); }
.arena-crowd-mid { position: absolute; top: -2px; bottom: -2px; left: 50%; width: 2px; background: rgba(239,232,214,0.6); }
.arena-crowd-word { min-width: 74px; text-align: right; }
.arena-bark { margin-top: 4px; text-align: center; font-size: 13px; letter-spacing: 0.06em; color: var(--ui-text); }
.arena-bark:empty { display: none; }
.arena-hint { margin-top: 5px; text-align: center; font-size: var(--ui-fs-xs, 12px); color: var(--ui-accent-hi); }
.arena-hint:empty { display: none; }
.arena-hud.touch { font-size: 15px; }
.arena-hud.touch .arena-bark { font-size: 15px; }
.arena-hud.touch .arena-tag, .arena-hud.touch .arena-out, .arena-hud.touch .arena-crowd, .arena-hud.touch .arena-stam { font-size: var(--ui-fs-xs, 12px); }
.arena-hud.touch .arena-timer { font-size: 18px; }
.arena-stands { display: flex; justify-content: center; gap: 10px; margin-top: 6px; }
.arena-shout { pointer-events: auto; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px;
  min-width: 96px; padding: 4px 12px; font: inherit; font-size: 13px; letter-spacing: 0.06em; color: var(--ui-text); cursor: pointer;
  background: rgba(12,14,18,0.82); border: 2px solid var(--ui-edge-lo); text-shadow: inherit; }
.arena-shout:hover:not([aria-disabled="true"]), .arena-shout:focus-visible { border-color: var(--ui-accent); }
.arena-shout[aria-disabled="true"] { opacity: 0.55; cursor: default; }
.arena-shout[data-shout="boo"] { border-color: #6b3a32; }
.arena-key { font-size: 10px; padding: 0 4px; border: 1px solid var(--ui-edge-lo); opacity: 0.85; }
.arena-hud.touch .arena-shout { min-height: 48px; min-width: 120px; font-size: 15px; }
.arena-hud.touch .arena-key { display: none; }
@media (max-width: 640px) { .arena-row { gap: 6px; } .arena-plate { padding: 5px 6px; } .arena-crowd-word { min-width: 0; } }
/* AUDIT PRE-MERGE 1003 U6: A SHORT SCREEN - a phone held sideways - had the bar to the crosshair and past it (a Grand
   Melee with the hint and a bark at 740x360: 58 to 253, 70% of the screen; the stands at 844x390 past the middle). It
   keeps the fight - every fighter's name and health, the clock, the crowd, the yield hint - and drops the dressing: the
   "vs" under the clock and the crowd's bark (its mood stands on the meter); the rows tighter, the stamina and the crowd
   on one line, and the hint on the plate beside the crowd, my stamina giving it its place (the HUD's own fatigue bar
   stands at the foot of the screen in both skins). Measured in Chromium at 740x360, 667x375, 844x390 and 640x360, touch
   and not, both sheets: the bar's foot under 45% of the screen. Weighed so the Plus sheet's own (body .arena-plate) and
   the kit's rules are outranked. */
@media (max-height: 520px) {
  .arena-hud .arena-vs, .arena-hud .arena-bark { display: none; }
  .arena-hud.touch { font-size: 13px; }
  .arena-hud .arena-plate { display: flex; flex-wrap: wrap; align-items: center; column-gap: 12px; padding: 3px 8px 4px; }
  .arena-hud .arena-row { flex: 1 1 100%; }
  .arena-hud .arena-side { gap: 1px; }
  .arena-hud .arena-ftr-head { line-height: 1.1; }
  .arena-hud .arena-ftr .arena-track { box-sizing: border-box; height: 8px; margin-top: 1px; }
  .arena-hud .arena-stam, .arena-hud .arena-crowd { flex: 1 1 120px; margin-top: 2px; }
  .arena-hud .arena-hint { flex: 0 1 auto; margin-top: 2px; }
  .arena-hud .arena-plate:has(.arena-hint:not(:empty)) .arena-stam { display: none; }
  .arena-hud .arena-stands { margin-top: 3px; }
}
@media (prefers-reduced-motion: reduce) { .arena-fill { transition: none; } }
`;

let root = null, parts = null;
let shown = null;
const fresh = () => ({ vis: '', rows: { left: [], right: [] }, timer: '', vs: 'vs', stam: -2, crowd: -1, word: '', bark: '', hint: '', touch: null, stands: '', standsReady: false, scale: '' });
let cheerDoor = null, keyWin = null;
function shout(dir) {
  if (!shown?.standsReady || typeof cheerDoor !== 'function') return false;
  return cheerDoor(dir) === true;
}
function onStandsKey(e) {
  if (!e || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const dir = STANDS_KEYS[e.code];
  if (!dir) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(String(t.tagName ?? '')))) return;
  if (shout(dir)) e.preventDefault?.();
}
function listenKeys(on, doc) {
  const win = doc?.defaultView ?? globalThis;
  if (on && !keyWin && typeof win?.addEventListener === 'function') { keyWin = win; win.addEventListener('keydown', onStandsKey); }
  else if (!on && keyWin) { keyWin.removeEventListener?.('keydown', onStandsKey); keyWin = null; }
}

function build(doc) {
  if (doc.getElementById && !doc.getElementById(ARENA_HUD_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = ARENA_HUD_STYLE_ID;
    st.textContent = ARENA_HUD_CSS;
    (doc.head ?? doc.body)?.append(st);
  }
  const part = (tag, cls, text = '') => { const n = doc.createElement(tag); n.className = cls; if (text) n.textContent = text; return n; };
  root = part('div', 'arena-hud');
  root.setAttribute('aria-hidden', 'true');
  const plate = part('div', 'arena-plate');
  const row = part('div', 'arena-row');
  const sideOf = (cls) => {
    const side = part('div', `arena-side ${cls}`);
    const rows = [];
    for (let i = 0; i < HUD_ROWS_MAX; i++) {
      const r = part('div', 'arena-ftr');
      const head = part('div', 'arena-ftr-head');
      const name = part('span', 'arena-ftr-name'), tag = part('span', 'arena-tag'), out = part('span', 'arena-out');
      const team = part('span', 'arena-team');
      head.append(team, name, tag, out);
      const track = part('div', 'arena-track'), fill = part('div', 'arena-fill');
      track.append(fill);
      r.append(head, track);
      r.style.display = 'none';
      side.append(r);
      rows.push({ r, name, tag, out, fill, team });
    }
    return { side, rows };
  };
  const L = sideOf('left'), R = sideOf('right');
  const mid = part('div', 'arena-mid');
  const timer = part('div', 'arena-timer'), vs = part('div', 'arena-vs', 'vs');
  mid.append(timer, vs);
  row.append(L.side, mid, R.side);
  const stam = part('div', 'arena-stam');
  const stamTrack = part('div', 'arena-track'), stamFill = part('div', 'arena-fill');
  stamTrack.append(stamFill);
  stam.append(part('span', 'arena-stam-label', ARENA_TEXT.hud.stamina), stamTrack);
  const crowd = part('div', 'arena-crowd');
  const crowdTrack = part('div', 'arena-track'), crowdFill = part('div', 'arena-fill'), crowdMid = part('div', 'arena-crowd-mid');
  crowdTrack.append(crowdFill, crowdMid);
  const word = part('span', 'arena-crowd-word');
  crowd.append(part('span', 'arena-crowd-label', ARENA_TEXT.hud.crowd), crowdTrack, word);
  const bark = part('div', 'arena-bark');
  const hint = part('div', 'arena-hint');
  plate.append(row, stam, crowd, hint);
  const stands = part('div', 'arena-stands');
  stands.style.display = 'none';
  const swallow = (e) => { e?.stopPropagation?.(); };
  stands.onpointerdown = swallow; stands.onmousedown = swallow; stands.ontouchstart = swallow; stands.oncontextmenu = swallow;
  const press = (dir, kind) => {
    const b = part('button', 'arena-shout');
    b.setAttribute('type', 'button');
    b.dataset.shout = kind;
    const said = part('span', 'arena-shout-word'), key = part('span', 'arena-key');
    key.setAttribute('aria-hidden', 'true');
    b.append(said, key);
    b.onclick = (e) => { e?.stopPropagation?.(); shout(dir); };
    stands.append(b);
    return { b, said, key };
  };
  const cheer = press(1, 'cheer'), boo = press(-1, 'boo');
  for (const n of [plate, bark, hint]) n.setAttribute('aria-hidden', 'true');
  root.append(plate, bark, stands);
  (doc.body ?? doc.documentElement)?.append(root);
  parts = { L: L.rows, R: R.rows, timer, vs, stam, stamFill, crowd, crowdFill, word, bark, hint, stands, cheer, boo };
  shown = fresh();
}

function writeStands(m, door) {
  cheerDoor = m ? door : null;
  shown.standsReady = !!m?.ready;
  const key = m ? `${m.cheer}|${m.boo}|${m.cheerKey}|${m.booKey}|${m.ready}` : '';
  if (key === shown.stands) return;
  const was = shown.stands;
  shown.stands = key;
  if (!m) { parts.stands.style.display = 'none'; root.setAttribute('aria-hidden', 'true'); return; }
  if (!was) { parts.stands.style.display = ''; root.removeAttribute('aria-hidden'); }
  for (const [p, said, k, code] of [[parts.cheer, m.cheer, m.cheerKey, '='], [parts.boo, m.boo, m.booKey, '-']]) {
    if (p.said.textContent !== said) p.said.textContent = said;
    if (p.key.textContent !== k) p.key.textContent = k;
    p.b.setAttribute('aria-label', `${said} (${k})`);
    p.b.setAttribute('aria-keyshortcuts', code);
    if (m.ready) p.b.removeAttribute('aria-disabled'); else p.b.setAttribute('aria-disabled', 'true');
  }
}

function writeRows(list, rows, was) {
  rows.forEach((p, i) => {
    const m = list[i] ?? null;
    const key = m ? `${m.id}|${m.name}|${m.frac}|${m.out}|${m.you}|${m.tag}|${m.banner}|${m.team ?? ''}` : '';
    if (was[i] === key) return;
    was[i] = key;
    if (!m) { p.r.style.display = 'none'; return; }
    p.r.style.display = '';
    p.r.dataset.you = m.you ? '1' : '0';
    p.r.dataset.out = m.out;
    p.r.dataset.banner = m.banner;
    p.r.dataset.team = m.team ?? '';
    p.team.dataset.team = m.team ?? '';
    if (p.name.textContent !== m.name) p.name.textContent = m.name;
    if (p.tag.textContent !== m.tag) p.tag.textContent = m.tag;
    p.tag.dataset.tag = m.tag ? (m.tag === ARENA_TEXT.hud.darling ? 'darling' : 'villain') : '';
    if (p.out.textContent !== m.out) p.out.textContent = m.out;
    p.fill.style.width = `${(m.frac * 100).toFixed(1)}%`;
  });
}

export function drawArenaHud(model, { hidden = false, touch = false, doc = globalThis.document, cheer = null } = {}) {
  const want = !hidden && !!model;
  if (!root) {
    if (!want || !doc?.createElement) return;
    build(doc);
  }
  const vis = want ? 'on' : 'off';
  if (vis !== shown.vis) { shown.vis = vis; root.style.display = want ? '' : 'none'; root.classList.toggle('on', want); }
  const standing = want && !!model?.stands && typeof cheer === 'function';
  writeStands(standing ? model.stands : null, cheer);
  listenKeys(standing, doc);
  if (!want || !model) return;
  if (touch !== shown.touch) { shown.touch = touch; root.classList.toggle('touch', !!touch); }
  const scale = String(Number.parseFloat(/** @type {any} */ (doc.querySelector?.('.hud'))?.style?.getPropertyValue?.('--hud-scale')) || 1);
  if (scale !== shown.scale) { shown.scale = scale; root.style.setProperty?.('--hud-scale', scale); }
  writeRows(model.left, parts.L, shown.rows.left);
  writeRows(model.right, parts.R, shown.rows.right);
  if (model.timer !== shown.timer) { shown.timer = model.timer; parts.timer.textContent = model.timer; }
  if ((model.vs ?? ARENA_TEXT.hud.vs) !== shown.vs) { shown.vs = model.vs ?? ARENA_TEXT.hud.vs; parts.vs.textContent = shown.vs; }
  const st = model.stamina == null ? -1 : model.stamina;
  if (st !== shown.stam) {
    shown.stam = st;
    parts.stam.style.display = st < 0 ? 'none' : '';
    if (st >= 0) parts.stamFill.style.width = `${(st * 100).toFixed(1)}%`;
  }
  const cf = model.crowd ? model.crowd.frac : -2;
  if (cf !== shown.crowd) {
    shown.crowd = cf;
    parts.crowd.style.display = model.crowd ? '' : 'none';
    if (model.crowd) parts.crowdFill.style.width = `${(model.crowd.frac * 100).toFixed(1)}%`;
  }
  if (model.crowd && model.crowd.word !== shown.word) { shown.word = model.crowd.word; parts.word.textContent = model.crowd.word; parts.word.dataset.band = model.crowd.band; }
  if (model.bark !== shown.bark) { shown.bark = model.bark; parts.bark.textContent = model.bark; }
  if (model.hint !== shown.hint) { shown.hint = model.hint; parts.hint.textContent = model.hint; }
}

export function destroyArenaHud() {
  listenKeys(false, null);
  root?.remove?.();
  root = null; parts = null; shown = null; cheerDoor = null;
}
