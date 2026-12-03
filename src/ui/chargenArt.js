import { ImgFile } from '../formats/imgFile.js';
import { CifRciFile } from '../formats/cifRciFile.js';
import { GfxFile } from '../formats/gfxFile.js';
import { FlcFile } from '../formats/flcFile.js';
import { FlcPlayer } from './flcPlayer.js';
import { DFPalette } from '../formats/dfPalette.js';
import { TextRsc } from '../formats/textRsc.js';
import { generateBackstory } from '../characters/biography.js';
import { bitmapToColor32, toScreenOrder } from '../formats/color32Order.js';
import { drawImg, drawRect, shadowText, DEFAULT_TEXT_COLOR, DEFAULT_SHADOW_COLOR, SCREEN_DIM } from './nativePanel.js';
import { thumbSpan, drawScrollThumb } from './verticalScrollBar.js';
import { drawText, measureText, makeFont } from './text.js';
import { FntFile } from '../formats/fntFile.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS } from './messageBox.js';
import { facesFor, classicFaceRecord } from '../characters/roxArgonians.js';
import { roxRgba, roxHeadUrl } from './roxArgonianArt.js';
import { hasOwnDoll, ownDollHead } from '../characters/raceDolls.js';
import { EXTRA_RACE_TEMPLATES, FACES_PER_RACE, raceById, raceArt } from '../characters/races.js';
import { SKILL_NAMES } from '../characters/skills.js';
import { reviseClassDescription } from '../characters/stockClasses.js';
import { daggerY, tickDaggerTrails, REP_GREEN, REP_RED, REP_EXIT, REP_BAR_TOP, REP_BAR_BOTTOM, REP_GROUPS, HELP_TOPICS } from '../characters/customClass.js';
import { labelRows, labelFor, LABEL_ORIGIN, LABEL_HIT_HEIGHT } from '../characters/specialAdvantages.js';
import { STAT_KEYS_ORDER } from '../characters/chargen.js';
import { packImgTexture } from './packArt.js';
import { localizedText, t } from './textManager.js';
import { raceDisplayName } from '../talk/talkSession.js';

export const RANDOM_BUTTON_BG = [0.5, 0.5, 0.5, 0.75];
export const RANDOM_LABEL = 'Random';
export const randomLabel = () => localizedText('random', RANDOM_LABEL);
export const homeProvincePrompt = () => localizedText('pleaseSelectYourHomeProvince', 'Please select your home province...');

export const MENU_BACKDROP = [0, 0, 0, 1];

export function drawScreenDimBackdrop(renderer, canvas = null) {
  drawMenuBackdrop(renderer, canvas, SCREEN_DIM);
}

export function drawMenuBackdrop(renderer, canvas = null, color = MENU_BACKDROP) {
  // Subtract the screen offset, because dungeon overlays draw with a letterbox offset already applied.
  const [ox, oy] = renderer.screenOffset ?? [0, 0];
  const w = canvas ? canvas.width : renderer.gl.drawingBufferWidth;
  const h = canvas ? canvas.height : renderer.gl.drawingBufferHeight;
  renderer.drawScreenQuad(null,
    // `0 - ox` rather than `-ox`, because negating zero yields -0, which differs when rects are compared.
    { x: 0 - ox, y: 0 - oy, w, h },
    undefined, color);
}
export const ALT_SHADOW_1 = [44 / 255, 60 / 255, 60 / 255, 1];
export const SELECTED_TEXT = [162 / 255, 36 / 255, 12 / 255, 1];
export const INPUT_TEXT = [227 / 255, 223 / 255, 0, 1];
const MODIFIED_STAT = [0, 1, 0, 1];

export const RECTS = Object.freeze({
  nameBox: [80, 5, 214, 7],
  randomName: [279, 3, 36, 10],
  ok: [263, 172, 39, 22],
  reroll: [263, 147, 39, 22],
  saveRoll: [162, 162, 71, 9],
  loadRoll: [162, 171, 71, 9],
  faceDisplay: [247, 25, 64, 40],
  facePrev: [245, 69, 42, 9],
  faceNext: [287, 69, 26, 9],
  pickList: [26, 27, 138, 72],
  pickPrev: [179, 10, 9, 9],
  pickNext: [179, 108, 9, 9],
  pickScroll: [181, 23, 5, 82],
  summaryName: [100, 5, 214, 7],
  restart: [263, 147, 39, 22],
});

export const SUMMARY_REFLEX_ORIGIN = Object.freeze([246, 95]);

export const SUMMARY_BONUS_TEXT_ID = 14;

export const CLASS_DESCRIPTION_TEXT_ID = 2100;

export const DOUBLE_CLICK_DELAY_MS = 300;

export const METHOD_PANEL = Object.freeze([68, 28, 184, 144]);
export const METHOD_CHOOSE_CLASS = Object.freeze([8, 41, 167, 43]);
export const METHOD_CHOOSE_QUESTIONS = Object.freeze([8, 100, 167, 34]);

export const PICK_PANEL = Object.freeze([60, 36, 200, 128]);

export const PICK_SCROLL_RECT = Object.freeze([
  PICK_PANEL[0] + RECTS.pickScroll[0], PICK_PANEL[1] + RECTS.pickScroll[1],
  RECTS.pickScroll[2], RECTS.pickScroll[3],
]);

export const CUSTOM_SKILL_RECTS = Object.freeze([
  [66, 31, 108, 8], [66, 41, 108, 8], [66, 51, 108, 8],
  [66, 80, 108, 8], [66, 90, 108, 8], [66, 100, 108, 8],
  [66, 129, 108, 8], [66, 139, 108, 8], [66, 149, 108, 8],
  [66, 159, 108, 8], [66, 169, 108, 8], [66, 179, 108, 8],
]);
export const CUSTOM_HP_UP = Object.freeze([252, 46, 8, 10]);
export const CUSTOM_HP_DOWN = Object.freeze([252, 57, 8, 10]);
export const CUSTOM_HELP = Object.freeze([249, 74, 66, 22]);
export const CUSTOM_ADVANTAGE = Object.freeze([249, 98, 66, 22]);
export const CUSTOM_DISADVANTAGE = Object.freeze([249, 122, 66, 22]);
export const CUSTOM_REP = Object.freeze([249, 146, 66, 22]);
export const CUSTOM_EXIT = Object.freeze([263, 172, 38, 21]);

export const SPECIAL_ADV_PANEL = Object.freeze([0, 0, 168, 198]);
export const SPECIAL_ADV_OVERLAY_H = 31;
export const SPECIAL_ADV_ADD = Object.freeze([80, 4, 72, 22]);
export const SPECIAL_ADV_EXIT = Object.freeze([6, 179, 155, 13]);
export const ADV_PICKER_ITEM_COUNT = 12;
export const CUSTOM_HP_LABEL = Object.freeze([285, 55]);
export const CUSTOM_DAGGER_X = 220;
export const CUSTOM_SKILL_LABEL_OFF = Object.freeze([3, 2]);

export const BIO_METHOD_PANEL = Object.freeze([68, 16, 184, 168]);
export const BIO_CHOOSE_GENERATE = Object.freeze([8, 41, 167, 54]);
export const BIO_CHOOSE_QUESTIONS = Object.freeze([8, 113, 167, 46]);

export const QSCROLL_Y = 120;
export const QSCROLL_W = 320, QSCROLL_H = 80;
export const QSCROLL_TEXT_OFFSET = 16;
export const QSCROLL_TEXT_LEFT = 20;
export const QSCROLL_FRAMES = 16;
export const QUESTION_ROW_H = 7;
const CONSTELLATION_INDICES = Object.freeze([192, 160, 128]);
const QUESTION_TEXT_COLOR = [0, 0, 0, 1];

