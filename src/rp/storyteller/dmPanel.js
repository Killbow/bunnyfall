// @ts-check
// BUNNYFALL DM tab: the storyteller's tools as one tab of the chat box (ui/chatPanel.js, through rp/rpChat.js), shown to
// storytellers only (storytellerHost.js storytellerHeld). The chat input stays: Enter sends what is typed with the tool
// picked above it (narration, an NPC's words, a scene, a note on the ground), and the box stays open for the next line.
// A handout has its own fields; sounds, songs and the notes here are a press each. Every press sends the same chat
// command a storyteller could type (dmLines.js), through the chat box's own send.
import { t } from '../../ui/textManager.js';
import { getPref, setPref } from '../../ui/uiPrefs.js';
import { DM_MODES, DM_TEXT_MAX, dmModeOk, dmLine, dmHandoutLine, dmHandoutLength, dmName, dmRecent } from './dmLines.js';
import { STORY_HANDOUT_MAX } from '../../net/storytellerLaw.js';

export const DM_TAB_ID = 'dm';
export const DM_FEED_LINES = 4;
export const DM_NOTES_SHOWN = 12;
const HELD_CHECK_MS = 1000;
const NOTES_PAINT_MS = 2000;

// The pane's layout, added to the chat box's own sheet. Tokens only (docs/UI.md).
export const DM_PANEL_CSS = `
.dfdm { display: flex; flex-direction: column; gap: 6px; font-size: var(--ui-fs-sm); color: var(--ui-text); }
.dfdm .ui-btn { min-height: 24px; padding: 0 8px; font-size: var(--ui-fs-sm); }
.dfdm .ui-input { min-height: 26px; padding: 0 6px; font-size: var(--ui-fs-sm); border: 1px solid var(--ui-line); background: var(--ui-surface-sunk); color: var(--ui-text); }
.dfdm .ui-input:focus { outline: 1px solid var(--ui-focus); }
.dfdm-form { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 6px; align-items: center; }
.dfdm-form > label { color: var(--ui-text-dim); font-size: var(--ui-fs-xs); text-transform: uppercase; letter-spacing: .04em; }
.dfdm-form > textarea { grid-column: 1 / -1; }
.dfchat-box[data-view="extra"] .dfchat-find { display: none; }
.dfdm textarea.ui-input { min-height: 72px; padding: 4px 6px; }
.dfdm-row { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; min-width: 0; }
.dfdm-row > .ui-input { flex: 1 1 120px; width: auto; min-width: 0; }
.dfdm-modes .ui-btn[aria-pressed="true"] { color: var(--ui-btn-primary-text); background: var(--ui-btn-primary); }
.dfdm-hint { margin: 0; color: var(--ui-text-dim); }
.dfdm-chip { background: none; border: 1px solid var(--ui-line); border-radius: var(--ui-radius); color: var(--ui-text); font: inherit; padding: 1px 6px; cursor: pointer; }
.dfdm-chip:hover, .dfdm-chip:focus-visible { background: var(--ui-surface-hover); }
.dfdm-sec { border-top: 1px solid var(--ui-line-soft); padding-top: 4px; }
.dfdm-sec > summary { cursor: pointer; color: var(--ui-text-dim); letter-spacing: .04em; text-transform: uppercase; font-size: var(--ui-fs-xs); }
.dfdm-sec[open] > summary { margin-bottom: 4px; }
.dfdm-note { display: flex; flex-wrap: wrap; gap: 2px 6px; align-items: center; padding: 3px 0; border-bottom: 1px solid var(--ui-line-soft); }
.dfdm-note-where { color: var(--ui-accent); white-space: nowrap; }
.dfdm-note-text { flex: 1 1 140px; min-width: 0; overflow-wrap: anywhere; }
.dfdm-note-sign { width: 100%; color: var(--ui-text-dim); font-size: var(--ui-fs-xs); }
.dfdm-feed { margin-top: auto; border-top: 1px solid var(--ui-line-soft); padding-top: 4px; color: var(--ui-text-dim); }
.dfdm-feed p { margin: 0; overflow-wrap: anywhere; }
.dfdm-count[data-over="1"] { color: var(--ui-danger); }
`;

const MODE_WORDS = () => ({
  narrate: t('dm.mode.narrate', 'Narrate'),
  npc: t('dm.mode.npc', 'NPC'),
  scene: t('dm.mode.scene', 'Scene'),
  note: t('dm.mode.note', 'Note'),
  handout: t('dm.mode.handout', 'Handout'),
});

