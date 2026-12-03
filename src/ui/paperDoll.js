import { shownEquipTable } from '../characters/lookHidden.js';
import { createDollTracker, dollBackPixels, dollPieceKind } from './paperDollBack.js';
import { backPieceOf, loadBackPieces } from './dollBackPieces.js';
import { ImgFile } from '../formats/imgFile.js';
import { packImgTexture } from './packArt.js';
import { racialPaperDollBackground, racialOverrideHeadArt, racialSuppressPaperDollBodyAndItems } from '../afflictions/vampirism.js';
import { CifRciFile } from '../formats/cifRciFile.js';
import { getBool } from '../platform/settings.js';
import { EQUIP_SLOTS, equipTableOf, getItemHands, ITEM_HANDS } from '../characters/equip.js';
import { getTemplate, paperdollOrder } from '../characters/paperdoll.js';
import { applyDyeToIndex, DYE_TARGETS, DYE_COLORS, CLOTHING_DYES } from '../characters/dyes.js';
import { decodedTextureTopDown, preloadTextureRecord, textureReplacementRect, hasTextureReplacement } from '../render/textureReplacement.js';
import { pdeGapFillOn } from '../systems/modPacks/modPacks.js';
import { pdeGap, recolourMetal, learnMetalRamp, PDE_REFERENCE_RECORDS } from '../systems/modPacks/pdeGapFill.js';
import { dfmodImgImage, dfmodCifRciImage, dfmodCifRciRect, dfmodGeneration, resampleRgba, dfmodCarriesDollArt } from '../mods/dfmodTextures.js';
import { itemDyeColor, itemDyeTarget } from '../items/itemDye.js';
import { ARTIFACT_MALE_TEXTURE_ARCHIVE, ARTIFACT_FEMALE_TEXTURE_ARCHIVE } from '../items/loot.js';
import { customItemClass } from '../mods/rriItems.js';
import { ownItemImage } from '../items/itemTemplates.js';
import { clampArmorVariant, armorArchive, HUMAN_MORPHOLOGY, BODY_MORPHOLOGY, ARMOR_MATERIAL } from '../items/armorMaterials.js';
import { isRoxFace, wearsRox, classicFaceRecord, ROX_HEAD_RECT } from '../characters/roxArgonians.js';
import { roxRgba, roxHeadUrl, roxBodyUrl } from './roxArgonianArt.js';
import { raceArt, FACES_PER_RACE, raceByKey } from '../characters/races.js';
import { dollRaceOf, ownDollHead, ownDollBody } from '../characters/raceDolls.js';
import { drawnPiece } from '../net/appearanceLaw.js';
import { ownSkinArt } from '../characters/customSkins.js';

export const PAPERDOLL_W = 110;
export const PAPERDOLL_H = 184;
export const PAPERDOLL_ORIGIN = Object.freeze([200, 8]);
export const dollXY = (off) => (off?.paperdoll ? [off.x, off.y] : [(off?.x ?? 0) - PAPERDOLL_ORIGIN[0], (off?.y ?? 0) - PAPERDOLL_ORIGIN[1]]);
export const BG_SUBRECT = Object.freeze([8, 7, 110, 184]);
export const WAIST_HEIGHT = 40;
export const ARMOR_LABEL_POS = Object.freeze([[70, 12], [20, 38], [86, 38], [12, 58], [6, 90], [18, 120], [22, 168]]);
export const MATERIAL_DYES = Object.freeze([
  DYE_COLORS.Iron, DYE_COLORS.Steel, DYE_COLORS.Silver, DYE_COLORS.Elven, DYE_COLORS.Dwarven,
  DYE_COLORS.Mithril, DYE_COLORS.Adamantium, DYE_COLORS.Ebony, DYE_COLORS.Orcish, DYE_COLORS.Daedric,
]);
const CLOAK_TEMPLATES = new Set([154, 155, 191, 192]);
export { CLOTHING_DYES };

const CONTEXT_BG = Object.freeze({ town: 'SCBG04I0.IMG', dungeon: 'SCBG07I0.IMG', graveyard: 'SCBG08I0.IMG' });

export const REGION_BACKGROUND_CHARS = Object.freeze([
  '3', '1', '2', '2', '2', '0', '5', '1', '5', '2', '1', '1', '2', '2', '2', '0',
  '2', '0', '2', '2', '3', '0', '5', '6', '2', '2', '2', '2', '0', '0', '0', '0',
  '0', '6', '6', '6', '0', '6', '6', '0', '6', '0', '0', '3', '3', '3', '3', '3',
  '3', '5', '5', '5', '5', '1', '3', '3', '3', '2', '0', '0', '2', '3',
]);

