import { saveKeyBinds, resetDefaults, ACTION_GROUPS, actionLabel } from './inputActions.js';
import { peerMenuBindCard, discardPeerMenuCapture } from './peerMenuBindCard.js';
import { modSetting } from '../mods/modSettings.js';
import { bindings, mouseCode, swingMode } from './input.js';
import {
  createUnsavedKeybinds, currentDict, setUnsavedBinding, checkDuplicates,
  applyUnsavedKeybinds, buttonText,
  createKeyCapture, captureDown, captureUp, captureWaitingOn, captureWaitText, swingHint, floatHint, sharedFloatNote, fixedKeyRows,
  bindingHolders, replaceKeybindPromptRows, stageReplace, stagedDefaults, stagedMmo,
  canShareKey, stageShare, keySharers, SHARE_KEY_LABEL, unsavedEdits,
} from './controlsConfig.js';
import { localizedText, t } from './textManager.js';
import { gameSettingsText } from './textDatabases.js';

const el = (t, cls, txt) => {
  const n = document.createElement(t);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
};

export function shownGroups(isOn = modIsOn) {
  return ACTION_GROUPS.filter((grp) => !grp.mod || isOn(grp.mod));
}
function modIsOn(vendor) {
  try { return !!modSetting(vendor, 'Enabled'); } catch { return false; }
}

export const MULTIPLE_ASSIGNMENTS = 'You have multiple assignments...';
export const SHARED_KEY_PREFIX = 'Also:';
export const DEFAULTS_PROMPT = 'Are you sure you want to set default controls?';
export const CONFIRM_LABEL = 'Confirm';
export const UNSAVED_ROW = 'Not saved yet. Press Confirm.';
export const unsavedCount = (n) => `${n} change${n === 1 ? '' : 's'} not saved yet. Press ${CONFIRM_LABEL} to keep ${n === 1 ? 'it' : 'them'}.`;

let unsaved = null;
let dupes = { internal: new Set(), cross: new Set(), ok: true };
let armed = null;
let armedHandler = null;
let armedMouse = null;
let armedUp = null;
let keyCapture = createKeyCapture();
let prompt = null;
const MMO_PROMPT = 'Switch to the MMO layout? I opens the inventory, P the spellbook and C the character sheet. Status moves to F7, Quick loot all to Backspace and Crouch to Left Ctrl. Everything else is Daggerfall\'s default. Nothing is saved until you confirm.';
let pendingDefaults = false;
let notice = null;
let edited = new Set();
let repaint = () => {};
let focusAfterPrompt = null;
const PROMPT_FOCUS = Symbol('promptFocus');

const refresh = () => { dupes = checkDuplicates(unsaved); };

function afterPaint(fn) {
  if (typeof globalThis.requestAnimationFrame === 'function') globalThis.requestAnimationFrame(fn);
  else fn();
}

function openConflictTooltip(tip) {
  afterPaint(() => {
    if (tip.isConnected === false) return;
    if (typeof tip.showModal === 'function' && !tip.open) tip.showModal();
    tip[PROMPT_FOCUS]?.focus?.({ preventScroll: true });
  });
}

function stage() {
  if (!unsaved) {
    unsaved = createUnsavedKeybinds(bindings());
    refresh();
  }
  return unsaved;
}

export const controlsStaging = () => unsaved;
export const controlsDuplicates = () => dupes;

export const captureArmed = () => armed;

export const controlsPromptOpen = () => prompt != null;
export function dismissControlsPrompt() { if (prompt) answerPrompt(false); }

function disarm() {
  if (armedHandler && typeof document !== 'undefined') {
    document.removeEventListener('keydown', armedHandler, { capture: true });
    document.removeEventListener('mousedown', armedMouse, { capture: true });
    document.removeEventListener('keyup', armedUp, { capture: true });
  }
  armedHandler = null;
  armedMouse = null;
  armedUp = null;
  keyCapture = createKeyCapture();
  armed = null;
}

function bindCaptured(code, e) {
  e.preventDefault?.();
  e.stopPropagation?.();
  const next = captureDown(keyCapture, code, e);
  if (next == null) { repaint(); return; }
  bindNow(next);
}

function bindNow(next) {
  const action = armed;
  disarm();
  if (!action) return;
  notice = null;
  const holders = bindingHolders(stage(), action, next);
  if (holders.length) { prompt = { kind: 'replace', action, code: next, holders, usingPrimary: stage().usingPrimary }; repaint(); return; }
  setUnsavedBinding(stage(), action, next);
  refresh();
  repaint();
}

