// @ts-check
import { isChunkLoadError, RELOAD_TEXT } from '../enhancedChunk.js';

let live = /** @type {null | { key: string, host: HTMLElement, face: any, full: boolean, box: HTMLElement|null, sized: boolean, el?: any, words?: { full: string, leave: string }, guard?: any }} */ (null);

export const stageLive = () => (live ? { key: live.key, full: live.full } : null);
export const stageFace = () => live?.face ?? null;

/**
 * @param {HTMLElement} detail
 * @param {string} key
 * @param {(host: HTMLElement) => any} mount
 * @param {{ el: (t: string, c?: string|null, x?: string|null) => HTMLElement, full: string, leave: string, loading: string, failed: string, lead?: string, open?: string, door?: boolean, badge?: string, heading?: string }} o
 */
export function drawStage(detail, key, mount, { el, full, leave, loading, failed, lead = '', open = full, door = false, badge = '', heading = '' }) {
  if (live && live.key !== key) dropStage();
  if (!live) {
    const host = el('div', 'gr-stagehost');
    const me = { key, host, face: null, full: false, box: null, sized: false };
    live = me;
    host.append(el('p', 'gr-loading', loading));
    const tryMount = (again) => Promise.resolve().then(() => (live === me ? mount(host) : null)).catch((err) => {
      if (!again || live !== me || !isChunkLoadError(err)) throw err;
      return new Promise((r) => setTimeout(r, 400)).then(() => tryMount(false));
    });
    tryMount(true).then((face) => {
      if (live !== me) { try { face?.destroy?.(); } catch { } return; }
      host.querySelector?.('.gr-loading')?.remove?.();
      me.face = face;
      fit(me);
    }, (err) => {
      if (live !== me) return;
      host.textContent = '';
      host.append(el('p', 'gr-loading', isChunkLoadError(err) ? RELOAD_TEXT : failed));
      console.warn(`[growth] ${key} failed: ${err?.message ?? err}`);
    });
  }
  const me = live;
  me.el = el; me.words = { full, leave };
  if (door || narrow()) {
    const card = el('div', 'gr-stagecard');
    if (badge) card.append(el('div', 'gr-crest', badge));
    if (heading) card.append(el('h3', 'gr-doorhead', heading));
    if (lead) card.append(el('p', 'gr-stagelead', lead));
    const b = el('button', 'act primary', open);
    b.onclick = () => setFull(true, el, { full, leave });
    card.append(b);
    detail.append(card);
    return card;
  }
  const bar = el('div', 'gr-stagebar');
  if (lead) bar.append(el('span', 'gr-stagelead', lead));
  const b = el('button', 'act', me.full ? leave : full);
  b.onclick = () => setFull(!me.full, el, { full, leave });
  bar.append(b);
  const wrap = el('div', 'gr-stage');
  if (!me.full) wrap.append(me.host);
  const frame = el('div', 'gr-frame');
  frame.append(wrap);
  for (const c of ['tl', 'tr', 'bl', 'br']) frame.append(el('span', `px-gem px-corner px-${c}`));
  detail.append(bar, frame);
  fit(me);
  return wrap;
}

const narrow = () => (globalThis.innerWidth ?? 1280) <= 660;

function fit(me) {
  const go = () => {
    if (live !== me || !me.face || !me.host.isConnected) return;
    const refit = !me.sized && me.host.clientWidth > 0;
    if (refit) me.sized = true;
    try { me.face.resize?.(refit); } catch { }
  };
  if (typeof globalThis.requestAnimationFrame === 'function') globalThis.requestAnimationFrame(go); else go();
}

function setFull(on, el, words) {
  const me = live;
  if (!me || me.full === on || typeof document === 'undefined') return;
  me.full = on;
  if (on) {
    const box = el('div', 'gr-fullbox');
    const b = el('button', 'act gr-fullleave', words.leave);
    b.onclick = () => setFull(false, el, words);
    box.append(me.host, b);
    document.body.append(box);
    me.box = box;
    keepFocus(me, true);
  } else {
    keepFocus(me, false);
    me.box?.remove();
    me.box = null;
    const stage = document.querySelector?.('.gr-stage');
    if (stage) stage.append(me.host); else me.host.remove();
    const bar = document.querySelector?.('.gr-stagebar .act');
    if (bar) bar.textContent = words.full;
  }
  fit(me);
}