/**
 * @param {string} raceBackground
 * @param {{enabled?:boolean, region?:number, regionCount?:number, inTown?:boolean, inDungeon?:boolean, inGraveyard?:boolean}} where
 */
export function paperDollBackground(raceBackground, {
  enabled = getBool('GUI', 'EnableGeographicBackgrounds'),
  region = -1, regionCount = REGION_BACKGROUND_CHARS.length,
  inTown = false, inDungeon = false, inGraveyard = false,
} = {}) {
  if (!enabled) return raceBackground;
  if (region < 0 || region >= regionCount || region >= REGION_BACKGROUND_CHARS.length) return raceBackground;
  if (inTown) return CONTEXT_BG.town;
  if (inDungeon) return CONTEXT_BG.dungeon;
  if (inGraveyard) return CONTEXT_BG.graveyard;
  return `SCBG0${REGION_BACKGROUND_CHARS[region]}I0.IMG`;
}

export { clampArmorVariant };

export function paperdollItemImage(worn, { gender = 'male', race = 'Breton' } = {}) {
  const item = drawnPiece(worn);
  const morph = raceByKey(race)?.morphologyIndex ?? HUMAN_MORPHOLOGY;
  const t = getTemplate(item.templateIndex);
  if (!t) return null;
  const cls = customItemClass(item.templateIndex);
  if (cls) {
    const bodyArchive = armorArchive(gender, morph);
    const archive = cls.inventoryTextureArchive ?? bodyArchive;
    let record = cls.inventoryTextureRecord ? cls.inventoryTextureRecord(item, { playerTextureArchive: bodyArchive }) : t.playerTextureRecord;
    if (item.group === 'Weapons' && item.equipSlot === EQUIP_SLOTS.RightHand && getItemHands(item) === ITEM_HANDS.Either) record += 1;
    const m = item.material ?? 0;
    const dye = item.group === 'Weapons' ? (MATERIAL_DYES[m] ?? DYE_COLORS.Unchanged) : (m >= ARMOR_MATERIAL.Iron ? MATERIAL_DYES[m - ARMOR_MATERIAL.Iron] ?? DYE_COLORS.Unchanged : DYE_COLORS.Unchanged);
    return { archive, record, dye, target: DYE_TARGETS.WeaponsAndArmor };
  }
  if (item.artifact && Number.isFinite(item.playerTextureRecord) && (item.group === 'Armor' || item.group === 'Weapons')) {
    let record = item.playerTextureRecord;
    if (item.group === 'Weapons' && item.equipSlot === EQUIP_SLOTS.RightHand && getItemHands(item) === ITEM_HANDS.Either) record += 1;
    return { archive: gender === 'female' ? ARTIFACT_FEMALE_TEXTURE_ARCHIVE : ARTIFACT_MALE_TEXTURE_ARCHIVE, record, dye: itemDyeColor(item), target: itemDyeTarget(item) };
  }
  const variants = t.variants ?? 0;
  if (item.group === 'MensClothing' || item.group === 'WomensClothing') {
    let record = t.playerTextureRecord;
    if (variants > 0) record += (CLOAK_TEMPLATES.has(item.templateIndex) ? 1 : 0) + Math.min(item.variant ?? 0, variants - 1);
    return { archive: t.playerTextureArchive + morph, record, dye: item.dye ?? DYE_COLORS.Blue, target: DYE_TARGETS.Clothing };
  }
  if (item.group === 'Armor') {
    const archive = armorArchive(gender, morph);
    const m = item.material ?? 0;
    let record = t.playerTextureRecord;
    if (variants > 0) record += clampArmorVariant(item.templateIndex, m, item.variant ?? 0);
    const dye = m >= ARMOR_MATERIAL.Iron ? MATERIAL_DYES[m - ARMOR_MATERIAL.Iron] ?? DYE_COLORS.Unchanged : DYE_COLORS.Unchanged;
    return { archive, record, dye, target: DYE_TARGETS.WeaponsAndArmor };
  }
  if (item.group === 'Weapons') {
    const own = ownItemImage(item, { forPaperDoll: true });
    if (own) return { archive: own.archive, record: own.record, dye: MATERIAL_DYES[item.material ?? 0] ?? DYE_COLORS.Unchanged, target: DYE_TARGETS.WeaponsAndArmor };
    let record = t.playerTextureRecord;
    if (item.equipSlot === EQUIP_SLOTS.RightHand && getItemHands(item) === ITEM_HANDS.Either) record += 1;
    return { archive: t.playerTextureArchive, record, dye: MATERIAL_DYES[item.material ?? 0] ?? DYE_COLORS.Unchanged, target: DYE_TARGETS.WeaponsAndArmor };
  }
  if (item.group === 'Jewellery' && (item.equipSlot ?? -1) > 11) {
    return { archive: t.playerTextureArchive, record: t.playerTextureRecord, dye: null, target: null };
  }
  return null;
}

