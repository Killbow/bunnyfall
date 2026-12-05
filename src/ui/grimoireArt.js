import { UI_PACKS, packUrl } from './uiPack.js';
import { APP_ROOT } from '../platform/appRoot.js';
export const dialFileUrl = (file, doc = globalThis.document) => new URL(`art/${file}`, APP_ROOT ?? doc?.baseURI ?? 'http://localhost/').href;

const G = UI_PACKS.grimoire;
export const grimoireImg = (name) => packUrl(G, `Img/${name}.IMG.png`);
export const GRIMOIRE_DESK_FILE = 'grimoire-desk.jpg';
export const grimoireDeskUrl = (doc = globalThis.document) => dialFileUrl(GRIMOIRE_DESK_FILE, doc);
export const grimoireFontUrl = () => packUrl(G, 'Fonts/FONT0003-SDF.ttf');

export const NATIVE = 3;

export const GRIMOIRE_CROPS = Object.freeze({
  page: Object.freeze({ img: 'TALK01I0', box: [576, 207, 354, 369], make: 'tile' }),
  scroll: Object.freeze({ img: 'LGBK00I0', box: [72, 93, 816, 414], make: 'tile' }),
  wood: Object.freeze({ img: 'INFO01I0', box: [0, 0, 618, 420], make: 'tile' }),
  tear: Object.freeze({ img: 'TALK01I0', box: [552, 177, 399, 420], make: 'tear' }),
  cubby: Object.freeze({ img: 'INVE00I0', box: [513, 144, 156, 117], make: 'plain' }),
  stone: Object.freeze({ img: 'INVE00I0', box: [159, 39, 312, 540], make: 'tile' }),
  exit: Object.freeze({ img: 'INVE00I0', box: [666, 534, 117, 66], make: 'plain' }),
  book: Object.freeze({ img: 'BIOG00I0', box: [63, 195, 777, 402], make: 'plain', clarity: Object.freeze([[1.0, 0.9, 7], [0.6, 0.45, 6]]), contrast: 1.03 }),
  desk: Object.freeze({ img: 'BIOG00I0', box: [0, 0, 960, 600], make: 'plain', clarity: Object.freeze([[1.0, 1.2, 7], [0.6, 0.6, 6]]), contrast: 1.05 }),
  pick: Object.freeze({ img: 'PICK00I0', box: [33, 33, 495, 318], make: 'plain' }),
  plate: Object.freeze({ img: 'INVE00I0', box: [0, 0, 275, 28], make: 'plate', crisp: false }),
  rule: Object.freeze({ img: 'SPBK00I0', box: [426, 117, 312, 7], make: 'pack', crisp: false }),
  compBox: Object.freeze({ img: 'COMPBOX', box: [0, 0, 207, 51], make: 'plain', crisp: false }),
  compass: Object.freeze({ img: 'COMPASS', box: [0, 0, 966, 42], make: 'plain', crisp: false }),
  spbk: Object.freeze({ img: 'SPBK00I0', box: [0, 0, 777, 492], make: 'spbk', crisp: false }),
  sideScroll: Object.freeze({ img: 'REPR01I0', box: [0, 0, 390, 153], make: 'plain' }),
  scrollMid: Object.freeze({ img: 'PICK00I0', box: [120, 99, 360, 180], make: 'plain' }),
  // crisp: false because sharpening the vial pixel art makes it ring.
  vialFatigue: Object.freeze({ img: 'MAIN03I0', box: [0, 0, 32, 256], make: 'vial', crisp: false }),
  vialHealth: Object.freeze({ img: 'MAIN04I0', box: [0, 0, 32, 256], make: 'vial', crisp: false }),
  vialMagicka: Object.freeze({ img: 'MAIN05I0', box: [0, 0, 32, 256], make: 'vial', crisp: false }),
  // The Shield bar's vial: the magicka vial with its blue glass and liquid turned violet, the cork as it is.
  vialShield: Object.freeze({ img: 'MAIN05I0', box: [0, 0, 32, 256], make: 'vial', crisp: false, violet: true }),
});
export const GRIMOIRE_SIZES = Object.freeze({
  TALK01I0: [960, 600], LGBK00I0: [960, 600], INFO01I0: [960, 600], INVE00I0: [960, 600], PICK00I0: [600, 384],
  MAIN03I0: [32, 256], MAIN04I0: [32, 256], MAIN05I0: [32, 256], COMPBOX: [207, 51], COMPASS: [966, 42], BIOG00I0: [960, 600], REPR01I0: [390, 153], SPBK00I0: [777, 492],
  MAP100I0: [1200, 750], OPTN00I0: [572, 322],
});
export const GRIMOIRE_WOOD_FILE = 'grimoire-wood.jpg';
export const WOOD_TILE = Object.freeze([100, 189]);
export const nativeSize = (name) => { if (name === 'wood') return [...WOOD_TILE]; const b = GRIMOIRE_CROPS[name].box; return [Math.ceil(b[2] / NATIVE), Math.ceil(b[3] / NATIVE)]; };

