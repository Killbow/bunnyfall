import { loadImg, nativeMetrics, drawImg, shadowText, DEFAULT_TEXT_COLOR, DEFAULT_SHADOW_COLOR } from './nativePanel.js';
import { drawText, measureText, makeFont } from './text.js';
import { FntFile } from '../formats/fntFile.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { MAX_LINES_QUESTS, MAX_LINES_SMALL, MAX_LINE_LENGTH } from './notebook.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS, messageBoxArtLoaded } from './messageBox.js';
import { lastPlaceMentionedInMessage, locationInRegionText } from './questLens.js';
import { REGION_NAMES, patchRegionIndex } from '../formats/mapsFile.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { hotkeyHit } from './dialogShortcuts.js';
import { ToolTip } from './toolTip.js';
import { localizedStrings, localizedTable, localizedText, t, formatText, getLocalizedLocationName, getLocalizedRegionName } from './textManager.js';

let _art = null;
let _largeFont = null;
export async function preloadLargeFont(deps) {
  if (_largeFont) return _largeFont;
  try { _largeFont = makeFont(deps.renderer, new FntFile().load(await deps.fetchBytes('FONT0000.FNT')), 'FONT0000'); }
  catch { console.warn('[journal] FONT0000.FNT unavailable; the title falls back to the host font'); }
  return _largeFont;
}
export async function preloadQuestJournalArt(deps) {
  await preloadLargeFont(deps);
  if (_art) return;
  try { _art = await loadImg(deps, 'LGBK00I0.IMG'); }
  catch { console.warn('[journal] LGBK00I0.IMG unavailable; the logbook falls back to text'); }
}
export const questJournalArtLoaded = () => !!_art;
export const questJournalLargeFont = () => _largeFont;

const TEXT_SCALE_SMALL = 0.8;

export const JOURNAL_RECTS = Object.freeze({
  dialog: [32, 187, 68, 10],
  upArrow: [181, 188, 13, 7],
  downArrow: [209, 188, 13, 7],
  exit: [278, 187, 30, 9],
  title: [30, 22, 238, 16],
  log: [30, 38, 238, 138],
});
const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

export const JOURNAL_MODES = Object.freeze(['activeQuests', 'finishedQuests', 'notebook', 'messages']);

export const JOURNAL_TIPS = localizedTable({
  dialog: ['dialogButtonInfo', 'Switch between: Active Quests; Finished Quests; Notebook; Messages'],
  activeQuests: ['activeQuestsInfo', 'Click on an active quest that has a target location to initiate travel.'],
  finishedQuests: ['finishedQuestsInfo', 'Click on an entry to move it. Right click to delete.'],
  notebook: ['notebookInfo', 'Click a note to move. Right click to delete. Click in-between to add a new note.'],
  messages: ['messagesInfo', 'History of messages recently shown on screen'],
});
export const JOURNAL_TOOLTIP_DELAY = 1;

export const JOURNAL_COLORS = Object.freeze({
  text: DEFAULT_TEXT_COLOR,
  newline: DEFAULT_TEXT_COLOR,
  highlight: [1, 1, 1, 1],
  question: [0.698, 0.812, 1.0, 1],
  answer: [227 / 255, 223 / 255, 0, 1],
});

const TITLES = localizedStrings({
  activeQuests: 'Active Quests',
  finishedQuests: 'Finished Quests',
  notebook: 'Notebook',
  messages: 'Messages',
});

const TITLE_SHADOW = Object.freeze([0, 0.2, 0.5, 1]);

export const FIND_PLACE_TEXT = localizedTable({
  head: ['confirmFindHead', 'Travel to location'],
  action: ['confirmFind', 'Do you want to open the world map to travel to:'],
  note: ['confirmFind2', '(Note: you can cancel travel from the world map)'],
  locationInRegion: () => locationInRegionText,
});
export { locationInRegionText };