let _art = null;
let _live = null;
let _pixels = null;
/** @type {Set<() => void>} */
const _onComposed = new Set();
export const onPaperDollComposed = (/** @type {() => void} */ f) => { _onComposed.add(f); return () => { _onComposed.delete(f); }; };
let _composedGen = -1;
let _staleTried = -1;
export const paperDollStale = () => {
  const gen = dfmodGeneration();
  if (!_art || !_deps || _refreshing || _composedGen === gen || _staleTried === gen) return false;
  _staleTried = gen;
  return true;
};
let _layout = [];
let _deps = null;
let _version = 0;
let _refreshing = false;
let _pending = null;

let _identity = null;
let _ident = null;
export const paperDollIdentityKey = ({ race = 'Breton', gender = 'male', faceIndex = 0, context = 'town', where = null } = {}) =>
  `${race}|${gender}|${faceIndex}|${context}|${where?.region ?? -1}`;

export function paperDollIdentityDrift(entity, ident = _ident) {
  if (!ident) return null;
  const want = {
    ...ident,
    race: dollRaceOf(entity),
    gender: entity?.gender ?? 'male',
    faceIndex: entity?.faceIndex ?? 0,
  };
  return paperDollIdentityKey(want) === paperDollIdentityKey(ident) ? null : want;
}

async function loadArtSet(deps, { race = 'Breton', gender = 'male', faceIndex = 0, context = 'town', where = null } = {}) {
  const { fetchBytes, palette } = deps;
  const art = raceArt(race, gender);
  const [unclothed, clothed] = art.body;
  const loadImgBmp = async (name) => {
    const img = new ImgFile();
    img.load(await fetchBytes(name), name, palette);
    const bmp = img.getDFBitmap();
    return { bmp, off: img.imageOffset, name, alt: await dfmodAlt(dfmodImgImage(name), bmp) };
  };
  const face = new CifRciFile();
  face.load(await fetchBytes(art.heads), art.heads, palette);
  const rox = isRoxFace(race, faceIndex);
  const fi = rox ? classicFaceRecord(faceIndex) : Math.max(0, Math.min(FACES_PER_RACE - 1, faceIndex | 0));
  const headBmp = face.getDFBitmap(fi, 0);
  const set = {
    palette,
    bg: await loadImgBmp(paperDollBackground(art.background, {
      inTown: context === 'town', inDungeon: context === 'dungeon', inGraveyard: context === 'graveyard',
      region: where?.region ?? -1, regionCount: where?.regionCount ?? REGION_BACKGROUND_CHARS.length,
    })),
    nude: await loadImgBmp(unclothed),
    clothed: await loadImgBmp(clothed),
    head: { bmp: headBmp, off: face.getOffset(fi), alt: await dfmodAlt(dfmodCifRciImage(art.heads, fi, 0), headBmp), rect: dfmodCifRciRect(art.heads, fi, 0) },
  };
  if (rox) {
    const [h, n, c] = await Promise.all([roxRgba(roxHeadUrl(gender, faceIndex)), roxRgba(roxBodyUrl(gender, false)), roxRgba(roxBodyUrl(gender, true))]);
    if (h) { set.head.alt = h; set.head.rect = { ...ROX_HEAD_RECT }; }
    if (n) set.nude.alt = n;
    if (c) set.clothed.alt = c;
  }
  const own = ownDollHead(race, gender, faceIndex);
  if (own) {
    const [h, n, c] = await Promise.all([roxRgba(own.url), roxRgba(ownDollBody(race, gender, faceIndex, false)), roxRgba(ownDollBody(race, gender, faceIndex, true))]);
    if (h) { set.head.alt = h; set.head.rect = { ...own.rect }; }
    if (n) set.nude.alt = n;
    if (c) set.clothed.alt = c;
  }
  return set;
}

async function dfmodAlt(pending, bmp) {
  try {
    const img = await pending;
    return img && bmp?.width ? img : null;
  } catch { return null; }
}
export function altBox(holder) {
  const r = holder.rect;
  return r ? { width: r.width, height: r.height, off: { x: r.x, y: r.y, paperdoll: true } } : { width: holder.bmp.width, height: holder.bmp.height, off: holder.off };
}
function altAt(holder, S) {
  holder._altFit ??= new Map();
  const box = altBox(holder);
  if (!holder._altFit.has(S)) holder._altFit.set(S, resampleRgba(holder.alt, Math.round(box.width * S), Math.round(box.height * S)).data);
  return holder._altFit.get(S);
}

export const PAPERDOLL_HD_SCALE = 4;
const composeScale = () => (dfmodCarriesDollArt() ? PAPERDOLL_HD_SCALE : 1);

