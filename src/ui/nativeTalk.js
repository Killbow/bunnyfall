import { hasBunnyPortrait, bunnyPortraitImage } from '../characters/bunnyNpcArt.js';
import { hasDfmodCifRci, dfmodCifRciImage, dfmodGeneration } from '../mods/dfmodTextures.js';
import { loadImg, nativeMetrics, drawImg, drawImgCrop, drawRect, shadowText, pointToNative, DEFAULT_TEXT_COLOR, DEFAULT_SHADOW_COLOR } from './nativePanel.js';
import { CifRciFile } from '../formats/cifRciFile.js';
import { bitmapToColor32, toScreenOrder } from '../formats/color32Order.js';
import { drawScreenDimBackdrop, DOUBLE_CLICK_DELAY_MS } from './chargenArt.js';
import { wrapText } from './talkWindow.js';
import { getBool } from '../platform/settings.js';
import { measureText } from './text.js';
import { sliderThumb } from './horizontalSlider.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { resolvingErrorText } from '../talk/rumorMill.js';
import { firstHotkey } from './dialogShortcuts.js';
import { processGrammar } from './textManager.js';

export const TALK_RECTS = Object.freeze({
  tellMeAbout: [4, 4, 107, 10],
  whereIs: [4, 14, 107, 10],
  categoryLocation: [4, 26, 107, 10],
  categoryPeople: [4, 36, 107, 10],
  categoryThings: [4, 46, 107, 10],
  categoryWork: [4, 56, 107, 10],
  okay: [4, 186, 107, 10],
  goodbye: [118, 183, 67, 10],
  logbook: [118, 158, 67, 18],
  topicList: [6, 71, 94, 104],
  conversation: [189, 65, 114, 126],
  npcName: [117, 52, 197, 10],
  tonePolite: [258, 18, 6, 6],
  toneNormal: [258, 28, 6, 6],
  toneBlunt: [258, 38, 6, 6],
  topicUp: [102, 69, 9, 16],
  conversationUp: [303, 64, 9, 16],
  conversationDown: [303, 176, 9, 16],
  topicDown: [102, 161, 9, 16],
  topicLeft: [4, 177, 16, 9],
  topicRight: [86, 177, 16, 9],
  topicSlider: [22, 178, 62, 5],
});
export const TOPIC_ROW_H = 7;
export const ROW_H = 7;
export const ROW_SPACING = 4;
export const CONV_LINE_H = ROW_H + ROW_SPACING;
export const SELECTED_TEXT_COLOR = [0.98, 0.98, 0.98, 1];
export const COPIED_SHADOW_COLOR = [0, 0, 1, 1];
export const TOPIC_SELECTED_TEXT_COLOR = [162 / 255, 36 / 255, 12 / 255, 1];
export const topicRowStyle = (selected) => (selected ? { color: TOPIC_SELECTED_TEXT_COLOR, shadowOffset: 0 } : {});
export const TOPIC_ROWS = Math.ceil(TALK_RECTS.topicList[3] / TOPIC_ROW_H);
export const QUESTION_COLOR = [0.698, 0.812, 1, 1];
export const ANSWER_COLOR = [227 / 255, 223 / 255, 0, 1];
export const MODERN_TEXT_SCALE = 0.8;
export const MODERN_BLOCK_SIZE = 0.75;
export const MODERN_QUESTION_BG = [0.3, 0.35, 0.43, 1];
export const MODERN_ANSWER_BG = [0.32, 0.31, 0.06, 1];
export const PLAYER_SAYS_RECT = Object.freeze([123, 8, 124, 38]);
export const TALK_TOGGLE_COLOR = [162 / 255, 36 / 255, 12 / 255, 1];
export const TOPIC_ARROW_SCROLL = 5;
export const CONVERSATION_ARROW_SCROLL = 5;

export const clampScrollPixels = (px, contentH, panelH) =>
  Math.max(0, Math.min(Math.max(0, contentH - panelH), px));

export const clampTopicHScroll = (px, widthContent, panelW) =>
  Math.max(0, Math.min(Math.max(0, widthContent - panelW), px));

export const topicSliderThumb = sliderThumb;

export function layoutPixelRows(heights, scrollPx, panelH, rowSpacing = 0) {
  const out = [];
  let y = scrollPx ? -scrollPx : 0;
  for (let i = 0; i < heights.length; i++) {
    if (!(y + heights[i] < 0 || y >= panelH)) out.push({ index: i, y });
    y += heights[i] + rowSpacing;
  }
  return out;
}

