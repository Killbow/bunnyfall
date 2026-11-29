import { CifRciFile } from '../formats/cifRciFile.js';
import { GENDERS } from '../characters/nameHelper.js';
import { RACES, raceArt } from '../characters/races.js';
import { bitmapToColor32, toScreenOrder } from '../formats/color32Order.js';
import { playerHeadImage, headDataStamp, HEAD_RECORD } from '../characters/headPortraits.js';
import { hudScale } from './hud.js';
import { CHILDREN_FACTION_ID } from '../characters/staticNpc.js';

export const ESCORT_FACE_COUNT = 10;
export const ESCORT_MAX_FACES = 3;
export const FACTION_FACE_FILE = 'FACES.CIF';
export const FACTION_CHILDREN_FACE_FILE = 'KIDS00I0.CIF';
export const FACTION_EXTRA_FACE_FILE = 'TFAC00I0.RCI';
export const ESCORT_START_X = 8;
export const ESCORT_START_Y = 36;
export const ESCORT_SPACE_Y = 40;
export const ESCORT_SPACE_Y_SPECIAL = 50;
export const ESCORT_SPECIAL_FACE_SIZE = 48;
export { CHILDREN_FACTION_ID };

export function createFaceDetailsPerson(person, { getFactionData = null, roll = Math.random } = {}) {
  const face = {
    questUID: person.parentQuest.uid,
    targetPerson: person.symbol?.original ?? null,
    targetFoe: null,
    targetRace: person.race,
    gender: person.gender,
    isChild: (person.factionData?.id ?? 0) === CHILDREN_FACTION_ID,
    faceIndex: person.faceIndex,
    factionFaceIndex: -1,
  };
  if (person.isIndividualNPC) {
    const fd = getFactionData?.(person.factionData?.id ?? 0);
    if (fd) face.factionFaceIndex = fd.face;
  }
  if (face.isChild) {
    const variantOffset = Math.floor(roll() * 2) === 0 ? 0 : 2;
    face.faceIndex = variantOffset + face.gender;
  }
  return face;
}

export function createFaceDetailsFoe(foe, roll = Math.random) {
  return {
    questUID: foe.parentQuest.uid,
    targetPerson: null,
    targetFoe: foe.symbol?.original ?? null,
    targetRace: RACES.Breton,
    gender: foe.gender,
    isChild: false,
    faceIndex: Math.floor(roll() * ESCORT_FACE_COUNT),
    factionFaceIndex: -1,
  };
}

export function resolveFaceImage(face) {
  if (face.factionFaceIndex >= 0 && face.factionFaceIndex <= 60) {
    return { file: FACTION_FACE_FILE, record: face.factionFaceIndex, special: true };
  }
  if (face.factionFaceIndex > 60 && face.factionFaceIndex <= 502) {
    return { file: FACTION_EXTRA_FACE_FILE, record: face.factionFaceIndex, special: true };
  }
  const raceKey = face.targetRace === RACES.Redguard ? 'Redguard' : 'Breton';
  const file = face.isChild
    ? FACTION_CHILDREN_FACE_FILE
    : raceArt(raceKey, face.gender === GENDERS.Male ? 'male' : 'female').heads;
  return { file, record: face.faceIndex, special: false };
}

export function layoutEscortFaces(sizes, startY = ESCORT_START_Y) {
  const placed = [];
  let count = 0;
  let y = startY;
  for (const size of sizes) {
    if (count++ >= ESCORT_MAX_FACES) { placed.push({ x: 0, y: 0, enabled: false }); continue; }
    placed.push({ x: ESCORT_START_X, y, enabled: true });
    y += ESCORT_SPACE_Y < (size?.h ?? 0) ? ESCORT_SPACE_Y_SPECIAL : ESCORT_SPACE_Y;
  }
  return placed;
}

export const ESCORT_TOUCH_AIR = 8;
export const ESCORT_MEASURE_EVERY = 30;

export function escortStartY({ clearPx = 0, scale = 1 } = {}) {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const clearNative = Math.ceil((Number(clearPx) || 0) / s);
  return Math.max(ESCORT_START_Y, clearNative);
}

