// BUNNYFALL: the one face of a question box (UX-04). The classic decision boxes, the keyed choice menus and the Yes/No
// box keep their own models and lifecycles but are drawn with the kit's dialog markup, the same as confirmDialog: a
// kit window (title, body, foot), kit buttons, a key hint on a button that has a letter, the way out first and the
// one affirmative answer as the primary. The shell stays theirs (dlg-shell), since the game, not the layer stack,
// owns their keys.
import { uiWindow, uiButton, mountKit } from './kit/kit.js';

/**
 * @param {Document} doc
 * @param {{ rows: Array<{ text?: string, cells?: Array<{text: string}>, center?: boolean, highlight?: boolean }>,
 *   buttons: Array<{ label: string, key?: string|null, primary?: boolean, way?: string|null, onPress: () => void, className?: string }>,
 *   title?: string, shellClass?: string, id?: string|null, role?: string }} o
 * @returns {{ shell: HTMLElement, win: HTMLElement, body: HTMLElement, buttons: HTMLButtonElement[] }}
 */
export function buildDialogFace(doc, { rows, buttons, title = '', shellClass = 'dlg-shell', id = null, role = 'alertdialog' }) {
  mountKit(doc);
  const shell = doc.createElement('div');
  shell.className = shellClass;
  if (id) shell.id = id;
  const lines = (rows ?? []).map((r) => {
    const p = doc.createElement('p');
    p.className = `ui-text dlg-row${r.center === false ? '' : ' center'}${r.highlight ? ' hl' : ''}`;
    if (r.cells) for (const c of r.cells) { const s = doc.createElement('span'); s.className = 'dlg-cell'; s.textContent = c.text; p.append(s); }
    else p.textContent = r.text || '\u00a0';
    return p;
  });
  // The way out stands first and the affirmative last, as in confirmDialog.
  const ordered = [...buttons].sort((a, b) => (a.way === 'out' ? -1 : 0) - (b.way === 'out' ? -1 : 0));
  const made = ordered.map((b) => {
    const btn = uiButton({ doc, label: b.label, hint: b.key || null, kind: b.primary ? 'primary' : null, className: `dlg-btn${b.className ? ` ${b.className}` : ''}` });
    btn.tabIndex = -1;
    // The label keeps the older class too (probes and theme dress read it); the key chip stays the kit's own.
    btn.querySelector('.ui-btn-label')?.classList.add('dlg-label');
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); b.onPress(); });
    return btn;
  });
  const w = uiWindow({ doc, title, body: lines, foot: made, size: 'sm', className: 'dlg-win' });
  // An untitled box has no header at all: a hidden one still left the themes' header rule and padding behind.
  if (!title) w.head.remove();
  // The older class names stay beside the kit's, so each theme's dress for the decision box still finds its pieces.
  w.body.classList.add('dlg-body');
  w.foot?.classList.add('dlg-acts');
  w.node.setAttribute('role', role);
  w.node.setAttribute('aria-modal', 'true');
  shell.append(w.node);
  shell.addEventListener('pointerdown', (e) => { if (e.target === shell) e.stopPropagation(); });
  doc.body.append(shell);
  return { shell, win: w.node, body: w.body, buttons: made };
}
