import { drawMapSection, drawPath, drawLocation, isLocationLarge, packColor, packRGBA, DOT_SCALE, ROAD_COLOR, TRACK_COLOR, RIVER_COLOR, STREAM_COLOR } from './travelPathsOverlay.js';
import { hasPortFor as hasPort } from '../travel/travelPorts.js';
import { TRAVEL_OPTIONS_TEXT as T, format } from '../travel/travelOptionsText.js';
import { PATH_ROADS, PATH_TRACKS, PATH_RIVERS, PATH_STREAMS } from '../travel/travelPaths.js';
import { BUILDING_TYPES, isNamedBuildingType } from '../world/buildingNames.js';

export const PORTS_SIZE = Object.freeze([45, 11]);
export const PORT_FILTER_POS = Object.freeze([231, 180]);
export const PORT_FILTER_MOVED = Object.freeze([231, 173]);
export const HORIZ_ARROW_POS = Object.freeze([231, 176]);
export const HORIZ_ARROW_MOVED = Object.freeze([231, 184]);
export const VERT_ARROW_POS = Object.freeze([254, 176]);
export const VERT_ARROW_MOVED = Object.freeze([254, 184]);

export function portsBarAnchors(paging) {
  return paging
    ? { ports: PORT_FILTER_MOVED, horizontalArrow: HORIZ_ARROW_MOVED, verticalArrow: VERT_ARROW_MOVED }
    : { ports: PORT_FILTER_POS, horizontalArrow: HORIZ_ARROW_POS, verticalArrow: VERT_ARROW_POS };
}

export function portsFilterAllows(portsFilter, mapId) {
  return !portsFilter || hasPort(mapId);
}

export function drawRegionPageWithPaths(dotsBuf, outlineBuf, {
  originX, originY, width, height, scale, selectedRegion,
}, deps) {
  const {
    summaryAt, discovered, colorIndexOf, colors, pathsAt,
    showPaths = [true, true, false, false], onlyLargeDots = false,
    markedMapId = -1, markColor = null, outlineOn = false, outlineColor = 0,
    largeOf = null,
  } = deps;
  dotsBuf.fill(0);
  outlineBuf.fill(0);
  const width5 = width * DOT_SCALE;
  const px = {
    [PATH_STREAMS]: packColor(STREAM_COLOR), [PATH_TRACKS]: packColor(TRACK_COLOR),
    [PATH_RIVERS]: packColor(RIVER_COLOR), [PATH_ROADS]: packColor(ROAD_COLOR),
  };
  const mark = markColor ? (typeof markColor === 'number' ? markColor : packRGBA(...markColor)) : null;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = Math.trunc((((height - y - 1) * width) + x) * scale);
      if (offset >= width * height) continue;
      // Same product as offset, with its scale factor, at five times the stride.
      const offset5 = Math.trunc((((height - y - 1) * DOT_SCALE * width5) + (x * DOT_SCALE)) * scale);
      const mpX = originX + x, mpY = originY + y;
      for (const type of [PATH_STREAMS, PATH_TRACKS, PATH_RIVERS, PATH_ROADS]) {
        if (showPaths[type]) drawPath(dotsBuf, offset5, width5, pathsAt(mpX, mpY, type), px[type]);
      }
      // No region check, as in the mod: every discovered location in the page rectangle is plotted.
      const summary = summaryAt(mpX, mpY);
      if (!summary) continue;
      if (!discovered(summary)) continue;
      const index = colorIndexOf(summary.locationType);
      if (index === -1) continue;
      if (outlineOn) outlineBuf[offset] = outlineColor;
      drawLocation(dotsBuf, offset5, width5, colors[index] ?? 0,
        largeOf ? largeOf(summary) : isLocationLarge(summary.locationType, onlyLargeDots),
        { highlight: summary.mapID === markedMapId || summary.mapId === markedMapId, markColor: mark });
    }
  }
}

export const INFO_REFUSED_TYPES = Object.freeze([13, 7, 4, 10, 12, 0xffff]);

export const BUILDING_GUILD_HALL = BUILDING_TYPES.GuildHall;

export function locationInfoRows(locationType, buildings, typeName) {
  if (INFO_REFUSED_TYPES.includes(locationType)) return null;
  if (!buildings || !buildings.length) return null;
  const counts = new Map();
  const guildNames = [];
  for (const b of buildings) {
    if (!b || !isNamedBuildingType(b.buildingType)) continue;
    const name = String(b.displayName ?? '').startsWith('The ') ? String(b.displayName).slice(4) : String(b.displayName ?? '');
    if (b.buildingType === BUILDING_GUILD_HALL) {
      if (!guildNames.includes(name)) guildNames.push(name);
      continue;
    }
    counts.set(b.buildingType, (counts.get(b.buildingType) ?? 0) + 1);
  }
  if (!counts.size && !guildNames.length) return null;
  guildNames.sort();
  const rows = [...counts.entries()].sort((a, b) => a[0] - b[0])
    .map(([type, n]) => ({ type, name: typeName(type), count: n }));
  return { guilds: guildNames.length ? T.MsgGuildHalls + guildNames.join(', ') : '', rows };
}
export const INFO_TABS = Object.freeze([60, 140, 200]);

export const resumePrompt = (destinationName) => format(T.MsgResume, destinationName);

export const TELEPORT_RANK_FREE = 8;
export const TELEPORT_COST_PER_RANK = 200;
export function teleportCost(rank) {
  const underWizard = TELEPORT_RANK_FREE - (rank | 0);
  return underWizard > 0 ? underWizard * TELEPORT_COST_PER_RANK : 0;
}
export const teleportCostPrompt = (cost) => format(T.MsgTeleportCost, cost);

export { drawMapSection };
