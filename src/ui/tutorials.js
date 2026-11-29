// @ts-check
import { getPref, setPref } from './uiPrefs.js';
import { TUTORIALS, TUTORIAL_GROUPS, TUTORIAL_TOUR } from './tutorialCatalogue.js';

export { TUTORIALS, TUTORIAL_GROUPS, TUTORIAL_TOUR };

export const TUTORIAL_POPUPS_PREF = 'tutorialPopups';
export const TUTORIALS_SEEN_PREF = 'tutorialsSeen';

export const TUTORIAL_WRAP = 54;

const BY_ID = new Map(TUTORIALS.map((t) => [t.id, t]));

export const tutorialById = (id) => BY_ID.get(id) ?? null;

export const tutorialsIn = (groupId) => TUTORIALS.filter((t) => t.group === groupId);

export const tutorialPopupsOn = () => getPref(TUTORIAL_POPUPS_PREF) !== false;

export const setTutorialPopups = (on) => setPref(TUTORIAL_POPUPS_PREF, !!on);

let _seenRaw;
let _seenSet = new Set();
function seenNow() {
  const raw = getPref(TUTORIALS_SEEN_PREF);
  // Rebuilt only when the stored array changes, because seams ask every frame.
  if (raw !== _seenRaw) { _seenRaw = raw; _seenSet = new Set(Array.isArray(raw) ? raw.filter((id) => BY_ID.has(id)) : []); }
  return _seenSet;
}
// Returns a copy, so a caller cannot change the cached set.
export const seenTutorials = () => new Set(seenNow());

export const isTutorialSeen = (id) => seenNow().has(id);

export function markTutorialsSeen(ids) {
  const seen = seenTutorials();
  const before = seen.size;
  for (const id of ids ?? []) if (BY_ID.has(id)) seen.add(id);
  if (seen.size === before) return false;
  setPref(TUTORIALS_SEEN_PREF, TUTORIALS.map((t) => t.id).filter((id) => seen.has(id)));
  return true;
}
export const markTutorialSeen = (id) => markTutorialsSeen([id]);

export const forgetTutorialsSeen = () => setPref(TUTORIALS_SEEN_PREF, null);

export const tutorialDue = (id) => BY_ID.has(id) && tutorialPopupsOn() && !isTutorialSeen(id);

let handler = null;
const early = [];
const EARLY_MAX = 16;

export function setTutorialHandler(fn) {
  handler = typeof fn === 'function' ? fn : null;
  if (handler) for (const id of early.splice(0)) handler(id);
  return () => { if (handler === fn) handler = null; };
}

export function noteFirstUse(id, { after = 0 } = {}) {
  if (!tutorialDue(id)) return false;
  if (handler) return !!handler(id, { after });
  if (early.length < EARLY_MAX && !early.includes(id)) early.push(id);
  return false;
}

export function _resetTutorialTriggerForTests() { handler = null; early.length = 0; }

export function fillKeys(text, keyName = null) {
  return String(text ?? '').replace(/\{([A-Za-z0-9]+)\}/g, (_m, action) => {
    const k = keyName ? keyName(action) : null;
    if (!k) return '[unbound]';
    return k === '[' || k === ']' ? `"${k}"` : `[${k}]`;
  });
}

export function wrapTutorialText(text, width = TUTORIAL_WRAP) {
  const out = [];
  let line = '';
  for (const word of String(text ?? '').split(/\s+/).filter(Boolean)) {
    if (!line) line = word;
    else if (line.length + 1 + word.length <= width) line += ` ${word}`;
    else { out.push(line); line = word; }
  }
  if (line) out.push(line);
  const n = out.length;
  if (n > 1 && !out[n - 1].includes(' ') && out[n - 2].includes(' ')) {
    const cut = out[n - 2].lastIndexOf(' ');
    const moved = `${out[n - 2].slice(cut + 1)} ${out[n - 1]}`;
    if (moved.length <= width) { out[n - 2] = out[n - 2].slice(0, cut); out[n - 1] = moved; }
  }
  return out;
}

export function tutorialText(t, keyName = null) {
  return {
    title: t.title,
    body: t.body.map((p) => fillKeys(p, keyName)),
    points: (t.points ?? []).map((p) => fillKeys(p, keyName)),
  };
}

export function tutorialRows(t, { keyName = null, page = 0, pages = 0, width = TUTORIAL_WRAP } = {}) {
  const { title, body, points } = tutorialText(t, keyName);
  const rows = [];
  rows.push({ text: pages > 1 ? `${title}  (${page} of ${pages})` : title, center: true, cls: 'tut-title' });
  rows.push('');
  body.forEach((p, i) => {
    if (i) rows.push('');
    rows.push(...wrapTutorialText(p, width));
  });
  if (points.length) {
    rows.push('');
    for (const p of points) {
      const lines = wrapTutorialText(p, width - 2);
      lines.forEach((l, i) => rows.push(`${i ? '  ' : '- '}${l}`));
    }
  }
  return rows;
}
