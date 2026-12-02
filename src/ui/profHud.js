// @ts-check
import { PROF_CSS } from './enhancedPlusStyle.js';
import { buildActReticle, marksOf, FOCAL_FALLBACK } from './profReticle.js';

export const PROF_TOASTS_MAX = 4;
export const PROF_TOAST_S = 3;
export const PROF_BANNER_S = 4;

export function createToastQueue({ max = PROF_TOASTS_MAX, ttl = PROF_TOAST_S } = {}) {
  let seq = 0;
  /** @type {{ id: number, text: string, left: number, keep: boolean }[]} */
  let rows = [];
  return {
    /** @param {any} text  @param {{ keep?: boolean }|null} [o] */
    push(text, o = null) {
      const t = String(text ?? '').trim();
      if (!t) return;
      rows.push({ id: ++seq, text: t, left: ttl, keep: o?.keep === true });
      while (rows.length > max) {
        const i = rows.findIndex((r) => !r.keep);
        rows.splice(i < 0 ? 0 : i, 1);
      }
    },
    tick(dt) {
      const step = Math.max(0, Number(dt) || 0);
      for (const r of rows) r.left -= step;
      rows = rows.filter((r) => r.left > 0);
    },
    get lines() { return rows.slice(); },
    clear() { rows = []; },
  };
}

const STYLE_ID = 'prof-hud-style';

/**
 * @param {{ doc?: Document, anchor?: (() => ({ x: number, y: number, focal?: number } | null)) | null }} [o]
 */
export function createProfHud({ doc = globalThis.document, anchor = null } = {}) {
  if (!doc?.body) return null;
  if (!doc.getElementById(STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = PROF_CSS;
    (doc.head ?? doc.body).append(st);
  }
  const mk = (cls) => { const n = doc.createElement('div'); n.className = cls; return n; };
  const prompt = mk('prof-prompt');
  const meter = mk('prof-meter');
  meter.hidden = true;
  const toasts = mk('prof-toasts');
  const chip = mk('prof-chip');
  const banner = mk('prof-banner');
  doc.body.append(prompt, meter, toasts, banner);
  const queue = createToastQueue();
  let panel = null;
  let seatX = null, seatY = null, focal = FOCAL_FALLBACK;
  const seat = () => {
    const a = anchor?.();
    if (!a) return;
    if (Number(a.focal) > 0) focal = a.focal;
    if (a.x === seatX && a.y === seatY) return;
    seatX = a.x; seatY = a.y;
    meter.style.setProperty?.('--rx', `${a.x.toFixed(1)}px`);
    meter.style.setProperty?.('--ry', `${a.y.toFixed(1)}px`);
  };
  let bannerLeft = 0;
  let lastPrompt = null, lastChip = null, drawnToasts = '';
  let _reduced = false, _reducedAt = -Infinity;
  const reduced = () => {
    const t = Date.now();
    if (t - _reducedAt > 1000) { _reducedAt = t; try { _reduced = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; } catch { _reduced = false; } }
    return _reduced;
  };

  function seatChip() {
    const top = doc.querySelector?.('.hud .hud-top');
    if (top && chip.parentNode !== top) top.append(chip);
    else if (!top && chip.parentNode !== doc.body) { doc.body.append(chip); chip.style.cssText = 'position:fixed;left:50%;top:52px;transform:translateX(-50%);z-index:12'; }
  }

  return {
    element: meter,
    setPrompt(p) {
      const text = p ? `${p.key ?? ''}|${p.verb ?? ''}|${p.rest ?? ''}|${p.alt ?? ''}` : '';
      if (text === lastPrompt) return;
      lastPrompt = text;
      prompt.replaceChildren();
      if (!p) return;
      const k = doc.createElement('kbd');
      k.textContent = `[${p.key}]`;
      prompt.append(k, doc.createTextNode(` ${p.verb}`));
      if (p.rest) { const d = doc.createElement('span'); d.className = 'dim'; d.textContent = ` - ${p.rest}`; prompt.append(d); }
      if (p.alt) { const d = doc.createElement('span'); d.className = 'dim prof-alt'; d.textContent = `   ${p.alt}`; prompt.append(d); }
    },
    setMeter(act, label = '', { byUse = false } = {}) {
      if (!act) { meter.hidden = true; meter.replaceChildren(); panel = null; return; }
      meter.hidden = false;
      seat();
      const st = act.state;
      const which = marksOf(act);
      if (!panel || panel.act !== act || panel.which !== which) { panel = { act, which, ui: buildActReticle(doc, meter, act) }; }
      panel.ui.update(act, { label, byUse, reduced: reduced(), focal });
      const flags = ['prof-meter', 'prof-reticle', `prof-kind-${which}`];
      if (st.bruised) flags.push('bruised');
      if (st.kind === 'mine' && st.last === 'glint' && act.swing > 0) flags.push('struck-glint');
      if (st.kind === 'chop' && st.last === 'clean' && act.swing > 0) flags.push('clean-cut');
      if (st.kind === 'fish' && st.phase === 'tug') flags.push('fish-tug');
      const c = flags.join(' ');
      if (meter.className !== c) meter.className = c;
    },
    toast(text, o) { queue.push(text, o); },
    banner(text) { banner.textContent = String(text ?? ''); bannerLeft = text ? PROF_BANNER_S : 0; },
    setChip(text) {
      const t = text ?? '';
      if (t === lastChip && chip.isConnected) return;
      seatChip();
      if (t === lastChip) return;
      lastChip = t;
      chip.textContent = t;
    },
    frame(dt) {
      queue.tick(dt);
      const lines = queue.lines;
      const key = lines.map((l) => l.id).join(',');
      if (key !== drawnToasts) {
        drawnToasts = key;
        toasts.replaceChildren(...lines.map((l) => { const n = mk('prof-toast'); n.textContent = l.text; return n; }));
      }
      const nodes = toasts.children;
      for (let i = 0; i < lines.length; i++) nodes[i]?.classList?.toggle('fade', lines[i].left < 0.4);
      if (bannerLeft > 0) { bannerLeft -= Math.max(0, Number(dt) || 0); if (bannerLeft <= 0) banner.textContent = ''; }
    },
    get toastLines() { return queue.lines.map((l) => l.text); },
    dispose() { prompt.remove(); meter.remove(); toasts.remove(); chip.remove(); banner.remove(); queue.clear(); panel = null; },
  };
}