/**
 * @param {{ held: () => boolean, sounds: () => Map<string, number>, songs: () => string[], notes: () => any }} deps
 * @returns {import('../rpChat.js').ChatExtraTab}
 */
export function createDmPanel(deps) {
  let mode = dmModeOk(getPref('dmMode')) ? String(getPref('dmMode')) : 'narrate';
  let npcName = '', noteName = '';
  let heldAt = -Infinity, heldNow = false;
  /** @type {any} */
  let api = null;
  /** @type {any} */
  let ui = null;
  let fieldSeq = 0;

  const held = () => {
    const now = performance.now();
    if (now - heldAt > HELD_CHECK_MS) { heldAt = now; try { heldNow = !!deps.held(); } catch { heldNow = false; } }
    return heldNow;
  };
  const recentNames = () => /** @type {string[]} */ (getPref('dmNames') ?? []);
  const recentSounds = () => /** @type {string[]} */ (getPref('dmSounds') ?? []);
  const send = (/** @type {string|null} */ line) => { if (line && api) api.run(line); };

  function build(/** @type {HTMLElement} */ pane) {
    const doc = api.doc;
    const el = (/** @type {string} */ tag, /** @type {string} */ cls = '', /** @type {string|null} */ text = null) => {
      const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n;
    };
    const button = (/** @type {string} */ label, /** @type {() => void} */ act, /** @type {string} */ cls = 'ui-btn') => {
      const b = el('button', cls, label); b.type = 'button';
      b.addEventListener('click', () => { act(); });
      return b;
    };
    const field = (/** @type {string} */ ph, /** @type {number} */ max, /** @type {string} */ tag = 'input') => {
      const f = el(tag, 'ui-input'); f.placeholder = ph; f.maxLength = max; f.setAttribute('aria-label', ph);
      if (tag === 'input') f.type = 'text';
      f.autocomplete = 'off'; f.spellcheck = tag === 'textarea';
      f.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); api.focus(); } });
      return f;
    };
    /** Fields with their names beside them. @param {Array<[string, HTMLElement]>} rows */
    const form = (rows) => {
      const g = el('div', 'dfdm-form');
      for (const [label, f] of rows) {
        if (!label) { g.append(f); continue; }
        const l = el('label', '', label);
        f.id ||= `dfdm-f-${++fieldSeq}`; l.htmlFor = f.id;
        g.append(l, f);
      }
      return g;
    };
    const root = el('div', 'dfdm');

    // The tool Enter sends with.
    const modes = el('div', 'dfdm-row dfdm-modes');
    modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', t('dm.modes', 'What Enter sends'));
    const words = MODE_WORDS();
    const modeBtns = new Map(DM_MODES.map((m) => [m, button(words[/** @type {keyof typeof words} */ (m)], () => setMode(m))]));
    modes.append(...modeBtns.values());
    const opts = el('div', 'dfdm-opts');

    // Names an NPC or a note is signed with, picked again with a press.
    const nameRow = (/** @type {(v: string) => void} */ pick) => {
      const row = el('div', 'dfdm-row');
      for (const n of recentNames()) row.append(button(n, () => { pick(n); api.focus(); }, 'dfdm-chip'));
      return row;
    };
    const npcField = field(t('dm.npcName', 'Leave empty for the townsperson you face'), 32);
    npcField.addEventListener('input', () => { npcName = npcField.value; api.repaint(); });
    const noteField = field(t('dm.noteName', 'Any name, or leave empty for unsigned'), 32);
    noteField.addEventListener('input', () => { noteName = noteField.value; api.repaint(); });

    // The handout's own fields.
    const hoTo = field(t('dm.handout.to', 'A player, or leave empty for everyone nearby'), 24);
    const hoFrom = field(t('dm.handout.from', 'Any name, or leave empty for no sender'), 32);
    const hoTitle = field(t('dm.handout.title', 'Leave empty for "A letter"'), 60);
    const hoBody = field(t('dm.handout.body', 'The letter. Each line is a paragraph. Ctrl+Enter hands it out.'), STORY_HANDOUT_MAX + 200, 'textarea');
    const hoCount = el('span', 'dfdm-count');
    const hoCountPaint = () => { const n = dmHandoutLength(hoBody.value); hoCount.textContent = `${n} / ${STORY_HANDOUT_MAX}`; hoCount.dataset.over = n > STORY_HANDOUT_MAX ? '1' : '0'; };
    hoBody.addEventListener('input', hoCountPaint);
    const handOut = () => {
      if (dmHandoutLength(hoBody.value) > STORY_HANDOUT_MAX) return;
      const line = dmHandoutLine({ to: hoTo.value, from: hoFrom.value, title: hoTitle.value, body: hoBody.value, untitled: t('story.handout.head', 'A letter') });
      if (!line) return;
      send(line);
      hoBody.value = ''; hoTitle.value = ''; hoCountPaint();
    };
    hoBody.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.code === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); handOut(); } });

    function paintOpts() {
      for (const [m, b] of modeBtns) b.setAttribute('aria-pressed', m === mode ? 'true' : 'false');
      const hint = (/** @type {string} */ s) => el('p', 'dfdm-hint', s);
      if (mode === 'narrate') opts.replaceChildren(hint(t('dm.hint.narrate', 'Type below: the players near you read it in the Dungeon Master\'s colour, with no name on it.')));
      else if (mode === 'npc') {
        npcField.value = npcName;
        opts.replaceChildren(form([[t('dm.label.npc', 'Speaker'), npcField]]), nameRow((n) => { npcName = n; npcField.value = n; api.repaint(); }));
      } else if (mode === 'scene') {
        opts.replaceChildren(hint(t('dm.hint.scene', 'Type below to pin a scene note here: anyone who enters reads it once.')),
          el('div', 'dfdm-row'));
        /** @type {HTMLElement} */ (opts.lastChild).append(button(t('dm.scene.clear', 'Clear the scene'), () => { send('/scene clear'); api.focus(); }));
      } else if (mode === 'note') {
        noteField.value = noteName;
        opts.replaceChildren(form([[t('dm.label.sign', 'Signed'), noteField]]), nameRow((n) => { noteName = n; noteField.value = n; api.repaint(); }),
          hint(t('dm.hint.note', 'Type below: the note is left at your feet, and players read it with the activate key.')));
      } else {
        const go = el('div', 'dfdm-row');
        go.append(button(t('dm.handout.send', 'Hand it out'), handOut), hoCount);
        hoCountPaint();
        opts.replaceChildren(form([[t('dm.label.to', 'To'), hoTo], [t('dm.label.from', 'From'), hoFrom], [t('dm.label.title', 'Title'), hoTitle], ['', hoBody]]), go);
      }
    }
    function setMode(/** @type {string} */ m) {
      mode = m;
      setPref('dmMode', m);
      paintOpts();
      api.repaint();
      if (m === 'handout') hoBody.focus(); else api.focus();
    }

    // Sounds and songs.
    const sound = el('details', 'dfdm-sec');
    sound.append(el('summary', '', t('dm.sound.head', 'Sound and music')));
    const listId = `dfdm-sounds-${Math.floor(performance.now())}`;
    const soundList = el('datalist'); soundList.id = listId;
    const soundField = field(t('dm.sound.name', 'Sound name or number'), 40);
    soundField.setAttribute('list', listId);
    const play = (/** @type {string} */ name) => {
      const n = name.trim().toLowerCase();
      if (!n) return;
      send(`/sound ${n}`);
      setPref('dmSounds', dmRecent(recentSounds(), n));
      paintSoundChips();
    };
    soundField.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.code === 'Enter') { e.preventDefault(); play(soundField.value); } });
    const soundRow = el('div', 'dfdm-row');
    soundRow.append(soundField, button(t('dm.sound.play', 'Play'), () => play(soundField.value)));
    const soundChips = el('div', 'dfdm-row');
    const paintSoundChips = () => soundChips.replaceChildren(...recentSounds().map((n) => button(n, () => play(n), 'dfdm-chip')));
    const songPick = el('select', 'ui-input');
    songPick.setAttribute('aria-label', t('dm.music.pick', 'Song'));
    const songRow = el('div', 'dfdm-row');
    songRow.append(songPick, button(t('dm.music.play', 'Play for everyone here'), () => { if (songPick.value) send(`/music ${songPick.value}`); }),
      button(t('dm.music.stop', 'Stop'), () => send('/music off')));
    sound.append(soundRow, soundChips, songRow, soundList);
    sound.addEventListener('toggle', () => {
      if (!sound.open || soundList.childElementCount) return;
      try { soundList.append(...[...deps.sounds().keys()].sort().map((n) => { const o = el('option'); o.value = n; return o; })); } catch { }
      try { songPick.append(...deps.songs().map((s) => { const o = el('option', '', s.replace(/_/g, ' ')); o.value = s; return o; })); } catch { }
    });
    paintSoundChips();

    // The notes here, nearest first, each a press away.
    const notesSec = el('details', 'dfdm-sec');
    const notesHead = el('summary', '', t('dm.notes.head', 'Notes here'));
    const notesBody = el('div', 'dfdm-notes');
    notesSec.append(notesHead, notesBody);
    let notesKey = '';
    function paintNotes() {
      const desk = deps.notes();
      const rows = desk?.here?.() ? desk.rows() : [];
      notesHead.textContent = t('dm.notes.headCount', 'Notes here ({n})', { n: rows.length });
      if (!notesSec.open) return;
      const keeper = !!desk?.keeper?.();
      const key = `${keeper}|${rows.slice(0, DM_NOTES_SHOWN).map((/** @type {any} */ r) => `${r.id}:${r.where}:${r.hidden}`).join(',')}`;
      if (key === notesKey) return;
      notesKey = key;
      if (!desk || !rows.length) { notesBody.replaceChildren(el('p', 'dfdm-hint', desk?.here?.() ? t('dm.notes.none', 'No notes here.') : t('dm.notes.nowhere', 'Notes are kept only while online, in a town, building or dungeon.'))); return; }
      notesBody.replaceChildren(...rows.slice(0, DM_NOTES_SHOWN).map((/** @type {any} */ r) => {
        const row = el('div', 'dfdm-note');
        row.append(el('span', 'dfdm-note-where', r.where), el('span', 'dfdm-note-text', r.text), button(t('dm.notes.read', 'Read'), () => desk.open(r.id)));
        if (keeper || r.mine) row.append(button(t('dm.notes.remove', 'Remove'), () => { void Promise.resolve(desk.remove(r.id)).then(() => { notesKey = ''; paintNotes(); }); }));
        if (keeper) row.append(el('span', 'dfdm-note-sign', `${r.sign}${r.hidden ? ` · ${t('dm.notes.hidden', 'hidden after reports')}` : ''}`));
        return row;
      }));
    }
    notesSec.addEventListener('toggle', () => { if (notesSec.open) { deps.notes()?.refresh?.(); notesKey = ''; } paintNotes(); });

    const feed = el('div', 'dfdm-feed');
    feed.setAttribute('aria-live', 'polite');
    let fedAt = -1;
    function paintFeed() {
      const v = api.version();
      if (v === fedAt) return;
      fedAt = v;
      feed.replaceChildren(...api.lines(DM_FEED_LINES).map((/** @type {any} */ l) => el('p', '', l.name ? `${l.name}: ${l.text}` : l.text)));
    }

    root.append(modes, opts, sound, notesSec, feed);
    pane.append(root);
    paintOpts();
    return { paintFeed, paintNotes };
  }

  return {
    id: DM_TAB_ID,
    get label() { return t('dm.tab', 'DM'); },
    get hint() { return t('dm.tabHint', 'Storyteller tools: narrate, speak as NPCs, hand out letters, leave notes, play sounds'); },
    css: DM_PANEL_CSS,
    shown: held,
    mount(pane, a) {
      api = a;
      ui = build(pane);
      const timer = setInterval(() => { if (!pane.isConnected) { clearInterval(timer); return; } if (pane.offsetParent !== null) ui?.paintNotes(); }, NOTES_PAINT_MS);
    },
    paint() { ui?.paintFeed(); ui?.paintNotes(); },
    shape(text) {
      const name = mode === 'npc' ? npcName : mode === 'note' ? noteName : '';
      const line = dmLine(mode, text, { name });
      const n = dmName(name);
      if (line && n) setPref('dmNames', dmRecent(recentNames(), n));
      return line;
    },
    input() {
      const words = {
        narrate: t('dm.ph.narrate', 'Narrate to the players near you'),
        npc: npcName.trim() ? t('dm.ph.npc', 'Speak as {name}', { name: dmName(npcName) }) : t('dm.ph.npcFaced', 'Speak as the townsperson you face'),
        scene: t('dm.ph.scene', 'Pin a scene note here'),
        note: noteName.trim() ? t('dm.ph.note', 'Leave a note signed {name}', { name: dmName(noteName) }) : t('dm.ph.noteAnon', 'Leave an unsigned note'),
        handout: t('dm.ph.handout', 'Write the letter above, then Hand it out'),
      };
      return { placeholder: words[/** @type {keyof typeof words} */ (mode)], maxLength: DM_TEXT_MAX[/** @type {keyof typeof DM_TEXT_MAX} */ (mode)], disabled: mode === 'handout' };
    },
  };
}
