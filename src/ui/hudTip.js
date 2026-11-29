const TIP_CLASS = 'inv-tip hud-tip';
let tipEl = null;
let tipFor = null;

export function buildHudTip(doc, tip) {
  const box = doc.createElement('div');
  box.className = TIP_CLASS;
  box.setAttribute('role', 'tooltip');
  const card = doc.createElement('div');
  card.className = 'card';
  const h = doc.createElement('h3');
  h.textContent = String(tip?.title ?? '');
  card.append(h);
  if (tip?.meta) {
    const m = doc.createElement('p');
    m.className = 'meta';
    m.textContent = String(tip.meta);
    card.append(m);
  }
  for (const line of tip?.lines ?? []) {
    if (!line) continue;
    const p = doc.createElement('p');
    p.className = 'hud-tip-line';
    p.textContent = String(line);
    card.append(p);
  }
  if (tip?.foot) {
    const f = doc.createElement('p');
    f.className = 'hud-tip-foot';
    f.textContent = String(tip.foot);
    card.append(f);
  }
  box.append(card);
  return box;
}

export function hudTipPlace(rect, size, view) {
  const pad = 8, gap = 8;
  let left = rect.left + rect.width / 2 - size.width / 2;
  left = Math.max(pad, Math.min(left, view.width - size.width - pad));
  let top = rect.top - size.height - gap;
  if (top < pad) top = rect.bottom + gap;
  top = Math.max(pad, Math.min(top, view.height - size.height - pad));
  return { left: Math.round(left), top: Math.round(top) };
}

export function showHudTip(anchor, tip, key = null, doc = globalThis.document) {
  if (!doc?.body || !anchor || !tip) return null;
  if (tipEl && key != null && tipFor === key && tipEl.isConnected) return tipEl;
  hideHudTip();
  tipEl = buildHudTip(doc, tip);
  tipFor = key;
  tipEl.style.position = 'fixed';
  tipEl.style.left = '0px';
  tipEl.style.top = '0px';
  doc.body.append(tipEl);
  const r = anchor.getBoundingClientRect?.();
  const s = tipEl.getBoundingClientRect?.();
  if (r && s) {
    const at = hudTipPlace(r, s, { width: globalThis.innerWidth || s.width, height: globalThis.innerHeight || s.height });
    tipEl.style.left = `${at.left}px`;
    tipEl.style.top = `${at.top}px`;
  }
  return tipEl;
}

export function hideHudTip() {
  tipEl?.remove();
  tipEl = null;
  tipFor = null;
}

export const hudTipShowing = () => (tipEl ? tipFor ?? true : null);

/**
 * @param {HTMLElement} host
 * @param {(target: any) => ({ node: any, tip: any, key?: any } | null)} pick
 */
export function bindHudTips(host, pick) {
  const over = (e) => {
    const hit = pick(e.target);
    if (!hit) { hideHudTip(); return; }
    showHudTip(hit.node, hit.tip, hit.key ?? hit.node);
  };
  const out = (e) => { if (!host.contains(e.relatedTarget)) hideHudTip(); };
  host.addEventListener?.('mouseover', over);
  host.addEventListener?.('mouseout', out);
  return () => { host.removeEventListener?.('mouseover', over); host.removeEventListener?.('mouseout', out); hideHudTip(); };
}