export async function preloadPaperDollArt(deps, ident = {}) {
  const { race = 'Breton', gender = 'male' } = ident;
  const key = `${paperDollIdentityKey(ident)}#${dfmodGeneration()}`;
  if (_art && _identity === key) return;
  try {
    _art = await loadArtSet(deps, ident);
    _identity = key;
    _ident = { ...ident };
    _deps = { ...deps, gender, race };
    if (_live) { deps.renderer?.releaseTexture?.('img', _live.key); }
    _live = null;
    _pixels = null;
    _layout = [];
  } catch { console.warn('[paperdoll] BODY/FACE/SCBG art unavailable; the panel stays bare'); }
}

export const preloadPaperDollForEntity = (deps, entity, context = 'town') =>
  preloadPaperDollArt(deps, {
    race: dollRaceOf(entity), gender: entity?.gender ?? 'male',
    faceIndex: entity?.faceIndex ?? 0, context,
  });
export const paperDollArtLoaded = () => !!_art;

function blit(out, img, palette, { rows = null, remap = null, atOffset = null, under = null, S = 1 } = {}) {
  if (img.alt) {
    const box = altBox(img);
    const k = box.height / img.bmp.height;
    const [y0, y1] = rows ?? [0, img.bmp.height];
    blitRgba(out, { bmp: { width: Math.round(box.width * S), height: Math.round(box.height * S), rgba: altAt(img, S), scale: S }, off: box.off }, { atOffset: img.rect ? null : atOffset, rows: [Math.round(y0 * k * S), Math.round(y1 * k * S)], S });
    return;
  }
  const [orgX, orgY] = PAPERDOLL_ORIGIN;
  const off = atOffset ?? img.off;
  const px = off.x - orgX, py = off.y - orgY;
  const { width, height, data } = img.bmp;
  const [y0, y1] = rows ?? [0, height];
  const OW = PAPERDOLL_W * S;
  for (let y = y0; y < y1; y++) {
    const dy = py + y;
    if (dy < 0 || dy >= PAPERDOLL_H) continue;
    for (let x = 0; x < width; x++) {
      const dx = px + x;
      if (dx < 0 || dx >= PAPERDOLL_W) continue;
      let idx = data[y * width + x];
      if (idx === 0) continue;
      let r, g, b, a = 255, fromUnder = false;
      if (idx === 0xff) {
        if (!under) continue;
        fromUnder = true;
      } else {
        if (remap) idx = remap(idx);
        const c = palette.get(idx);
        r = c.r; g = c.g; b = c.b;
      }
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; i++) {
          const o = ((dy * S + j) * OW + dx * S + i) * 4;
          if (fromUnder) { out[o] = under[o]; out[o + 1] = under[o + 1]; out[o + 2] = under[o + 2]; out[o + 3] = under[o + 3]; continue; }
          out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = a;
        }
      }
    }
  }
}

function blitRgba(out, img, { atOffset = null, under = null, rows = null, S = 1 } = {}) {
  const off = atOffset ?? img.off;
  const [dpx, dpy] = dollXY(off);
  const { width, height, rgba } = img.bmp;
  if (!rgba) return;
  const f = S / (img.bmp.scale ?? 1);
  const OW = PAPERDOLL_W * S, OH = PAPERDOLL_H * S;
  const px = Math.round(dpx * S), py = Math.round(dpy * S);
  const dw = Math.round(width * f), dh = Math.round(height * f);
  if (under && img.mask?.rgba) {
    const { width: mw, height: mh, rgba: m } = img.mask;
    const mf = dw / mw;
    for (let Y = 0; Y < Math.round(mh * mf); Y++) {
      const dy = py + Y;
      if (dy < 0 || dy >= OH) continue;
      const y = Math.min(mh - 1, Math.floor(Y / mf));
      for (let X = 0; X < Math.round(mw * mf); X++) {
        const dx = px + X;
        const x = Math.min(mw - 1, Math.floor(X / mf));
        if (dx < 0 || dx >= OW || m[(y * mw + x) * 4 + 3] === 0) continue;
        const o = (dy * OW + dx) * 4;
        out[o] = under[o]; out[o + 1] = under[o + 1]; out[o + 2] = under[o + 2]; out[o + 3] = under[o + 3];
      }
    }
  }
  const [r0, r1] = rows ?? [0, height];
  for (let Y = Math.round(r0 * f); Y < Math.min(dh, Math.round(r1 * f)); Y++) {
    const dy = py + Y;
    if (dy < 0 || dy >= OH) continue;
    const y = Math.min(height - 1, Math.floor(Y / f));
    for (let X = 0; X < dw; X++) {
      const dx = px + X;
      if (dx < 0 || dx >= OW) continue;
      const x = Math.min(width - 1, Math.floor(X / f));
      const si = (y * width + x) * 4;
      const a = rgba[si + 3];
      if (a === 0) continue;
      const o = (dy * OW + dx) * 4;
      if (a === 255) { out[o] = rgba[si]; out[o + 1] = rgba[si + 1]; out[o + 2] = rgba[si + 2]; out[o + 3] = 255; continue; }
      const k = a / 255;
      out[o] = rgba[si] * k + out[o] * (1 - k);
      out[o + 1] = rgba[si + 1] * k + out[o + 1] * (1 - k);
      out[o + 2] = rgba[si + 2] * k + out[o + 2] * (1 - k);
      out[o + 3] = 255;
    }
  }
}

