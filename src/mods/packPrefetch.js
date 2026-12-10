// Pack files whose read starts before the loader that wants them runs. The loader takes a read once; a failed read
// answers null and the loader asks for itself.
const held = new Map();

/** @param {string[]} urls */
export function startPackReads(urls, timeoutMs, fetchFn = globalThis.fetch) {
  for (const url of urls) {
    if (held.has(url)) continue;
    held.set(url, (async () => {
      try {
        const res = await fetchFn(url, typeof AbortSignal?.timeout === 'function' ? { signal: AbortSignal.timeout(timeoutMs) } : undefined);
        return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
      } catch { return null; }
    })());
  }
}

/** @returns {Promise<Uint8Array | null>} */
export async function takePackRead(url) {
  const read = held.get(url);
  held.delete(url);
  return read ? read : null;
}