export function classDescriptionLines(classIndex) {
  const rows = _art?.textRsc?.linesById(CLASS_DESCRIPTION_TEXT_ID + classIndex) ?? [];
  return rows.length ? reviseClassDescription(classIndex, rows) : null;
}

export function textRecordLines(id) {
  const rows = _art?.textRsc?.linesById(id) ?? [];
  return rows.length ? rows : null;
}

const STAT_PANEL = [8, 33, 34, 6], STAT_BUTTON = [7, 20, 36, 20], STAT_STEP = 22;
const STAT_SPINNER_X = 44, STAT_SPINNER_Y = 21;
const DERIVED_POS = Object.freeze({
  damage: [83, 22], encumbrance: [103, 32], spellPoints: [112, 49],
  magicResist: [121, 71], toHit: [97, 93], hitPoints: [101, 110], healingRate: [122, 120],
});
const SKILL_LABEL_X = 68, SKILL_VALUE_X = 187, SKILL_ROW_STEP = 10, SKILL_SPINNER_X = 203;
const SKILL_GROUP_TOP = Object.freeze({ primary: 32, major: 81, minor: 130 });
const SKILL_SPINNER_TOP = Object.freeze({ primary: 31, major: 80, minor: 129 });
const UD_SPINNER = { w: 15, h: 20, up: [0, 0, 15, 7], value: [0, 7, 15, 6], down: [0, 13, 15, 7] };
const LR_SPINNER = { left: [0, 0, 11, 9], value: [0, 2, 15, 9], right: [26, 0, 11, 9] };
const BIOG_QUESTION_LINES = 2, BIOG_LINE_SPACE = 11;
const BIOG_QUESTION_LEFT = 30, BIOG_QUESTION_TOP = 23;
const BIOG_BUTTON_COUNT = 10, BIOG_BUTTONS_LEFT = 10, BIOG_BUTTONS_TOP = 71;
const BIOG_BUTTON_W = 149, BIOG_BUTTON_H = 24;
const BIOG_LABEL_OFF = [21, 5];

export const biogButtonRect = (i) => [
  i % 2 === 0 ? BIOG_BUTTONS_LEFT : BIOG_BUTTONS_LEFT + BIOG_BUTTON_W,
  BIOG_BUTTONS_TOP + Math.floor(i / 2) * BIOG_BUTTON_H,
  BIOG_BUTTON_W, BIOG_BUTTON_H,
];
export const BIOG_BUTTONS = BIOG_BUTTON_COUNT;

export const REFLEX_INFO_TOP = 15;
export const REFLEX_INFO_TEXT_ID = 307;
export const REFLEX_PICKER = [127, 148, 66, 45];
export const REFLEX_ROW_H = 9;
export const PLAYER_REFLEXES = Object.freeze({ VeryHigh: 0, High: 1, Average: 2, Low: 3, VeryLow: 4 });
export const REFLEX_COUNT = 5;
export const reflexRowRect = (i, origin = REFLEX_PICKER) =>
  [origin[0], origin[1] + i * REFLEX_ROW_H, REFLEX_PICKER[2], REFLEX_ROW_H];

export const CLASS_LIST_ROWS = 9;
const LIST_ROWS = CLASS_LIST_ROWS, LIST_ROW_SPACING = 1;

const IMG_NAMES = ['CHAR00I0.IMG', 'CHAR01I0.IMG', 'CHAR02I0.IMG', 'CHAR03I0.IMG', 'CHAR04I0.IMG', 'PICK00I0.IMG', 'TMAP00I0.IMG', 'CHAR02I1.IMG', 'CHAR03I1.IMG', 'BIOG00I0.IMG', 'CHAR05I0.IMG', 'CHAR05I1.IMG', 'BUTN01I0.IMG', 'BUTN02I0.IMG', 'CUST00I0.IMG', 'CUST08I0.IMG', 'CUST03I0.IMG', 'CUST01I0.IMG', 'CUST02I0.IMG'];

let _art = null;
let _faces = null;
let _facePending = null;
let _deps = null;

export const CEL_FILES = Object.freeze([
  Object.freeze({ name: 'WARRIOR.CEL', x: 110, y: 1 }),
  Object.freeze({ name: 'ROGUE.CEL', x: 1, y: 1 }),
  Object.freeze({ name: 'MAGE.CEL', x: 79, y: 1 }),
]);
const CEL_TRANSPARENT = Object.freeze([0, 0, 10]);
let _celActive = -1;

async function loadOne(deps, name) {
  const img = new ImgFile();
  img.load(await deps.fetchBytes(name), name, deps.palette);
  const bmp = img.getDFBitmap();
  const packed = await packImgTexture(deps.renderer, name);
  return { tex: packed ?? deps.renderer.uploadTexture('img', `chargen:${name}`, bitmapToColor32(bmp, deps.palette)), w: bmp.width, h: bmp.height, bmp };
}

export async function preloadChargenArt(deps) {
  if (_art) return;
  try {
    const imgs = new Map();
    for (const n of IMG_NAMES) imgs.set(n, await loadOne(deps, n));
    const picker = (await loadOne(deps, 'TAMRIEL2.IMG')).bmp;
    let textRsc = null;
    try { textRsc = new TextRsc().load(await deps.fetchBytes('TEXT.RSC')); }
    catch { console.warn('[chargen] TEXT.RSC unavailable; the race description box stays bare'); }
    let questions = null;
    try {
      const chgnPalette = new DFPalette();
      const chgnImg = new ImgFile();
      chgnImg.load(await deps.fetchBytes('CHGN00I0.IMG'), 'CHGN00I0.IMG', chgnPalette);
      const chgnBmp = chgnImg.getDFBitmap();
      const scroll = [];
      for (const name of ['SCRL00I0.GFX', 'SCRL01I0.GFX']) {
        const gfx = new GfxFile();
        gfx.load(await deps.fetchBytes(name), name);
        for (let i = 0; i < gfx.getFrameCount(); i++) {
          const bmp = gfx.getDFBitmap(0, i);
          scroll.push({ tex: deps.renderer.uploadTexture('img', `chargen:${name}:${i}`, bitmapToColor32(bmp, chgnPalette)), w: bmp.width, h: bmp.height });
        }
      }
      const pristine = [192, 160, 128].map((i) => chgnPalette.get(i));
      let cels = [];
      try {
        for (const c of CEL_FILES) {
          const flc = new FlcFile();
          flc.transparency = true;
          [flc.transparentRed, flc.transparentGreen, flc.transparentBlue] = CEL_TRANSPARENT;
          flc.load(await deps.fetchBytes(c.name), c.name);
          if (!flc.readyToPlay) throw new Error(`${c.name} did not decode`);
          cels.push({ ...c, player: new FlcPlayer(flc, { loop: false }), tex: null, texKey: null });
        }
      } catch (e) {
        cels = [];
        console.warn('[chargen] ROGUE/MAGE/WARRIOR.CEL unavailable; the constellations do not animate', e);
      }
      questions = { bmp: chgnBmp, palette: chgnPalette, pristine, scroll, texKey: null, tex: null, cels };
    } catch (e) { console.warn('[chargen] CHGN00I0/SCRL0*I0 unavailable; the class questions keep the text panel', e); }
    let smallFont = null;
    try { smallFont = makeFont(deps.renderer, new FntFile().load(await deps.fetchBytes('FONT0002.FNT')), 'FONT0002'); }
    catch (e) { console.warn('[chargen] FONT0002.FNT unavailable; the advantages window falls back to the default font', e); }
    _art = { imgs, picker, textRsc, questions, smallFont };
    _deps = deps;
  } catch (e) { console.warn('[chargen] CHAR0*/PICK00/TMAP00 art unavailable; the interim text panels stand in', e); }
}
export const chargenArtLoaded = () => !!_art;
export const chargenSmallFont = () => _art?.smallFont ?? null;
export const chargenPickerBitmap = () => _art?.picker ?? null;