const _overrideArt = new Map();
async function loadOverrideArt(file, record, deps, palette) {
  const key = `${file}#${record}#${dfmodGeneration()}`;
  if (_overrideArt.has(key)) return _overrideArt.get(key);
  let art = null;
  try {
    if (file.endsWith('.CIF')) {
      const cif = new CifRciFile();
      cif.load(await deps.fetchBytes(file), file, palette);
      art = { bmp: cif.getDFBitmap(record, 0), off: cif.getOffset(record) };
      art.alt = await dfmodAlt(dfmodCifRciImage(file, record, 0), art.bmp);
      art.rect = dfmodCifRciRect(file, record, 0);
    } else {
      const img = new ImgFile();
      img.load(await deps.fetchBytes(file), file, palette);
      art = { bmp: img.getDFBitmap(), off: img.imageOffset };
      art.alt = await dfmodAlt(dfmodImgImage(file), art.bmp);
    }
    if (!art.bmp?.width) art = null;
  } catch { console.warn('[paperdoll] override art unavailable:', key); art = null; }
  _overrideArt.set(key, art);
  return art;
}

function fitSkin(out, OW, OH, w, h, rgba) {
  const k = Math.min(OW / w, OH / h);
  const dw = Math.max(1, Math.floor(w * k)), dh = Math.max(1, Math.floor(h * k));
  const x0 = Math.floor((OW - dw) / 2), y0 = OH - dh;
  for (let y = 0; y < dh; y++) {
    const sy = Math.min(h - 1, Math.floor(y / k));
    for (let x = 0; x < dw; x++) {
      const sx = Math.min(w - 1, Math.floor(x / k));
      const si = (sy * w + sx) * 4, a = rgba[si + 3];
      if (!a) continue;
      const o = ((y0 + y) * OW + x0 + x) * 4;
      if (a === 255) { out[o] = rgba[si]; out[o + 1] = rgba[si + 1]; out[o + 2] = rgba[si + 2]; out[o + 3] = 255; continue; }
      const f = a / 255;
      out[o] = Math.round(rgba[si] * f + out[o] * (1 - f)); out[o + 1] = Math.round(rgba[si + 1] * f + out[o + 1] * (1 - f)); out[o + 2] = Math.round(rgba[si + 2] * f + out[o + 2] * (1 - f)); out[o + 3] = 255;
    }
  }
}