function touchRowClearPx(canvas, scale) {
  const doc = globalThis.document;
  const viewWidth = Number(globalThis.innerWidth) || canvas.width;
  const viewHeight = Number(globalThis.innerHeight) || canvas.height;
  if (!doc?.querySelectorAll || !viewWidth || !viewHeight) return 0;
  const perCssX = canvas.width / viewWidth;
  const perCssY = canvas.height / viewHeight;
  const columnLeft = (ESCORT_START_X * scale) / perCssX;
  const columnRight = ((ESCORT_START_X + ESCORT_SPECIAL_FACE_SIZE) * scale) / perCssX;
  let rowBottom = 0;
  for (const press of doc.querySelectorAll('.dftouch-btn')) {
    const r = press.getBoundingClientRect?.();
    if (!r || !(r.width > 0) || !(r.height > 0)) continue;
    const crossesColumn = r.left < columnRight && r.right > columnLeft;
    if (crossesColumn && r.top < viewHeight / 2) rowBottom = Math.max(rowBottom, r.bottom);
  }
  return rowBottom > 0 ? (rowBottom + ESCORT_TOUCH_AIR) * perCssY : 0;
}

let _deps = null;
export function escortHeadKey(face) {
  if (!face || face.isChild || face.factionFaceIndex >= 0) return null;
  const g = headDataStamp();
  const race = Object.keys(RACES).find((k) => RACES[k] === face.targetRace) ?? 'Breton';
  return g ? `mwhead#escort#${race}|${face.gender === GENDERS.Female ? 'female' : 'male'}|${face.faceIndex | 0}|${g}` : null;
}
const ESCORT_HEAD_PX = 4;
function escortHead(face, key) {
  const race = Object.keys(RACES).find((k) => RACES[k] === face.targetRace) ?? 'Breton';
  const gender = face.gender === GENDERS.Female ? 'female' : 'male';
  return playerHeadImage({ race, gender, faceIndex: face.faceIndex | 0, npc: true }, { px: HEAD_RECORD.w * ESCORT_HEAD_PX, ph: HEAD_RECORD.h * ESCORT_HEAD_PX, renderer: _deps.renderer })
    .then((img) => {
      if (!img || !_deps) return null;
      if (!_textures.has(key)) _textures.set(key, { tex: _deps.renderer.uploadTexture('img', key, toScreenOrder(img)), w: HEAD_RECORD.w, h: HEAD_RECORD.h });
      return _textures.get(key);
    }, () => null);
}

let _faces = [];
let _panels = [];
const _files = new Map();
const _textures = new Map();
let _warned = false;
let _headStamp = 0;
let _questAway = () => false;
let _questGone = () => false;
let _startY = ESCORT_START_Y;
let _measureTick = -1;
let _measuredView = '';

function _loadFile(file) {
  let p = _files.get(file);
  if (!p) {
    p = (async () => {
      const cif = new CifRciFile();
      cif.load(await _deps.fetchBytes(file), file, _deps.palette);
      return cif;
    })();
    _files.set(file, p);
  }
  return p;
}

function refreshFaces() {
  if (!_deps) { _panels = _faces.map(() => null); return; }
  _headStamp = headDataStamp();
  _panels = _faces.map((face) => {
    const { file, record, special } = resolveFaceImage(face);
    const head = escortHeadKey(face);
    const panel = { special, img: (head && _textures.get(head)) || (_textures.get(`${file}#${record}`) ?? null) };
    if (head && !_textures.has(head)) escortHead(face, head).then((img) => { if (img) panel.img = img; });
    if (!panel.img) {
      _loadFile(file).then((cif) => {
        const key = `${file}#${record}`;
        if (!_textures.has(key)) {
          const bmp = cif.getDFBitmap(record, 0);
          _textures.set(key, {
            tex: _deps.renderer.uploadTexture('cif', key, bitmapToColor32(bmp, _deps.palette)),
            w: bmp.width, h: bmp.height,
          });
        }
        if (!(head && _textures.has(head))) panel.img = _textures.get(key);
      }).catch((e) => {
        if (!_warned) { _warned = true; console.warn('[escortFaces] face art unavailable:', e?.message ?? e); }
      });
    }
    return panel;
  });
}

