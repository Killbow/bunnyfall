// @ts-check
// WILD FORESTS: the fallen trees' pictures (world/forest/deadfallMesh.js), 128 px and tileable: weathered bark with
// furrows along the trunk and moss on it, the end grain of a broken trunk with its rings, and a root plate of earth
// threaded with roots. Generated, so the same bytes on every client. Card: wild-forests-deadfall.
import { DEADFALL_ARCHIVE, DEADFALL_RECORD } from '../world/forest/deadfallMesh.js';

const SIZE = 128;

function hash(a, b, c) {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77) ^ Math.imul((c | 0) + 0x632be5ab, 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Value noise wrapped on the tile, `px` x `py` cells.
function noise(x, y, px, py, salt) {
  const qx = (x / SIZE) * px, qy = (y / SIZE) * py, ix = Math.floor(qx), iy = Math.floor(qy);
  const fx = qx - ix, fy = qy - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const at = (i, j) => hash(((i % px) + px) % px, ((j % py) + py) % py, salt);
  const a = at(ix, iy), b = at(ix + 1, iy), d = at(ix, iy + 1), e = at(ix + 1, iy + 1);
  return a + (b - a) * ux + (d - a) * uy + (a - b - d + e) * ux * uy;
}
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
const mix = (a, b, t) => a + (b - a) * t;

function paint(fn) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const [r, g, b] = fn(x, y), i = (y * SIZE + x) * 4;
    data[i] = clamp(r); data[i + 1] = clamp(g); data[i + 2] = clamp(b); data[i + 3] = 255;
  }
  return { width: SIZE, height: SIZE, data };
}

// Bark: u (x) runs along the trunk, so the furrows run along x; v (y) goes round it.
const bark = () => paint((x, y) => {
  const furrow = Math.abs(2 * noise(x, y, 4, 22, 1) - 1), plate = noise(x, y, 8, 16, 2), moss = Math.max(0, noise(x, y, 3, 4, 3) - 0.55) * 2.6;
  const lit = 0.55 + 0.45 * furrow + 0.15 * (plate - 0.5);
  const base = [96, 78, 62];
  return [0, 1, 2].map((k) => mix(base[k] * lit, [70, 92, 46][k] * lit, Math.min(1, moss)));
});
// End grain: rings about the tile's centre, a split or two, darker heart.
const grain = () => paint((x, y) => {
  const dx = x - SIZE / 2, dy = y - SIZE / 2, d = Math.hypot(dx, dy) / (SIZE / 2);
  const ring = 0.5 + 0.5 * Math.sin(d * 38 + 3 * noise(x, y, 6, 6, 4));
  const split = Math.abs(Math.atan2(dy, dx) - 0.7) < 0.03 * (1 - d) ? 0.4 : 1;
  const lit = (0.72 + 0.2 * ring - 0.18 * (1 - d)) * split * (d > 0.94 ? 0.6 : 1);
  return [178 * lit, 140 * lit, 98 * lit];
});
// Root plate: dark earth, pale broken roots, a few stones.
const roots = () => paint((x, y) => {
  const soil = 0.6 + 0.4 * noise(x, y, 16, 16, 5), root = Math.max(0, 1 - Math.abs(2 * noise(x, y, 5, 5, 6) - 1) * 9), stone = noise(x, y, 24, 24, 7) > 0.82 ? 1 : 0;
  const earth = [70 * soil, 54 * soil, 40 * soil];
  if (stone) return [118, 112, 104];
  return [0, 1, 2].map((k) => mix(earth[k], [150, 120, 88][k], root));
});

let _art = null;
/** @returns {Map<number, { width: number, height: number, data: Uint8Array }>} */
export function deadfallArt() {
  return (_art ??= new Map([[DEADFALL_RECORD.bark, bark()], [DEADFALL_RECORD.grain, grain()], [DEADFALL_RECORD.roots, roots()]]));
}

/** @param {{ uploadTexture: (archive: number, record: number, pic: { width: number, height: number, colors: Uint8Array }) => void }} renderer */
export function uploadDeadfallArt(renderer) {
  deadfallArt().forEach((pic, record) => renderer.uploadTexture(DEADFALL_ARCHIVE, record, { width: pic.width, height: pic.height, colors: pic.data }));
}