async function composeDoll(art, deps, entity, { background = true, scale: S = 1, back = false } = {}) {
  const OW = PAPERDOLL_W * S, OH = PAPERDOLL_H * S;
  const out = new Uint8Array(OW * OH * 4);
  let track = null;
  const layout = [];
  const bgOverrideName = racialPaperDollBackground(entity);
  const suppress = racialSuppressPaperDollBodyAndItems(entity);
  const bgOverride = bgOverrideName ? await loadOverrideArt(bgOverrideName, 0, deps, art.palette) : null;
  const bg = (bgOverride ?? art.bg).bmp;
  const bgHolder = bgOverride ?? art.bg;
  const bgAlt = bgHolder.alt ? altAt(bgHolder, S) : null;
  const BW = bg.width * S;
  for (let y = 0; background && y < OH; y++) {
    for (let x = 0; x < OW; x++) {
      const o = (y * OW + x) * 4;
      if (bgAlt) {
        const si = ((y + BG_SUBRECT[1] * S) * BW + (x + BG_SUBRECT[0] * S)) * 4;
        out[o] = bgAlt[si]; out[o + 1] = bgAlt[si + 1]; out[o + 2] = bgAlt[si + 2]; out[o + 3] = 255;
        continue;
      }
      const idx = bg.data[(Math.floor(y / S) + BG_SUBRECT[1]) * bg.width + (Math.floor(x / S) + BG_SUBRECT[0])];
      const c = art.palette.get(idx);
      out[o] = c.r; out[o + 1] = c.g; out[o + 2] = c.b; out[o + 3] = 255;
    }
  }
  // The background alone, so an item's mask pixels (0xff) cut through to it, as hair under a helm is erased.
  const under = out.slice();
  const skinArt = entity?.skinArt ?? (entity?.isPlayer === true ? ownSkinArt() : null);
  if (skinArt) {
    fitSkin(out, OW, OH, skinArt.w, skinArt.h, skinArt.front);
    let skinBack = null;
    if (back) { skinBack = under.slice(); fitSkin(skinBack, OW, OH, skinArt.w, skinArt.h, skinArt.back); }
    return { out, layout: [], bgSize: [bg.width, bg.height], width: OW, height: OH, back: skinBack };
  }
  if (back) track = createDollTracker(out, OW, OH);
  const table = shownEquipTable(equipTableOf(entity));
  const worn = table.filter(Boolean).map((it) => ({ it, t: getTemplate(it.templateIndex) })).filter((w) => w.t);
  for (const slot of suppress ? [] : [EQUIP_SLOTS.Cloak2, EQUIP_SLOTS.Cloak1]) {
    const it = table[slot];
    if (!it || !CLOAK_TEMPLATES.has(it.templateIndex)) continue;
    const t = getTemplate(it.templateIndex);
    const img = await loadRecord(t.playerTextureArchive + (raceByKey(deps.race)?.morphologyIndex ?? HUMAN_MORPHOLOGY), t.playerTextureRecord, deps.getTexture, itemDyeColor(it), S, art.palette);
    if (img) {
      if (img.bmp?.rgba) blitRgba(out, img, { under, S });
      else blit(out, img, art.palette, { remap: (i) => applyDyeToIndex(i, it.dye ?? DYE_COLORS.Blue, DYE_TARGETS.Clothing), under, S });
      layout.push({ slot: it.equipSlot ?? slot, img });
      track?.mark('lining', 'cloak');
    }
    break;
  }
  if (!suppress) {
    blit(out, art.nude, art.palette, { S });
    const female = deps.gender === 'female';
    track?.mark('body', female ? 'body-f' : 'body-m');
    const split = WAIST_HEIGHT;
    // DFU hangs the censor welds off this setting, which ships false; the nude body above is drawn either way.
    if (!getBool('ChildGuard', 'PlayerNudity')) {
      if (!table[EQUIP_SLOTS.ChestClothes] && !table[EQUIP_SLOTS.ChestArmor]) blit(out, art.clothed, art.palette, { rows: [0, split], S });
      if (!table[EQUIP_SLOTS.LegsClothes]) blit(out, art.clothed, art.palette, { rows: [split, art.clothed.bmp.height], S });
      track?.mark('weld');
    }
    const headOv = racialOverrideHeadArt(entity);
    let headArt = headOv ? await loadOverrideArt(headOv.file, headOv.record, deps, art.palette) : null;
    if (headArt && headOv.file === 'VAMP00I0.CIF' && wearsRox(entity)) {
      const v = await roxRgba(roxHeadUrl(entity.gender, entity.faceIndex, true));
      if (v) headArt = { bmp: headArt.bmp, off: headArt.off, alt: v, rect: { ...ROX_HEAD_RECT } };
    }
    blit(out, headArt ?? art.head, art.palette, { S });
    // Argonians have no hair to show; every other head gets a hair back, tinted with its own colour.
    track?.mark('head', raceByKey(deps.race)?.morphologyIndex === BODY_MORPHOLOGY.Argonian ? null : female ? 'hair-f' : 'hair-m');
  }
  const ordered = suppress ? [] : paperdollOrder(worn.map((w) => ({ ...w.it, drawOrder: w.t.drawOrderOrEffect })));
  for (const it of ordered) {
    const res = paperdollItemImage(it, { gender: deps.gender, race: deps.race });
    if (!res) continue;
    const img = await loadRecord(res.archive, res.record, deps.getTexture, itemDyeColor(drawnPiece(it)), S, art.palette);
    if (!img) continue;
    if (img.bmp?.rgba) { blitRgba(out, img, { under, S }); layout.push({ slot: it.equipSlot, img }); track?.mark(dollPieceKind(it.equipSlot), backPieceOf(it)); continue; }
    const remap = res.target == null ? null : (i) => applyDyeToIndex(i, res.dye, res.target);
    blit(out, img, art.palette, { remap, under, S });
    layout.push({ slot: it.equipSlot, img });
    track?.mark(dollPieceKind(it.equipSlot), backPieceOf(it));
  }
  track?.finish();
  return { out, layout, bgSize: [bg.width, bg.height], width: OW, height: OH, back: track ? dollBackPixels(out, track, await loadBackPieces()) : null };
}

