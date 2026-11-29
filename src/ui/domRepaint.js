/** @param {any} n */
function indexOf(n) {
  let i = 0;
  for (let s = n.previousElementSibling; s; s = s.previousElementSibling) i++;
  return i;
}

function pathOf(host, el) {
  const parts = [];
  const at = [];
  let n = el;
  while (n && n !== host) {
    const parent = n.parentNode;
    if (!parent) break;
    const key = n.getAttribute?.('data-scroll-key');
    const i = indexOf(n);
    parts.push(`${n.tagName}.${n.className || ''}${key != null ? `#${key}` : ''}:${i}`);
    at.push(i);
    n = parent;
  }
  return { path: parts.reverse().join('>'), at: at.reverse() };
}

function findPath(host, { path, at }) {
  let n = host;
  for (const i of at) {
    n = n.children?.[i];
    if (!n) return null;
  }
  return pathOf(host, n).path === path ? n : null;
}

export function repaintKeepingScroll(host, rebuild, { focus = false } = {}) {
  const kept = focus ? focusOf(host) : null;
  const saved = [];
  if (host) {
    for (const el of host.querySelectorAll('*')) {
      if (el.scrollTop > 0 || el.scrollLeft > 0) {
        saved.push([el, pathOf(host, el), el.scrollTop, el.scrollLeft]);
      }
    }
  }
  rebuild();
  if (kept && (host.ownerDocument ?? globalThis.document)?.activeElement !== kept.el) giveFocus(host, kept);
  if (!saved.length || !host) return;
  for (const [was, path, top, left] of saved) {
    if (was.isConnected && host.contains(was) && was.scrollTop === top && was.scrollLeft === left) continue;
    const el = findPath(host, path);
    if (!el) continue;
    if (top) el.scrollTop = top;
    if (left) el.scrollLeft = left;
  }
}

/** @param {any} host */
function focusOf(host) {
  const a = host?.ownerDocument?.activeElement ?? globalThis.document?.activeElement;
  if (!host || !a || a === host || !host.contains?.(a)) return null;
  let at = null;
  try { if (typeof a.selectionStart === 'number') at = [a.selectionStart, a.selectionEnd]; } catch { }
  return { el: a, key: a.getAttribute?.('data-focus') ?? null, place: placeOf(host, a), tag: a.tagName, words: a.tagName === 'BUTTON' ? a.textContent : null, at };
}
function placeOf(host, el) {
  const parts = [];
  for (let n = el; n && n !== host && n.parentNode; n = n.parentNode) parts.push(`${n.tagName}:${indexOf(n)}`);
  return parts.reverse().join('>');
}
/** @param {any} host @param {string} place @param {string} tag */
function atPlace(host, place, tag) {
  let n = host;
  for (const step of place.split('>')) {
    const at = step.lastIndexOf(':');
    n = n.children?.[Number(step.slice(at + 1))];
    if (!n || n.tagName !== step.slice(0, at)) return null;
  }
  return n !== host && n.tagName === tag ? n : null;
}
/** @param {any} host @param {any} k */
function giveFocus(host, k) {
  let n = k.key ? (globalThis.CSS?.escape ? host.querySelector(`[data-focus="${globalThis.CSS.escape(k.key)}"]`) : [...host.querySelectorAll('*')].find((x) => x.getAttribute?.('data-focus') === k.key) ?? null) : null;
  if (!n) {
    n = atPlace(host, k.place, k.tag);
    if (k.words != null && (!n || n.textContent !== k.words)) n = [...host.querySelectorAll(k.tag)].find((x) => x.textContent === k.words) ?? null;
  }
  if (!n || n.disabled) return;
  try { n.focus({ preventScroll: true }); } catch { n.focus?.(); }
  if (k.at) { try { n.setSelectionRange(k.at[0], k.at[1]); } catch { } }
}