export const FRAME_ART = Object.freeze({ margin: 4, band: 13 });
export const TEAR_LUMA = Object.freeze({ lo: 70, hi: 120 });
export const SHARPEN = 0.55;

export const BOOK_SLICE = Object.freeze({ top: 8, bottom: 8, outer: 8, gutter: 26 });
export const BOOK_SPINE_AT = 130;
export const PLATE_SLICE = Object.freeze({ top: 4, side: 5, bottom: 4 });

export const SPBK_WIPES = Object.freeze([
  Object.freeze({ box: [10, 444, 340, 38], from: [404, 442] }),
  Object.freeze({ box: [400, 444, 240, 38], from: [404, 442] }),
]);
export const DESK_WIPES = Object.freeze([Object.freeze({ box: [118, 2, 86, 20], from: [22, 42] })]);
function wipeWith(doc, src, wipes) {
  const g = ctx(src), d = g.getImageData(0, 0, src.width, src.height), p = d.data, w = src.width, o = new Uint8ClampedArray(p);
  for (const { box: [x0, y0, bw, bh], from: [f0, f1] } of wipes) {
    const band = f1 - f0;
    for (let y = y0; y < y0 + bh; y++) {
      const k = (y - y0) % (2 * band), sy = f0 + (k < band ? k : 2 * band - 1 - k);
      for (let x = x0; x < x0 + bw; x++) {
        const m = Math.min(1, Math.min(x - x0, x0 + bw - 1 - x) / 6, Math.min(y - y0, y0 + bh - 1 - y) / 4);
        const a = (y * w + x) * 4, b = (sy * w + x) * 4;
        for (let ch = 0; ch < 3; ch++) p[a + ch] = Math.round(o[b + ch] * m + o[a + ch] * (1 - m));
      }
    }
  }
  g.putImageData(d, 0, 0);
  return src;
}

export const artVar = (name) => `--grim-${name}`;

export function grimoireGrid(w, h, dpr = 1) {
  const gs = Math.max(2, Math.min(8, Math.round(Math.min(w / 480, h / 300))));
  const gp = Math.max(2, Math.round(3 * dpr)), gq = Math.max(1, Math.round(2 * dpr)), gk = Math.max(1, Math.round(dpr));
  const cover = Math.max(2, Math.ceil(Math.max(w / 320, h / 200)));
  const fit = Math.max(2, Math.floor(Math.min(w / 320, h / 200)));
  return { gp, gq, gk, gs, cover, fit };
}
export const deskScale = (w, h) => Math.max(1, Math.min(w / 320, h / 200));
let _gridOn = null;
export function layGrimoireGrid(doc = globalThis.document) {
  const win = doc?.defaultView, root = doc?.documentElement;
  if (!win || !root?.style) return null;
  const lay = () => {
    const dpr = win.devicePixelRatio || 1;
    const g = grimoireGrid(win.innerWidth * dpr, win.innerHeight * dpr, dpr);
    root.style.setProperty('--gp', `${g.gp / dpr}px`);
    root.style.setProperty('--gq', `${g.gq / dpr}px`);
    root.style.setProperty('--gk', `${g.gk / dpr}px`);
    root.style.setProperty('--gs', `${g.gs / dpr}px`);
    root.style.setProperty('--gc', `${g.cover / dpr}px`);
    root.style.setProperty('--gd', `${deskScale(win.innerWidth, win.innerHeight)}px`);
    root.dataset.grimGp = String(g.gp);
    return g;
  };
  if (!_gridOn) { _gridOn = lay; win.addEventListener?.('resize', lay); }
  return lay();
}

