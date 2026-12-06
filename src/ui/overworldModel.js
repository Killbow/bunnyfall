import { CLIMATES, getPixelFromPixelID } from '../formats/mapsFile.js';
import { SCALED_OCEAN_ELEVATION, BASE_HEIGHT_SCALE, STREAMING_TERRAIN_SCALE } from '../world/terrainSampler.js';
import { getPixelColorIndex, checkLocationDiscovered } from './travelMapWindow.js';
import { rockLayerOfClimate, rockShareAt } from '../world/rockPaint.js';
import { rockMeanColour } from '../render/rockPaintArt.js';

export const OVERWORLD_RELIEF = 24;
export { BASE_HEIGHT_SCALE };
const UNITS_PER_PIXEL = 819.2;
const TRUE_VERTICAL = STREAMING_TERRAIN_SCALE;

export function overworldHeight(byte) {
  return (Math.max(byte * BASE_HEIGHT_SCALE, SCALED_OCEAN_ELEVATION) * TRUE_VERTICAL
    / UNITS_PER_PIXEL) * OVERWORLD_RELIEF;
}
export const OVERWORLD_SEA_LEVEL = overworldHeight(0);

export function isWaterPixel(climate, byte) {
  return climate === CLIMATES.Ocean || byte * BASE_HEIGHT_SCALE <= SCALED_OCEAN_ELEVATION;
}

export const OVERWORLD_CLIMATE_COLORS = Object.freeze({
  [CLIMATES.Ocean]: [24, 49, 74],
  [CLIMATES.Desert]: [187, 159, 111],
  [CLIMATES.Desert2]: [199, 170, 118],
  [CLIMATES.Mountain]: [128, 121, 109],
  [CLIMATES.Rainforest]: [45, 93, 53],
  [CLIMATES.Swamp]: [88, 99, 61],
  [CLIMATES.Subtropical]: [170, 154, 102],
  [CLIMATES.MountainWoods]: [88, 102, 75],
  [CLIMATES.Woodlands]: [75, 107, 63],
  [CLIMATES.HauntedWoodlands]: [67, 85, 67],
});
const DEFAULT_LAND = OVERWORLD_CLIMATE_COLORS[CLIMATES.Woodlands];
const SHALLOWS = [40, 76, 96];
const HIGHLAND = [148, 142, 130];
const SNOWLINE = [232, 236, 240];
export const TREELINE_BYTE = 64;
export const SNOWLINE_BYTE = 104;

const lerp3 = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export function overworldTint(climate, byte) {
  if (isWaterPixel(climate, byte)) {
    // Water tints by depth, not climate.
    const t = Math.min(1, Math.max(0, byte / 3));
    return lerp3(OVERWORLD_CLIMATE_COLORS[CLIMATES.Ocean], SHALLOWS, t);
  }
  let c = OVERWORLD_CLIMATE_COLORS[climate] ?? DEFAULT_LAND;
  if (byte > TREELINE_BYTE) {
    const t = Math.min(1, (byte - TREELINE_BYTE) / (SNOWLINE_BYTE - TREELINE_BYTE));
    c = lerp3(c, HIGHLAND, t);
  }
  if (byte > SNOWLINE_BYTE) {
    const t = Math.min(1, (byte - SNOWLINE_BYTE) / 24);
    c = lerp3(c, SNOWLINE, t);
  }
  return c;
}

// WILD LANDS: the far ring's rock. Heights over the treeline go toward their land's stone (up to 0.7 by the snowline),
// and a steep slope wears it at any height; the snowline's whitening, already in `tint`, is kept over the rock.
export function ringRockTint(tint, climate, byte, ny) {
  const h = byte <= TREELINE_BYTE ? 0 : Math.min(0.7, 0.7 * (byte - TREELINE_BYTE) / (SNOWLINE_BYTE - TREELINE_BYTE));
  const share = Math.max(h, Math.min(1, rockShareAt(ny) * 1.6));
  if (share <= 0) return tint;
  const snow = byte > SNOWLINE_BYTE ? Math.min(1, (byte - SNOWLINE_BYTE) / 24) : 0;
  const rock = lerp3(tint, rockMeanColour(rockLayerOfClimate(climate)), share);
  return snow > 0 ? lerp3(rock, SNOWLINE, snow) : rock;
}

export const OVERWORLD_ROAD = [118, 92, 62];
export const OVERWORLD_TRACK = [150, 128, 96];
export const OVERWORLD_RIVER = [58, 96, 150];
export const OVERWORLD_STREAM = [96, 128, 166];