export const CONFIRM_TEXT = localizedTable({
  moveHead: ['confirmMoveHead', 'Move entry'],
  move: ['confirmMove', 'Do you want to change the position of this entry?'],
  move2: ['confirmMove2', '(It will be moved to before the next entry clicked)'],
  removeHead: ['confirmRemoveHead', 'Delete entry'],
  remove: ['confirmRemove', 'Are you sure you want to remove this entry?'],
  remove2: ['confirmRemove2', '(It will be deleted permanently and cannot be restored)'],
});
export const ENTER_NOTE_PROMPT = 'Enter your note:';
export const enterNotePrompt = () => localizedText('enterNote', ENTER_NOTE_PROMPT);
export const ENTER_NOTE_LABEL = ' > ';
export const ENTER_NOTE_WIDTH_OVERRIDE = 318;

export class QuestJournalWindow {
  /** @param {object} deps */
  constructor({
    questMessages = () => [], notebook = () => null, mode = 'activeQuests',
    currentLocationName = () => '', canFindPlace = () => false, gotoPlace = null,
  } = {}) {
    this.deps = { questMessages, notebook, currentLocationName, canFindPlace, gotoPlace };
    this.done = false;
    this.isChoiceWindow = true;
    this.mode = JOURNAL_MODES.includes(mode) ? mode : 'activeQuests';
    this.currentMessageIndex = 0;
    this.messageCount = 0;
    this.questMessages = questMessages() ?? [];
    this.entryLineMap = [];
    this.selectedEntry = null;
    this.findPlace = null;
    this.findBox = null;
    this.moveRemoveBox = null;
    this.noteBox = null;
    this._font = null;
    this.tip = new ToolTip(JOURNAL_TOOLTIP_DELAY);
    audio.playOneShot(SOUND.OpenBook, 1);
  }

  hover(vx, vy) {
    if (inRect(JOURNAL_RECTS.dialog, vx, vy)) { this.tip.show(JOURNAL_TIPS.dialog, vx, vy); return; }
    if (inRect(JOURNAL_RECTS.title, vx, vy)) { this.tip.show(JOURNAL_TIPS[this.mode], vx, vy); return; }
    this.tip.hide();
  }

  tick(dt) { this.tip.update(dt); }

  get lineHeight() { return Math.trunc((this._font?.fnt?.fixedHeight ?? 0) * this.textScale); }

  entries() {
    const nb = this.deps.notebook();
    if (this.mode === 'activeQuests') return this.questMessages.map((m) => this._tokensOf(m));
    if (this.mode === 'finishedQuests') return nb?.getFinishedQuests() ?? [];
    if (this.mode === 'notebook') return nb?.getNotes() ?? [];
    return nb?.getMessages() ?? [];
  }

  _tokensOf(message) {
    if (Array.isArray(message)) return message;
    const t = message?.getTextTokens?.();
    return Array.isArray(t) ? t : [];
  }

  get maxLines() { return (this.mode === 'activeQuests' || this.mode === 'finishedQuests') ? MAX_LINES_QUESTS : MAX_LINES_SMALL; }
  get textScale() { return (this.mode === 'activeQuests' || this.mode === 'finishedQuests') ? 1 : TEXT_SCALE_SMALL; }

  nextCategory() {
    const i = JOURNAL_MODES.indexOf(this.mode);
    this.mode = JOURNAL_MODES[(i + 1) % JOURNAL_MODES.length];
    this.currentMessageIndex = 0;
    this.selectedEntry = null;
    audio.playOneShot(SOUND.OpenBook, 1);
    return true;
  }

  scrollUp(sound = true) {
    if (sound) audio.playOneShot(SOUND.PageTurn, 1);
    if (this.currentMessageIndex - 1 >= 0) { this.currentMessageIndex -= 1; return true; }
    return false;
  }

  scrollDown(sound = true) {
    if (sound) audio.playOneShot(SOUND.PageTurn, 1);
    if (this.currentMessageIndex + 1 < this.messageCount) { this.currentMessageIndex += 1; return true; }
    return false;
  }

