// Shows only discovered buildings, like the town map plates built in ui/exteriorAutomapWindow.js.
import { BUILDING_TYPES, isResidence } from '../world/buildingNames.js';
import { bunnyGuildOfFaction } from '../guilds/bunnyGuilds.js';
import { getDiscoveredBuilding, shownBuildingName } from '../maps/discovery.js';

export const BUILDING_MARK_LIFT = 4;

/** @param {{ buildings: () => any[], identify: (b: any) => any, locationOf: (pixelKey: string) => any }} deps */
export function createBuildingNameMarks({ buildings, identify, locationOf }) {
  const who = new WeakMap();
  const identity = (b) => {
    const key = b.matrix;
    if (key && typeof key === 'object' && who.has(key)) return who.get(key);
    let rec = null;
    try { rec = identify(b) ?? null; } catch { rec = null; }
    if (key && typeof key === 'object') who.set(key, rec);
    return rec;
  };
  return {
    overworldMarks() {
      const out = [];
      const seen = new Set();
      for (const b of buildings() ?? []) {
        const loc = locationOf(b.pixelKey);
        if (!loc?.name) continue;
        const d = identity(b);
        if (!d || d.buildingKey == null) continue;
        const rec = getDiscoveredBuilding(`${loc.regionIndex}:${loc.name}`, d.buildingKey);
        if (!rec) continue;
        const name = String(rec.customUserDisplayName || shownBuildingName(rec, d.name) || d.name || '');
        if (!name) continue;
        const hall = rec.buildingType === BUILDING_TYPES.GuildHall || !!bunnyGuildOfFaction(rec.factionId) || (rec.isOverrideName && !!rec.factionId);
        if (isResidence(rec.buildingType) && !hall) continue;
        const key = `bname:${b.pixelKey}:${d.buildingKey}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const a = b.aabb;
        out.push({ key, at: [(a.min[0] + a.max[0]) / 2, a.max[1] + BUILDING_MARK_LIFT, (a.min[2] + a.max[2]) / 2], label: name, kind: hall ? 'yard hall' : 'yard shop' });
      }
      return out;
    },
  };
}