export const conversationScroll = (contentH, panelH) => Math.max(0, contentH - panelH);

export const TALK_CATEGORIES_IMG = 'TALK02I0.IMG';
export const TALK_HIGHLIGHT_IMG = 'TALK03I0.IMG';
export const TALK_STRIP_SOURCES = Object.freeze({
  tellMeAboutGrayedOut: { art: 'base', rect: TALK_RECTS.tellMeAbout },
  whereIsGrayedOut: { art: 'base', rect: TALK_RECTS.whereIs },
  categoryLocationHighlighted: { art: 'base', rect: TALK_RECTS.categoryLocation },
  categoryPeopleHighlighted: { art: 'base', rect: TALK_RECTS.categoryPeople },
  categoryThingsHighlighted: { art: 'base', rect: TALK_RECTS.categoryThings },
  categoryWorkHighlighted: { art: 'base', rect: TALK_RECTS.categoryWork },
  tellMeAboutHighlighted: { art: 'highlighted', band: 0, bands: 2 },
  whereIsHighlighted: { art: 'highlighted', band: 1, bands: 2 },
  categoryLocationGrayedOut: { art: 'categories', band: 0, bands: 4 },
  categoryPeopleGrayedOut: { art: 'categories', band: 1, bands: 4 },
  categoryThingsGrayedOut: { art: 'categories', band: 2, bands: 4 },
  categoryWorkGrayedOut: { art: 'categories', band: 3, bands: 4 },
});
export const TALK_CATEGORIES = Object.freeze(['location', 'people', 'things', 'work']);
export function talkButtonStrips(talkOption, category = 'location') {
  const whereIs = talkOption === 'whereIs';
  const cat = whereIs ? (TALK_CATEGORIES.includes(category) ? category : 'location') : null;
  const catStrip = (name, key) => (cat === key
    ? `category${name}Highlighted` : `category${name}GrayedOut`);
  return {
    tellMeAbout: whereIs ? 'tellMeAboutGrayedOut' : 'tellMeAboutHighlighted',
    whereIs: whereIs ? 'whereIsHighlighted' : 'whereIsGrayedOut',
    categoryLocation: catStrip('Location', 'location'),
    categoryPeople: catStrip('People', 'people'),
    categoryThings: catStrip('Things', 'things'),
    categoryWork: catStrip('Work', 'work'),
  };
}

let _art = null;
let _categoriesArt = null;
let _highlightArt = null;
export async function preloadTalkArt(deps) {
  _portraitDeps = deps;
  if (_art) return;
  try { _art = await loadImg(deps, 'TALK01I0.IMG'); }
  catch { console.warn('[talk] TALK01I0.IMG unavailable; the text talk chain stands in'); }
  try { _categoriesArt = await loadImg(deps, TALK_CATEGORIES_IMG); }
  catch { console.warn(`[talk] ${TALK_CATEGORIES_IMG} unavailable; the category buttons keep the base art`); }
  try { _highlightArt = await loadImg(deps, TALK_HIGHLIGHT_IMG); }
  catch { console.warn(`[talk] ${TALK_HIGHLIGHT_IMG} unavailable; the mode buttons keep the base art`); }
}
export const talkArtLoaded = () => !!_art;

export function talkStripSource(name, arts = { base: _art, categories: _categoriesArt, highlighted: _highlightArt }) {
  const src = TALK_STRIP_SOURCES[name];
  if (!src) return null;
  const img = arts[src.art];
  if (!img) return null;
  if (src.rect) return { img, rect: [...src.rect] };
  const h = Math.round(img.h / src.bands);
  return { img, rect: [0, src.band * h, img.w, h] };
}

export const PORTRAIT_ARCHIVE = Object.freeze({ CommonFaces: 'TFAC00I0.RCI', SpecialFaces: 'FACES.CIF' });
const HEADS_FILE = /^FACE\d\dI0\.CIF$/;
export const PORTRAIT_RECT = Object.freeze([119, 65, 64, 64]);

let _portraitDeps = null;
let _portrait = null;
let _portraitKey = null;
let _portraitWarned = false;
const _portraitFiles = new Map();
const _portraitTex = new Map();
const _headTex = new WeakMap();
let _headSeq = 0;
let _portraitSession = 0;