  close() { audio.playOneShot(SOUND.ButtonClick, 1); this.done = true; }

  input(action, e = null) {
    const code = e?.code ?? action;
    if (this.noteBox) {
      this.noteBox.input(action, e);
      if (this.noteBox?.done) this.noteBox = null;
      return true;
    }
    if (this.moveRemoveBox) {
      if (action === 'confirm' || code === 'Enter' || hotkeyHit('Yes', action, e)) return this.answerMoveRemove(MB_BUTTONS.Yes);
      if (action === 'back' || code === 'Escape' || hotkeyHit('No', action, e)) return this.answerMoveRemove(MB_BUTTONS.No);
      return true;
    }
    if (this.findBox) {
      if (action === 'back' || code === 'Escape') return this.answerFindPlace(MB_BUTTONS.No);
      if (action === 'confirm' || code === 'Enter') return this.answerFindPlace(MB_BUTTONS.Yes);
      return true;
    }
    if (action === 'confirm' || action === 'back' || code === 'Escape' || code === 'Enter') { this.close(); return true; }
    if (code === 'ArrowDown' || action === 'ArrowDown') return this.scrollDown();
    if (code === 'ArrowUp' || action === 'ArrowUp') return this.scrollUp();
    if (code === 'Tab' || action === 'Tab') return this.nextCategory();
    return false;
  }

  wheel(dy) { return dy > 0 ? this.scrollDown(false) : this.scrollUp(false); }

  click(vx, vy, right = false) {
    const R = JOURNAL_RECTS;
    if (this.moveRemoveBox) {
      if (!this.moveRemoveBox.box) return this.answerMoveRemove(MB_BUTTONS.No);
      const hit = messageBoxHit(this.moveRemoveBox.box, vx, vy);
      if (hit !== null) return this.answerMoveRemove(hit);
      return true;
    }
    if (this.noteBox) return true;
    if (this.findBox) {
      if (!this.findBox.box) return this.answerFindPlace(MB_BUTTONS.No);
      const hit = messageBoxHit(this.findBox.box, vx, vy);
      if (hit !== null) return this.answerFindPlace(hit);
      return true;
    }
    if (inRect(R.exit, vx, vy)) { this.close(); return true; }
    if (inRect(R.dialog, vx, vy)) { this.nextCategory(); return true; }
    if (inRect(R.upArrow, vx, vy)) { this.scrollUp(); return true; }
    if (inRect(R.downArrow, vx, vy)) { this.scrollDown(); return true; }
    if (inRect(R.log, vx, vy)) { this.handleClick(vy, right); return true; }
    if (inRect(R.title, vx, vy)) { this.enterNote(0); return true; }
    return false;
  }

  pageLines() {
    const entries = this.entries();
    this.messageCount = entries.length;
    const out = [];
    const map = [];
    let boundary = 0;
    for (let i = this.currentMessageIndex; i < entries.length; i++) {
      if (out.length >= this.maxLines) break;
      for (const token of entries[i] ?? []) {
        if (out.length >= this.maxLines) break;
        const f = token?.formatting;
        if (f === 'text' || f === 'newline' || f === 'highlight' || f === 'answer' || f === 'question') {
          out.push({ text: String(token.text ?? ''), color: JOURNAL_COLORS[f] ?? DEFAULT_TEXT_COLOR });
          map.push(i);
        }
      }
      if (out.length >= this.maxLines) break;
      out.push({ text: '', color: DEFAULT_TEXT_COLOR });
      // The gap line maps to its entry when active quests, else to a negative boundary that handleClick decodes.
      map.push(this.mode === 'activeQuests' ? i : --boundary);
    }
    this.entryLineMap = map;
    return out;
  }

