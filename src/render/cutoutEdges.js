// @ts-check
// Cut-out world art under the world filter. Off Point a cut-out goes up bled (render/alphaBleed.js); under Point it goes
// up as it is. A change of filter brings the loaded ones along: off Point (Bilinear, Trilinear or Sharp), each picture
// that went up unbled is read back, kept, bled and put up again; back to Point, each bled one is put up again from the
// kept bytes, so Point draws exactly what it drew before. The mip chain is rebuilt from the new picture each time.
import { bleedTransparentTexels, isCutout } from './alphaBleed.js';
import { POINT, worldFilterMode } from './worldTextureFilter.js';

// GL's default TEXTURE_MAX_LEVEL: a texture held to level 0 (retro mode without mip maps) still gets its whole chain.
const ALL_LEVELS = 1000;

/**
 * Each cut-out world texture's size, whether it has mips, and, while it is bled, the bytes it was given.
 * @typedef {{ width: number, height: number, mips: boolean, original: Uint8Array | Uint8ClampedArray | null }} CutoutState
 * @type {WeakMap<object, CutoutState>}
 */
const cutouts = new WeakMap();

/**
 * The bytes a world texture goes up with: bled off Point when it is a cut-out, as they are otherwise. A cut-out is
 * recorded, so a later change of filter can re-clean it.
 * @template {Uint8Array | Uint8ClampedArray} T
 * @param {object | null} texture @param {T} bytes @param {number} width @param {number} height @param {boolean} mips
 * @returns {T}
 */
export function worldUploadBytes(texture, bytes, width, height, mips) {
  if (!texture || !isCutout(bytes, width, height)) return bytes;
  const linear = worldFilterMode() !== POINT;
  cutouts.set(texture, { width, height, mips, original: linear ? bytes.slice() : null });
  return linear ? bleedTransparentTexels(bytes, width, height) : bytes;
}

/**
 * Brings every recorded cut-out among `textures` to the current filter. Binds TEXTURE_2D on the active unit and leaves
 * it unbound; the read framebuffer binding is restored.
 * @param {any} gl @param {Iterable<object | null>} textures
 * @returns {{ cleaned: number, kept: number }} the textures put up again, and the bytes kept for a return to Point
 */
export function refreshCutoutEdges(gl, textures) {
  const linear = worldFilterMode() !== POINT;
  let cleaned = 0, kept = 0;
  let fb = null, readBefore = null;
  for (const texture of textures) {
    const state = texture ? cutouts.get(texture) : undefined;
    if (!state) continue;
    if ((state.original !== null) !== linear) {
      let pixels = null;
      if (linear) {
        if (!fb) { readBefore = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); }
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
          const read = new Uint8Array(state.width * state.height * 4);
          gl.readPixels(0, 0, state.width, state.height, gl.RGBA, gl.UNSIGNED_BYTE, read);
          state.original = read;
          pixels = bleedTransparentTexels(read, state.width, state.height);
        }
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
      } else {
        pixels = state.original;
        state.original = null;
      }
      if (pixels) {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, state.width, state.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        if (state.mips) {
          const max = gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL);
          if (max !== ALL_LEVELS) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, ALL_LEVELS);
          gl.generateMipmap(gl.TEXTURE_2D);
          if (max !== ALL_LEVELS) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, max);
        }
        cleaned++;
      }
    }
    if (state.original) kept += state.original.byteLength;
  }
  if (fb) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, readBefore); gl.deleteFramebuffer(fb); }
  if (cleaned) gl.bindTexture(gl.TEXTURE_2D, null);
  return { cleaned, kept };
}