function onCaptureKey(e) { bindCaptured(e.code, e); }

function onCaptureKeyUp(e) {
  const mod = captureUp(keyCapture, e.code);
  if (mod == null) return;
  // The release still reaches the game so its held-key set lets go of the modifier.
  e.preventDefault?.();
  bindNow(mod);
}

function onCaptureMouse(e) {
  const code = mouseCode(e.button);
  if (code == null) return;
  bindCaptured(code, e);
}

function arm(action) {
  disarm();
  armed = action;
  notice = null;
  if (typeof document !== 'undefined') {
    armedHandler = onCaptureKey;
    armedMouse = onCaptureMouse;
    armedUp = onCaptureKeyUp;
    document.addEventListener('keydown', armedHandler, { capture: true });
    document.addEventListener('mousedown', armedMouse, { capture: true });
    document.addEventListener('keyup', armedUp, { capture: true });
  }
  repaint();
}

const act = (fn) => (...a) => { if (armed || prompt) return undefined; return fn(...a); };

export function discardControlsStaging() {
  disarm();
  discardPeerMenuCapture();
  unsaved = null;
  dupes = { internal: new Set(), cross: new Set(), ok: true };
  prompt = null;
  pendingDefaults = false;
  notice = null;
  repaint = () => {};
  focusAfterPrompt = null;
}

function clearBinding(action) {
  if (currentDict(stage()).get(action) == null) return;
  notice = null;
  setUnsavedBinding(unsaved, action, null);
  refresh();
  repaint();
}

function answerPrompt(yes) {
  const p = prompt;
  prompt = null;
  if (p?.kind === 'replace') focusAfterPrompt = p.action;
  if (yes === 'share' && p?.kind === 'replace' && canShareKey(unsaved, p.action, p.code, p.holders)) {
    stageShare(unsaved, p.action, p.code);
    refresh();
  } else if (yes === true && p?.kind === 'replace') {
    stageReplace(unsaved, p.action, p.code, p.holders);
    refresh();
  } else if (yes === true && p?.kind === 'defaults') {
    const using = unsaved.usingPrimary;
    unsaved = p.mmo ? stagedMmo(bindings()) : stagedDefaults(bindings());
    unsaved.usingPrimary = using;
    pendingDefaults = true;
    refresh();
  }
  repaint();
}

function applyAndSave() {
  if (!dupes.ok) { notice = MULTIPLE_ASSIGNMENTS; repaint(); return false; }
  if (pendingDefaults) { resetDefaults(bindings()); pendingDefaults = false; }
  applyUnsavedKeybinds(bindings(), unsaved);
  saveKeyBinds(bindings());
  unsaved = createUnsavedKeybinds(bindings());
  refresh();
  notice = t('controls.page.saved', 'Controls saved.');
  repaint();
  return true;
}

function switchDict() {
  if (dupes.internal.size) { notice = MULTIPLE_ASSIGNMENTS; repaint(); return; }
  unsaved.usingPrimary = !unsaved.usingPrimary;
  notice = null;
  refresh();
  repaint();
}

export function promptMarks(p, usingPrimary) {
  if (p?.kind !== 'replace') return { want: null, holders: new Set() };
  return { want: p.action, holders: new Set(p.holders.filter((h) => h.primary === usingPrimary).map((h) => h.action)) };
}

