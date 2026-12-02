// @ts-check
// The Royal Caravan's pictures, painted in the owner's five colours. Each is one archive square.
import { picture, put, mix, shade, paintNoise as noise, planks, GALLEON_TEX_SIZE } from './galleonArt.js';

const S = GALLEON_TEX_SIZE;
const hex = (v) => /** @type {[number, number, number]} */ ([(v >> 16) & 255, (v >> 8) & 255, v & 255]);
export const ROYAL_PALETTE = Object.freeze({
  purple: hex(0x291C40), midnight: hex(0x18263D), gold: hex(0xC5A05A), walnut: hex(0x493025), astral: hex(0xA3D9EF),
});
const { purple, midnight, gold, walnut, astral } = ROYAL_PALETTE;
const goldLit = mix(gold, [255, 240, 200], 0.3), goldDark = shade(gold, 0.65);

const line = (img, y, col, x0 = 0, x1 = img.width) => { for (let x = x0; x < x1; x++) put(img, x, y, col); };
const column = (img, x, col, y0 = 0, y1 = img.height) => { for (let y = y0; y < y1; y++) put(img, x, y, col); };

// A small four-point star: a cross with a bright centre.
function star(img, cx, cy, r = 2) {
  put(img, cx, cy, goldLit);
  for (let k = 1; k <= r; k++) for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]]) put(img, cx + dx, cy + dy, k === r ? goldDark : gold);
}
// A crescent moon: a gold disc with a shifted disc cut out of it.
function moon(img, cx, cy, r = 4) {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (Math.hypot(x - cx, y - cy) <= r && Math.hypot(x - cx - r * 0.45, y - cy + r * 0.2) > r * 0.85) put(img, x, y, Math.hypot(x - cx, y - cy) > r - 1 ? goldDark : goldLit);
  }
}
const sky = (img, cols) => {
  for (const [x, y, r] of cols) star(img, x, y, r);
};

/** @param {readonly number[][]|null} look A look's paint triple, or null for the owner's own purple. */
const tints = (look) => look
  ? { panel: mix(purple, look[0], 0.7), panelLit: mix(purple, look[1], 0.7), deep: mix(midnight, look[2], 0.5) }
  : { panel: purple, panelLit: mix(purple, [96, 70, 140], 0.35), deep: midnight };

function wallArt(look) {
  const { panel, panelLit, deep } = tints(look), img = picture(S, S), n = noise(0xd01, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const upper = y < 44;
    put(img, x, y, shade(mix(upper ? panel : deep, upper ? panelLit : panel, 0.28 * n(x, y)), 0.96 + 0.08 * n(x + 9, y)));
  }
  for (const y of [0, 1]) line(img, y, y ? goldDark : gold);
  line(img, 43, gold); line(img, 44, goldDark);
  line(img, S - 1, goldDark); line(img, S - 2, gold);
  for (const x of [0, S - 1]) column(img, x, goldDark);
  for (const x of [1, S - 2]) column(img, x, gold, 0, 45);
  moon(img, 20, 22, 8);
  sky(img, [[40, 14, 2], [46, 30, 3], [34, 36, 1], [10, 8, 1], [52, 40, 1], [8, 38, 1], [30, 7, 1]]);
  for (let x = 5; x < S - 4; x += 8) { put(img, x, 52, gold); put(img, x + 1, 52, goldDark); put(img, x, 53, goldDark); }
  return img;
}

function lowerArt(look) {
  const { panel, deep } = tints(look), img = picture(S, S), n = noise(0xd11, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, shade(mix(deep, panel, 0.2 * n(x, y)), 0.9 + 0.12 * n(x + 5, y)));
  line(img, 0, gold); line(img, 1, goldDark);
  line(img, S - 2, gold); line(img, S - 1, goldDark);
  for (let x = 8; x < S; x += 16) { star(img, x, 28, 2); }
  return img;
}

function endArt(look) {
  const { panel, panelLit, deep } = tints(look), img = picture(S, S), n = noise(0xd21, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, mix(y < 46 ? panel : deep, y < 46 ? panelLit : panel, 0.3 * n(x, y)));
  const cx = (S - 1) / 2, cy = 30;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - cx, y - cy), a = Math.atan2(y - cy, x - cx);
    if (d < 5) put(img, x, y, d < 2.5 ? goldLit : gold);
    else if (d < 15 && Math.floor(((a + Math.PI) / (2 * Math.PI)) * 16) % 2 === 0) put(img, x, y, mix(gold, goldDark, d / 15));
    else if (Math.abs(d - 19) < 0.6) put(img, x, y, goldDark);
  }
  line(img, 0, gold); line(img, 1, goldDark); line(img, 46, gold); line(img, 47, goldDark); line(img, S - 1, goldDark);
  for (const x of [0, 1, S - 2, S - 1]) column(img, x, x % 2 ? goldDark : gold);
  sky(img, [[8, 10, 2], [56, 10, 2], [8, 38, 1], [56, 38, 1], [14, 54, 1], [50, 54, 1]]);
  return img;
}

