// @ts-check
// The world texture filter, DFU's Video/MainFilterMode: Point (0, the default), Bilinear (1) or Trilinear (2), and
// Sharp (3, render/sharpTexels.js), which DFU does not have.
// DFU's MaterialReader puts it on every model, flat and terrain texture, and FPSWeapon and FPSSpellCasting on the weapon
// and the spell hands. UI art, the sky, smoothed pictures and data textures keep their own filters.
// Off Point, Video/QualityLevel adds anisotropy as Unity's quality levels do.
import { getString } from '../platform/settings.js';
import { SHARP } from './sharpTexels.js';

export const POINT = 0;
export const BILINEAR = 1;
export const TRILINEAR = 2;

// DFU draws the first-person weapon and spell hands this much larger off Point, so the filtered edge texels fall off
// screen.
export const NON_POINT_SPRITE_SCALE = 1.01;

// Beautiful, the first quality level that forces anisotropy on, and the level Unity then gives a texture at 1 to 9.
const FORCED_QUALITY_LEVEL = 4;
const FORCED_ANISOTROPY = 9;

/** A stored filter value as DFU reads it: 0 to 2, anything else Point. @param {unknown} stored */
export function parseFilterMode(stored) {
  const mode = Number.parseInt(String(stored ?? ''), 10);
  return mode === BILINEAR || mode === TRILINEAR ? mode : POINT;
}

/** Video/MainFilterMode as stored: DFU's three, or Sharp; anything else Point. The GUI keys have DFU's three alone.
 *  @param {unknown} stored */
export function parseMainFilterMode(stored) {
  return Number.parseInt(String(stored ?? ''), 10) === SHARP ? SHARP : parseFilterMode(stored);
}

export function worldFilterMode() {
  return parseMainFilterMode(getString('Video', 'MainFilterMode'));
}

/** A stored quality level: 0 to 5, anything else Fantastic (DFU's default). @param {unknown} stored */
export function parseQualityLevel(stored) {
  const level = Number.parseInt(String(stored ?? ''), 10);
  return Number.isInteger(level) && level >= 0 && level <= 5 ? level : 5;
}

/**
 * Unity's three modes on a texture with or without mip maps. Bilinear blends within a level and picks the nearest
 * level; Trilinear also blends between levels. Sharp samples a mip-mapped texture as Trilinear does, and its shaders
 * keep the texels square; a sprite without mip maps (the weapon, the spell hands) is drawn by a screen quad that no
 * Sharp shader reaches, so it stays nearest.
 * @param {any} gl @param {number} mode @param {boolean} mips
 * @returns {{ min: number, mag: number }}
 */
export function worldFilterFor(gl, mode, mips) {
  if (mode === SHARP) return mips ? { min: gl.LINEAR_MIPMAP_LINEAR, mag: gl.LINEAR } : { min: gl.NEAREST, mag: gl.NEAREST };
  if (mode === TRILINEAR) return { min: mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, mag: gl.LINEAR };
  if (mode === BILINEAR) return { min: mips ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR, mag: gl.LINEAR };
  return { min: mips ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST, mag: gl.NEAREST };
}

/**
 * DFU's quality levels: Fastest and Fast disable anisotropy, Simple and Good use each texture's own level (1, since DFU
 * sets none on world art), and Beautiful and Fantastic force it to 9. Under Point it stays 1: ANGLE's Direct3D makes a
 * sampler with anisotropy above 1 fully linear, which would smooth the square texels.
 * @param {number} level @param {number} mode @param {number} driverMax
 */
export function qualityAnisotropyFor(level, mode, driverMax) {
  if (mode === POINT || level < FORCED_QUALITY_LEVEL) return 1;
  return Math.max(1, Math.min(FORCED_ANISOTROPY, driverMax || 1));
}

/** @type {WeakMap<object, { ext: any, max: number }>} */
const anisotropyOf = new WeakMap();
/** @param {any} gl */
function anisotropyExtension(gl) {
  let found = anisotropyOf.get(gl);
  if (!found) {
    const ext = gl.getExtension?.('EXT_texture_filter_anisotropic') ?? null;
    found = { ext, max: ext ? Number(gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) || 1 : 1 };
    anisotropyOf.set(gl, found);
  }
  return found;
}

// One scratch object, so the checks a draw makes allocate nothing; applySampling copies it out.
const now = { mode: POINT, aniso: 1 };
/** @param {any} gl */
function currentSampling(gl) {
  now.mode = worldFilterMode();
  now.aniso = qualityAnisotropyFor(parseQualityLevel(getString('Video', 'QualityLevel')), now.mode, anisotropyExtension(gl).max);
  return now;
}