export const raceAtProvince = (vx, vy) => raceAtPickerPoint(_art?.picker ?? null, vx, vy);

export function raceAtPickerPoint(bmp, vx, vy) {
  if (!bmp) return null;
  const x = Math.floor(vx), y = Math.floor(vy);
  if (x < 0 || y < 0 || x >= bmp.width) return null;
  const off = y * bmp.width + x;
  if (off < 0 || off >= bmp.data.length) return null;
  return raceById(bmp.data[off]);
}

export async function loadFaceSet(raceKey, gender) {
  const key = `${raceKey}|${gender}`;
  if (_faces?.key === key || !_deps) return;
  // A load already running picks up the newest key and loops, so a late request is never dropped.
  if (_facePending) { _facePending = key; return; }
  _facePending = key;
  try {
    for (;;) {
      const want = _facePending;
      const [wantRace, wantGender] = want.split('|');
      const name = raceArt(wantRace, wantGender).heads;
      const cif = new CifRciFile();
      cif.load(await _deps.fetchBytes(name), name, _deps.palette);
      const set = { key: want, tex: [], size: [] };
      const own = hasOwnDoll(wantRace);
      for (let i = 0; i < FACES_PER_RACE; i++) {
        const head = own ? await roxRgba(ownDollHead(wantRace, wantGender, i)?.url) : null;
        if (head) { set.tex.push(_deps.renderer.uploadTexture('img', `face:${want}:${i}`, toScreenOrder(head))); set.size.push([head.width, head.height]); continue; }
        const bmp = cif.getDFBitmap(i, 0);
        set.tex.push(_deps.renderer.uploadTexture('img', `face:${want}:${i}`, bitmapToColor32(bmp, _deps.palette)));
        set.size.push([bmp.width, bmp.height]);
      }
      for (let i = FACES_PER_RACE; i < facesFor(wantRace); i++) {
        const img = await roxRgba(roxHeadUrl(wantGender, i));
        if (img) { set.tex.push(_deps.renderer.uploadTexture('img', `face:${want}:${i}`, toScreenOrder(img))); set.size.push([img.width, img.height]); }
        else { set.tex.push(set.tex[classicFaceRecord(i)]); set.size.push(set.size[classicFaceRecord(i)]); }
      }
      if (_facePending !== want) continue;
      _faces = set;
      if (!own) headFaces(set, wantRace, wantGender);
      break;
    }
  } catch (e) { console.warn('[chargen] FACE CIF unavailable; the portrait stays bare', e); }
  finally { _facePending = null; }
}

async function headFaces(set, race, gender) {
  try {
    const { playerHeadImage } = await import('../characters/headPortraits.js');
    for (let i = 0; i < Math.min(set.tex.length, FACES_PER_RACE); i++) {
      if (_faces !== set) return;
      const [w, h] = set.size[i];
      if (!(w > 0 && h > 0)) continue;
      const img = await playerHeadImage({ race, gender, faceIndex: i }, { px: w * 4, ph: h * 4, renderer: _deps.renderer }).catch(() => null);
      if (img && _faces === set) set.tex[i] = _deps.renderer.uploadTexture('img', `face:mw:${set.key}:${i}`, toScreenOrder(img));
    }
  } catch (e) { console.warn('[chargen] the Morrowind heads would not draw; the portraits stand', e?.message ?? e); }
}
export const faceSetLoaded = () => !!_faces;

export function raceDescriptionLines(race) {
  if (race?.description) return [race.description];
  const t = _art?.textRsc;
  if (!t || !race) return [];
  return t.linesById(race.descriptionId);
}

const img = (n) => _art.imgs.get(n);
const rowH = (font) => (font.fnt?.fixedHeight ?? 6) + LIST_ROW_SPACING;

const alt = (renderer, font, text, m, x, y, opts = {}) =>
  shadowText(renderer, font, text, m, x, y, { shadow: ALT_SHADOW_1, ...opts });

export function drawChargenNative(renderer, m, font, flow) {
  if (!_art || !font) return false;
  drawMenuBackdrop(renderer);
  const s = flow.state;
  if (s === 'name') return drawName(renderer, m, font, flow);
  if (s === 'race') return drawRace(renderer, m, font, flow);
  if (s === 'gender') return drawGender(renderer, m, font, flow);
  if (s === 'face') return drawFace(renderer, m, font, flow);
  if (s === 'class') return drawClass(renderer, m, font, flow);
  if (s === 'classMethod') return drawClassMethod(renderer, m, font, flow);
  if (s === 'classQuestions') return drawClassQuestions(renderer, m, font, flow);
  if (s === 'bioMethod') return drawBioMethod(renderer, m, font, flow);
  if (s === 'customClass') return drawCustomClass(renderer, m, font, flow);
  if (s === 'stats') return drawStats(renderer, m, font, flow);
  if (s === 'skills') return drawSkills(renderer, m, font, flow);
  if (s === 'biography') return drawBiography(renderer, m, font, flow);
  if (s === 'reflexes') return drawReflexes(renderer, m, font, flow);
  if (s === 'summary') return drawSummary(renderer, m, font, flow);
  return false;
}

export function reflexInfoLines() {
  return _art?.textRsc?.linesById(REFLEX_INFO_TEXT_ID) ?? [];
}

function drawReflexes(renderer, m, font, flow) {
  drawImg(renderer, img('CHAR05I0.IMG'), m, 0, 0);
  const rows = reflexInfoLines();
  const box = layoutMessageBox(font, rows);
  const top = REFLEX_INFO_TOP;
  drawMessageBox(renderer, m, font, { ...box, y: top, textY: top + (box.textY - box.y) });
  drawReflexBlock(renderer, m, flow, REFLEX_PICKER);
  return true;
}

function drawReflexBlock(renderer, m, flow, origin) {
  const strip = img('CHAR05I1.IMG');
  const picked = flow.state === 'summary' ? flow.sumReflexes : flow.reflexes;
  const v = Math.max(0, Math.min(REFLEX_COUNT - 1, picked ?? PLAYER_REFLEXES.Average));
  const [px, py] = origin;
  renderer.drawScreenQuad(strip.tex,
    { x: m.ox + px * m.s, y: m.oy + (py + v * REFLEX_ROW_H) * m.s, w: REFLEX_PICKER[2] * m.s, h: REFLEX_ROW_H * m.s },
    { u0: 0, v0: v / REFLEX_COUNT, u1: 1, v1: (v + 1) / REFLEX_COUNT });
}

export const buildBackstory = (backstoryId, effects, ctx) =>
  generateBackstory(_art?.textRsc ?? null, backstoryId, effects, ctx).map((r) => r.text);

export const repChangeStr = (v) => (v === 0 ? localizedText('unchanged', 'Unchanged') : v < 0 ? localizedText('lower', 'Lower') : localizedText('higher', 'Higher'));