  handleClick(vy, remove = false) {
    this.pageLines();
    if (!this.entryLineMap.length) return false;
    const pitch = this.lineHeight;
    if (pitch <= 0) return false;
    const moveSrcIdx = this.selectedEntry;
    const line = Math.trunc((vy - JOURNAL_RECTS.log[1]) / pitch);
    this.selectedEntry = line < this.entryLineMap.length
      ? this.entryLineMap[line]
      : this.entryLineMap[this.entryLineMap.length - 1];
    if (this.mode === 'activeQuests') {
      return this._handleQuestClicks(this.questMessages[this.selectedEntry] ?? null);
    }
    if (moveSrcIdx == null) {
      if (this.selectedEntry < 0) return this.enterNote(this.selectedEntry);
      const entry = this.getEntry(this.selectedEntry);
      if (entry && entry.length > 0) {
        const entryStr = String(entry[0]?.text ?? '');
        this.moveRemoveBox = {
          rows: [
            { text: remove ? CONFIRM_TEXT.removeHead : CONFIRM_TEXT.moveHead, center: true },
            { text: remove ? CONFIRM_TEXT.remove : CONFIRM_TEXT.move, center: false },
            { text: '', center: false },
            { text: entryStr, center: true },
            { text: remove ? CONFIRM_TEXT.remove2 : CONFIRM_TEXT.move2, center: false },
          ],
          box: null,
          remove,
        };
      }
      return true;
    }
    if (this.selectedEntry < 0) this.selectedEntry = -this.selectedEntry + this.currentMessageIndex;
    this.moveEntry(moveSrcIdx, this.selectedEntry);
    this.selectedEntry = null;
    audio.playOneShot(SOUND.PageTurn, 1);
    return true;
  }

  getEntry(i) {
    const nb = this.deps.notebook();
    if (this.mode === 'finishedQuests') return nb?.getFinishedQuest(i) ?? null;
    if (this.mode === 'notebook') return nb?.getNote(i) ?? null;
    return null;
  }

  moveEntry(src, dst) {
    const nb = this.deps.notebook();
    if (this.mode === 'finishedQuests') nb?.moveFinishedQuest(src, dst);
    else if (this.mode === 'notebook') nb?.moveNote(src, dst);
  }

  removeEntry(i) {
    const nb = this.deps.notebook();
    if (this.mode === 'finishedQuests') nb?.removeFinishedQuest(i);
    else if (this.mode === 'notebook') nb?.removeNote(i);
  }

  answerMoveRemove(button) {
    const b = this.moveRemoveBox;
    this.moveRemoveBox = null;
    if (!b) return true;
    // A remove clears the pick either way, but a confirmed move leaves it armed for the next click to consume.
    if (b.remove) {
      if (button === MB_BUTTONS.Yes) {
        this.removeEntry(this.selectedEntry);
        if (this.currentMessageIndex === this.selectedEntry) this.currentMessageIndex = 0;
        audio.playOneShot(SOUND.PageTurn, 1);
      }
      this.selectedEntry = null;
    } else if (button !== MB_BUTTONS.Yes) {
      this.selectedEntry = null;
    }
    return true;
  }

  enterNote(index) {
    if (this.mode !== 'notebook') return true;
    this.selectedEntry = -index + this.currentMessageIndex;
    this.noteBox = new InputMessageBoxWindow({
      lines: [{ text: enterNotePrompt(), center: false }], label: ENTER_NOTE_LABEL,
      maxCharacters: MAX_LINE_LENGTH, widthOverride: ENTER_NOTE_WIDTH_OVERRIDE,
      onSubmit: (text) => this._submitNote(text),
      onCancel: () => { this.noteBox = null; this.selectedEntry = null; },
    });
    return true;
  }

  _submitNote(text) {
    this.noteBox = null;
    if (text.length) {
      this.deps.notebook()?.addNote(text, this.selectedEntry);
      audio.playOneShot(SOUND.PageTurn, 1);
    }
    this.selectedEntry = null;
    return true;
  }