function _loadPortraitFile(file) {
  let pr = _portraitFiles.get(file);
  if (!pr) {
    pr = (async () => {
      const cif = new CifRciFile();
      cif.load(await _portraitDeps.fetchBytes(file), file, _portraitDeps.palette);
      return cif;
    })();
    _portraitFiles.set(file, pr);
  }
  return pr;
}

export function setNpcPortrait(archive, recordId, { picture = null } = {}) {
  const file = archive === 'BunnyfallNyx' ? 'BUNNYFALL' : PORTRAIT_ARCHIVE[archive] ?? (HEADS_FILE.test(String(archive)) ? String(archive) : PORTRAIT_ARCHIVE.CommonFaces);
  const key = `${file}#${recordId}`;
  _portraitKey = key;
  _portrait = _portraitTex.get(key) ?? null;
  const session = ++_portraitSession;
  if (picture && _portraitDeps) setHeadPortrait(session, key, picture);
  if (_portrait || !_portraitDeps) return;
  const own = hasBunnyPortrait(key) ? bunnyPortraitImage(key) : Promise.resolve(null);
  const modPic = own.then((p) => p ?? (hasDfmodCifRci(file, recordId, 0) ? dfmodCifRciImage(file, recordId, 0).catch(() => null) : null));
  modPic.then((pic) => {
    if (!pic || _portraitTex.has(key)) return false;
    const c32 = toScreenOrder(pic);
    _portraitTex.set(key, { tex: _portraitDeps.renderer.uploadTexture('cif', `${key}#dfmod${dfmodGeneration()}`, c32), w: pic.width, h: pic.height, rgba: c32.colors });
    return true;
  }).then((modded) => (modded || _portraitTex.has(key) ? null : _loadPortraitFile(file))).then((cif) => {
    if (cif && !_portraitTex.has(key)) {
      const bmp = cif.getDFBitmap(recordId, 0);
      const c32 = bitmapToColor32(bmp, _portraitDeps.palette);
      _portraitTex.set(key, {
        tex: _portraitDeps.renderer.uploadTexture('cif', key, c32),
        w: bmp.width, h: bmp.height,
        rgba: new Uint8ClampedArray(c32.colors.buffer),
      });
    }
    if (_portraitKey === key) _portrait = _portraitTex.get(key);
  }).catch((e) => {
    if (!_portraitWarned) { _portraitWarned = true; console.warn('[talk] portrait art unavailable:', e?.message ?? e); }
  });
}

function setHeadPortrait(session, key, picture) {
  Promise.resolve().then(() => picture(_portraitDeps.renderer)).then((img) => {
    if (!img || session !== _portraitSession || !_portraitDeps) return;
    let entry = _headTex.get(img);
    if (!entry) {
      const c32 = toScreenOrder(img);
      const id = ++_headSeq;
      entry = { tex: _portraitDeps.renderer.uploadTexture('cif', `mwhead#${id}`, c32), w: img.width, h: img.height, rgba: new Uint8ClampedArray(c32.colors.buffer, c32.colors.byteOffset, c32.colors.byteLength), id };
      _headTex.set(img, entry);
    }
    _portraitKey = `${key}#mwhead${entry.id}`;
    _portrait = entry;
  }).catch(() => {});
}

export function clearNpcPortrait() { _portrait = null; _portraitKey = null; _portraitSession++; }
export const npcPortraitKey = () => _portraitKey;
export const npcPortraitPixels = () => (_portrait?.rgba ? { rgba: _portrait.rgba, w: _portrait.w, h: _portrait.h } : null);

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

export const TALK_HOTKEYS = Object.freeze({
  TalkTellMeAbout: 'tellMeAbout', TalkWhereIs: 'whereIs',
  TalkCategoryLocation: 'categoryLocation', TalkCategoryPeople: 'categoryPeople',
  TalkCategoryThings: 'categoryThings', TalkCategoryWork: 'categoryWork',
  TalkAsk: 'okay', TalkExit: 'goodbye', TalkCopy: 'logbook',
  TalkTonePolite: 'tonePolite', TalkToneNormal: 'toneNormal', TalkToneBlunt: 'toneBlunt',
});
const TALK_HOTKEY_BUTTONS = Object.freeze(Object.keys(TALK_HOTKEYS));