const canvas = (doc, w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctx = (c) => c.getContext('2d', { willReadFrequently: true });
const pixels = (c) => ctx(c).getImageData(0, 0, c.width, c.height);
function load(doc, url) {
  return new Promise((ok, no) => {
    const img = new (doc.defaultView?.Image ?? globalThis.Image)();
    img.decoding = 'async';
    img.onload = () => ok(img);
    img.onerror = () => no(new Error(`grimoire art: ${url}`));
    img.src = url;
  });
}
function cut(doc, img, [x, y, w, h]) {
  const c = canvas(doc, w, h);
  ctx(c).drawImage(img, x, y, w, h, 0, 0, w, h);
  return c;
}
export function toGameGrid(doc, src, k = NATIVE) {
  const w = Math.ceil(src.width / k), h = Math.ceil(src.height / k), s = pixels(src).data, sw = src.width, sh = src.height;
  const c = canvas(doc, w, h), d = ctx(c).createImageData(w, h), p = d.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let j = y * k; j < Math.min(sh, y * k + k); j++) for (let i = x * k; i < Math.min(sw, x * k + k); i++) {
      const o = (j * sw + i) * 4, al = s[o + 3];
      r += s[o] * al; g += s[o + 1] * al; b += s[o + 2] * al; a += al; n++;
    }
    const o = (y * w + x) * 4;
    if (a > 0) { p[o] = Math.round(r / a); p[o + 1] = Math.round(g / a); p[o + 2] = Math.round(b / a); }
    p[o + 3] = Math.round(a / n);
  }
  ctx(c).putImageData(d, 0, 0);
  return c;
}
function sharpen(doc, src, amount = SHARPEN) {
  if (!(amount > 0)) return src;
  const w = src.width, h = src.height, s = pixels(src).data;
  const c = canvas(doc, w, h), d = ctx(c).createImageData(w, h), p = d.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0, n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if (!i && !j) continue;
        const xx = Math.min(w - 1, Math.max(0, x + i)), yy = Math.min(h - 1, Math.max(0, y + j));
        sum += s[(yy * w + xx) * 4 + ch]; n++;
      }
      p[o + ch] = Math.max(0, Math.min(255, Math.round(s[o + ch] + amount * (s[o + ch] - sum / n))));
    }
    p[o + 3] = s[o + 3];
  }
  ctx(c).putImageData(d, 0, 0);
  return c;
}
function gauss(data, w, h, sigma) {
  const r = Math.max(1, Math.ceil(sigma * 3)), k = [];
  let sum = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(v); sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(w * h * 3), out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let ch = 0; ch < 3; ch++) {
    let a = 0;
    for (let i = -r; i <= r; i++) a += data[(y * w + Math.min(w - 1, Math.max(0, x + i))) * 4 + ch] * k[i + r];
    tmp[(y * w + x) * 3 + ch] = a;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let ch = 0; ch < 3; ch++) {
    let a = 0;
    for (let i = -r; i <= r; i++) a += tmp[(Math.min(h - 1, Math.max(0, y + i)) * w + x) * 3 + ch] * k[i + r];
    out[(y * w + x) * 3 + ch] = a;
  }
  return out;
}
function clarify(doc, src, passes, contrast = 1) {
  const w = src.width, h = src.height, g = ctx(src), d = g.getImageData(0, 0, w, h), p = d.data;
  for (const [radius, amount, thr = 0] of passes) {
    const b = gauss(p, w, h, radius);
    for (let i = 0, j = 0; i < p.length; i += 4, j += 3) {
      const dr = p[i] - b[j], dg = p[i + 1] - b[j + 1], db = p[i + 2] - b[j + 2];
      const mag = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));
      const k = thr > 0 ? Math.max(0, Math.min(1, (mag - thr) / thr)) : 1;
      if (!k) continue;
      p[i] = Math.max(0, Math.min(255, Math.round(p[i] + amount * k * dr)));
      p[i + 1] = Math.max(0, Math.min(255, Math.round(p[i + 1] + amount * k * dg)));
      p[i + 2] = Math.max(0, Math.min(255, Math.round(p[i + 2] + amount * k * db)));
    }
  }
  if (contrast !== 1) for (let i = 0; i < p.length; i += 4) for (let ch = 0; ch < 3; ch++) p[i + ch] = Math.max(0, Math.min(255, Math.round((p[i + ch] - 128) * contrast + 128)));
  g.putImageData(d, 0, 0);
  return src;
}
export const DIAL_ICONS = Object.freeze({
  skills: Object.freeze({ img: 'MAP100I0', h: 96, poly: Object.freeze([[603, 6], [607, 6], [608, 11], [620, 12], [632, 14], [641, 19], [648, 27], [652, 36], [655, 46], [659, 56], [660, 75], [659, 95], [657, 108], [653, 121], [647, 132], [638, 142], [626, 150], [614, 155], [600, 155], [588, 149], [576, 141], [566, 131], [558, 121], [553, 111], [552, 95], [552, 52], [555, 42], [560, 32], [566, 24], [573, 18], [584, 14], [596, 12], [602, 11]]) }),
  magic: Object.freeze({ img: 'INFO01I0', cells: Object.freeze([207, 0, 112, 72]), rows: Object.freeze([
    '29-30', '29-35 51-53', '28-61', '27-63', '26-65 72-83', '27-66 70-87',
    '26-67 68-95', '25-102', '25-103', '24-104', '24-106', '23-112',
    '23-112', '23-112', '22-112', '22-112', '21-112', '20-112',
    '20-112', '20-111', '19-109', '19-111', '18-110', '18-110',
    '17-109', '17-108', '17-107', '16-106', '15-105', '15-105',
    '14-106', '14-107', '14-107', '13-107', '13-106', '12-106',
    '11-106', '11-106', '11-105', '10-105', '10-104', '9-104',
    '8-104', '8-104', '8-104', '8-104', '6-103', '5-102',
    '4-102', '4-102', '3-107', '3-109', '3-110', '1-112',
    '1-112', '0-98 102-111', '0-99 105-109', '1-99', '3-99', '8-98',
    '13-97', '21-97', '27-97', '35-96', '36-96', '36-96',
    '43-96', '49-95', '62-95', '70-95', '77-94', '85-93',
  ]) }),
  map: Object.freeze({ img: 'MAP100I0', h: 84, poly: null }),
  items: Object.freeze({ file: 'grimoire-dial-chest.png', size: Object.freeze([130, 132]), h: 80 }),
});
export function dialIconBox(name) {
  const c = DIAL_ICONS[name];
  if (c.file) return [0, 0, ...c.size];
  if (c.cells) return c.cells.map((v) => v * NATIVE);
  if (!c.poly) return [0, 0, ...GRIMOIRE_SIZES[c.img]];
  const xs = c.poly.map((p) => p[0]), ys = c.poly.map((p) => p[1]);
  const x = Math.floor(Math.min(...xs)), y = Math.floor(Math.min(...ys));
  return [x, y, Math.ceil(Math.max(...xs)) - x, Math.ceil(Math.max(...ys)) - y];
}
export function dialIconSize(name) {
  const c = DIAL_ICONS[name];
  if (c.cells) return [c.cells[2], c.cells[3]];
  const [, , w, h] = dialIconBox(name);
  return [Math.round((c.h * w) / h), c.h];
}
export const dialRows = (name) => DIAL_ICONS[name].rows.map((r) => (r ? r.split(' ').map((sp) => sp.split('-').map(Number)) : []));
export const DIAL_LIFT = Object.freeze({ pass: Object.freeze([[1.4, 1.1, 2], [0.7, 0.5, 2]]), finish: Object.freeze([[0.6, 0.6, 1]]), contrast: 1.08 });
function resample(doc, src, w, h) {
  let cur = src;
  while (cur.width / 2 >= w && cur.height / 2 >= h) {
    const c = canvas(doc, Math.ceil(cur.width / 2), Math.ceil(cur.height / 2)), g = ctx(c);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(cur, 0, 0, c.width, c.height);
    cur = c;
  }
  const c = canvas(doc, w, h), g = ctx(c);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, w, h);
  return c;
}
function dialIcon(doc, img, name, scale) {
  const c0 = DIAL_ICONS[name], [bx, by, bw, bh] = dialIconBox(name);
  if (c0.cells) {
    const pic = toGameGrid(doc, cut(doc, img, [bx, by, bw, bh])), g = ctx(pic), d = g.getImageData(0, 0, pic.width, pic.height), p = d.data;
    dialRows(name).forEach((spans, y) => {
      for (let x = 0; x < pic.width; x++) if (!spans.some(([a, b]) => x >= a && x < b)) p[(y * pic.width + x) * 4 + 3] = 0;
    });
    g.putImageData(d, 0, 0);
    return pic;
  }
  let pic = cut(doc, img, [bx, by, bw, bh]);
  if (c0.lift) {
    while (pic.width * 1.5 < bw * scale) pic = clarify(doc, resample(doc, pic, pic.width * 2, pic.height * 2), DIAL_LIFT.pass);
  }
  const w = Math.max(1, Math.round(bw * scale)), h = Math.max(1, Math.round(bh * scale));
  pic = resample(doc, pic, w, h);
  if (c0.lift) pic = clarify(doc, pic, DIAL_LIFT.finish, DIAL_LIFT.contrast);
  if (!c0.poly) return pic;
  const out = canvas(doc, w, h), g = ctx(out);
  const path = () => {
    g.beginPath();
    c0.poly.forEach(([x, y], i) => { const px = (x - bx) * scale, py = (y - by) * scale; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    g.closePath();
  };
  // The outline clips after the sharpening, so the sharpening never meets a clear edge and rings.
  g.save(); path(); g.clip(); g.drawImage(pic, 0, 0); g.restore();
  if (c0.inset) {
    g.globalCompositeOperation = 'destination-out'; g.lineJoin = 'round'; g.lineWidth = 2 * c0.inset * scale;
    path(); g.stroke();
    g.globalCompositeOperation = 'source-over';
  }
  return out;
}
export const dialArtName = (name) => `dial${name[0].toUpperCase()}${name.slice(1)}`;

export const SEAM_FEATHER = 0.28;
function seamless(doc, src, axes = 'xy') {
  const w = src.width, h = src.height, s = pixels(src).data, hw = Math.floor(w / 2), hh = Math.floor(h / 2);
  const c = canvas(doc, w, h), d = ctx(c).createImageData(w, h), p = d.data;
  const fx = w * SEAM_FEATHER, fy = h * SEAM_FEATHER;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const mx = axes.includes('x') ? Math.min(1, Math.min(x, w - 1 - x) / fx) : 1;
    const my = axes.includes('y') ? Math.min(1, Math.min(y, h - 1 - y) / fy) : 1;
    let m = mx * my; m = m * m * (3 - 2 * m);
    const a = (y * w + x) * 4, b = ((axes.includes('y') ? (y + hh) % h : y) * w + (axes.includes('x') ? (x + hw) % w : x)) * 4;
    const o = (y * w + x) * 4;
    for (let ch = 0; ch < 4; ch++) p[o + ch] = Math.round(s[a + ch] * m + s[b + ch] * (1 - m));
  }
  ctx(c).putImageData(d, 0, 0);
  return c;
}
function tear(doc, src) {
  const g = ctx(src), d = g.getImageData(0, 0, src.width, src.height), p = d.data, cutAt = (TEAR_LUMA.lo + TEAR_LUMA.hi) / 2;
  for (let i = 0; i < p.length; i += 4) {
    const l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    p[i + 3] = p[i + 3] > 0 && l >= cutAt ? 255 : 0;
  }
  g.putImageData(d, 0, 0);
  return src;
}
function frame(doc, wood, page) {
  const { margin: m } = FRAME_ART;
  const w = page.width + m * 2, h = page.height + m * 2, c = canvas(doc, w, h), g = ctx(c);
  g.imageSmoothingEnabled = false;
  g.fillStyle = g.createPattern(wood, 'repeat'); g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,214,150,0.32)'; g.fillRect(1, 1, w - 2, 1); g.fillRect(1, 1, 1, h - 2);
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(1, h - 2, w - 2, 1); g.fillRect(w - 2, 1, 1, h - 2);
  g.fillStyle = '#120a04'; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 1, w, 1); g.fillRect(0, 0, 1, h); g.fillRect(w - 1, 0, 1, h);
  const sh = canvas(doc, page.width, page.height), sg = ctx(sh);
  sg.drawImage(page, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = 'rgba(10,5,2,0.6)'; sg.fillRect(0, 0, sh.width, sh.height);
  g.drawImage(sh, m + 1, m + 1);
  g.drawImage(page, m, m);
  return c;
}
export const WIPE_BOX = Object.freeze([15, 3, 100, 43]);
function wipe(doc, scroll, clean) {
  const [x, y, w, h] = WIPE_BOX;
  const t = canvas(doc, w, h), tg = ctx(t);
  tg.imageSmoothingEnabled = false;
  tg.drawImage(clean, 0, 0, clean.width, clean.height, 0, 0, w, h);
  const d = tg.getImageData(0, 0, w, h), p = d.data, f = 4;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const m = Math.min(1, Math.min(i, w - 1 - i) / f, Math.min(j, h - 1 - j) / 2);
    p[(j * w + i) * 4 + 3] = Math.round(255 * m);
  }
  tg.putImageData(d, 0, 0);
  const c = canvas(doc, scroll.width, scroll.height), g = ctx(c);
  g.drawImage(scroll, 0, 0);
  g.drawImage(t, x, y);
  return c;
}
function strip(doc, src, x, w) {
  const c = canvas(doc, w, src.height);
  ctx(c).drawImage(src, x, 0, w, src.height, 0, 0, w, src.height);
  return c;
}
function drain(doc, src, cork, corkAtLeft) {
  const e = canvas(doc, src.width, src.height), ge = ctx(e);
  ge.drawImage(src, 0, 0);
  const d = ge.getImageData(0, 0, e.width, e.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const x = (i / 4) % e.width;
    if (corkAtLeft ? x < cork : x >= e.width - cork) continue;
    const l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    p[i] = Math.round(l * 0.42 + p[i] * 0.1 + 22); p[i + 1] = Math.round(l * 0.4 + p[i + 1] * 0.1 + 20); p[i + 2] = Math.round(l * 0.4 + p[i + 2] * 0.1 + 22);
  }
  ge.putImageData(d, 0, 0);
  return e;
}
function turn(doc, src, cw) {
  const c = canvas(doc, src.height, src.width), g = ctx(c);
  g.imageSmoothingEnabled = false;
  if (cw) { g.translate(src.height, 0); g.rotate(Math.PI / 2); } else { g.translate(0, src.width); g.rotate(-Math.PI / 2); }
  g.drawImage(src, 0, 0);
  return c;
}
function tubeOf(doc, side) {
  const { tubeFrom: x0, tubeLen: n } = VIAL_CUT, h = side.height, s0 = pixels(side).data, w = side.width;
  const c = canvas(doc, n, h), d = ctx(c).createImageData(n, h), p = d.data;
  for (let y = 0; y < h; y++) {
    const ch = [0, 1, 2, 3].map((k) => { const v = []; for (let x = x0; x < Math.min(w, x0 + 48); x++) v.push(s0[(y * w + x) * 4 + k]); v.sort((a, b) => a - b); return v[v.length >> 1]; });
    for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; p[o] = ch[0]; p[o + 1] = ch[1]; p[o + 2] = ch[2]; p[o + 3] = ch[3]; }
  }
  for (const [bx, by] of [[5, 3], [17, 6], [26, 4], [11, 7]]) {
    if (by >= h) continue;
    const o = (by * n + bx) * 4;
    for (let k = 0; k < 3; k++) p[o + k] = Math.min(255, Math.round(p[o + k] * 1.25 + 14));
  }
  ctx(c).putImageData(d, 0, 0);
  return c;
}
function longBody(doc, side) {
  const { tubeFrom: x0, footFrom: x1, bodyLen: n } = VIAL_CUT, w = side.width, h = side.height, s0 = pixels(side).data, len = x1 - x0;
  const c = canvas(doc, n, h), d = ctx(c).createImageData(n, h), p = d.data;
  for (let y = 0; y < h; y++) for (let ch = 0; ch < 4; ch++) {
    const row = []; for (let x = x0; x < x1; x++) row.push(s0[(y * w + x) * 4 + ch]);
    const sm = row.map((_, i) => { let a = 0, k = 0; for (let j = Math.max(0, i - 4); j <= Math.min(len - 1, i + 4); j++) { a += row[j]; k++; } return a / k; });
    for (let X = 0; X < n; X++) {
      const t = (X / (n - 1)) * (len - 1), i = Math.floor(t), f = t - i, g = sm[i] * (1 - f) + sm[Math.min(len - 1, i + 1)] * f;
      const r = X % len, grain = ch === 3 ? 0 : row[r] - sm[r];
      p[(y * n + X) * 4 + ch] = Math.max(0, Math.min(255, Math.round(g + grain)));
    }
  }
  ctx(c).putImageData(d, 0, 0);
  return c;
}
export const VIAL_CUT = Object.freeze({ cork: 6, tubeFrom: 28, tubeLen: 32, footFrom: 76, bodyLen: 240 });
function halfTurn(doc, src) {
  const c = canvas(doc, src.width, src.height), g = ctx(c);
  g.imageSmoothingEnabled = false;
  g.translate(src.width, src.height); g.rotate(Math.PI);
  g.drawImage(src, 0, 0);
  return c;
}
function vial(doc, src) {
  const cork = Math.max(2, Math.round(src.height * 0.05));
  const side = turn(doc, src, false), up = turn(doc, src, true);
  const tube = tubeOf(doc, side);
  const corkPiece = strip(doc, side, 0, VIAL_CUT.cork);
  const empty = drain(doc, side, cork, true);
  const footLen = side.width - VIAL_CUT.footFrom;
  const v = {
    full: side, empty, up, upEmpty: drain(doc, up, cork, false),
    tube, tubeEmpty: drain(doc, tube, 0, true), cork: corkPiece,
    head: strip(doc, side, 0, VIAL_CUT.tubeFrom), headEmpty: strip(doc, empty, 0, VIAL_CUT.tubeFrom),
    body: longBody(doc, side), bodyEmpty: longBody(doc, empty),
    foot: strip(doc, side, VIAL_CUT.footFrom, footLen), footEmpty: strip(doc, empty, VIAL_CUT.footFrom, footLen),
  };
  return Object.assign(v, {
    upHead: halfTurn(doc, v.head), upHeadEmpty: halfTurn(doc, v.headEmpty), upFoot: halfTurn(doc, v.foot), upFootEmpty: halfTurn(doc, v.footEmpty),
    upBody: halfTurn(doc, v.body), upBodyEmpty: halfTurn(doc, v.bodyEmpty) });
}