export function repBoxRowsFrom(textRsc, changed) {
  if (!textRsc || !changed) return null;
  return textRsc.linesById(35).map((r) => ({
    ...r,
    text: r.text.replace(/%r([1-5])/g, (_, n) => repChangeStr(Number(changed[Number(n) - 1] ?? 0))),
  }));
}

export function repBoxRows(changed) {
  return repBoxRowsFrom(_art?.textRsc ?? null, changed);
}

function drawBiography(renderer, m, font, flow) {
  drawImg(renderer, img('BIOG00I0.IMG'), m, 0, 0);
  if (flow.biogRepBox) {
    const box = layoutMessageBox(font, flow.biogRepBox);
    drawMessageBox(renderer, m, font, box);
    return true;
  }
  const q = flow.biogQuestion?.();
  if (!q) return true;
  for (let j = 0; j < BIOG_QUESTION_LINES; j++) {
    if (!q.text[j]) continue;
    shadowText(renderer, font, q.text[j], m, BIOG_QUESTION_LEFT, BIOG_QUESTION_TOP + j * BIOG_LINE_SPACE);
  }
  for (let i = 0; i < BIOG_BUTTON_COUNT; i++) {
    const a = q.answers[i];
    if (!a) continue;
    const [bx, by] = biogButtonRect(i);
    shadowText(renderer, font, a.text, m, bx + BIOG_LABEL_OFF[0], by + BIOG_LABEL_OFF[1],
      { color: i === flow.cursor ? SELECTED_TEXT : DEFAULT_TEXT_COLOR });
  }
  return true;
}

function drawName(renderer, m, font, flow) {
  drawImg(renderer, img('CHAR00I0.IMG'), m, 0, 0);
  const [rx, ry, rw, rh] = RECTS.randomName;
  drawRect(renderer, m, rx, ry, rw, rh, RANDOM_BUTTON_BG);
  const label = randomLabel();
  const lw = measureText(font.fnt, label);
  shadowText(renderer, font, label, m, rx + Math.round((rw - lw) / 2), ry + 2,
    { shadow: [0, 0, 0, 1] });
  const [bx, by] = RECTS.nameBox;
  shadowText(renderer, font, `${flow.name}_`, m, bx, by, { color: INPUT_TEXT });
  return true;
}

function drawSummary(renderer, m, font, flow) {
  drawImg(renderer, img('CHAR04I0.IMG'), m, 0, 0);
  drawStatBlock(renderer, m, font, statView(flow));
  drawSkillBlock(renderer, m, font, flow);
  drawFaceBlock(renderer, m, flow);
  drawReflexBlock(renderer, m, flow, SUMMARY_REFLEX_ORIGIN);
  const [bx, by] = RECTS.summaryName;
  shadowText(renderer, font, `${flow.sumName ?? flow.name}_`, m, bx, by, { color: INPUT_TEXT });
  if (flow.poolBox) drawMessageBox(renderer, m, font, layoutMessageBox(font, flow.poolBox));
  return true;
}

export function bonusPointsRows() {
  return _art?.textRsc?.linesById(SUMMARY_BONUS_TEXT_ID) ?? [''];
}

const EXTRA_RACES_BUTTON = [224, 176, 85, 16];
const extraRaceRow = i => [102, 73 + i * 18, 116, 16];

function drawRaceChoice(renderer, m, font, text, [x, y, w, h], selected = false) {
  drawRect(renderer, m, x, y, w, h, [0.12, 0.08, 0.04, 0.93]);
  shadowText(renderer, font, text, m, x, y + 4, { align: 'center', w,
    color: selected ? [1, .82, .46, 1] : [1, .93, .78, 1] });
}

function drawRace(renderer, m, font, flow) {
  drawImg(renderer, img('TMAP00I0.IMG'), m, 0, 0);
  shadowText(renderer, font, homeProvincePrompt(), m, 0, 16, { align: 'center', w: 320 });
  shadowText(renderer, font, raceDisplayName(flow.race.key), m, 0, 26, { align: 'center', w: 320, color: SELECTED_TEXT });
  if (flow.extraRacesOpen) {
    drawRect(renderer, m, 94, 64, 132, 86, [0.28, 0.19, 0.10, 1]);
    EXTRA_RACE_TEMPLATES.forEach((race, i) => drawRaceChoice(renderer, m, font, race.name, extraRaceRow(i), flow.extraRaceCursor === i));
    drawRaceChoice(renderer, m, font, 'Back', extraRaceRow(EXTRA_RACE_TEMPLATES.length));
  } else {
    drawRaceChoice(renderer, m, font, t('chargen.art.extraRaces', 'Extra Races (X)'), EXTRA_RACES_BUTTON);
  }
  if (flow.raceConfirm) {
    const lines = flow.raceConfirm;
    const box = layoutMessageBox(font, lines, [MB_BUTTONS.Yes, MB_BUTTONS.No]);
    flow._raceBox = box;
    drawMessageBox(renderer, m, font, box);
  } else {
    flow._raceBox = null;
  }
  return true;
}

export const GENDER_PROMPT = 'Select thy character\'s gender.';
export const genderBox = (font) => layoutMessageBox(font, [GENDER_PROMPT], [MB_BUTTONS.Male, MB_BUTTONS.Female]);

function drawGender(renderer, m, font, flow) {
  drawImg(renderer, img('TMAP00I0.IMG'), m, 0, 0);
  const box = genderBox(font);
  // The hit path has no font, so the draw hands it the box geometry.
  flow._genderBox = box;
  if (!drawMessageBox(renderer, m, font, box)) return true;
  shadowText(renderer, font, flow.gender === 'male' ? t('chargen.art.male', 'Male') : t('chargen.art.female', 'Female'), m,
    box.x, box.y + box.h + 4, { align: 'center', w: box.w, color: SELECTED_TEXT });
  return true;
}

function drawFace(renderer, m, font, flow) {
  drawImg(renderer, img('CHAR01I0.IMG'), m, 0, 0);
  drawFaceBlock(renderer, m, flow);
  return true;
}

function drawFaceBlock(renderer, m, flow) {
  const [px, py, pw, ph] = RECTS.faceDisplay;
  if (_faces) {
    const i = Math.max(0, Math.min(_faces.tex.length - 1, flow.state === 'face' ? flow.facePick : flow.faceIndex));
    const [fw, fh] = _faces.size[i];
    renderer.drawScreenQuad(_faces.tex[i], {
      x: m.ox + Math.round(px + (pw - fw) / 2) * m.s,
      y: m.oy + Math.round(py + (ph - fh) / 2) * m.s,
      w: fw * m.s, h: fh * m.s,
    });
  }
}

function drawClassConfirm(renderer, m, font, flow) {
  if (!flow.classConfirm) { flow._classBox = null; return; }
  const box = layoutMessageBox(font, flow.classConfirm, [MB_BUTTONS.Yes, MB_BUTTONS.No]);
  flow._classBox = box;
  drawMessageBox(renderer, m, font, box);
}

function drawListPicker(renderer, m, font, names, scroll, selected, rows = LIST_ROWS) {
  const [ox, oy] = PICK_PANEL;
  drawImg(renderer, img('PICK00I0.IMG'), m, ox, oy);
  const [lx, ly] = RECTS.pickList;
  const h = rowH(font);
  for (let i = 0; i < rows; i++) {
    const idx = scroll + i;
    if (idx >= names.length) break;
    const y = ly + i * h;
    shadowText(renderer, font, names[idx], m, ox + lx, oy + y,
      { color: idx === selected ? SELECTED_TEXT : DEFAULT_TEXT_COLOR, shadow: DEFAULT_SHADOW_COLOR });
  }
  drawPickerScrollThumb(renderer, m, names.length, rows, scroll);
  return [ox, oy, h];
}