export const BUTTON_ORDER = Object.freeze([
  'logbook', 'goodbye', 'okay', 'whereIs', 'categoryLocation',
  'tonePolite', 'toneNormal', 'toneBlunt',
  'topicUp', 'topicDown', 'topicLeft', 'topicRight',
  'conversationUp', 'conversationDown',
  'tellMeAbout', 'categoryPeople', 'categoryThings', 'categoryWork',
]);

export class NativeTalkWindow {
  constructor(greeting, hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.conversation = [processGrammar(greeting)];
    this.topics = [];
    this.topicMode = 'none';
    this.scroll = 0;
    this.conversationScroll = null;
    this._conversationContentH = 0;
    this.conversationSelected = -1;
    this._conversationHeights = null;
    this.copyIndexes = new Set();
    this.topicHScroll = 0;
    this._topicWidthContent = 0;
    this._mouse = [0, 0];
    this._category = null;
    this._lastCategory = 'location';
    this._talkOption = 'whereIs';
    this.selected = -1;
    this._lastRowClick = null;
  }

  _setListboxTopics(rows, mode) {
    this.topics = this._repairCaptions(rows);
    this.topicMode = mode;
    this.scroll = 0;
    this.topicHScroll = 0;
    this._topicWidthContent = 0;
    this.selected = -1;
    if (!rows.length) { this._updateQuestion(-1); return; }
    this._selectIndex(0);
  }

  _repairCaptions(rows) {
    for (const row of rows) {
      const was = row.label ?? row.name;
      let caption = was;
      if (caption == null) {
        caption = row.listItem?.key ?? '';
        if (caption === '') caption = resolvingErrorText();
      } else if (caption === '') {
        caption = resolvingErrorText();
      }
      if (caption === was) continue;
      row.label = caption;
      if (row.listItem) row.listItem.caption = caption;
    }
    return rows;
  }

  _selectIndex(idx) {
    if (idx < 0 || idx >= this.topics.length) return;
    if (idx === this.selected) return;
    this.selected = idx;
    this._updateQuestion(idx);
  }

  _updateQuestion(index) {
    if (this.topicMode === 'work') { this.question = this.hooks.workQuestion?.() ?? this.question; return; }
    const it = this.topics[index];
    if (!it) { this.question = ''; return; }
    if (this.topicMode === 'categories') { this.question = ''; return; }
    this.question = this.hooks.question?.(it) ?? `Where is ${it.label ?? it.name}?`;
  }

  shownNpcName() { return processGrammar(this.hooks.npcName ?? ''); }
  shownQuestion() { return processGrammar(this.question ?? ''); }
  shownTopic(row) { return processGrammar(row?.label ?? row?.name ?? ''); }