export function buildOverworldGrid({ heightBytes, width, height, climateAt, pathAt = null }) {
  const positions = new Float32Array(width * height * 3);
  const colors = new Uint8Array(width * height * 3);
  const at = (x, y) => heightBytes[y * width + x];
  const cl = (x, y) => at(Math.min(width - 1, Math.max(0, x)), Math.min(height - 1, Math.max(0, y)));

  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const i = py * width + px;
      const byte = at(px, py);
      positions[i * 3] = px + 0.5;
      positions[i * 3 + 1] = overworldHeight(byte);
      // Scene z is -py like the streamed world, so north is +z.
      positions[i * 3 + 2] = -(py + 0.5);

      const climate = climateAt(px, py);
      const water = isWaterPixel(climate, byte);
      let [r, g, b] = overworldTint(climate, byte);
      if (!water) {
        // The sun is fixed north-west, so a south-east neighbor that is higher brightens the vertex.
        const slope = (cl(px + 1, py + 1) - cl(px - 1, py - 1)) * BASE_HEIGHT_SCALE;
        const shade = Math.min(1.18, Math.max(0.55, 0.9 + slope * 0.004));
        r *= shade; g *= shade; b *= shade;
        const path = pathAt ? pathAt(px, py) : 0;
        if (path === 2) { [r, g, b] = lerp3([r, g, b], OVERWORLD_ROAD, 0.85); }
        else if (path === 1) { [r, g, b] = lerp3([r, g, b], OVERWORLD_TRACK, 0.55); }
        else if (path === 4) { [r, g, b] = lerp3([r, g, b], OVERWORLD_RIVER, 0.85); }
        else if (path === 3) { [r, g, b] = lerp3([r, g, b], OVERWORLD_STREAM, 0.6); }
      }
      colors[i * 3] = Math.min(255, r | 0);
      colors[i * 3 + 1] = Math.min(255, g | 0);
      colors[i * 3 + 2] = Math.min(255, b | 0);
    }
  }

  const indices = new Uint32Array((width - 1) * (height - 1) * 6);
  let k = 0;
  for (let py = 0; py < height - 1; py++) {
    for (let px = 0; px < width - 1; px++) {
      const a = py * width + px;
      const b2 = a + 1;
      const c = a + width;
      const d = c + 1;
      indices[k++] = a; indices[k++] = c; indices[k++] = b2;
      indices[k++] = b2; indices[k++] = c; indices[k++] = d;
    }
  }
  return { positions, colors, indices, width, height };
}

export const OVERWORLD_DOT_COLORS = Object.freeze([
  [255, 92, 60],
  [238, 118, 48],
  [204, 126, 66],
  [158, 116, 88],
  [176, 82, 134],
  [186, 168, 118],
  [224, 198, 134],
  [166, 150, 114],
  [102, 194, 208],
  [134, 164, 224],
  [242, 202, 84],
  [255, 234, 152],
  [238, 216, 142],
  [212, 194, 132],
]);
export const OVERWORLD_DOT_SIZES = Object.freeze([
  5, 5, 4.5, 4, 4.5, 4, 4.5, 4, 5, 4.5, 4.5, 7.5, 6, 5]);

export function buildMarkerModel(summaries, filters, { isDiscovered = checkLocationDiscovered } = {}) {
  const out = [];
  for (const summary of summaries) {
    if (!isDiscovered(summary)) continue;
    const colorIndex = getPixelColorIndex(summary.locationType, filters);
    if (colorIndex === -1) continue;
    const { x, y } = getPixelFromPixelID(summary.id);
    out.push({ x: x + 0.5, z: -(y + 0.5), colorIndex, summary });
  }
  return out;
}

export function sampleHeightByte(heightBytes, width, height, px, py) {
  const cx = Math.min(width - 1, Math.max(0, px));
  const cy = Math.min(height - 1, Math.max(0, py));
  const x0 = Math.floor(cx), y0 = Math.floor(cy);
  const x1 = Math.min(width - 1, x0 + 1), y1 = Math.min(height - 1, y0 + 1);
  const fx = cx - x0, fy = cy - y0;
  const h00 = heightBytes[y0 * width + x0], h10 = heightBytes[y0 * width + x1];
  const h01 = heightBytes[y1 * width + x0], h11 = heightBytes[y1 * width + x1];
  return (h00 * (1 - fx) + h10 * fx) * (1 - fy) + (h01 * (1 - fx) + h11 * fx) * fy;
}

export function reliefPoint(px, py, { heightBytes, width, height }, lift = 0) {
  return [px + 0.5, overworldHeight(sampleHeightByte(heightBytes, width, height, px, py)) + lift, -(py + 0.5)];
}

// The order is the law: equal lifts z-fight where two classes share a pixel at a junction.
export const RELIEF_LIFT = Object.freeze({ stream: 0.08, river: 0.11, track: 0.14, trunk: 0.20, route: 0.35 });