function keyRow(action, label) {
  const dict = currentDict(unsaved);
  const code = dict.get(action);
  const marks = promptMarks(prompt, unsaved.usingPrimary);
  const mark = marks.want === action ? ' ctl-want' : marks.holders.has(action) ? ' ctl-holder' : '';
  const row = el('div', `row ctl-row${mark}${edited.has(action) ? ' ctl-unsaved' : ''}`);
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', label));
  if (edited.has(action)) main.append(el('div', 'row-sub ctl-unsaved-note', UNSAVED_ROW));
  if (action === 'SwingWeapon' && unsaved.usingPrimary) main.append(el('div', 'row-sub', swingHint(code ?? null, swingMode(), dict.get('ReadyWeapon') ?? null)));
  const rise = unsaved.usingPrimary ? floatHint(action, dict) : null;
  if (rise) main.append(el('div', 'row-sub', rise));
  const also = keySharers(unsaved, action, code);
  if (also.length) main.append(el('div', 'row-sub ctl-alsos', `${SHARED_KEY_PREFIX} ${also.map((a) => actionLabel(a)).join(', ')}`));
  row.append(main);

  const ctl = el('div', 'ctl');
  const dupe = dupes.internal.has(code) ? ' ctl-dupe'
    : dupes.cross.has(code) ? ' ctl-cross' : dupes.shared?.has(code) ? ' ctl-shared' : '';
  const armedHere = armed === action;
  const key = el('button', `act rowact ctl-key${dupe}${armedHere ? ' ctl-arm' : ''}`,
    armedHere ? (captureWaitingOn(keyCapture) ? captureWaitText(keyCapture) : t('controls.page.pressKey', 'PRESS A KEY OR BUTTON')) : buttonText(code, true));
  key.setAttribute('type', 'button');
  key.dataset.action = action;
  key.onclick = act(() => arm(action));
  key.oncontextmenu = (e) => {
    e?.preventDefault?.();
    act(() => clearBinding(action))();
    return false;
  };
  ctl.append(key);
  if (!prompt && focusAfterPrompt === action) {
    focusAfterPrompt = null;
    afterPaint(() => key.focus?.({ preventScroll: true }));
  }

  const clear = el('button', 'act ctl-clear', '✕');
  clear.setAttribute('type', 'button');
  clear.title = t('controls.page.clearBinding', 'Clear this binding');
  clear.onclick = act(() => clearBinding(action));
  ctl.append(clear);

  if (prompt?.kind === 'replace' && prompt.action === action) {
    const tip = promptCard(true);
    key.className += ' ctl-tip-anchor';
    key.setAttribute('aria-expanded', 'true');
    key.setAttribute('aria-controls', 'ctl-key-in-use');
    ctl.append(tip);
    openConflictTooltip(tip);
  }

  row.append(ctl);
  return row;
}

function promptCard(asTooltip = false) {
  const c = el(asTooltip ? 'dialog' : 'div', `ctl-prompt${asTooltip ? ' ctl-tooltip' : ''}`);
  if (asTooltip) {
    c.id = 'ctl-key-in-use';
    c.setAttribute('role', 'dialog');
    c.setAttribute('aria-modal', 'true');
    c.setAttribute('aria-labelledby', 'ctl-key-in-use-title');
    c.oncancel = (e) => { e.preventDefault?.(); answerPrompt(false); };
  }
  const title = el('h3', null, prompt.kind === 'defaults' ? (prompt.mmo ? t('controls.page.mmoControls', 'MMO controls') : t('controls.page.defaultControls', 'Default controls')) : t('controls.page.keyInUse', 'Key in use'));
  if (asTooltip) title.id = 'ctl-key-in-use-title';
  c.append(title);
  const rows = prompt.kind === 'defaults' && prompt.mmo ? [MMO_PROMPT]
    : prompt.kind === 'defaults' ? [localizedText('confirmDefaultControls', DEFAULTS_PROMPT)]
    : replaceKeybindPromptRows(prompt.action, prompt.code, prompt.holders, prompt.usingPrimary);
  const note = prompt.kind === 'replace' ? sharedFloatNote(prompt.action, prompt.holders, prompt.usingPrimary) : null;
  for (const line of note ? [...rows, note] : rows) c.append(el('p', 'meta', line));
  const acts = el('div', 'acts');
  const yes = el('button', 'act primary', t('controls.page.yes', 'Yes'));
  yes.onclick = () => answerPrompt(true);
  if (asTooltip) {
    yes.setAttribute('autofocus', '');
    c[PROMPT_FOCUS] = yes;
  }
  const no = el('button', 'act', t('controls.page.no', 'No'));
  no.onclick = () => answerPrompt(false);
  acts.append(yes, no);
  if (prompt.kind === 'replace' && canShareKey(unsaved, prompt.action, prompt.code, prompt.holders)) {
    const both = el('button', 'act ctl-share', SHARE_KEY_LABEL);
    both.onclick = () => answerPrompt('share');
    acts.append(both);
  }
  c.append(acts);
  return c;
}

function fixedKeysCard() {
  const c = el('div', 'card ctl-group ctl-fixed');
  c.append(el('h3', null, FIXED_KEYS_HEAD));
  c.append(el('p', 'meta', FIXED_KEYS_NOTE));
  for (const r of fixedKeyRows(unsaved.primary.get('Transport') ?? unsaved.secondary.get('Transport') ?? null)) {
    const row = el('div', 'row ctl-fixedrow');
    const main = el('div', 'row-main');
    main.append(el('div', 'row-name', r.label));
    row.append(main);
    const ctl = el('div', 'ctl');
    ctl.append(el('span', 'ctl-fixedkey', r.key));
    row.append(ctl);
    c.append(row);
  }
  return c;
}
export const FIXED_KEYS_HEAD = 'Fixed keys';
export const FIXED_KEYS_NOTE = 'These keys are listed for reference and cannot be changed.';