/**
 * What a world texture was given, by texture object; a deleted texture drops out on its own.
 * @typedef {{ target: number, mips: boolean, point: { min: number, mag: number } | null, mode: number, aniso: number }} WorldTextureState
 * @type {WeakMap<object, WorldTextureState>}
 */
const worldTextures = new WeakMap();

/** The texture's own anisotropy: none on a nearest sprite under Sharp, which anisotropy would smear on ANGLE.
 *  @param {WorldTextureState} state @param {{ mode: number, aniso: number }} now */
function textureAnisotropy(state, now) {
  return now.mode === SHARP && !state.mips ? 1 : now.aniso;
}

/** @param {any} gl @param {WorldTextureState} state @param {{ mode: number, aniso: number }} now */
function applySampling(gl, state, now) {
  const filter = now.mode === POINT && state.point ? state.point : worldFilterFor(gl, now.mode, state.mips);
  gl.texParameteri(state.target, gl.TEXTURE_MIN_FILTER, filter.min);
  gl.texParameteri(state.target, gl.TEXTURE_MAG_FILTER, filter.mag);
  const { ext } = anisotropyExtension(gl);
  const aniso = textureAnisotropy(state, now);
  if (ext && aniso !== state.aniso) gl.texParameterf(state.target, ext.TEXTURE_MAX_ANISOTROPY_EXT, aniso);
  state.mode = now.mode;
  state.aniso = aniso;
}

/**
 * Gives the texture bound to `target` the world filter and records it, so a later change of setting reaches it.
 * `point` replaces Point's filters for art whose Point look differs from the plain one.
 * @param {any} gl @param {object | null} texture
 * @param {{ target?: number, mips: boolean, point?: { min: number, mag: number } | null }} opts
 */
export function filterWorldTexture(gl, texture, { target = gl.TEXTURE_2D, mips, point = null }) {
  const state = { target, mips, point, mode: POINT, aniso: 1 };
  applySampling(gl, state, currentSampling(gl));
  if (texture) worldTextures.set(texture, state);
}

/** True when a recorded world texture was given another filter or anisotropy than the settings now ask for.
 *  @param {any} gl @param {object | null | undefined} texture */
export function needsRefilter(gl, texture) {
  const state = texture ? worldTextures.get(texture) : undefined;
  if (!state) return false;
  const current = currentSampling(gl);
  return state.mode !== current.mode || state.aniso !== textureAnisotropy(state, current);
}

/** Binds the recorded texture on the active unit and brings it to the current settings. @param {any} gl @param {object} texture */
export function refilterWorldTexture(gl, texture) {
  const state = worldTextures.get(texture);
  if (!state) return;
  gl.bindTexture(state.target, texture);
  applySampling(gl, state, currentSampling(gl));
}

/** For a world texture outside the renderer's caches, where a draw binds it: re-filters it on the active unit when a
 *  setting changed since. @param {any} gl @param {object | null | undefined} texture */
export function freshWorldTexture(gl, texture) {
  if (texture && needsRefilter(gl, texture)) refilterWorldTexture(gl, texture);
}

/** The ground's magnification: DFU's terrain array takes MainFilterMode. @param {any} gl */
export function groundMagFilter(gl) {
  return worldFilterMode() === POINT ? gl.NEAREST : gl.LINEAR;
}

/** The ground's wrap. Point keeps the clamp of DFU's terrain array (TextureReader): a rotated tile reaches u = 1 on its
 *  edge, where a repeat would read the opposite edge's texel. A linear filter needs the repeat: a tile lies beside copies
 *  of itself, and a clamp draws a line round every tile. @param {any} gl */
export function groundWrap(gl) {
  return worldFilterMode() === POINT ? gl.CLAMP_TO_EDGE : gl.REPEAT;
}

/** The terrain programs' `uGroundClamped`: 1 where the ground's wrap clamps, so a sample that must stay inside its tile
 *  needs no margin of its own. @param {any} gl */
export function groundClampedFlag(gl) {
  return groundWrap(gl) === gl.CLAMP_TO_EDGE ? 1 : 0;
}

/** 1 under Point and Sharp, which both draw the sprites nearest. */
export function spriteFilterScale() {
  const mode = worldFilterMode();
  return mode === POINT || mode === SHARP ? 1 : NON_POINT_SPRITE_SCALE;
}

/** Upload options for a picture that a GUI filter key samples (a video frame, the compass): none under Point, so the
 *  texture keeps today's key and sampler. Without mip maps, Bilinear and Trilinear blend alike.
 *  @param {string} section @param {string} key */
export function guiFilterOptions(section, key) {
  return parseFilterMode(getString(section, key)) === POINT ? {} : { sampler: { filter: 'linear' } };
}