export function drawPickerScrollThumb(renderer, m, totalUnits, displayUnits, scrollIndex) {
  const [ox, oy] = PICK_PANEL;
  const [sx, sy, sw, sh] = RECTS.pickScroll;
  return drawScrollThumb(renderer, m, [ox + sx, oy + sy, sw, sh],
    thumbSpan(sh, totalUnits, displayUnits, scrollIndex));
}

function drawClass(renderer, m, font, flow) {
  drawFace(renderer, m, font, flow);
  drawRect(renderer, m, 0, 0, 320, 200, SCREEN_DIM);
  const names = Array.from({ length: flow.classRowCount() }, (_, i) => flow.classRowName(i));
  const [, , h] = drawListPicker(renderer, m, font, names, flow.classScroll ?? 0, flow.classListIndex);
  // The hit path has no font, so the draw hands it the row height.
  flow._classRowH = h;
  drawClassConfirm(renderer, m, font, flow);
  return true;
}

function drawClassMethod(renderer, m, font, flow) {
  drawImg(renderer, img('TMAP00I0.IMG'), m, 0, 0);
  drawRect(renderer, m, 0, 0, 320, 200, SCREEN_DIM);
  const [px, py, pw, ph] = METHOD_PANEL;
  drawImg(renderer, img('BUTN01I0.IMG'), m, px, py);
  shadowText(renderer, font, flow.methodCursor === 0 ? t('chargen.art.chooseList', 'Choose from a list') : t('chargen.art.answerTen', 'Answer ten questions'), m,
    px, py + ph + 4, { align: 'center', w: pw, color: SELECTED_TEXT });
  return true;
}

// The 189 high panel centers on a half pixel (5.5), as in DFU, so the y is not rounded.
const REP_PANEL = Object.freeze([76, 5.5, 168, 189]);
const REP_COLUMN_X = Object.freeze([3, 36, 69, 102, 135]);
const REP_LABEL_X = Object.freeze([18, 50, 82, 114, 146]);

function drawCustomRep(renderer, m, font, flow) {
  const [px, py] = REP_PANEL;
  drawImg(renderer, img('CUST03I0.IMG'), m, px, py);
  const reps = flow.custom.reps;
  REP_GROUPS.forEach((g, i) => {
    const v = reps[g] ?? 0;
    if (v > 0) {
      drawRect(renderer, m, px + REP_COLUMN_X[i], py + 76 - v * 5, 5, v * 5, REP_GREEN);
    } else if (v < 0) {
      drawRect(renderer, m, px + REP_COLUMN_X[i], py + 77, 5, -v * 5, REP_RED);
    }
    shadowText(renderer, font, String(v), m, px + REP_LABEL_X[i], py + 143);
  });
  shadowText(renderer, font, String(flow.custom.repPoints ?? 0), m, px + 64, py + 173);
  return true;
}

function drawSpecialAdv(renderer, m, font, flow) {
  const c = flow.custom;
  const [px, py] = SPECIAL_ADV_PANEL;
  drawImg(renderer, img('CUST01I0.IMG'), m, px, py);
  if (c.sub === 'advantage') drawImg(renderer, img('CUST02I0.IMG'), m, px, py);
  const f = _art.smallFont ?? font;
  const rows = labelRows(c.sub === 'advantage' ? c.advantages : c.disadvantages);
  for (const row of rows) {
    shadowText(renderer, f, row.text, m, px + LABEL_ORIGIN[0], py + row.y);
    row.w = measureText(f.fnt, row.text);
  }
  c._advRows = rows;
  if (c.pickList) {
    const [, , h] = drawListPicker(renderer, m, f, c.pickList.map(labelFor), c.pickScroll, c.pickCursor, ADV_PICKER_ITEM_COUNT);
    c._rowH = h;
  }
  return true;
}

function drawCustomClass(renderer, m, font, flow) {
  const c = flow.custom;
  if (!c) return false;
  drawImg(renderer, img('CUST00I0.IMG'), m, 0, 0);
  const [nx, ny] = [100, 5];
  shadowText(renderer, font, `${c.className}_`, m, nx, ny, { color: INPUT_TEXT });
  drawStatBlock(renderer, m, font, customStatView(flow));
  CUSTOM_SKILL_RECTS.forEach((r, i) => {
    const id = c.skills[i];
    if (id == null) return;
    shadowText(renderer, font, SKILL_NAMES[id], m, r[0] + CUSTOM_SKILL_LABEL_OFF[0], r[1] + CUSTOM_SKILL_LABEL_OFF[1]);
  });
  shadowText(renderer, font, String(c.hp), m, ...CUSTOM_HP_LABEL);
  const dagger = img('CUST08I0.IMG');
  const dy = daggerY(flow.customDifficulty());
  drawImg(renderer, dagger, m, CUSTOM_DAGGER_X, dy);
  c._daggerTrails ??= {};
  for (const t of tickDaggerTrails(c._daggerTrails, dy, performance.now() / 1000)) {
    drawImg(renderer, dagger, m, CUSTOM_DAGGER_X, t.y, dagger.w, dagger.h, [1, 1, 1, t.alpha], { blend: true });
  }
  if (c.sub === 'skillPick') {
    const names = c.pickItems.map((id) => SKILL_NAMES[id]);
    const [, , h] = drawListPicker(renderer, m, font, names, c.pickScroll, c.pickCursor);
    c._rowH = h;
  } else if (c.sub === 'help') {
    const [, , h] = drawListPicker(renderer, m, font, HELP_TOPICS.map(([label]) => label), c.pickScroll, c.pickCursor);
    c._rowH = h;
  } else if (c.sub === 'rep') {
    drawCustomRep(renderer, m, font, flow);
  } else if (c.sub === 'advantage' || c.sub === 'disadvantage') {
    drawSpecialAdv(renderer, m, font, flow);
  }
  if (c.box) drawMessageBox(renderer, m, font, layoutMessageBox(font, c.box));
  return true;
}

function drawBioMethod(renderer, m, font, flow) {
  drawImg(renderer, img('TMAP00I0.IMG'), m, 0, 0);
  drawRect(renderer, m, 0, 0, 320, 200, SCREEN_DIM);
  const [px, py, pw, ph] = BIO_METHOD_PANEL;
  drawImg(renderer, img('BUTN02I0.IMG'), m, px, py);
  if (flow.biogRepBox) {
    drawMessageBox(renderer, m, font, layoutMessageBox(font, flow.biogRepBox));
    return true;
  }
  shadowText(renderer, font, flow.bioMethodCursor === 0 ? t('chargen.art.bioGenerated', 'Have your history generated') : t('chargen.art.bioAnswer', 'Answer questions'), m,
    px, py + ph + 4, { align: 'center', w: pw, color: SELECTED_TEXT });
  return true;
}

export function constellationPalette(palette, pristine, blues) {
  if (blues) for (let i = 0; i < 3; i++) palette.set(CONSTELLATION_INDICES[i], 0, 0, blues[i]);
  else for (let i = 0; i < 3; i++) palette.set(CONSTELLATION_INDICES[i], pristine[i].r, pristine[i].g, pristine[i].b);
}

export function startConstellationAnim(index) {
  const cels = _art?.questions?.cels;
  if (!cels?.length || !cels[index]) return 0;
  stopConstellationAnim();
  const cel = cels[index];
  // Re-buffer frame 0, or the previous run's last frame flashes first on a replay.
  cel.player.flc.bufferNextFrame(0);
  if (!cel.player.start()) return 0;
  _celActive = index;
  const secs = cel.player.flc.header.numOfFrames * cel.player.flc.frameDelay;
  return secs > 0 ? secs : Number.MIN_VALUE;
}