function keepFocus(me, on) {
  if (typeof document === 'undefined') return;
  if (me.guard) { document.removeEventListener?.('focusin', me.guard, true); me.guard = null; }
  if (!on) return;
  me.guard = (e) => { if (me.box && !me.box.contains?.(/** @type {any} */ (e.target))) /** @type {any} */ (me.box.querySelector?.('.gr-fullleave'))?.focus?.({ preventScroll: true }); };
  document.addEventListener?.('focusin', me.guard, true);
}

export function dropStage() {
  const me = live;
  if (!me) return;
  live = null;
  keepFocus(me, false);
  me.box?.remove();
  try { me.face?.destroy?.(); } catch { }
  me.host.remove();
}

export function stageBack() {
  const me = live;
  if (!me) return false;
  if (asked(me)) return true;
  if (me.full) { /** @type {HTMLElement|null} */ (me.box?.querySelector?.('.gr-fullleave') ?? null)?.click?.(); return true; }
  return false;
}

export function stageAsks() {
  const me = live;
  return me ? asked(me) : false;
}

function asked(me) {
  let held = false;
  try { held = !!me.face?.back?.(); } catch { return false; }
  if (held && !me.full && !me.host.isConnected && me.words) setFull(true, me.el, me.words);
  return held;
}

export const STAGE_CSS = `
.px-sys .gr-stagebar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; margin: 0 0 6px; }
.px-sys .gr-stagelead { flex: 1; min-width: 0; font-size: var(--ui-fs-sm, 14px); line-height: 1.35; color: var(--ui-text-dim); }
.px-sys .gr-stagebar .act { flex: none; min-height: 38px; padding: 4px 14px; font-size: 15px; }
.px-sys .gr-frame { position: relative; display: flex; box-sizing: border-box; padding: 4px; background: var(--ui-page);
  border: 2px solid var(--ui-edge-mid); box-shadow: 0 0 0 1px var(--ui-outline), inset 0 0 0 1px var(--ui-outline), 0 6px 18px rgba(0,0,0,0.45); }
.px-sys .gr-frame > .px-corner { z-index: 3; }
.px-sys .gr-stage { position: relative; flex: 1 1 auto; min-height: 0; overflow: hidden; border: 1px solid color-mix(in srgb, var(--ui-edge-mid) 50%, transparent); background: #07080b;
  box-shadow: inset 0 0 0 1px #000; }
.gr-stagehost { position: absolute; inset: 0; overflow: hidden; }
.gr-loading { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; margin: 0; font-size: var(--ui-fs-sm, 14px); color: var(--ui-text-dim); }
.gr-fullbox { position: fixed; inset: 0; z-index: 15; background: #07080b; }
/* AUDIT GROWTH LANE2-8 / LANE2 N3: the face stands above a strip of its own and the leave press is in it - laid over the
   face it sat on the Ascension's Ascend and on the skies' summary panel */
.gr-fullbox > .gr-stagehost { bottom: 48px; }
.gr-fullbox .gr-fullleave { position: absolute; right: 12px; bottom: 6px; z-index: 2; min-height: 36px; padding: 4px 12px; font-size: var(--ui-fs-sm, 14px); }
.px-sys .gr-stagecard { flex: 1 1 auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 24px 16px; text-align: center; }
.px-sys .gr-stagecard .gr-stagelead { flex: none; max-width: 520px; font-size: 15px; line-height: 1.45; }
.px-sys .gr-stagecard .act { min-height: 40px; min-width: 180px; padding: 6px 22px; font-size: var(--ui-fs-md, 16px); }
.px-sys .gr-crest { position: relative; isolation: isolate; width: 96px; height: 96px; display: flex; align-items: center; justify-content: center;
  font-size: 36px; line-height: 1; color: var(--ui-mark); text-shadow: var(--ui-text-shadow); }
.px-sys .gr-crest::before { content: ''; position: absolute; inset: 16px; z-index: -1; transform: rotate(45deg);
  border: 2px solid var(--ui-edge-mid); outline: 2px solid color-mix(in srgb, var(--ui-edge-mid) 35%, transparent); outline-offset: 5px; background: color-mix(in srgb, var(--ui-accent) 8%, transparent); }
/* The page's own heading rules (h3 in the pause book) outrank a plain class, so the heading's size and colour hold here. */
.px-sys :is(.gr-stagecard, .gr-stage, div) > .gr-doorhead { margin: 10px 0 0; font-size: 22px !important; letter-spacing: var(--ui-title-track); text-transform: var(--ui-title-case);
  color: var(--ui-mark) !important; -webkit-text-fill-color: currentColor !important; text-shadow: var(--ui-text-shadow) !important; }
@media (max-width: 660px) { .gr-fullbox .gr-fullleave { right: 8px; } }
`;