export async function refreshPaperDoll(entity) {
  if (!_art || !_deps) return;
  if (_refreshing) { _pending = entity; return; }
  _refreshing = true;
  try {
    // The latch is up, so these awaits cannot re-enter; a failed reload leaves the old art in place.
    const drift = paperDollIdentityDrift(entity);
    if (drift) await preloadPaperDollArt(_deps, drift);
    else if (_ident && !_identity?.endsWith(`#${dfmodGeneration()}`)) await preloadPaperDollArt(_deps, _ident);
    const gen = dfmodGeneration();
    const overrideName = racialPaperDollBackground(entity);
    const bgName = overrideName && await loadOverrideArt(overrideName, 0, _deps, _art.palette) ? overrideName : _art.bg.name;
    const packBg = bgName ? await packImgTexture(_deps.renderer, bgName) : null;
    // A worn UI pack's backdrop is drawn under the doll, so it composes on nothing and masked pixels stay clear.
    const { out, layout, bgSize, width: OW, height: OH } = await composeDoll(_art, _deps, entity, { background: !packBg, scale: composeScale() });
    const key = `paperdoll_v${++_version}`;
    const prevKey = _live?.key ?? null;
    _pixels = { width: OW, height: OH, rgba: out, version: _version, density: OW / PAPERDOLL_W };
    _composedGen = gen;
    _live = { key, tex: _deps.renderer.uploadTexture('img', key, { width: OW, height: OH, colors: new Uint32Array(out.buffer) }), packBg: packBg ? { tex: packBg, w: bgSize[0], h: bgSize[1] } : null };
    if (prevKey) _deps.renderer.releaseTexture?.('img', prevKey);
    _layout = layout;
    for (const f of _onComposed) f();
  } finally {
    _refreshing = false;
    if (_pending) { const next = _pending; _pending = null; await refreshPaperDoll(next); }
  }
}

async function loadRecord(archive, record, getTexture, dye = null, S = 1, palette = null) {
  try {
    const tex = await getTexture(archive);
    if (!tex || record >= tex.recordCount) return null;
    const off = (archive === 237 && (record === 52 || record === 54)) ? { x: 237, y: 43 } : tex.getOffset(record);
    await preloadTextureRecord(archive, record, 0, 'Albedo', dye);
    let swap = decodedTextureTopDown(archive, record, 0, 'Albedo', dye);
    let picDye = dye;
    const gap = !swap && palette && pdeGapFillOn() ? pdeGap(archive, record, dye) : null;
    if (gap?.style != null && hasTextureReplacement(archive, gap.style, 0, 'Albedo', dye)) return loadRecord(archive, gap.style, getTexture, dye, S);
    for (const m of gap?.metal ?? []) {
      if (!hasTextureReplacement(archive, record, 0, 'Albedo', m)) continue;
      await preloadTextureRecord(archive, record, 0, 'Albedo', m);
      const src = decodedTextureTopDown(archive, record, 0, 'Albedo', m);
      if (!src) continue;
      swap = await recolouredPiece(archive, record, m, dye ?? DYE_COLORS.Unchanged, src, tex, palette);
      picDye = m;
      break;
    }
    if (swap) {
      let mask = (await preloadTextureRecord(archive, record, 0, 'Mask', picDye)) ? decodedTextureTopDown(archive, record, 0, 'Mask', picDye) : null;
      let pic = { width: swap.width, height: swap.height, data: swap.rgba };
      let place = off;
      const rect = textureReplacementRect(archive, record, 0, 'Albedo', picDye);
      const classic = tex.vendor ? (tex.getBox?.(record) ?? null) : tex.getSize(record);
      let scale = 1;
      if (rect) { pic = resampleRgba(pic, rect.width * S, rect.height * S); place = { x: rect.x, y: rect.y, paperdoll: true }; scale = S; }
      else if (classic?.width && (pic.width > classic.width || pic.height > classic.height)) { pic = resampleRgba(pic, classic.width * S, classic.height * S); scale = S; }
      if (mask && (mask.width !== pic.width || mask.height !== pic.height)) { const m = resampleRgba({ width: mask.width, height: mask.height, data: mask.rgba }, pic.width, pic.height); mask = { width: m.width, height: m.height, rgba: m.data }; }
      return { bmp: { width: pic.width, height: pic.height, data: null, rgba: pic.data, scale }, off: place, mask };
    }
    return { bmp: tex.getDFBitmap(record, 0), off };
  } catch { return null; }
}