export function tickConstellationAnim(dt) {
  if (_celActive < 0) return false;
  const cel = _art?.questions?.cels?.[_celActive];
  if (!cel) { _celActive = -1; return false; }
  cel.player.tick(dt > 0 ? dt : 0);
  return cel.player.playing;
}

export function stopConstellationAnim() {
  const cel = _art?.questions?.cels?.[_celActive];
  if (cel) {
    cel.player.stop();
    if (cel.texKey && _deps?.renderer) _deps.renderer.releaseTexture('img', cel.texKey);
    cel.tex = null;
    cel.texKey = null;
    cel.frameRef = null;
  }
  _celActive = -1;
}

export const constellationAnimIndex = () => _celActive;

function ensureChgnTexture(renderer, flow) {
  const q = _art.questions;
  const blues = flow.qPaintBlues ?? null;
  const rec = `CHGN00I0:${blues ? blues.join(',') : 'pristine'}`;
  if (q.texKey === rec) return;
  constellationPalette(q.palette, q.pristine, blues);
  if (q.texKey) renderer.releaseTexture('img', q.texKey);
  q.tex = renderer.uploadTexture('img', rec, bitmapToColor32(q.bmp, q.palette));
  q.texKey = rec;
}

function drawConstellationAnim(renderer, m) {
  const cel = _art?.questions?.cels?.[_celActive];
  const frame = cel?.player?.frame;
  if (!cel || !frame) return;
  const key = `chargen:cel:${cel.name}`;
  // The player hands out a new frame object per decoded frame, so upload only when it changes.
  if (cel.frameRef !== frame) {
    if (cel.texKey) renderer.releaseTexture('img', cel.texKey);
    cel.tex = renderer.uploadTexture('img', key, frame);
    cel.texKey = key;
    cel.frameRef = frame;
  }
  drawImg(renderer, { tex: cel.tex, w: frame.width, h: frame.height }, m, cel.x, cel.y);
}

function drawClassQuestions(renderer, m, font, flow) {
  if (flow.qConfirm) {
    const box = layoutMessageBox(font, flow.qConfirm, [MB_BUTTONS.Yes, MB_BUTTONS.No]);
    flow._qBox = box;
    drawMessageBox(renderer, m, font, box);
    return true;
  }
  flow._qBox = null;
  const q = _art.questions;
  if (!q || !flow.qDisplay) return false;
  ensureChgnTexture(renderer, flow);
  drawImg(renderer, { tex: q.tex, w: q.bmp.width, h: q.bmp.height }, m, 0, 0);
  const frame = q.scroll[flow.qScrollFrame % q.scroll.length];
  drawImg(renderer, frame, m, 0, QSCROLL_Y);
  const top = QSCROLL_Y + QSCROLL_TEXT_OFFSET;
  const bottom = QSCROLL_Y + QSCROLL_H - QSCROLL_TEXT_OFFSET;
  renderer.setScreenScissor(m.ox + QSCROLL_TEXT_LEFT * m.s, m.oy + top * m.s, QSCROLL_W * m.s, (bottom - top) * m.s);
  for (let i = 0; i < flow.qDisplay.lines.length; i++) {
    const vy = QSCROLL_Y + flow.qLabelY + i * QUESTION_ROW_H;
    if (vy + QUESTION_ROW_H <= top || vy >= bottom) continue;
    drawText(renderer, font, flow.qDisplay.lines[i], m.ox + QSCROLL_TEXT_LEFT * m.s, m.oy + vy * m.s, m.s, QUESTION_TEXT_COLOR);
  }
  renderer.clearScreenScissor();
  // Draw last: DFU adds the constellation panels after the scroll, so they paint over the question text.
  drawConstellationAnim(renderer, m);
  return true;
}

function drawSpinnerUD(renderer, m, font, x, y, value) {
  drawImg(renderer, img('CHAR02I1.IMG'), m, x, y, UD_SPINNER.w, UD_SPINNER.h);
  const [vx, vy, vw] = UD_SPINNER.value;
  alt(renderer, font, String(value), m, x + vx, y + vy, { align: 'center', w: vw });
}

function drawStats(renderer, m, font, flow) {
  drawImg(renderer, img('CHAR02I0.IMG'), m, 0, 0);
  drawStatBlock(renderer, m, font, statView(flow));
  const d = flow.derived?.() ?? null;
  if (d) {
    alt(renderer, font, d.damage, m, ...DERIVED_POS.damage);
    alt(renderer, font, d.encumbrance, m, ...DERIVED_POS.encumbrance);
    alt(renderer, font, d.spellPoints, m, ...DERIVED_POS.spellPoints);
    alt(renderer, font, d.magicResist, m, ...DERIVED_POS.magicResist);
    alt(renderer, font, d.toHit, m, ...DERIVED_POS.toHit);
    alt(renderer, font, d.hitPoints, m, ...DERIVED_POS.hitPoints);
    alt(renderer, font, d.healingRate, m, ...DERIVED_POS.healingRate);
  }
  if (flow.poolBox) drawMessageBox(renderer, m, font, layoutMessageBox(font, flow.poolBox));
  return true;
}

function drawStatBlock(renderer, m, font, view) {
  const [sx, sy, sw] = STAT_PANEL;
  STAT_KEYS_ORDER.forEach((k, i) => {
    const v = view.stats[k];
    const modified = !view.freeEdit && v !== view.rolled[k];
    alt(renderer, font, String(v), m, sx, sy + i * STAT_STEP, {
      align: 'center', w: sw,
      color: modified ? MODIFIED_STAT : DEFAULT_TEXT_COLOR,
    });
  });
  drawSpinnerUD(renderer, m, font, STAT_SPINNER_X, STAT_SPINNER_Y + view.cursor * STAT_STEP, view.pool);
}

// The summary has its own stat cursor and pool, so this view follows the screen.
export const statView = (flow) => ({
  stats: flow.stats, rolled: flow.rolledStats,
  cursor: flow.state === 'summary' ? (flow.sumStatCursor ?? 0) : flow.statCursor,
  pool: flow.state === 'summary' ? (flow.sumStatPool ?? 0) : flow.statPool,
});
const customStatView = (flow) => ({ stats: flow.custom.stats, rolled: flow.custom.stats, cursor: flow.custom.statCursor, pool: flow.custom.statPool, freeEdit: true });

function drawSkills(renderer, m, font, flow) {
  drawImg(renderer, img('CHAR03I0.IMG'), m, 0, 0);
  drawSkillBlock(renderer, m, font, flow);
  if (flow.poolBox) drawMessageBox(renderer, m, font, layoutMessageBox(font, flow.poolBox));
  return true;
}

function drawSkillBlock(renderer, m, font, flow) {
  const lr = img('CHAR03I1.IMG');
  const bonuses = flow.skillBonuses?.() ?? null;
  let idx = 0;
  for (const [group, ids] of flow.skillRows()) {
    ids.forEach((id, i) => {
      const y = SKILL_GROUP_TOP[group] + i * SKILL_ROW_STEP;
      const v = flow.skills[id];
      const modified = v !== flow.rolledSkills[id];
      alt(renderer, font, SKILL_NAMES[id], m, SKILL_LABEL_X, y);
      alt(renderer, font, String(v + (bonuses?.[id] ?? 0)), m, SKILL_VALUE_X, y, { color: modified ? MODIFIED_STAT : DEFAULT_TEXT_COLOR });
      idx++;
    });
    const sy = SKILL_SPINNER_TOP[group] + (flow.skillSel?.[group] ?? 0) * SKILL_ROW_STEP;
    drawImg(renderer, lr, m, SKILL_SPINNER_X, sy);
    const [, vy, vw] = LR_SPINNER.value;
    alt(renderer, font, String(flow.pools[group]), m, SKILL_SPINNER_X + (lr.w - vw) / 2, sy + vy, { align: 'center', w: vw });
  }
}