export function initEscortFaces(deps) {
  _deps = deps;
  _faces = [];
  _panels = [];
  _files.clear();
  _textures.clear();
  _warned = false;
  _startY = ESCORT_START_Y;
  _measureTick = -1;
  _measuredView = '';
}

export function addEscortFace(resource, roll = Math.random) {
  _faces.push(resource.isFoe
    ? createFaceDetailsFoe(resource, roll)
    : createFaceDetailsPerson(resource, { getFactionData: _deps?.getFactionData, roll }));
  refreshFaces();
}

export function dropEscortFace(resource) {
  const uid = resource.parentQuest.uid;
  const sym = resource.symbol?.original ?? null;
  _faces = _faces.filter((face) => !(face.questUID === uid
    && (resource.isFoe ? face.targetFoe === sym : face.targetPerson === sym)));
  refreshFaces();
}

export function clearEscortFaces() {
  _faces = [];
  _panels = [];
}

export function setEscortQuestAway(questAway) {
  _questAway = questAway ?? (() => false);
}

export function setEscortQuestGone(questGone) {
  _questGone = questGone ?? (() => false);
}

export function escortQuestEnded(quest) {
  if (!quest) return;
  _faces = _faces.filter((face) => face.questUID !== quest.uid);
  refreshFaces();
}

export function getEscortFacesSaveData() {
  return _faces.filter((f) => !_questGone(f.questUID)).map((f) => ({ ...f }));
}

export function restoreEscortFacesSaveData(faces) {
  if (!faces) { clearEscortFaces(); return; }
  _faces = faces.map((f) => ({ ...f }));
  refreshFaces();
}

export function drawEscortFaces(renderer, canvas) {
  if (!_panels.length) return;
  if (headDataStamp() !== _headStamp) refreshFaces();
  // The column anchors to the screen origin scaled by hudScale, not to the letterboxed native box.
  const m = { s: hudScale(canvas.width, canvas.height) };
  measureStart(canvas, m.s);
  for (const { panel, size, place } of shownColumn()) {
    if (!panel?.img || !place.enabled || !size) continue;
    renderer.drawScreenQuad(panel.img.tex, {
      x: place.x * m.s, y: place.y * m.s,
      w: size.w * m.s, h: size.h * m.s,
    });
  }
}

function shownColumn() {
  // A set-aside quest's faces are hidden, not dropped, because a reclaim never re-runs its add face.
  const panels = _panels.filter((_, i) => !_questAway(_faces[i]?.questUID) && !_questGone(_faces[i]?.questUID));
  const sizes = panels.map((p) => (p?.special
    ? { w: ESCORT_SPECIAL_FACE_SIZE, h: ESCORT_SPECIAL_FACE_SIZE }
    : (p?.img ? { w: p.img.w, h: p.img.h } : null)));
  const placed = layoutEscortFaces(sizes, _startY);
  return panels.map((panel, i) => ({ panel, size: sizes[i], place: placed[i] }));
}

function measureStart(canvas, scale) {
  const view = `${globalThis.innerWidth}x${globalThis.innerHeight}x${canvas.width}x${canvas.height}`;
  if (view !== _measuredView) {
    _measuredView = view;
    _measureTick = -1;
  }
  _measureTick = (_measureTick + 1) % ESCORT_MEASURE_EVERY;
  if (_measureTick !== 0) return;
  _startY = escortStartY({ clearPx: touchRowClearPx(canvas, scale), scale });
}

export function escortFacesBottom() {
  let bottom = 0;
  for (const { panel, size, place } of shownColumn()) {
    if (panel?.img && place.enabled && size) bottom = Math.max(bottom, place.y + size.h);
  }
  return bottom;
}

export const _escortFaces = () => _faces;