function liftLetters(doc, src) {
  const { top: T, side: S, bottom: B } = PLATE_SLICE, w = src.width, h = src.height, g = ctx(src), d = g.getImageData(0, 0, w, h), p = d.data;
  const lum = (o) => 0.299 * p[o] + 0.587 * p[o + 1] + 0.114 * p[o + 2];
  for (let y = T; y < h - B; y++) {
    const row = [];
    for (let x = S; x < w - S; x++) row.push((y * w + x) * 4);
    const sorted = row.map(lum).sort((a, b) => a - b), med = sorted[Math.floor(sorted.length * 0.7)];
    const keep = row.filter((o) => lum(o) >= med - 10);
    const mean = [0, 1, 2].map((ch) => keep.reduce((s2, o) => s2 + p[o + ch], 0) / Math.max(1, keep.length));
    for (const o of row) if (lum(o) < med - 10) { p[o] = Math.round(mean[0]); p[o + 1] = Math.round(mean[1]); p[o + 2] = Math.round(mean[2]); }
  }
  g.putImageData(d, 0, 0);
  return src;
}
function litPlate(doc, src) {
  const c = canvas(doc, src.width, src.height), g = ctx(c);
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    if (l < 30) continue;
    p[i] = Math.min(255, Math.round(p[i] * 1.32 + 18)); p[i + 1] = Math.min(255, Math.round(p[i + 1] * 1.3 + 12)); p[i + 2] = Math.min(255, Math.round(p[i + 2] * 1.22 + 2));
  }
  g.putImageData(d, 0, 0);
  return c;
}
// WARM-DARK (2026-12-02, the owner: "the entire UI is too bright, I need a darker, warmer tone"): the pack's papers are
// toned once as they are cut, each channel scaled toward amber, so every page, scroll, book and plate reads darker and
// warmer without a filter on the windows (a filter would re-anchor their fixed shells).
export const WARM_TONE = Object.freeze([0.9, 0.82, 0.7]);
// The tab plates keep their own wood: darkened, their dark lettering lost its ground.
export const WARM_PIECES = Object.freeze(['page', 'scroll', 'tear', 'book', 'sideScroll', 'scrollMid', 'spbk', 'rule', 'cubby']);
function warmTone(doc, src, [kr, kg, kb] = WARM_TONE) {
  if (!src?.width) return src;
  const c = canvas(doc, src.width, src.height), g = ctx(c);
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { p[i] = Math.round(p[i] * kr); p[i + 1] = Math.round(p[i + 1] * kg); p[i + 2] = Math.round(p[i + 2] * kb); }
  g.putImageData(d, 0, 0);
  return c;
}
export const SHIELD_VIOLET = Object.freeze({ fromHue: 180, toHue: 250, minSat: 0.1, turn: 50, saturate: 1.15 });
/** Turns the blue pixels of RGBA data violet in place; the rest (the cork, any gray) is left as it is. */
export function violetPixels(p, o = SHIELD_VIOLET) {
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255;
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo;
    if (!d) continue;
    const sat = l > 0.5 ? d / (2 - hi - lo) : d / (hi + lo);
    let h = hi === r ? ((g - b) / d + (g < b ? 6 : 0)) : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    if (sat < o.minSat || h < o.fromHue || h > o.toHue) continue;
    const s2 = Math.min(1, sat * o.saturate), h2 = ((h + o.turn) % 360) / 360;
    const q = l < 0.5 ? l * (1 + s2) : l + s2 - l * s2, pp = 2 * l - q;
    const ch = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? pp + (q - pp) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? pp + (q - pp) * (2 / 3 - t) * 6 : pp; };
    p[i] = Math.round(ch(h2 + 1 / 3) * 255); p[i + 1] = Math.round(ch(h2) * 255); p[i + 2] = Math.round(ch(h2 - 1 / 3) * 255);
  }
  return p;
}
function violet(doc, src) {
  const c = canvas(doc, src.width, src.height), g = ctx(c);
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  violetPixels(d.data);
  g.putImageData(d, 0, 0);
  return c;
}
const urlOf = (c) => `url("${c.toDataURL('image/png')}")`;

