export function appRootFrom(moduleUrl) {
  let u;
  try { u = new URL(moduleUrl); } catch { return null; }
  // An opaque URL such as blob: or data: has no path to cut, and building a URL from it would throw.
  if (!u.pathname.startsWith('/')) return null;
  u.search = ''; u.hash = '';
  // The greedy leading group cuts at the last assets or src segment, not the first.
  const cut = u.pathname.replace(/^(.*)\/(?:assets|src)\/[^/]*(?:\/.*)?$/, '$1/');
  if (cut === u.pathname) return null;
  u.pathname = cut;
  return u.href;
}
export const APP_ROOT = appRootFrom(import.meta.url);
