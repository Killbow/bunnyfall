import { injectEnhancedStyle } from './enhancedStyle.js';
import { inClassicScope } from './enhancedScope.js';
import { armDrawWatchdog, disarmDraw } from './drawWatchdog.js';
import { windowCovered } from './windowStack.js';

export const BUTTON_LABELS = Object.freeze({
  0: 'Accept', 1: 'Reject', 2: 'Cancel', 3: 'Yes', 4: 'No', 5: 'OK',
  6: 'Male', 7: 'Female', 8: 'Add', 9: 'Delete', 10: 'Edit', 11: 'Counter',
  12: '12 Months', 13: '36 Months', 14: 'Copy', 15: 'Guilty', 16: 'Not Guilty',
  17: 'Debate', 18: 'Lie', 19: 'Anchor', 20: 'Teleport', 21: '5 Days',
});
export const BUTTON_KEYS = Object.freeze({ 3: 'Y', 4: 'N' });
export const PRIMARY_BUTTONS = new Set([0, 3, 5]);
export const DIALOG_WATCHDOG_MS = 150;

let active = null;

export function dialogFits(box, opts = {}) {
  if (!box?.buttons?.length || opts.image || box.image) return false;
  return box.buttons.every((b) => BUTTON_LABELS[b.button] != null);
}

export const dialogSig = (box) => JSON.stringify([
  (box.rows ?? []).map((r) => (r.cells ? r.cells.map((c) => c.text).join('\t') : r.text)),
  box.buttons.map((b) => b.button),
]);

const el = (doc, tag, cls, text) => {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

function build(doc, box) {
  injectEnhancedStyle(doc);
  const shell = el(doc, 'div', 'dlg-shell');
  const win = el(doc, 'section', 'dlg-win px-win');
  win.setAttribute('role', 'alertdialog');
  win.setAttribute('aria-modal', 'true');
  const body = el(doc, 'div', 'dlg-body');
  for (const r of box.rows ?? []) {
    const row = el(doc, 'p', `dlg-row${r.center ? ' center' : ''}${r.highlight ? ' hl' : ''}`);
    if (r.cells) for (const c of r.cells) row.append(el(doc, 'span', 'dlg-cell', c.text));
    else row.textContent = r.text || '\u00a0';
    body.append(row);
  }
  const acts = el(doc, 'footer', 'dlg-acts');
  for (const b of box.buttons) {
    const btn = el(doc, 'button', `dlg-btn${PRIMARY_BUTTONS.has(b.button) ? ' primary' : ''}`);
    btn.type = 'button';
    btn.tabIndex = -1;
    const key = BUTTON_KEYS[b.button];
    if (key) btn.append(el(doc, 'span', 'dlg-key', key));
    btn.append(el(doc, 'span', 'dlg-label', BUTTON_LABELS[b.button]));
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (!active || active.spent) return; active.spent = true; press(b.button); closeEnhancedDialog(); });
    acts.append(btn);
  }
  win.append(body, acts);
  shell.append(win);
  shell.addEventListener('pointerdown', (e) => { if (e.target === shell) e.stopPropagation(); });
  doc.body.append(shell);
  return shell;
}

export function replayClick(canvas, m, vx, vy) {
  if (!canvas?.getBoundingClientRect || !m) return false;
  const r = canvas.getBoundingClientRect();
  const kx = r.width / (canvas.width || r.width), ky = r.height / (canvas.height || r.height);
  const clientX = r.left + (m.ox + vx * m.s) * kx;
  const clientY = r.top + (m.oy + vy * m.s) * ky;
  const init = { clientX, clientY, button: 0, buttons: 1, bubbles: true, cancelable: true, pointerType: 'mouse', isPrimary: true, pointerId: 1 };
  const P = globalThis.PointerEvent ?? globalThis.MouseEvent;
  canvas.dispatchEvent(new P('pointerdown', init));
  (canvas.ownerDocument?.defaultView ?? globalThis).dispatchEvent(new P('pointerup', { ...init, buttons: 0 }));
  return true;
}