function trimArt() {
  const img = picture(S, S), n = noise(0xd31, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let c = mix(goldDark, gold, 0.55 + 0.4 * n(x, y));
    if (y % 16 < 2) c = mix(c, goldLit, 0.5);
    put(img, x, y, c);
  }
  return img;
}

function brassArt() {
  const img = picture(S, S), n = noise(0xd41, S, S, 4, 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const streak = ((x + 2 * y) % 23) < 3 ? 0.4 : 0;
    put(img, x, y, mix(mix(goldDark, gold, 0.6 + 0.4 * n(x, y)), goldLit, streak));
  }
  return img;
}

// Plain astral glass for the cabin's window panes seen from outside: a soft gradient and no marks.
function glassArt() {
  const img = picture(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, shade(mix(astral, mix(astral, [255, 255, 255], 0.25), (x + y) / (2 * S)), 0.92 + 0.08 * ((x + y) / (2 * S))));
  return img;
}

// The dome's glass, outside and in: the night sky of the Nowhere Tavern's star glass (render/magicTavernLook.js
// starGlass), deep blue darkening upward from the dome's foot, a faint aurora band and scattered stars. It is opaque
// and lit by its own glow (uploaded as its own emission), so the dome shows stars by day and night. Row 0 is the top
// (the cap) and the last row the foot; the band's waves and the stars tile across.
const starHash = (x, y, seed) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
function domeArt() {
  const img = picture(S, S), seed = 0xd0e;
  const lit = (x, y, k) => starHash(((x % S) + S) % S, y, seed) > k;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const up = 1 - y / (S - 1);
    let r = 14 + 22 * (1 - up), g = 14 + 20 * (1 - up), b = 52 + 40 * (1 - up);
    const band = Math.exp(-((up - 0.45) ** 2) / 0.03) * (0.5 + 0.5 * Math.sin((2 * Math.PI * 2 * x) / S + up * 5 + 1.3));
    r += 20 * band; g += 82 * band; b += 66 * band;
    const s = starHash(x, y, seed);
    if (s > 0.9965) r = g = b = 255;
    else if (s > 0.975) { const k = 0.55 + 0.45 * starHash(y, x, seed + 1); r += 215 * k; g += 215 * k; b += 235 * k; }
    else if (lit(x + 1, y, 0.992) || lit(x - 1, y, 0.992) || (y + 1 < S && lit(x, y + 1, 0.992)) || (y > 0 && lit(x, y - 1, 0.992))) { r += 55; g += 55; b += 75; }
    put(img, x, y, [r, g, b]);
  }
  return img;
}

// The room's side and end windows from inside: clear (alpha 0, so the street shows through: render/realWindows.js) but
// for a gilt cross of leading across the middle.
function windowArt() {
  const img = picture(S, S), m = S / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const lead = Math.abs(x + 0.5 - m) < 1.5 || Math.abs(y + 0.5 - m) < 1.5;
    put(img, x, y, lead ? (x + y) % 3 ? gold : goldLit : astral);
    if (!lead) img.data[(y * S + x) * 4 + 3] = 0;
  }
  return img;
}

function floorArt() {
  const img = picture(S, S), n = noise(0xd51, S, S, 8, 8);
  planks(img, { ph: 8, lenMin: 64, lenMax: 64, seed: 0xd52, base: (x, y) => mix(shade(walnut, 0.85), mix(walnut, gold, 0.18), 0.5 * n(x, y)), seamCol: shade(walnut, 0.5), tone: 0.08, grain: 0.1 });
  return img;
}

function roomWallArt() {
  const img = picture(S, S), n = noise(0xd61, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const rail = y > 40;
    put(img, x, y, rail ? mix(shade(walnut, 0.8), walnut, 0.6 * n(x, y)) : mix(midnight, purple, 0.55 + 0.35 * n(x, y)));
  }
  line(img, 40, goldLit); line(img, 41, goldDark);
  for (let x = 0; x < S; x += 16) column(img, x, shade(purple, 0.7), 0, 40);
  for (let x = 8; x < S; x += 16) star(img, x, 20, 1);
  return img;
}

