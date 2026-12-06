// @ts-check
// BUNNYFALL: the conversation window of a quest file (src/quests/conversation.js). One line at a time, numbered
// replies (keys 1-9), a skill-gated reply tagged with its skill, and Daggerfall's own talk one reply away. Built from
// the kit, so every theme dresses it. In a party it also shows who has picked and how a party choice is split
// (src/quests/groupTalk.js drives that part through `group`).

import { openWindow, h, uiButton, uiChip, uiNote, UI } from '../kit/kit.js';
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
  let closed = false;
  const body = h('div', { doc: d, class: [UI.stack, 'qconv'], style: { display: 'grid', gap: '0.6em' } });
  const win = openWindow({
    doc: d,
    title: speakerName ?? t('quests.conv.title', 'Conversation'),
    size: 'md',
    modal: true,
    body,
    className: 'qconv-window',
    onClose: () => { closed = true; d.removeEventListener('keydown', onKey, true); conv.close?.(); onClosed?.(); },
  });

  /** @type {HTMLButtonElement[]} */
  let buttons = [];
  function render() {
    if (closed) return;
    if (conv.done) { win.close(); return; }
    const line = conv.line();
    // A portrait may still be loading: the picture fills in when it arrives.
    const face = line.portrait ? h('img', { doc: d, alt: '', class: UI.tile, style: { width: '64px', height: '80px', objectFit: 'cover' } }) : null;
    if (face) Promise.resolve(line.portrait).then((src) => { if (src) face.src = src; else face.remove(); }, () => face.remove());
    const said = h('p', { doc: d, class: 'qconv-line', style: { margin: '0', lineHeight: '1.4' } }, line.text);
    const top = h('div', { doc: d, style: { display: 'grid', gridTemplateColumns: face ? '64px 1fr' : '1fr', gap: '0.75em', alignItems: 'start' } }, face, said);
    const shown = conv.replies().filter((/** @type {any} */ r) => r.shown);
    const picks = group?.picks?.() ?? [];
    buttons = shown.map((/** @type {any} */ r, n) => {
      const votes = picks.filter((p) => p.picked && p.reply === r.i).map((p) => p.name);
      const label = `${r.gate ? `[${r.gate}] ` : ''}${r.text}${votes.length ? `  (${votes.join(', ')})` : ''}`;
      const b = uiButton({ doc: d, label, hint: n < 9 ? String(n + 1) : null, kind: r.party ? 'primary' : null, onPress: () => choose(r.i) });
      b.dataset.reply = String(r.i);
      return b;
    });
    if (other) {
      const n = buttons.length;
      const b = uiButton({ doc: d, label: t('quests.conv.other', 'Talk about something else'), hint: n < 9 ? String(n + 1) : null, kind: 'quiet', onPress: () => { win.close(); other(); } });
      buttons.push(b);
    }
    const list = h('div', { doc: d, class: 'qconv-replies', style: { display: 'grid', gap: '0.35em' } }, buttons);
    const wait = group?.waitLeft?.();
    const party = group ? h('div', { doc: d, class: 'qconv-party', style: { display: 'flex', flexWrap: 'wrap', gap: '0.35em' } },
      picks.map((p) => uiChip(p.picked ? t('quests.conv.picked', '{name} has picked', { name: p.name }) : t('quests.conv.waiting', 'Waiting for {name}', { name: p.name }), p.picked ? 'ok' : null, d)),
      wait != null ? uiNote(t('quests.conv.wait', '{s} s left', { s: Math.ceil(wait) }), null, d) : null,
      shown.some((/** @type {any} */ r) => r.party) ? uiNote(t('quests.conv.together', 'A highlighted reply needs everyone to agree.'), null, d) : null) : null;
    body.replaceChildren(top, party ?? '', list);
  }

  function choose(/** @type {number} */ i) {
    if (group) { group.pick(i); render(); return; }
    conv.pick(i);
    render();
  }

  function onKey(/** @type {KeyboardEvent} */ e) {
    if (closed || e.ctrlKey || e.altKey || e.metaKey) return;
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1 || n > 9) return;
    const b = buttons[n - 1];
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    b.click();
  }
  d.addEventListener('keydown', onKey, true);
  group?.onChange?.(render);
  render();
  return { close: () => win.close(), render, get open() { return !closed; } };
}