let _built = null;
export function buildGrimoireArt(doc = globalThis.document) {
  if (_built) return _built;
  const root = doc?.documentElement;
  if (!root?.style || typeof doc.createElement !== 'function' || !doc.createElement('canvas').getContext?.('2d')) return (_built = Promise.resolve([]));
  layGrimoireGrid(doc);
  _built = (async () => {
    const names = [...new Set([...Object.values(GRIMOIRE_CROPS), ...Object.values(DIAL_ICONS)].map((c) => c.img).filter(Boolean))];
    const imgs = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await load(doc, grimoireImg(n))])));
    const out = {};
    for (const [name, c] of Object.entries(GRIMOIRE_CROPS)) {
      let piece = c.make === 'plate' || c.make === 'spbk' || c.make === 'pack' ? cut(doc, imgs[c.img], c.box) : toGameGrid(doc, cut(doc, imgs[c.img], c.box));
      if (name === 'desk') piece = wipeWith(doc, piece, DESK_WIPES);
      if (c.clarity) piece = clarify(doc, piece, c.clarity, c.contrast ?? 1);
      else if (c.crisp !== false && c.make !== 'tear') piece = sharpen(doc, piece);
      if (c.make === 'tile') out[name] = seamless(doc, piece);
      else if (c.make === 'tear') out[name] = tear(doc, piece);
      else if (c.make === 'spbk') out[name] = wipeWith(doc, piece, SPBK_WIPES);
      else if (c.make === 'plate') { out[name] = liftLetters(doc, piece); out[`${name}On`] = litPlate(doc, out[name]); }
      else if (c.make === 'vial') {
        const v = vial(doc, c.violet ? violet(doc, piece) : piece);
        Object.assign(out, { [name]: v.full, [`${name}Empty`]: v.empty, [`${name}Up`]: v.up, [`${name}UpEmpty`]: v.upEmpty,
          [`${name}Tube`]: v.tube, [`${name}TubeEmpty`]: v.tubeEmpty,
          [`${name}Head`]: v.head, [`${name}HeadEmpty`]: v.headEmpty, [`${name}Foot`]: v.foot, [`${name}FootEmpty`]: v.footEmpty,
          [`${name}Body`]: v.body, [`${name}BodyEmpty`]: v.bodyEmpty,
          [`${name}UpHead`]: v.upHead, [`${name}UpHeadEmpty`]: v.upHeadEmpty, [`${name}UpFoot`]: v.upFoot, [`${name}UpFootEmpty`]: v.upFootEmpty,
          [`${name}UpBody`]: v.upBody, [`${name}UpBodyEmpty`]: v.upBodyEmpty });
        out.vialCork ??= v.cork;
      }
      else out[name] = piece;
    }
    for (const name of WARM_PIECES) if (out[name]) out[name] = warmTone(doc, out[name]);
    const woodPic = await load(doc, dialFileUrl(GRIMOIRE_WOOD_FILE, doc)).catch(() => null);
    let frameWood = out.wood;
    if (woodPic) {
      // Same formula as gp in grimoireGrid, so the wood tile is whole device pixels per game pixel.
      const gpx = Math.max(2, Math.round(3 * (doc.defaultView?.devicePixelRatio || 1)));
      out.wood = resample(doc, cut(doc, woodPic, [0, 0, woodPic.width, woodPic.height]), WOOD_TILE[0] * gpx, WOOD_TILE[1] * gpx);
      frameWood = resample(doc, cut(doc, woodPic, [0, 0, woodPic.width, woodPic.height]), WOOD_TILE[0], WOOD_TILE[1]);
    }
    out.frame = frame(doc, frameWood, out.tear);
    out.sideScroll = wipe(doc, out.sideScroll, out.scrollMid);
    const rod = Math.round(out.sideScroll.width * 0.115);
    out.rodL = strip(doc, out.sideScroll, 0, rod);
    out.rodR = strip(doc, out.sideScroll, out.sideScroll.width - rod, rod);
    out.bookL = strip(doc, out.book, 0, BOOK_SPINE_AT);
    out.bookR = strip(doc, out.book, BOOK_SPINE_AT, out.book.width - BOOK_SPINE_AT);
    const dpr = Math.min(3, Math.max(1, doc.defaultView?.devicePixelRatio || 1));
    for (const name of Object.keys(DIAL_ICONS)) {
      const [, , , bh] = dialIconBox(name), [, h] = dialIconSize(name);
      const c = DIAL_ICONS[name];
      const pic = c.file ? await load(doc, dialFileUrl(c.file, doc)).catch(() => null) : imgs[c.img];
      if (!pic) continue;
      out[dialArtName(name)] = c.file ? resample(doc, cut(doc, pic, [0, 0, ...c.size]), Math.round((h * dpr * c.size[0]) / c.size[1]), Math.round(h * dpr))
        : dialIcon(doc, pic, name, (h * dpr) / bh);
    }
    const laid = [];
    for (const [name, c] of Object.entries(out)) {
      if (name === 'tear') continue;
      root.style.setProperty(artVar(name), urlOf(c));
      laid.push(name);
    }
    root.style.setProperty(artVar('compbox'), `url("${grimoireImg('COMPBOX')}")`);
    root.dataset.grimArt = 'ready';
    return laid;
  })().catch((e) => { console.warn('[grimoire] the dress keeps its flat tones -', e?.message ?? e); return []; });
  return _built;
}
export function _resetGrimoireArtForTests() { _built = null; _gridOn = null; }
