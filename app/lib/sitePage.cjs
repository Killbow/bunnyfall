// The site sends no CORS header to the game's origin, so the shell fetches the page and passes its text on.

'use strict';

async function fetchSitePage(site, fetchImpl, timeoutMs = 15000) {
  try {
    const res = await fetchImpl(new URL('play/', site).href, { cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

module.exports = { fetchSitePage };