function pillarArt() {
  const img = picture(S, S), n = noise(0xd71, S, S, 4, 16);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const round = 0.78 + 0.22 * Math.sin(((x + 0.5) / S) * Math.PI);
    put(img, x, y, shade(mix(shade(walnut, 0.9), mix(walnut, gold, 0.2), 0.6 * n(x, y)), round));
  }
  for (const y of [0, 1, S - 2, S - 1]) line(img, y, y % 2 ? goldDark : gold);
  for (const y of [14, 48]) { line(img, y, gold); line(img, y + 1, goldDark); }
  return img;
}

function caparisonArt(look) {
  const { panel, deep } = tints(look), img = picture(S, S), n = noise(0xd81, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    put(img, x, y, shade(mix(deep, panel, 0.3 * n(x, y)), 0.88 + 0.12 * Math.cos((x / S) * Math.PI * 8)));
  }
  for (let i = 0; i < S; i++) for (const e of [0, 1, S - 2, S - 1]) { put(img, i, e, (i + e) % 2 ? gold : goldLit); put(img, e, i, (i + e) % 2 ? gold : goldLit); }
  moon(img, 32, 22, 9);
  sky(img, [[12, 14, 2], [52, 16, 2], [18, 44, 1], [46, 46, 2], [32, 52, 1], [10, 30, 1], [54, 32, 1]]);
  return img;
}

function bannerArt(look) {
  const { panel, panelLit, deep } = tints(look), img = picture(S, S), n = noise(0xd91, S, S, 4, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let c = shade(mix(panel, panelLit, 0.5 * n(x, y)), 0.88 + 0.12 * Math.cos((x / S) * Math.PI * 6));
    if (y > 50) c = mix(c, deep, 0.5);
    if (x < 3 || y < 3 || x > S - 4) c = (x + y) % 2 ? gold : goldLit;
    put(img, x, y, c);
  }
  const cx = (S - 1) / 2, cy = S * 0.42;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = Math.atan2(y - cy, x - cx), d = Math.hypot(x - cx, y - cy), r = 6 + 9 * Math.abs(Math.cos(a * 4)) ** 3;
    if (d < r) put(img, x, y, d < 4 ? goldLit : mix(gold, goldDark, d / 16));
  }
  moon(img, 14, 14, 4); star(img, 50, 12, 2); star(img, 12, 52, 1); star(img, 52, 50, 1);
  return img;
}

// Walnut with its grain along u, for the wheels (wagonModels.js royalWheelUv lays it along each felloe and spoke), the
// steps and the driver's box: long streaks, a board's edge every 32 rows, no gilt.
function wheelArt() {
  const img = picture(S, S), n = noise(0xda1, S, S, 4, 16), fine = noise(0xda2, S, S, 8, 32);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const grain = 0.55 * n(x, y) + 0.45 * fine(x, y);
    put(img, x, y, y % 32 === 0 ? shade(walnut, 0.62) : shade(mix(shade(walnut, 0.88), mix(walnut, gold, 0.12), grain), 0.94 + 0.12 * fine(x + 7, y)));
  }
  return img;
}

function lanternArt() {
  const img = picture(S, S);
  const c = (S - 1) / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - c, y - c) / c;
    put(img, x, y, mix(mix([255, 232, 170], gold, Math.min(1, d * 1.2)), goldDark, Math.max(0, d - 0.8) * 2));
  }
  return img;
}

function coreArt() {
  const img = picture(S, S), n = noise(0xdb1, S, S, 4, 4);
  const c = (S - 1) / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - c, y - c) / c;
    put(img, x, y, mix(mix([240, 252, 255], astral, Math.min(1, d * 1.3)), shade(astral, 0.55), Math.min(1, Math.max(0, d - 0.6)) + 0.12 * n(x, y)));
  }
  return img;
}

/**
 * The painter of every Royal Caravan record, by TEX key. `look` is a look's paint triple (body, lit, dark) that tints
 * the purple panels; null is the owner's own palette.
 * @param {readonly number[][]|null} [look]
 * @returns {Record<string, () => {width:number,height:number,data:Uint8Array}>}
 */
export function royalCaravanPainters(look = null) {
  return {
    rcWall: () => wallArt(look), rcLower: () => lowerArt(look), rcEnd: () => endArt(look), rcTrim: trimArt, rcBrass: brassArt,
    rcGlass: glassArt, rcFloor: floorArt, rcRoomWall: roomWallArt, rcPillar: pillarArt, rcCaparison: () => caparisonArt(look),
    rcBanner: () => bannerArt(look), rcWheel: wheelArt, rcLantern: lanternArt, rcCore: coreArt, rcWindow: windowArt, rcDome: domeArt,
  };
}