  _pushQA(question, answer) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    // The question goes through the grammar before the answer, since language rules can carry gender over.
    this.conversation.push({ text: processGrammar(question), kind: 'question' });
    this.conversation.push({ text: processGrammar(answer), kind: 'answer' });
    this.conversationSelected = this.conversation.length - 1;
    this.conversationScroll = null;
  }

  _openCategories() {
    this._setListboxTopics(this.hooks.categories(), 'categories');
  }
  _openFlat(rows) {
    if (!rows) return false;
    this._setListboxTopics(rows, 'topics');
    return true;
  }
  _openWork() {
    const q = this.hooks.workQuestion?.();
    if (q == null) return false;
    this.topics = [];
    this.topicMode = 'work';
    this.scroll = 0;
    this.topicHScroll = 0;
    this._topicWidthContent = 0;
    this.selected = -1;
    this.question = q;
    return true;
  }
  _reopenCategory() {
    if (this._lastCategory === 'people' && this._openFlat(this.hooks.peopleTopics?.())) return;
    if (this._lastCategory === 'things' && this._openFlat(this.hooks.thingsTopics?.())) return;
    if (this._lastCategory === 'work' && this._openWork()) return;
    this._openCategories();
  }
  _askWork() {
    if (this.topicMode !== 'work' || !this.hooks.askWork) return;
    this._pushQA(this.question, this.hooks.askWork());
  }
  _firstVisible() { return Math.max(0, Math.ceil(this.scroll / TOPIC_ROW_H) - 1); }
  _pick(i) { this._pickIndex(this._firstVisible() + i); }
  _pickIndex(idx) {
    const it = this.topics[idx];
    if (!it) return;
    this._selectIndex(idx);
    if (this.topicMode === 'categories') {
      this._category = it;
      audio.playOneShot(SOUND.ButtonClick, 1);
      this._setListboxTopics(it.buildings, 'buildings');
    } else if (this.topicMode === 'buildings' || this.topicMode === 'topics') {
      this._pushQA(this.question, this.hooks.answer(it));
      this._updateQuestion(idx);
    }
  }
  _setTone(t) {
    if (t === this.hooks.tone()) return;
    this.hooks.setTone(t);
    this._updateQuestion(this.selected);
  }

  _scrollConversationBy(dPx) {
    const pinned = conversationScroll(this._conversationContentH, TALK_RECTS.conversation[3]);
    const cur = this.conversationScroll ?? pinned;
    this.conversationScroll = clampScrollPixels(cur + dPx, this._conversationContentH, TALK_RECTS.conversation[3]);
  }

  hover(vx, vy) { this._mouse = [vx, vy]; }
  wheel(dir) {
    if (!dir) return;
    const [vx, vy] = this._mouse;
    if (inRect(TALK_RECTS.conversation, vx, vy)) this._scrollConversationBy(Math.sign(dir));
    else if (inRect(TALK_RECTS.topicList, vx, vy)) this._scrollBy(Math.sign(dir));
  }

  _scrollBy(dPx) {
    this.scroll = clampScrollPixels(this.scroll + dPx, this.topics.length * TOPIC_ROW_H, TALK_RECTS.topicList[3]);
  }

  _scrollTopicH(dPx) {
    this.topicHScroll = clampTopicHScroll(this.topicHScroll + dPx, this._topicWidthContent, TALK_RECTS.topicList[2]);
  }
  _close() {
    this.done = true;
    const tokens = [];
    let prev = -1;
    for (const idx of [...this.copyIndexes].sort((a, b) => a - b)) {
      const c = this.conversation[idx];
      if (c === undefined) continue;
      if (idx - prev !== 1 && prev > -1) tokens.push({ formatting: 'text', text: '' });
      const e = typeof c === 'string' ? { text: c, kind: 'answer' } : c;
      tokens.push({ formatting: e.kind === 'question' ? 'question' : 'answer', text: e.text });
      prev = idx;
    }
    this.hooks.copyToNotebook?.(tokens);
    this.hooks.onClose?.();
  }

  _conversationIndexAt(vy) {
    const heights = this._conversationHeights;
    if (!heights || !heights.length) return -1;
    const y = (this.conversationScroll ?? 0) + (vy - TALK_RECTS.conversation[1]);
    let yCur = 0;
    for (let i = 0; i < heights.length; i++) {
      const yNext = yCur + heights[i] + ROW_SPACING;
      if (y >= yCur - ROW_SPACING * 0.5 && y < yNext - ROW_SPACING * 0.5) return i;
      yCur = yNext;
    }
    return -1;
  }

  _markCopied() { audio.playOneShot(SOUND.ButtonClick, 1); }

  input(code, e = null) {
    const hit = firstHotkey(TALK_HOTKEY_BUTTONS, code, e);
    if (hit) { this.press(TALK_HOTKEYS[hit]); return; }
    if (code === 'Escape' || code === 'KeyE' || code === 'Enter') { this._close(); return; }
    if (code === 'KeyN') { this._scrollBy(TALK_RECTS.topicList[3]); return; }
    const d = /^Digit([1-9])$/.exec(code);
    if (d) this._pick(Number(d[1]) - 1);
  }

  _now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

  press(name, right = false) {
    switch (name) {
      case 'logbook': {
        audio.playOneShot(SOUND.ButtonClick, 1);
        if (right) {
          this.copyIndexes.clear();
          for (let i = 0; i < this.conversation.length; i++) { this.copyIndexes.add(i); this._markCopied(); }
          return true;
        }
        if (this.conversationSelected < 0) return true;
        if (this.copyIndexes.has(this.conversationSelected)) this.copyIndexes.delete(this.conversationSelected);
        else this.copyIndexes.add(this.conversationSelected);
        this._markCopied();
        return true;
      }
      case 'goodbye': audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return true;
      case 'okay':
        if (this.topicMode === 'work') this._askWork();
        else this._pickIndex(this.selected);
        return true;
      case 'whereIs': audio.playOneShot(SOUND.ButtonClick, 1); this._talkOption = 'whereIs'; this._reopenCategory(); return true;
      case 'tellMeAbout': audio.playOneShot(SOUND.ButtonClick, 1); this._talkOption = 'tellMeAbout'; this._openFlat(this.hooks.tellMeAboutTopics?.()); return true;
      // Grayed-out category buttons play no click and do nothing in Tell me about mode, but still take the press.
      case 'categoryLocation':
        if (this._talkOption !== 'whereIs') return true;
        audio.playOneShot(SOUND.ButtonClick, 1); this._lastCategory = 'location'; this._openCategories(); return true;
      case 'categoryPeople':
        if (this._talkOption !== 'whereIs') return true;
        audio.playOneShot(SOUND.ButtonClick, 1); if (this._openFlat(this.hooks.peopleTopics?.())) this._lastCategory = 'people'; return true;
      case 'categoryThings':
        if (this._talkOption !== 'whereIs') return true;
        audio.playOneShot(SOUND.ButtonClick, 1); if (this._openFlat(this.hooks.thingsTopics?.())) this._lastCategory = 'things'; return true;
      case 'categoryWork':
        if (this._talkOption !== 'whereIs') return true;
        audio.playOneShot(SOUND.ButtonClick, 1); if (this._openWork()) this._lastCategory = 'work'; return true;
      // The click plays before the same-tone guard in _setTone, so re-clicking the standing tone still sounds.
      case 'tonePolite': audio.playOneShot(SOUND.ButtonClick, 1); this._setTone(0); return true;
      case 'toneNormal': audio.playOneShot(SOUND.ButtonClick, 1); this._setTone(1); return true;
      case 'toneBlunt': audio.playOneShot(SOUND.ButtonClick, 1); this._setTone(2); return true;
      case 'topicUp': audio.playOneShot(SOUND.ButtonClick, 1); this._scrollBy(-TOPIC_ARROW_SCROLL); return true;
      case 'topicDown': audio.playOneShot(SOUND.ButtonClick, 1); this._scrollBy(TOPIC_ARROW_SCROLL); return true;
      case 'topicLeft': audio.playOneShot(SOUND.ButtonClick, 1); this._scrollTopicH(-1); return true;
      case 'topicRight': audio.playOneShot(SOUND.ButtonClick, 1); this._scrollTopicH(1); return true;
      case 'conversationUp': audio.playOneShot(SOUND.ButtonClick, 1); this._scrollConversationBy(-CONVERSATION_ARROW_SCROLL); return true;
      case 'conversationDown': audio.playOneShot(SOUND.ButtonClick, 1); this._scrollConversationBy(CONVERSATION_ARROW_SCROLL); return true;
      default: return false;
    }
  }

  selectTopic(idx) { this._selectIndex(idx); }
  useTopic(idx) { this._pickIndex(idx); }
  selectConversation(idx) { if (idx >= 0 && idx < this.conversation.length) this.conversationSelected = idx; }

  click(vx, vy, rightButton = false, middle = false) {
    const R = TALK_RECTS;
    for (const name of BUTTON_ORDER) {
      if (inRect(R[name], vx, vy)) return this.press(name, rightButton);
    }
    if (inRect(R.topicSlider, vx, vy)) {
      const thumb = topicSliderThumb(R.topicSlider, this.topicHScroll, this._topicWidthContent, R.topicList[2]);
      if (thumb) {
        if (vx < thumb[0]) this._scrollTopicH(-R.topicList[2]);
        else if (vx > thumb[0] + thumb[2]) this._scrollTopicH(R.topicList[2]);
      }
      return true;
    }
    if (inRect(R.topicList, vx, vy)) {
      const t = this._now();
      const wasDouble = this._lastRowClick != null && (t - this._lastRowClick) < DOUBLE_CLICK_DELAY_MS;
      this._selectIndex(Math.floor((vy - R.topicList[1] + this.scroll) / TOPIC_ROW_H));
      this._lastRowClick = t;
      if (wasDouble) this._pickIndex(this.selected);
      return true;
    }
    if (inRect(R.conversation, vx, vy)) {
      const i = this._conversationIndexAt(vy);
      if (i >= 0) this.conversationSelected = i;
      return true;
    }
    return false;
  }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art, m, 0, 0);
    for (const [button, strip] of Object.entries(talkButtonStrips(this._talkOption, this._lastCategory))) {
      const src = talkStripSource(strip);
      if (src) drawImgCrop(renderer, src.img, m, src.rect, TALK_RECTS[button]);
    }
    if (_portrait) drawImg(renderer, _portrait, m, PORTRAIT_RECT[0], PORTRAIT_RECT[1], PORTRAIT_RECT[2], PORTRAIT_RECT[3]);
    const R = TALK_RECTS;
    shadowText(renderer, font, this.shownNpcName(), m, R.npcName[0], R.npcName[1] + 1, { align: 'center', w: R.npcName[2] });
    const says = this.shownQuestion();
    if (says) {
      wrapText(font.fnt, says, PLAYER_SAYS_RECT[2]).slice(0, Math.floor(PLAYER_SAYS_RECT[3] / TOPIC_ROW_H)).forEach((l, i) =>
        shadowText(renderer, font, l, m, PLAYER_SAYS_RECT[0], PLAYER_SAYS_RECT[1] + i * TOPIC_ROW_H, { color: QUESTION_COLOR }));
    }
    const toneRect = [R.tonePolite, R.toneNormal, R.toneBlunt][this.hooks.tone()];
    drawRect(renderer, m, toneRect[0], toneRect[1], toneRect[2], toneRect[3], TALK_TOGGLE_COLOR);
    const labels = this.topics.map((it) => this.shownTopic(it));
    this._topicWidthContent = labels.reduce((w, t) => Math.max(w, measureText(font.fnt, t)), 0);
    this.topicHScroll = clampTopicHScroll(this.topicHScroll, this._topicWidthContent, R.topicList[2]);
    renderer.setScreenScissor(m.ox + R.topicList[0] * m.s, m.oy + R.topicList[1] * m.s, R.topicList[2] * m.s, R.topicList[3] * m.s);
    layoutPixelRows(this.topics.map(() => TOPIC_ROW_H), this.scroll, R.topicList[3]).forEach(({ index, y }) => {
      shadowText(renderer, font, labels[index], m, R.topicList[0] - this.topicHScroll, R.topicList[1] + y, topicRowStyle(index === this.selected));
    });
    renderer.clearScreenScissor();
    const modern = getBool('GUI', 'EnableModernConversationStyleInTalkWindow');
    const entries = [];
    for (const c of this.conversation) {
      const e = typeof c === 'string' ? { text: c, kind: 'answer' } : c;
      const wrapW = modern ? Math.trunc(R.conversation[2] * MODERN_BLOCK_SIZE) : R.conversation[2];
      entries.push({ lines: wrapText(font.fnt, e.text, modern ? Math.round(wrapW / MODERN_TEXT_SCALE) : wrapW), kind: e.kind });
    }
    const rowH = modern ? ROW_H * MODERN_TEXT_SCALE : ROW_H;
    const heights = entries.map((e) => e.lines.length * rowH);
    const contentH = heights.reduce((a, b) => a + b, 0) + Math.max(0, entries.length - 1) * ROW_SPACING;
    this._conversationContentH = contentH;
    this._conversationHeights = heights;
    if (this.conversationScroll == null) this.conversationScroll = conversationScroll(contentH, R.conversation[3]);
    else this.conversationScroll = clampScrollPixels(this.conversationScroll, contentH, R.conversation[3]);
    const scroll = this.conversationScroll;
    for (const { index, y } of layoutPixelRows(heights, scroll, R.conversation[3], ROW_SPACING)) {
      const e = entries[index];
      const selected = index === this.conversationSelected;
      const color = selected ? SELECTED_TEXT_COLOR
        : e.kind === 'question' ? QUESTION_COLOR : DEFAULT_TEXT_COLOR;
      const shadow = this.copyIndexes.has(index) ? COPIED_SHADOW_COLOR : DEFAULT_SHADOW_COLOR;
      e.lines.forEach((text, j) => {
        const tw = measureText(font.fnt, text) * (modern ? MODERN_TEXT_SCALE : 1);
        const x = e.kind === 'question'
          ? R.conversation[0] + R.conversation[2] - tw
          : R.conversation[0];
        const ly = R.conversation[1] + y + j * rowH;
        if (modern) {
          renderer.drawScreenQuad(null,
            { x: m.ox + x * m.s, y: m.oy + ly * m.s, w: tw * m.s, h: rowH * m.s },
            undefined, e.kind === 'question' ? MODERN_QUESTION_BG : MODERN_ANSWER_BG);
        }
        shadowText(renderer, font, text, m, x, ly, { color, shadow, scale: modern ? MODERN_TEXT_SCALE : 1 });
      });
    }
    renderer.endUiRun();
  }
}
