import { LOCATION_TYPES } from '../formats/mapsFile.js';

export const ROAD_COLOR = Object.freeze([60, 60, 60, 255]);
export const TRACK_COLOR = Object.freeze([160, 118, 74, 255]);
export const RIVER_COLOR = Object.freeze([48, 79, 250, 255]);
export const STREAM_COLOR = Object.freeze([48, 120, 230, 255]);

export const packRGBA = (r, g, b, a) => (((a << 24) >>> 0) | (b << 16) | (g << 8) | r) >>> 0;
export const packColor = (c) => packRGBA(c[0], c[1], c[2], c[3] ?? 255);

export const DOT_SCALE = 5;

export function drawPath(buf, offset, width, pathDataPt, color) {
  const data = pathDataPt & 0xff;
  if (data === 0) return;
  const px = typeof color === 'number' ? color : packColor(color);
  buf[offset + (width * 2) + 2] = px;
  if ((data & 8) !== 0) { buf[offset + 2] = px; buf[offset + width + 2] = px; }
  if ((data & 16) !== 0) { buf[offset + 4] = px; buf[offset + width + 3] = px; }
  if ((data & 32) !== 0) { buf[offset + (width * 2) + 3] = px; buf[offset + (width * 2) + 4] = px; }
  if ((data & 64) !== 0) { buf[offset + (width * 3) + 3] = px; buf[offset + (width * 4) + 4] = px; }
  if ((data & 128) !== 0) { buf[offset + (width * 3) + 2] = px; buf[offset + (width * 4) + 2] = px; }
  if ((data & 1) !== 0) { buf[offset + (width * 3) + 1] = px; buf[offset + (width * 4)] = px; }
  if ((data & 2) !== 0) { buf[offset + (width * 2)] = px; buf[offset + (width * 2) + 1] = px; }
  if ((data & 4) !== 0) { buf[offset] = px; buf[offset + width + 1] = px; }
}

export function drawLocation(buf, offset, width, color, large, { highlight = false, markColor = null } = {}) {
  const px = typeof color === 'number' ? color : packColor(color);
  const st = large ? 0 : 1;
  const en = large ? 5 : 4;
  for (let y = st; y < en; y++) {
    for (let x = st; x < en; x++) buf[offset + (y * width) + x] = px;
  }
  if (!highlight) return;
  const mark = markColor == null ? px : (typeof markColor === 'number' ? markColor : packColor(markColor));
  const inside = (i) => i >= 0 && i < buf.length;
  for (let y = -2; y < 8; y += 8) {
    for (let x = -2; x < 7; x++) { const i = offset + (y * width) + x; if (inside(i)) buf[i] = mark; }
  }
  for (let x = -2; x < 8; x += 8) {
    for (let y = -2; y < 7; y++) { const i = offset + (y * width) + x; if (inside(i)) buf[i] = mark; }
  }
}

export function isLocationLarge(locationType, onlyLargeDots) {
  return locationType === LOCATION_TYPES.TownCity || locationType === LOCATION_TYPES.TownHamlet || !!onlyLargeDots;
}

export const JUNCTION_MAP_WIDTH = 20;
export const JUNCTION_MAP_HEIGHT = 20;
export const JUNCTION_MAP_W2 = JUNCTION_MAP_WIDTH / 2;
export const JUNCTION_MAP_H2 = JUNCTION_MAP_HEIGHT / 2;
export const JUNCTION_MAP_W5 = JUNCTION_MAP_WIDTH * DOT_SCALE;

export const JUNCTION_HERE_PT = (JUNCTION_MAP_H2 * JUNCTION_MAP_WIDTH * 25) - (3 * JUNCTION_MAP_WIDTH * 5) + (JUNCTION_MAP_W2 * 5) + 2;

export function junctionDirectionIndex(direction) {
  const here = JUNCTION_HERE_PT, w5 = JUNCTION_MAP_W5;
  switch (direction) {
    case 128: return here + w5;
    case 64: return here + w5 + 1;
    case 32: return here + 1;
    case 16: return here - w5 + 1;
    case 8: return here - w5;
    case 4: return here - w5 - 1;
    case 2: return here - 1;
    case 1: return here + w5 - 1;
    default: return 0;
  }
}

export function drawMapSection(buf, { originX, originY, width, height, circular = false, mapWidth = 1000, mapHeight = 500 }, deps) {
  const {
    pathsAt, locationAt, colorOf, onlyLargeDots = false, markedMapId = -1, markColor = null,
    showPaths = [true, true, false, false],
  } = deps;
  buf.fill(0);
  const width5 = width * DOT_SCALE;
  const trackPx = packColor(TRACK_COLOR), roadPx = packColor(ROAD_COLOR);
  for (let y = 0; y < height; y++) {
    const mpY = originY + y;
    if (mpY < 0 || mpY >= mapHeight) continue;
    for (let x = 0; x < width; x++) {
      const mpX = originX + x;
      if (mpX < 0 || mpX >= mapWidth) continue;
      if (circular && height === width
        && Math.sqrt(Math.abs(x - Math.trunc(width / 2) + 0.5) ** 2 + Math.abs(y - Math.trunc(height / 2) + 0.5) ** 2) >= (height + 1.5) / 2) continue;
      const offset = ((height - y - 1) * width) + x;
      if (offset >= width * height) continue;
      const offset5 = ((height - y - 1) * DOT_SCALE * width5) + (x * DOT_SCALE);
      if (showPaths[1]) drawPath(buf, offset5, width5, pathsAt(mpX, mpY, 1), trackPx);
      if (showPaths[0]) drawPath(buf, offset5, width5, pathsAt(mpX, mpY, 0), roadPx);
      const loc = locationAt?.(mpX, mpY);
      if (loc && loc.discovered) {
        const color = colorOf(loc.locationType);
        if (color != null) {
          drawLocation(buf, offset5, width5, color, isLocationLarge(loc.locationType, onlyLargeDots),
            { highlight: loc.mapId === markedMapId, markColor });
        }
      }
    }
  }
  return buf;
}
