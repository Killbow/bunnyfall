// @ts-check
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { t } from './textManager.js';
import { buildDialogFace } from './dialogFace.js';

export const STAFF_MESSAGE_BOX_ID = 'staff-message-box';
let current = /** @type {any} */ (null);

export const staffMessageTitle = () => t('net.staffMsg.title', 'Message from staff');
export const staffMessageFrom = (/** @type {string} */ name) => t('net.staffMsg.from', 'From {name}', { name });
export const staffMessageOk = () => t('net.staffMsg.ok', 'OK');

/**
 * @param {{ from: string, text: string, onOk: () => void }} m
 * @param {Document|null} [doc]
 */
export function showStaffMessageBox({ from, text, onOk }, doc = (typeof document === 'undefined' ? null : document)) {
  if (!doc?.body) return null;
  current?.remove();
  injectEnhancedStyle(doc);
  injectEnhancedFonts(doc);
  let done = false;
  // The kit's question box (dialogFace), with no key and no focus: only the OK button dismisses it.
  const f = buildDialogFace(doc, {
    id: STAFF_MESSAGE_BOX_ID, shellClass: 'dlg-shell staffmsg', title: staffMessageTitle(),
    rows: [{ text: staffMessageFrom(from) }, { text, center: false }],
    buttons: [{ label: staffMessageOk(), primary: true, onPress: () => { if (done) return; done = true; f.shell.remove(); onOk(); } }],
  });
  const root = f.shell;
  current = root;
  return root;
}
