// @ts-check
// Fishing NPCs sprite data (vendor/fishing-npcs/p<archive>.txt): base64 of raw deflate of the mod's "FNPC" format,
// read as FishingNPCs.GetSprite reads it.
//   "FNPC" 02, a 256-colour palette (index 0 clear), u16 animation count; per animation u16 width, u16 height,
//   u8 frames, i16 foot x (tenths), i16 foot from bottom; per frame width*height indices (top row first),
//   i16 rod tip x and y (tenths, from the top left), u16 float distance in cm (0: no line).

/**
 * @typedef {{ px: Uint8Array, tipX: number, tipY: number, floatCm: number }} FnpcFrame
 * @typedef {{ w: number, h: number, footX: number, footFromBottom: number, frames: FnpcFrame[] }} FnpcAnim
 * @typedef {{ palette: Uint8Array, anims: FnpcAnim[] }} FnpcSprite
 */

/** @param {Uint8Array} b inflated bytes @returns {FnpcSprite} */
export function decodeFnpc(b) {
  if (b.length < 775 || b[0] !== 70 || b[1] !== 78 || b[2] !== 80 || b[3] !== 67 || b[4] !== 2) throw new Error('bad sprite data');
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let o = 5;
  const palette = b.subarray(o, o + 768); o += 768;
  const n = dv.getUint16(o, true); o += 2;
  const anims = [];
  for (let a = 0; a < n; a++) {
    const w = dv.getUint16(o, true), h = dv.getUint16(o + 2, true), count = b[o + 4]; o += 5;
    const footX = dv.getInt16(o, true) / 10, footFromBottom = dv.getInt16(o + 2, true); o += 4;
    const frames = [];
    for (let f = 0; f < count; f++) {
      const px = b.subarray(o, o + w * h); o += w * h;
      frames.push({ px, tipX: dv.getInt16(o, true) / 10, tipY: dv.getInt16(o + 2, true) / 10, floatCm: dv.getUint16(o + 4, true) });
      o += 6;
    }
    anims.push({ w, h, footX, footFromBottom, frames });
  }
  return { palette, anims };
}

/** RGBA, bottom row first, as the renderer's color32 wants it. @param {FnpcSprite} s @param {number} anim @param {number} frame */
export function frameColors(s, anim, frame) {
  const a = s.anims[anim], f = a.frames[frame], pal = s.palette;
  const out = new Uint8Array(a.w * a.h * 4);
  for (let y = 0; y < a.h; y++) {
    const src = y * a.w, dst = (a.h - 1 - y) * a.w * 4;
    for (let x = 0; x < a.w; x++) {
      const p = f.px[src + x];
      if (!p) continue;
      const o = dst + x * 4;
      out[o] = pal[p * 3]; out[o + 1] = pal[p * 3 + 1]; out[o + 2] = pal[p * 3 + 2]; out[o + 3] = 255;
    }
  }
  return { width: a.w, height: a.h, colors: out };
}

/** @param {string} text */
export function base64Bytes(text) {
  const bin = globalThis.atob(text.trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Browser inflate of the mod's text asset. @param {string} text */
export async function inflateFnpcText(text) {
  const stream = new Blob([base64Bytes(text)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