export function chargenHit(flow, vx, vy) {
  const inRect = ([x, y, w, h]) => vx >= x && vy >= y && vx < x + w && vy < y + h;
  const s = flow.state;
  if (s === 'name') {
    if (inRect(RECTS.randomName)) return { randomName: true };
    return inRect(RECTS.ok) ? 'confirm' : null;
  }
  if (s === 'race') {
    if (flow._raceBox) {
      const hit = messageBoxHit(flow._raceBox, vx, vy);
      if (hit === MB_BUTTONS.Yes) return { confirmRace: true };
      if (hit === MB_BUTTONS.No) return { cancelRace: true };
      return null;
    }
    if (flow.extraRacesOpen) {
      const choice = EXTRA_RACE_TEMPLATES.find((_, i) => inRect(extraRaceRow(i)));
      if (choice) return { setRace: choice.key };
      return inRect(extraRaceRow(EXTRA_RACE_TEMPLATES.length)) ? { extraRaces: false } : null;
    }
    if (inRect(EXTRA_RACES_BUTTON)) return { extraRaces: true };
    const r = raceAtProvince(vx, vy);
    if (!r) return null;
    return { setRace: r.key, describe: raceDescriptionLines(r) };
  }
  if (s === 'gender') {
    const box = flow._genderBox;
    if (!box) return null;
    const hit = messageBoxHit(box, vx, vy);
    if (hit === MB_BUTTONS.Male) return { setGender: 'male' };
    if (hit === MB_BUTTONS.Female) return { setGender: 'female' };
    return null;
  }
  if (s === 'face') {
    if (inRect(RECTS.facePrev)) return 'up';
    if (inRect(RECTS.faceNext)) return 'down';
    return inRect(RECTS.ok) ? 'confirm' : null;
  }
  if (s === 'class') {
    if (flow._classBox) {
      const hit = messageBoxHit(flow._classBox, vx, vy);
      if (hit === MB_BUTTONS.Yes) return { confirmClass: true };
      if (hit === MB_BUTTONS.No) return { cancelClass: true };
      return null;
    }
    const [ox, oy] = PICK_PANEL;
    const lx = vx - ox, ly = vy - oy;
    if (lx >= RECTS.pickPrev[0] && ly >= RECTS.pickPrev[1] && lx < RECTS.pickPrev[0] + 9 && ly < RECTS.pickPrev[1] + 9) return 'up';
    if (lx >= RECTS.pickNext[0] && ly >= RECTS.pickNext[1] && lx < RECTS.pickNext[0] + 9 && ly < RECTS.pickNext[1] + 9) return 'down';
    if (inRect(PICK_SCROLL_RECT)) return { pickBar: [vx, vy] };
    const [plx, ply, plw] = RECTS.pickList;
    if (lx >= plx && lx < plx + plw && ly >= ply) {
      const row = Math.floor((ly - ply) / (flow._classRowH || 1));
      const idx = (flow.classScroll ?? 0) + row;
      if (row >= 0 && row < LIST_ROWS && idx < flow.classRowCount()) return { setClass: idx };
    }
    return null;
  }
  if (s === 'classMethod') {
    const lx = vx - METHOD_PANEL[0], ly = vy - METHOD_PANEL[1];
    const inR = ([x, y, w, h]) => lx >= x && ly >= y && lx < x + w && ly < y + h;
    if (inR(METHOD_CHOOSE_CLASS)) return { classMethod: 'list' };
    if (inR(METHOD_CHOOSE_QUESTIONS)) return { classMethod: 'questions' };
    return null;
  }
  if (s === 'classQuestions') {
    if (flow.qConfirm) {
      const hit = flow._qBox ? messageBoxHit(flow._qBox, vx, vy) : null;
      if (hit === MB_BUTTONS.Yes) return { confirmQClass: true };
      if (hit === MB_BUTTONS.No) return { cancelQClass: true };
      return null;
    }
    if (!flow.qDisplay) return null;
    if (vy < QSCROLL_Y || vy >= QSCROLL_Y + QSCROLL_H) return null;
    const ly = vy - QSCROLL_Y;
    if (ly < QSCROLL_TEXT_OFFSET) return { qScroll: -1 };
    if (ly > QSCROLL_H - QSCROLL_TEXT_OFFSET) return { qScroll: 1 };
    let labelIndex = 0;
    for (let i = 0; i < flow.qDisplay.lines.length; i++) {
      const top = flow.qLabelY + i * QUESTION_ROW_H;
      if (ly > top && ly < top + QUESTION_ROW_H) labelIndex = i;
    }
    const { aIndex, bIndex, cIndex } = flow.qDisplay;
    if (labelIndex >= aIndex && labelIndex < bIndex) return { answerClass: 0 };
    if (labelIndex >= bIndex && labelIndex < cIndex) return { answerClass: 1 };
    if (labelIndex >= cIndex) return { answerClass: 2 };
    return null;
  }
  if (s === 'customClass') {
    const c = flow.custom;
    if (!c) return null;
    if (c.box) return { customBox: true };
    if (c.sub === 'skillPick' || c.sub === 'help') {
      const [ox, oy] = PICK_PANEL;
      const lx = vx - ox, ly = vy - oy;
      if (lx >= RECTS.pickPrev[0] && ly >= RECTS.pickPrev[1] && lx < RECTS.pickPrev[0] + 9 && ly < RECTS.pickPrev[1] + 9) return { pickStep: -1 };
      if (lx >= RECTS.pickNext[0] && ly >= RECTS.pickNext[1] && lx < RECTS.pickNext[0] + 9 && ly < RECTS.pickNext[1] + 9) return { pickStep: 1 };
      if (inRect(PICK_SCROLL_RECT)) return { pickBar: [vx, vy] };
      const [plx, ply, plw] = RECTS.pickList;
      if (lx >= plx && lx < plx + plw && ly >= ply) {
        const row = Math.floor((ly - ply) / (c._rowH || 1));
        const n = c.sub === 'help' ? HELP_TOPICS.length : (c.pickItems?.length ?? 0);
        const idx = (c.pickScroll ?? 0) + row;
        if (row >= 0 && row < LIST_ROWS && idx < n) return { pickRow: idx };
      }
      return null;
    }
    if (c.sub === 'rep') {
      const [px, py, pw, ph] = REP_PANEL;
      const lx = vx - px, ly = vy - py;
      if (lx < 0 || ly < 0 || lx >= pw || ly >= ph) return null;
      if (lx >= REP_EXIT[0] && ly >= REP_EXIT[1] && lx < REP_EXIT[0] + REP_EXIT[2] && ly < REP_EXIT[1] + REP_EXIT[3]) return { repExit: true };
      if (ly >= REP_BAR_TOP && ly <= REP_BAR_BOTTOM) return { repClick: [lx, ly] };
      return null;
    }
    if (c.sub === 'advantage' || c.sub === 'disadvantage') {
      if (c.pickList) {
        const [ox, oy] = PICK_PANEL;
        const lx = vx - ox, ly = vy - oy;
        if (lx >= RECTS.pickPrev[0] && ly >= RECTS.pickPrev[1] && lx < RECTS.pickPrev[0] + 9 && ly < RECTS.pickPrev[1] + 9) return { pickStep: -1 };
        if (lx >= RECTS.pickNext[0] && ly >= RECTS.pickNext[1] && lx < RECTS.pickNext[0] + 9 && ly < RECTS.pickNext[1] + 9) return { pickStep: 1 };
        if (inRect(PICK_SCROLL_RECT)) return { pickBar: [vx, vy] };
        const [plx, ply, plw] = RECTS.pickList;
        if (lx >= plx && lx < plx + plw && ly >= ply) {
          const row = Math.floor((ly - ply) / (c._rowH || 1));
          const idx = (c.pickScroll ?? 0) + row;
          if (row >= 0 && row < ADV_PICKER_ITEM_COUNT && idx < c.pickList.length) return { pickRow: idx };
        }
        return null;
      }
      const [px, py, pw, ph] = SPECIAL_ADV_PANEL;
      const lx = vx - px, ly = vy - py;
      if (lx < 0 || ly < 0 || lx >= pw || ly >= ph) return null;
      if (lx >= SPECIAL_ADV_ADD[0] && ly >= SPECIAL_ADV_ADD[1]
        && lx < SPECIAL_ADV_ADD[0] + SPECIAL_ADV_ADD[2] && ly < SPECIAL_ADV_ADD[1] + SPECIAL_ADV_ADD[3]) return { advAdd: true };
      if (lx >= SPECIAL_ADV_EXIT[0] && ly >= SPECIAL_ADV_EXIT[1]
        && lx < SPECIAL_ADV_EXIT[0] + SPECIAL_ADV_EXIT[2] && ly < SPECIAL_ADV_EXIT[1] + SPECIAL_ADV_EXIT[3]) return { advExit: true };
      for (const row of c._advRows ?? []) {
        if (lx >= LABEL_ORIGIN[0] && lx < LABEL_ORIGIN[0] + (row.w ?? 0)
          && ly >= row.y && ly < row.y + LABEL_HIT_HEIGHT) return { advRemove: row.index };
      }
      return null;
    }
    if (inRect(CUSTOM_EXIT)) return { customExit: true };
    if (inRect(CUSTOM_HP_UP)) return { customHp: 1 };
    if (inRect(CUSTOM_HP_DOWN)) return { customHp: -1 };
    if (inRect(CUSTOM_HELP)) return { customHelp: true };
    if (inRect(CUSTOM_ADVANTAGE)) return { customAdvantage: true };
    if (inRect(CUSTOM_DISADVANTAGE)) return { customDisadvantage: true };
    if (inRect(CUSTOM_REP)) return { customRep: true };
    for (let i = 0; i < CUSTOM_SKILL_RECTS.length; i++) if (inRect(CUSTOM_SKILL_RECTS[i])) return { customSkill: i };
    const st = statBlockHit(c.statCursor, vx, vy);
    if (st) {
      if (typeof st === 'string') return { customStatStep: st === 'plus' ? 1 : -1 };
      return { customStatCursor: st.setStatCursor };
    }
    return null;
  }
  if (s === 'bioMethod') {
    if (flow.biogRepBox) return 'confirm';
    const lx = vx - BIO_METHOD_PANEL[0], ly = vy - BIO_METHOD_PANEL[1];
    const inR = ([x, y, w, h]) => lx >= x && ly >= y && lx < x + w && ly < y + h;
    if (inR(BIO_CHOOSE_GENERATE)) return { bioMethod: 'generate' };
    if (inR(BIO_CHOOSE_QUESTIONS)) return { bioMethod: 'questions' };
    return null;
  }
  if (s === 'biography') {
    if (flow.biogRepBox) return 'confirm';
    const q = flow.biogQuestion?.();
    if (!q) return null;
    for (let i = 0; i < BIOG_BUTTONS; i++) {
      if (i >= q.answers.length) continue;
      if (inRect(biogButtonRect(i))) return { answerBiography: i };
    }
    return null;
  }
  if (s === 'reflexes') {
    for (let i = 0; i < REFLEX_COUNT; i++) if (inRect(reflexRowRect(i))) return { setReflexes: i };
    return inRect(RECTS.ok) ? 'confirm' : null;
  }
  if (s === 'stats') {
    if (flow.poolBox) return 'confirm';
    if (inRect(RECTS.reroll)) return 'reroll';
    if (inRect(RECTS.saveRoll)) return { saveRoll: true };
    if (inRect(RECTS.loadRoll)) return { loadRoll: true };
    if (inRect(RECTS.ok)) return 'confirm';
    return statBlockHit(flow.statCursor, vx, vy);
  }
  if (s === 'summary') {
    if (flow.poolBox) return 'confirm';
    if (inRect(RECTS.ok)) return 'confirm';
    if (inRect(RECTS.restart)) return { restart: true };
    if (inRect(RECTS.facePrev)) return { faceStep: -1 };
    if (inRect(RECTS.faceNext)) return { faceStep: 1 };
    for (let i = 0; i < REFLEX_COUNT; i++) {
      if (inRect(reflexRowRect(i, SUMMARY_REFLEX_ORIGIN))) return { setReflexes: i };
    }
    const st = statBlockHit(flow.sumStatCursor ?? 0, vx, vy);
    if (st) return typeof st === 'string' ? { statStep: st === 'plus' ? 1 : -1 } : st;
    return skillBlockHit(flow, vx, vy);
  }
  if (s === 'skills') {
    if (flow.poolBox) return 'confirm';
    if (inRect(RECTS.ok)) return 'confirm';
    return skillBlockHit(flow, vx, vy);
  }
  return null;
}