function group(body, heading, rows) {
  const c = el('div', 'card ctl-group');
  c.append(el('h3', null, heading));
  for (const [action, label] of rows) c.append(keyRow(action, label));
  body.append(c);
}

export function paneControls(body, { render = () => {} } = {}) {
  repaint = render;
  stage();
  const owed = unsavedEdits(bindings(), unsaved);
  edited = new Set(owed.filter((e) => e.primary === unsaved.usingPrimary).map((e) => e.action));

  const intro = el('div', 'card ctl-intro');
  intro.append(el('h3', null, t('controls.page.title', 'Controls')));
  intro.append(el('p', 'meta',
    t('controls.page.introBind', 'Click a binding, then press the key you want. Every key binds, Escape included. '
    + 'For a combination, hold Ctrl, Shift or Alt and press the other key; a modifier pressed and let go on its own binds by itself. '
    + 'Right-click a binding, or press ✕, to clear it.')));
  intro.append(el('p', 'meta',
    'A key already in use asks whether to move it or use it for both. A shared key does every job it is bound to, and its rows say so. '
    + 'Keys used inside windows (Escape, Enter, the arrows and a window\'s own letters) are not listed here.'));
  intro.append(el('p', 'meta ctl-intro-law', `Nothing is saved until you press ${CONFIRM_LABEL}. A key not saved yet is marked on its row.`));
  body.append(intro);

  const defaultsPrompt = prompt?.kind === 'defaults';
  const head = el('div', `card ctl-head${defaultsPrompt ? ' ctl-asking' : ''}${owed.length ? ' ctl-owed' : ''}`);
  if (defaultsPrompt) head.append(promptCard());
  else {
    head.append(el('p', 'meta',
      `Nothing is saved until you press ${CONFIRM_LABEL}, including Defaults. Leaving this page drops your changes.`));

    const acts = el('div', 'acts');
    const which = el('button', 'act ctl-which', unsaved.usingPrimary ? gameSettingsText('primary', 'Primary') : gameSettingsText('secondary', 'Secondary'));
    which.title = t('controls.page.whichSet', 'Which of the two binding sets this page edits');
    which.onclick = act(switchDict);
    const defaults = el('button', 'act ctl-defaults', t('controls.page.defaults', 'Defaults'));
    defaults.onclick = act(() => { prompt = { kind: 'defaults' }; repaint(); });
    const mmo = el('button', 'act ctl-defaults ctl-mmo', t('controls.page.mmoLayout', 'MMO layout'));
    mmo.title = t('controls.page.mmoTip', 'I inventory, P spellbook, C character sheet - the rest as Daggerfall');
    mmo.onclick = act(() => { prompt = { kind: 'defaults', mmo: true }; repaint(); });
    const cont = el('button', 'act primary ctl-continue', CONFIRM_LABEL);
    cont.onclick = act(applyAndSave);
    acts.append(which, defaults, mmo, cont);
    head.append(acts);

    const refusal = localizedText('multipleAssignments', MULTIPLE_ASSIGNMENTS);
    if (owed.length) head.append(el('p', 'ctl-notice ctl-pending', unsavedCount(owed.length)));
    if (notice) head.append(el('p', `ctl-notice${notice === MULTIPLE_ASSIGNMENTS ? ' bad' : ''}`, notice === MULTIPLE_ASSIGNMENTS ? refusal : notice));
    if (!dupes.ok && notice !== MULTIPLE_ASSIGNMENTS) {
      head.append(el('p', 'ctl-notice bad', refusal));
    }
  }
  body.append(head);

  for (const grp of shownGroups()) group(body, grp.title, grp.rows.map((r) => [r.action, r.label]));
  body.append(peerMenuBindCard(render));
  body.append(fixedKeysCard());
  const foot = el('div', 'card ctl-foot');
  const cont2 = el('button', 'act primary ctl-continue ctl-continue-foot', CONFIRM_LABEL);
  cont2.onclick = act(applyAndSave);
  foot.append(cont2);
  body.append(foot);

  if (prompt?.kind === 'replace') {
    const tip = body.querySelector?.('.ctl-tooltip');
    if (tip) for (const button of body.querySelectorAll?.('button') ?? []) {
      if (!tip.contains(button)) button.setAttribute('inert', '');
    }
  }
}