export function press(record, a = active) {
  if (!a) return false;
  const b = a.box.buttons.find((x) => x.button === record);
  if (!b) return false;
  const [bx, by, bw, bh] = b.rect;
  return replayClick(a.canvas, a.m, bx + bw / 2, by + bh / 2);
}

export function closeEnhancedDialog() {
  if (!active) return;
  disarmDraw(active.watchdog);
  try { active.shell.remove(); } catch { }
  active = null;
}

export function drawEnhancedDialog(renderer, m, box, opts = {}, doc = globalThis.document) {
  if (!doc?.body || inClassicScope() || !dialogFits(box, opts)) return false;
  const sig = dialogSig(box);
  if (active && active.sig !== sig) closeEnhancedDialog();
  if (!active) {
    let shell = null;
    try { shell = build(doc, box); } catch { return false; }
    active = { sig, shell };
  }
  active.box = box;
  active.m = m;
  active.canvas = renderer?.canvas ?? active.canvas ?? null;
  disarmDraw(active.watchdog);
  active.watchdog = armDrawWatchdog(DIALOG_WATCHDOG_MS, closeEnhancedDialog);
  return true;
}

export const enhancedDialogOpen = () => !!active || !!choice;

export function choiceLabel(text) {
  const m = /^\s*([A-Za-z0-9]{1,5})(?:\s+-|:)\s+(.+)$/.exec(String(text ?? ''));
  const word = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  return m ? { key: m[1], label: word(m[2]) } : { key: null, label: word(String(text ?? '')) };
}

let choice = null;

export const COVERED_CLASS = 'dlg-covered';
const CHOICE_CLASS = 'dlg-shell dlg-choice';

export function closeEnhancedChoice(owner) {
  if (!choice || (owner && choice.owner !== owner)) return;
  disarmDraw(choice.watchdog);
  try { choice.shell.remove(); } catch { }
  choice = null;
}

export function drawEnhancedChoice(owner, lines, options, doc = globalThis.document) {
  if (!doc?.body || inClassicScope() || !options?.length) return false;
  const shown = options.filter((o) => o.label);
  if (!shown.length) return false;
  const sig = JSON.stringify([lines, shown.map((o) => [o.code, o.label])]);
  if (choice && (choice.owner !== owner || choice.sig !== sig)) closeEnhancedChoice();
  if (!choice) {
    try {
      injectEnhancedStyle(doc);
      const shell = el(doc, 'div', CHOICE_CLASS);
      const win = el(doc, 'section', 'dlg-win px-win');
      win.setAttribute('role', 'alertdialog');
      win.setAttribute('aria-modal', 'true');
      const body = el(doc, 'div', 'dlg-body');
      for (const l of lines ?? []) body.append(el(doc, 'p', 'dlg-row', l || '\u00a0'));
      const acts = el(doc, 'footer', 'dlg-acts');
      for (const o of shown) {
        const { key, label } = choiceLabel(o.label);
        const btn = el(doc, 'button', `dlg-btn${o.code === 'KeyY' ? ' primary' : ''}`);
        btn.type = 'button';
        btn.tabIndex = -1;
        if (key) btn.append(el(doc, 'span', 'dlg-key', key));
        btn.append(el(doc, 'span', 'dlg-label', label));
        btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
        btn.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          if (windowCovered(owner)) return;
          closeEnhancedChoice();
          owner.input(o.code);
        });
        acts.append(btn);
      }
      win.append(body, acts);
      shell.append(win);
      shell.addEventListener('pointerdown', (e) => { if (e.target === shell) e.stopPropagation(); });
      doc.body.append(shell);
      choice = { owner, sig, shell, watchdog: null, covered: false };
    } catch { return false; }
  }
  const covered = windowCovered(owner);
  if (choice.covered !== covered) {
    choice.covered = covered;
    choice.shell.className = covered ? `${CHOICE_CLASS} ${COVERED_CLASS}` : CHOICE_CLASS;
  }
  disarmDraw(choice.watchdog);
  choice.watchdog = armDrawWatchdog(DIALOG_WATCHDOG_MS, () => closeEnhancedChoice());
  return true;
}