  _handleQuestClicks(message) {
    const place = lastPlaceMentionedInMessage(message);
    const site = place?.siteDetails ?? null;
    if (!site?.locationName) return false;
    if (site.locationName === this.deps.currentLocationName()) return false;
    if (!this.deps.gotoPlace) return false;
    if (!this.deps.canFindPlace(site.regionName, site.locationName)) return false;
    this.findPlace = place;
    const regionIndex = patchRegionIndex(site.regionIndex ?? 0, site.regionName ?? '');
    const entryStr = locationInRegionText(getLocalizedLocationName(site.mapId, site.locationName),
      getLocalizedRegionName(regionIndex, (i) => REGION_NAMES[i] ?? site.regionName ?? ''));
    this.findBox = {
      rows: [
        { text: FIND_PLACE_TEXT.head, center: true },
        { text: FIND_PLACE_TEXT.action, center: false },
        { text: '', center: false },
        { text: entryStr, center: true },
        { text: FIND_PLACE_TEXT.note, center: false },
      ],
      box: null,
    };
    return true;
  }

  answerFindPlace(button) {
    const place = this.findPlace;
    this.findBox = null;
    this.findPlace = null;
    if (button !== MB_BUTTONS.Yes || !place) return true;
    // Sets done directly because close() adds a click sound that the message box already played.
    this.done = true;
    this.deps.gotoPlace?.(place);
    return true;
  }

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    this._font = font;
    drawScreenDimBackdrop(renderer, canvas);
    if (_art) drawImg(renderer, _art, m, 0, 0);

    const [tx, ty, tw] = JOURNAL_RECTS.title;
    const tf = _largeFont ?? font;
    const title = TITLES[this.mode];
    const titleW = measureText(tf.fnt, title);
    drawText(renderer, tf, title, m.ox + (tx + (tw - titleW) / 2 + 1) * m.s, m.oy + (ty + 1) * m.s, m.s, TITLE_SHADOW);
    drawText(renderer, tf, title, m.ox + (tx + (tw - titleW) / 2) * m.s, m.oy + ty * m.s, m.s, DEFAULT_TEXT_COLOR);

    const [lx, ly] = JOURNAL_RECTS.log;
    const scale = this.textScale;
    // Truncates to an integer pitch like DFU's int TextHeight; a float pitch drifts rows out of the log panel.
    const rowH = Math.trunc(font.fnt.fixedHeight * scale);
    const lines = this.pageLines();
    let y = ly;
    for (const row of lines) {
      const line = row.text;
      const color = row.color;
      if (line) {
        drawText(renderer, font, line, m.ox + (lx + 1) * m.s, m.oy + (y + 1) * m.s, m.s * scale, DEFAULT_SHADOW_COLOR);
        drawText(renderer, font, line, m.ox + lx * m.s, m.oy + y * m.s, m.s * scale, color);
      }
      y += rowH;
    }
    if (!lines.some((l) => l.text)) {
      shadowText(renderer, font, this.mode === 'activeQuests' ? t('journal.quest.noActive', 'You have no active quests.') : t('journal.quest.nothingWritten', 'Nothing is written here yet.'), m, lx, ly);
    }

    if (this.moveRemoveBox && messageBoxArtLoaded()) {
      this.moveRemoveBox.box = layoutMessageBox(font, this.moveRemoveBox.rows, [MB_BUTTONS.Yes, MB_BUTTONS.No]);
      drawMessageBox(renderer, m, font, this.moveRemoveBox.box);
    }
    if (this.noteBox) this.noteBox.draw(renderer, canvas, font);
    if (this.findBox && messageBoxArtLoaded()) {
      this.findBox.box = layoutMessageBox(font, this.findBox.rows, [MB_BUTTONS.Yes, MB_BUTTONS.No]);
      drawMessageBox(renderer, m, font, this.findBox.box);
    }
    // Last, over everything, as DFU draws its final component.
    this.tip.draw(renderer, m, font);
    return true;
  }
}