export const SIMPLIFY_EPSILON = 0.9;
export function simplifyChain(line, eps = SIMPLIFY_EPSILON) {
  if (line.length < 3) return line.slice();
  const keep = new Uint8Array(line.length);
  keep[0] = 1; keep[line.length - 1] = 1;
  const stack = [[0, line.length - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop();
    if (hi - lo < 2) continue;
    const a = line[lo], b = line[hi];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    let idx = -1, dmax = 0;
    for (let i = lo + 1; i < hi; i++) {
      const p = line[i];
      const d = len === 0 ? Math.hypot(p.x - a.x, p.y - a.y) : Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / len;
      if (d > dmax) { dmax = d; idx = i; }
    }
    if (dmax <= eps) continue;
    keep[idx] = 1;
    stack.push([idx, hi], [lo, idx]);
  }
  const out = [];
  for (let i = 0; i < line.length; i++) if (keep[i]) out.push(line[i]);
  return out;
}

export function chaikin(line, passes = 2) {
  let pts = line;
  for (let n = 0; n < passes; n++) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      out.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

// The painter's mask layout, N=128 clockwise to NW=1.
const DIR_BIT = [128, 64, 32, 16, 8, 4, 2, 1];
const DIR_DX = [0, 1, 1, 1, 0, -1, -1, -1];
const DIR_DY = [-1, -1, 0, 1, 1, 1, 0, -1];
const POPCOUNT = new Uint8Array(256);
for (let b = 0; b < 256; b++) { let n = 0; for (let i = 0; i < 8; i++) if (b & (1 << i)) n++; POPCOUNT[b] = n; }
export function traceChains(mask, width, height) {
  const walked = new Uint8Array(mask.length);
  const chains = [];
  const walk = (start, d) => {
    const chain = [{ x: start % width, y: (start / width) | 0 }];
    let i = start;
    for (;;) {
      if (walked[i] & DIR_BIT[d]) break;
      walked[i] |= DIR_BIT[d];
      const x = (i % width) + DIR_DX[d], y = ((i / width) | 0) + DIR_DY[d];
      if (x < 0 || y < 0 || x >= width || y >= height) break;
      const j = y * width + x;
      const back = (d + 4) & 7;
      walked[j] |= DIR_BIT[back];
      chain.push({ x, y });
      if (POPCOUNT[mask[j]] !== 2) break;
      let nd = -1;
      for (let k = 0; k < 8; k++) if ((mask[j] & DIR_BIT[k]) && k !== back) { nd = k; break; }
      if (nd < 0) break;
      i = j; d = nd;
    }
    if (chain.length > 1) chains.push(chain);
  };
  for (let i = 0; i < mask.length; i++) {
    const m = mask[i];
    if (!m || POPCOUNT[m] === 2) continue;
    for (let d = 0; d < 8; d++) if ((m & DIR_BIT[d]) && !(walked[i] & DIR_BIT[d])) walk(i, d);
  }
  // This pass walks pure loops, which have no node to start from.
  for (let i = 0; i < mask.length; i++) {
    const m = mask[i];
    if (!m) continue;
    for (let d = 0; d < 8; d++) if ((m & DIR_BIT[d]) && !(walked[i] & DIR_BIT[d])) walk(i, d);
  }
  return chains;
}

export function roadPoints(lines, ctx, lift) {
  return lines.map((line) => {
    const smooth = chaikin(simplifyChain(line));
    const pts = new Float32Array(smooth.length * 3);
    smooth.forEach((p, i) => { const [x, y, z] = reliefPoint(p.x, p.y, ctx, lift); pts[i * 3] = x; pts[i * 3 + 1] = y; pts[i * 3 + 2] = z; });
    return pts;
  });
}

export function roadModel({ trunk = [], track = [], river = [], stream = [] }, ctx) {
  return {
    stream: roadPoints(stream, ctx, RELIEF_LIFT.stream),
    river: roadPoints(river, ctx, RELIEF_LIFT.river),
    track: roadPoints(track, ctx, RELIEF_LIFT.track),
    trunk: roadPoints(trunk, ctx, RELIEF_LIFT.trunk),
  };
}

export function routePoints(start, path, ctx) {
  const pts = new Float32Array((path.length + 1) * 3);
  const set = (i, px, py) => {
    const [x, y, z] = reliefPoint(px, py, ctx, RELIEF_LIFT.route);
    pts[i * 3] = x; pts[i * 3 + 1] = y; pts[i * 3 + 2] = z;
  };
  // The start pixel is prepended because a line needs its anchor.
  set(0, start.x, start.y);
  path.forEach((p, i) => set(i + 1, p.x, p.y));
  return pts;
}
