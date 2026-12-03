import manifest from '../../vendor/grimoire-ui/grimoire-ui.files.json' with { type: 'json' };
import { activeTheme } from './theme/themeManager.js';
import { APP_ROOT } from '../platform/appRoot.js';

export const UI_PACK_NONE = 'none';
export const UI_PACKS = Object.freeze({
  grimoire: Object.freeze({
    id: 'grimoire', title: 'GrimoireUI', version: manifest.ModVersion, author: manifest.ModAuthor, source: manifest.Source,
    dir: 'art/grimoire-ui', vendor: 'grimoire-ui', files: Object.freeze([...manifest.Files]),
  }),
});

// The art pack the canvas-drawn windows load (the court, the prison, the travel pop-ups): the active theme names it.
export function activeUiPack(search) {
  const id = activeTheme(search).canvasPack;
  return id ? UI_PACKS[id] ?? null : null;
}

const servedPath = (file) => file.replace(/^StreamingAssets\/Textures\//, '').replace(/^StreamingAssets\//, '');
const _indexes = new WeakMap();
export function packIndex(pack) {
  if (_indexes.has(pack)) return _indexes.get(pack);
  const img = new Map(), cifRci = new Map(), colours = new Map(), fonts = new Map();
  for (const f of pack.files) {
    const served = servedPath(f);
    let m;
    if ((m = /^Img\/(.+)\.png$/i.exec(served))) img.set(m[1].toUpperCase(), served);
    else if ((m = /^CifRci\/(.+)\.png$/i.exec(served))) cifRci.set(m[1].toUpperCase(), served);
    else if ((m = /^Fonts\/(FONT\d{4})-SDF\.(ttf|otf)$/i.exec(served))) fonts.set(`${m[1].toUpperCase()}.FNT`, served);
    else if ((m = /^([^/]+)\.png$/i.exec(served))) colours.set(m[1].toLowerCase(), served);
  }
  const index = Object.freeze({ img, cifRci, colours, fonts });
  _indexes.set(pack, index);
  return index;
}
export const packUrl = (pack, served, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') =>
  new URL(`${pack.dir}/${served.split('/').map(encodeURIComponent).join('/')}`, root).href;

export function packImgUrl(name, search) {
  const p = activeUiPack(search); if (!p) return null;
  const s = packIndex(p).img.get(String(name).toUpperCase());
  return s ? packUrl(p, s) : null;
}
export function packCifRciUrl(file, record, frame = 0, search) {
  const p = activeUiPack(search); if (!p) return null;
  const s = packIndex(p).cifRci.get(`${String(file).toUpperCase()}_${record}-${frame}`);
  return s ? packUrl(p, s) : null;
}
export function packColourUrl(name, search) {
  const p = activeUiPack(search); if (!p) return null;
  const s = packIndex(p).colours.get(String(name).toLowerCase());
  return s ? packUrl(p, s) : null;
}
export function packFontUrl(fnt, search) {
  const p = activeUiPack(search); if (!p) return null;
  const s = packIndex(p).fonts.get(`${String(fnt).toUpperCase().replace(/\.FNT$/, '')}.FNT`);
  return s ? packUrl(p, s) : null;
}

let _fetchBytes = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};
export const packBytes = (url) => _fetchBytes(url);
export function _setPackFetchForTests(fn) { _fetchBytes = fn ?? (async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); }); }
