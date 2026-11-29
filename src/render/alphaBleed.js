// @ts-check
// Daggerfall stores a cut-out's transparent texels (palette index 0) black with alpha 0. A linear filter at the cut-out's
// edge, and each mip level built from the picture, mixes that black into the opaque texels beside it: a dark outline
// under Bilinear and Trilinear. DFU dilates its weapon sprites "into a transparent coloured border to remove dark edges
// when filtered" (FPSWeapon.cs, ImageProcessing.DilateColors); world art here does the same before it goes up.

/** True when the picture has both transparent and opaque texels. @param {Uint8Array | Uint8ClampedArray} rgba
 *  @param {number} width @param {number} height */
export function isCutout(rgba, width, height) {
  const count = width * height;
  let transparent = 0;
  for (let i = 0; i < count; i++) if (rgba[i * 4 + 3] === 0) transparent++;
  return transparent > 0 && transparent < count;
}

/**
 * A copy of `rgba` (width x height texels, four bytes each) whose transparent texels carry the colour of the nearest
 * opaque texel, alpha kept at 0; or `rgba` itself when no texel is transparent or none is opaque. The caller's bytes
 * are never written: a decoded picture stays cached and can go up again under Point.
 * @template {Uint8Array | Uint8ClampedArray} T
 * @param {T} rgba @param {number} width @param {number} height
 * @returns {T}
 */
export function bleedTransparentTexels(rgba, width, height) {
  const count = width * height;
  let transparent = 0;
  for (let i = 0; i < count; i++) if (rgba[i * 4 + 3] === 0) transparent++;
  if (transparent === 0 || transparent === count) return rgba;
  const out = /** @type {T} */ (rgba.slice());
  // One texel per 32-bit word of the fresh copy. WebGL runs little-endian, so alpha is the top byte, and a colour
  // with it masked off keeps the texel transparent.
  const texels = new Uint32Array(out.buffer, out.byteOffset, count);
  const colourOnly = 0x00ffffff;
  const queue = new Int32Array(count);
  const filled = new Uint8Array(count);
  let tail = 0;
  for (let i = 0; i < count; i++) {
    if (out[i * 4 + 3] !== 0) {
      filled[i] = 1;
      queue[tail++] = i;
    }
  }
  // A breadth-first fill outward from the opaque texels, each texel visited once.
  for (let head = 0; head < tail; head++) {
    const from = queue[head];
    const colour = texels[from] & colourOnly;
    const x = from % width;
    const left = from - 1, right = from + 1, up = from - width, down = from + width;
    if (x > 0 && !filled[left]) { filled[left] = 1; texels[left] = colour; queue[tail++] = left; }
    if (x < width - 1 && !filled[right]) { filled[right] = 1; texels[right] = colour; queue[tail++] = right; }
    if (up >= 0 && !filled[up]) { filled[up] = 1; texels[up] = colour; queue[tail++] = up; }
    if (down < count && !filled[down]) { filled[down] = 1; texels[down] = colour; queue[tail++] = down; }
  }
  return out;
}
