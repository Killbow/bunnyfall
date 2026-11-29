// @ts-check
export const GUESTBOOK_TEXT_MAX = 160;
export const GUESTBOOK_NAME_MAX = 40;
export const GUESTBOOK_KEEP = 50;
export const GUESTBOOK_SIGN_GAP_S = 6 * 3600;
export const GUESTBOOK_READ_MAX = 20;

export function guestbookText(/** @type {unknown} */ v) {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s && s.length <= GUESTBOOK_TEXT_MAX ? s : null;
}
export function guestbookName(/** @type {unknown} */ v) {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s && s.length <= GUESTBOOK_NAME_MAX ? s : null;
}
