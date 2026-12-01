// @ts-check
// Sharp in the retro modes (Video/RetroRenderingMode 1 and 2). The world is drawn at 320x200 or 640x400 and shown
// point-sampled at the window's size, so Sharp's blend across a texel edge, one render pixel wide, shows as a soft band
// several screen pixels wide. In a retro frame the blend is dropped and every texel is sampled at its centre, as under
// Point. With Retro Mip Maps on, the mip level is chosen from the small image's footprints, so the distance reads a
// smaller mip than at full size; DFU sets a mip bias of -0.75 on world textures in retro mode (TextureReader), and the
// Retro Mip Bias row sets Sharp's, -0.75 by default. With Retro Mip Maps off the bias stays 0: a replaced picture or a
// body part keeps its mip chain then, and it would take a bias the row says it does not apply. The values reach the
// Sharp programs as one uniform (render/sharpTexels.js), uploaded with the fog. Zero in both is the full-size frame, so
// a program that never receives them draws as it does outside.
import { getPref } from '../ui/uiPrefs.js';
import { RETRO_MIP_BIAS_DEFAULT, RETRO_MIP_BIAS_MIN, RETRO_MIP_BIAS_PREF } from '../mods/features.js';

/** The Retro Mip Bias row's value, in levels. A stored value outside the row's range reads as the default. */
export function retroMipBias() {
  const bias = Number(getPref(RETRO_MIP_BIAS_PREF));
  return Number.isFinite(bias) && bias >= RETRO_MIP_BIAS_MIN && bias <= 0 ? bias : RETRO_MIP_BIAS_DEFAULT;
}

/**
 * Sets the frame's values in `renderer._sharpRetro`: the edge drop in a retro frame and, with Retro Mip Maps on, the
 * bias; neither in any other frame (a panel, the render scale's image, full size). The frame stamp moves only when a
 * value changes, so the frame-constant uploads stay once a stamp.
 * @param {{ _sharpRetro: Float32Array, _frameStamp: number }} renderer
 * @param {{ readonly kind: string, readonly mipmaps?: boolean } | null} frame the world frame the renderer opened
 */
export function applyRetroSharp(renderer, frame) {
  const values = renderer._sharpRetro;
  const retro = frame?.kind === 'retro';
  const edgeDrop = retro ? 1 : 0;
  const bias = retro && frame?.mipmaps ? Math.fround(retroMipBias()) : 0;
  if (values[0] !== edgeDrop || values[1] !== bias) {
    values[0] = edgeDrop;
    values[1] = bias;
    renderer._frameStamp++;
  }
}
