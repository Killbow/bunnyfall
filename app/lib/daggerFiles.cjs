// Answers dagger:// file requests: one async stat per file, the file's own validators, and a cache policy per kind.

'use strict';

const HASHED = /^assets\/[^/]+-[A-Za-z0-9_-]{8}\.[A-Za-z0-9]+$/;
const IMMUTABLE = 'public, max-age=31536000, immutable';

// Build output under assets/ carries a content hash in its name; nothing else does.
function cacheControlFor(rel, kind) {
  return kind === 'build' && HASHED.test(rel) ? IMMUTABLE : 'no-cache';
}

function validatorsOf(st) {
  return {
    'Last-Modified': new Date(st.mtimeMs).toUTCString(),
    ETag: `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`,
  };
}

function notModified(headers, v) {
  const tag = headers?.get?.('if-none-match');
  if (tag) return tag.split(',').some((t) => t.trim() === v.ETag || t.trim() === '*');
  const since = Date.parse(headers?.get?.('if-modified-since') ?? '');
  return Number.isFinite(since) && Date.parse(v['Last-Modified']) <= since;
}

/**
 * @param {{ stat: (p: string) => Promise<{isFile: () => boolean, isDirectory: () => boolean, size: number, mtimeMs: number}>,
 *   open: (p: string) => Promise<{ body: ReadableStream | null }>, join: (...a: string[]) => string }} io
 */
function createDaggerFiles({ stat, open, join }) {
  const cache = new Map();
  // Build files do not change while the app runs, so their stat is read once. Replaceable files are read each time.
  async function statOf(p, keep) {
    if (keep && cache.has(p)) return cache.get(p);
    let out = null;
    try {
      const st = await stat(p);
      out = { file: st.isFile(), dir: st.isDirectory(), size: st.size, mtimeMs: st.mtimeMs };
    } catch { }
    if (keep && out) cache.set(p, out);
    return out;
  }

  /** @param {{ rel?: string, kind: 'build' | 'own', mime: string, request?: { headers?: Headers } }} how */
  async function respond(p, how) {
    const st = await statOf(p, how.kind === 'build');
    if (!st?.file) return new Response('not found', { status: 404 });
    const headers = { 'Content-Type': how.mime, 'Content-Length': String(st.size), 'Cache-Control': cacheControlFor(how.rel ?? '', how.kind), ...validatorsOf(st) };
    if (notModified(how.request?.headers, headers)) {
      const { 'Content-Length': _, ...bare } = headers;
      return new Response(null, { status: 304, headers: bare });
    }
    let res;
    try { res = await open(p); } catch { return new Response('not found', { status: 404 }); }
    return new Response(res.body, { headers });
  }

  /** A directory answers with its index.html. */
  async function respondBuild(p, rel, mimeOf, request) {
    let file = p, r = rel;
    const st = await statOf(p, true);
    if (st?.dir) { file = join(p, 'index.html'); r = `${rel}/index.html`; }
    return respond(file, { rel: r, kind: 'build', mime: mimeOf(file), request });
  }

  return { respond, respondBuild, statOf, clear: () => cache.clear() };
}

module.exports = { createDaggerFiles, cacheControlFor, HASHED, IMMUTABLE };
