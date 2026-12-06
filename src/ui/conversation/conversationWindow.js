// @ts-check
// BUNNYFALL: the conversation window of a quest file (src/quests/conversation.js). One line at a time, numbered
// replies (keys 1-9), a skill-gated reply tagged with its skill, and Daggerfall's own talk one reply away. Built from
// the kit, so every theme dresses it. In a party it also shows who has picked and how a party choice is split
// (src/quests/groupTalk.js drives that part through `group`).

import { openWindow, h, uiButton, uiChip, uiNote, UI } from '../kit/kit.js';
import { topLayer } from '../kit/layerStack.js';
import { holdCursor } from '../../player/pointerLock.js';
import { holdHotbarKeys } from '../enhancedHotbar.js';
import { t } from '../textManager.js';

/**
 * @typedef {{ picks: () => Array<{ name: string, picked: boolean, reply?: number|null }>, waitLeft: () => number|null,
 *   pick: (i: number) => void, onChange: (fn: () => void) => void }} GroupView
 */

/**
 * @param {{ conv: any, quest?: any, file?: any, speaker: string, speakerName?: string|null, other?: (() => void)|null,
 *   group?: GroupView|null, doc?: Document|null, onClosed?: (() => void)|null }} o
 */
export function openConversationWindow({ conv, speakerName = null, other = null, group = null, doc = null, onClosed = null }) {
  const d = doc ?? globalThis.document;
  const view = d.defaultView ?? globalThis;
  let closed = false;
  // The cursor comes back for the replies and stays while the window stands: a press on it must not re-lock the view.
  const releaseCursor = holdCursor();
  // The number keys pick replies while it stands, not hotbar slots.
  const releaseHotbar = holdHotbarKeys();
  // One column the window's width: a long reply wraps instead of pushing past the frame.
  const body = h('div', { doc: d, class: [UI.stack, 'qconv'], style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '0.6em' } });
  const win = openWindow({
    doc: d,
    title: speakerName ?? t('quests.conv.title', 'Conversation'),
    size: 'md',
    modal: true,
    body,
    className: 'qconv-window',
    onClose: () => { closed = true; releaseCursor(); releaseHotbar(); view.removeEventListener('keydown', onKey, true); conv.close?.(); onClosed?.(); },
  });

  /** @type {HTMLButtonElement[]} */
  let buttons = [];
  function render() {
    if (closed) return;
    if (conv.done) { win.close(); return; }
    const line = conv.line();
    // A portrait may still be loading: the picture fills in when it arrives.
    const face = line.portrait ? h('img', { doc: d, alt: '', class: UI.tile, style: { width: '64px', height: '80px', objectFit: 'cover' } }) : null;
    const said = h('p', { doc: d, class: 'qconv-line', style: { margin: '0', lineHeight: '1.4' } }, line.text);
    const top = h('div', { doc: d, style: { display: 'grid', gridTemplateColumns: face ? '64px minmax(0, 1fr)' : 'minmax(0, 1fr)', gap: '0.75em', alignItems: 'start' } }, face, said);
    // No picture after all: the line takes the whole width, not the picture's column.
    const noFace = () => { face?.remove(); top.style.gridTemplateColumns = 'minmax(0, 1fr)'; };
    if (face) Promise.resolve(line.portrait).then((src) => { if (src) face.src = src; else noFace(); }, noFace);
    const shown = conv.replies().filter((/** @type {any} */ r) => r.shown);
    const picks = group?.picks?.() ?? [];
    buttons = shown.map((/** @type {any} */ r, n) => {
      const votes = picks.filter((p) => p.picked && p.reply === r.i).map((p) => p.name);
      const label = `${r.gate ? `[${r.gate}] ` : ''}${r.text}${votes.length ? `  (${votes.join(', ')})` : ''}`;
      const b = uiButton({ doc: d, label, hint: n < 9 ? String(n + 1) : null, kind: r.party ? 'primary' : null, onPress: () => choose(r.i) });
      b.dataset.reply = String(r.i);
      wraps(b);
      return b;
    });
    if (other) {
      const n = buttons.length;
      const b = uiButton({ doc: d, label: t('quests.conv.other', 'Talk about something else'), hint: n < 9 ? String(n + 1) : null, kind: 'quiet', onPress: () => { win.close(); other(); } });
      wraps(b);
      buttons.push(b);
    }
    const list = h('div', { doc: d, class: 'qconv-replies', style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '0.35em' } }, buttons);
    const wait = group?.waitLeft?.();
    const party = group ? h('div', { doc: d, class: 'qconv-party', style: { display: 'flex', flexWrap: 'wrap', gap: '0.35em' } },
      picks.map((p) => uiChip(p.picked ? t('quests.conv.picked', '{name} has picked', { name: p.name }) : t('quests.conv.waiting', 'Waiting for {name}', { name: p.name }), p.picked ? 'ok' : null, d)),
      wait != null ? uiNote(t('quests.conv.wait', '{s} s left', { s: Math.ceil(wait) }), null, d) : null,
      shown.some((/** @type {any} */ r) => r.party) ? uiNote(t('quests.conv.together', 'A highlighted reply needs everyone to agree.'), null, d) : null) : null;
    const hadFocus = body.contains(d.activeElement) || d.activeElement === d.body || !d.activeElement;
    body.replaceChildren(top, party ?? '', list);
    // The pressed reply is gone with the old line: focus goes to the first new one, so keys and the pad stay here.
    if (hadFocus && buttons[0]) { try { buttons[0].focus({ preventScroll: true }); } catch { /* not focusable */ } }
  }

  /** A reply is a sentence: it wraps onto more lines, where a kit button keeps to one. @param {HTMLButtonElement} b */
  function wraps(b) {
    Object.assign(b.style, { whiteSpace: 'normal', height: 'auto', lineHeight: '1.3', padding: '6px 14px', justifyContent: 'flex-start', textAlign: 'left' });
  }

  function choose(/** @type {number} */ i) {
    if (group) { group.pick(i); render(); return; }
    conv.pick(i);
    render();
  }

  // Heard on the window, before the layer stack, which holds keys from anything but the top layer's focus: a number
  // picks a reply wherever focus is, so long as this window is on top.
  function onKey(/** @type {KeyboardEvent} */ e) {
    if (closed || e.ctrlKey || e.altKey || e.metaKey) return;
    if (win.shell && topLayer(d)?.node !== win.shell) return;
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1 || n > 9) return;
    const b = buttons[n - 1];
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    b.click();
  }
  view.addEventListener('keydown', onKey, true);
  group?.onChange?.(render);
  render();
  return { close: () => win.close(), render, get open() { return !closed; } };
}
