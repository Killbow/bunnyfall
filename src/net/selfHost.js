// @ts-check
export const SELF_HOST_DOMAIN = 'dagg.campfirerp.com';

function webOrigin() {
  try {
    const l = globalThis.location;
    if (!l || !l.host) return null;
    if (l.protocol === 'https:') return { secure: true, host: l.host, origin: l.origin };
    // wire.js relayUrl accepts ws:// on localhost only, so plain http elsewhere falls back to the domain.
    if (l.protocol === 'http:' && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(l.host)) return { secure: false, host: l.host, origin: l.origin };
  } catch { }
  return null;
}

export function selfRelayUrl() {
  const o = webOrigin();
  return o ? `${o.secure ? 'wss' : 'ws'}://${o.host}/relay` : `wss://${SELF_HOST_DOMAIN}/relay`;
}

export function selfAccountUrl() {
  const o = webOrigin();
  return o ? o.origin : `https://${SELF_HOST_DOMAIN}`;
}

export function selfUpdaterUrl() {
  return `${selfAccountUrl()}/updater`;
}

/**
 * @param {string} path
 */
export function selfSiteUrl(path) {
  return `${selfAccountUrl()}/${String(path).replace(/^\/+/, '')}`;
}
