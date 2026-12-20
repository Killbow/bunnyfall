import { injectEnhancedStyle } from './enhancedStyle.js';
import { inClassicScope } from './enhancedScope.js';
import { armDrawWatchdog, disarmDraw } from './drawWatchdog.js';
import { windowCovered } from './windowStack.js';
import { buildDialogFace } from './dialogFace.js';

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

// The way out of a classic box: Reject, Cancel and No.
const WAY_OUT = new Set([1, 2, 4]);

function build(doc, box) {
  injectEnhancedStyle(doc);
  const { shell } = buildDialogFace(doc, {
    rows: (box.rows ?? []).map((r) => ({ text: r.text, cells: r.cells, center: !!r.center, highlight: !!r.highlight })),
    buttons: box.buttons.map((b) => ({
      label: BUTTON_LABELS[b.button], key: BUTTON_KEYS[b.button] ?? null, primary: PRIMARY_BUTTONS.has(b.button),
      way: WAY_OUT.has(b.button) ? 'out' : null,
      onPress: () => { if (!active || active.spent) return; active.spent = true; press(b.button); closeEnhancedDialog(); },
    })),
  });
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
      const { shell } = buildDialogFace(doc, {
        shellClass: CHOICE_CLASS,
        rows: (lines ?? []).map((l) => ({ text: l, center: false })),
        buttons: shown.map((o) => {
          const { key, label } = choiceLabel(o.label);
          return {
            label, key, primary: o.code === 'KeyY', way: o.code === 'KeyN' || o.code === 'Escape' ? 'out' : null,
            onPress: () => { if (windowCovered(owner)) return; closeEnhancedChoice(); owner.input(o.code); },
          };
        }),
      });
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