const _recoloured = new Map();
const _ramps = new Map();
async function metalPairRamp(archive, from, to) {
  const key = `${archive}_${from}_${to}_${dfmodGeneration()}`;
  if (!_ramps.has(key)) {
    _ramps.set(key, (async () => {
      for (const r of PDE_REFERENCE_RECORDS) {
        if (!hasTextureReplacement(archive, r, 0, 'Albedo', from) || !hasTextureReplacement(archive, r, 0, 'Albedo', to)) continue;
        await Promise.all([preloadTextureRecord(archive, r, 0, 'Albedo', from), preloadTextureRecord(archive, r, 0, 'Albedo', to)]);
        const ramp = learnMetalRamp(decodedTextureTopDown(archive, r, 0, 'Albedo', from), decodedTextureTopDown(archive, r, 0, 'Albedo', to));
        if (ramp) return ramp;
      }
      return null;
    })().catch(() => null));
  }
  return _ramps.get(key);
}
async function recolouredPiece(archive, record, from, to, src, tex, palette) {
  const key = `${archive}_${record}_${from}_${to}_${dfmodGeneration()}`;
  if (!_recoloured.has(key)) {
    if (_recoloured.size > 64) _recoloured.clear();
    const ramp = await metalPairRamp(archive, from, to);
    _recoloured.set(key, recolourMetal(src, tex.getDFBitmap(record, 0), palette, from, to, ramp));
  }
  return _recoloured.get(key);
}

export function drawPaperDoll(renderer, m, entity, x, y) {
  if (!_art) return false;
  if (!_live || paperDollStale()) refreshPaperDoll(entity);
  if (!_live) return true;
  const dst = { x: m.ox + x * m.s, y: m.oy + y * m.s, w: PAPERDOLL_W * m.s, h: PAPERDOLL_H * m.s };
  if (_live.packBg) {
    const { tex, w, h } = _live.packBg, [sx, sy] = BG_SUBRECT;
    renderer.drawScreenQuad(tex, dst, { u0: sx / w, v0: sy / h, u1: (sx + PAPERDOLL_W) / w, v1: (sy + PAPERDOLL_H) / h });
  }
  renderer.drawScreenQuad(_live.tex, dst);
  return true;
}

export function slotAtPaperDoll(px, py) {
  const [orgX, orgY] = PAPERDOLL_ORIGIN;
  for (let i = _layout.length - 1; i >= 0; i--) {
    const { slot, img } = _layout[i];
    const [ox, oy] = dollXY(img.off);
    const x = px - ox, y = py - oy;
    if (x < 0 || y < 0 || x >= img.bmp.width || y >= img.bmp.height) continue;
    if (img.bmp.rgba) {
      const sc = img.bmp.scale ?? 1;
      const sx = Math.floor(x * sc), sy = Math.floor(y * sc);
      if (sx < img.bmp.width && sy < img.bmp.height && img.bmp.rgba[(sy * img.bmp.width + sx) * 4 + 3] !== 0) return slot;
      continue;
    }
    const idx = img.bmp.data[y * img.bmp.width + x];
    if (idx !== 0 && idx !== 0xff) return slot;
  }
  return null;
}

export const paperDollPixels = () => _pixels;


export async function composeDollFor(entity) {
  if (!_art || !_deps) return null;
  if (paperDollIdentityDrift(entity)) return composePaperDollPixels(_deps, entity, { context: _ident?.context ?? 'town' });
  try {
    const { out, width, height } = await composeDoll(_art, _deps, entity, { scale: composeScale() });
    return { width, height, rgba: out };
  } catch { return null; }
}

const _artSets = new Map();
export const PEER_ART_SETS_MAX = 8;
export async function composePaperDollPixels(deps, entity, { context = 'town', background = true, back = false } = {}) {
  const skin = entity?.skinArt ?? null;
  if (skin) return { width: skin.w, height: skin.h, rgba: skin.front, back: back ? skin.back : null, skinBack: true, heightScale: skin.height };
  const ident = { race: dollRaceOf(entity), gender: entity?.gender ?? 'male', faceIndex: entity?.faceIndex ?? 0, context };
  const key = paperDollIdentityKey(ident);
  try {
    let art = _artSets.get(key);
    if (!art) {
      art = await loadArtSet(deps, ident);
      if (_artSets.size >= PEER_ART_SETS_MAX) _artSets.delete(_artSets.keys().next().value);
      _artSets.set(key, art);
    }
    const { out, back: backRgba } = await composeDoll(art, { ...deps, gender: ident.gender, race: ident.race }, entity, { background, back });
    return { width: PAPERDOLL_W, height: PAPERDOLL_H, rgba: out, back: backRgba };
  } catch { return null; }
}

// Probes: the deps the boot preloaded the doll with, so a page can compose any outfit (tools/dollBackProbe.mjs).
export const _paperDollDepsForTests = () => _deps;
export const _debugPaperDoll = () => ({ live: !!_live, layers: _layout.map((l) => l.slot), version: _version });

export function _setPaperDollPixelsForTests(rgba, w = PAPERDOLL_W, h = PAPERDOLL_H) {
  _pixels = rgba ? { width: w, height: h, rgba, version: ++_version } : null;
}
