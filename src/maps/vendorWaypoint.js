// @ts-check
/** @type {{ map: number, buildingKey: number, owner: string, town: string }|null} */
let _wp = null;
let _version = 0;

export const vendorWaypoint = () => _wp;
export const vendorWaypointVersion = () => _version;
export const vendorWaypointKey = () => (_wp ? `${_wp.map}:${_wp.buildingKey}` : null);

export function setVendorWaypoint({ map, buildingKey, owner = '', town = '' } = /** @type {any} */ ({})) {
  if (!Number.isSafeInteger(map) || map <= 0 || !Number.isSafeInteger(buildingKey) || buildingKey <= 0) return false;
  _wp = Object.freeze({ map, buildingKey, owner: String(owner ?? ''), town: String(town ?? '') });
  _version++;
  return true;
}

export function clearVendorWaypoint() {
  if (!_wp) return;
  _wp = null;
  _version++;
}

export const isVendorWaypoint = (map, buildingKey) => !!_wp && _wp.map === (Number(map) >>> 0) && _wp.buildingKey === buildingKey;

export const vendorWaypointLabel = (owner) => `Trader waypoint: ${owner || _wp?.owner || 'a trader'}`;
