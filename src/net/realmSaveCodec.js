// @ts-check
// A realm save may be gzipped. gzip starts with 0x1f 0x8b, which no JSON text does, so plain saves read as before.
// A service that does not name `gzip` on its join, create, and customs answers is sent plain text.

export const REALM_TEXT_MAX_BYTES = 16 * 1024 * 1024;

const GZIP_MIN_BYTES = 20;

export const isGzip = (/** @type {Uint8Array} */ bytes) => bytes.byteLength >= GZIP_MIN_BYTES && bytes[0] === 0x1f && bytes[1] === 0x8b;

export const gzipSizeOf = (/** @type {Uint8Array} */ bytes) => new DataView(bytes.buffer, bytes.byteOffset + bytes.byteLength - 4, 4).getUint32(0, true);

export const canGzip = () => typeof CompressionStream === 'function';
export const canGunzip = () => typeof DecompressionStream === 'function';

export async function gzipText(/** @type {string} */ text) {
  const packed = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(packed).arrayBuffer());
}

export async function gunzipText(/** @type {Uint8Array} */ bytes, max = REALM_TEXT_MAX_BYTES) {
  const reader = new Blob([/** @type {BlobPart} */ (bytes)]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  /** @type {Uint8Array[]} */
  const parts = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) { reader.cancel().catch(() => {}); return null; }
      parts.push(value);
    }
  } catch {
    return null;
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.byteLength; }
  return new TextDecoder().decode(out);
}

export async function saveTextOf(/** @type {Uint8Array} */ bytes, max = REALM_TEXT_MAX_BYTES) {
  if (isGzip(bytes)) return gunzipText(bytes, max);
  return bytes.byteLength > max ? null : new TextDecoder().decode(bytes);
}