function statBlockHit(cursor, vx, vy) {
  const [bx, by, bw, bh] = STAT_BUTTON;
  for (let i = 0; i < STAT_KEYS_ORDER.length; i++) {
    if (vx >= bx && vx < bx + bw && vy >= by + i * STAT_STEP && vy < by + i * STAT_STEP + bh) return { setStatCursor: i };
  }
  const sy = STAT_SPINNER_Y + cursor * STAT_STEP;
  if (vx >= STAT_SPINNER_X && vx < STAT_SPINNER_X + UD_SPINNER.w) {
    if (vy >= sy && vy < sy + UD_SPINNER.up[3]) return 'plus';
    if (vy >= sy + UD_SPINNER.down[1] && vy < sy + UD_SPINNER.down[1] + UD_SPINNER.down[3]) return 'minus';
  }
  return null;
}

function skillBlockHit(flow, vx, vy) {
  let idx = 0;
  for (const [group, ids] of flow.skillRows()) {
    for (let i = 0; i < ids.length; i++) {
      const y = SKILL_GROUP_TOP[group] + i * SKILL_ROW_STEP;
      if (vx >= SKILL_LABEL_X && vx < SKILL_LABEL_X + 106 && vy >= y && vy < y + 7) return { setSkillCursor: idx };
      idx++;
    }
    const sy = SKILL_SPINNER_TOP[group] + (flow.skillSel?.[group] ?? 0) * SKILL_ROW_STEP;
    if (vy >= sy && vy < sy + 9) {
      if (vx >= SKILL_SPINNER_X && vx < SKILL_SPINNER_X + 11) return { skillStep: -1, group };
      if (vx >= SKILL_SPINNER_X + LR_SPINNER.right[0] && vx < SKILL_SPINNER_X + LR_SPINNER.right[0] + 11) return { skillStep: 1, group };
    }
  }
  return null;
}
