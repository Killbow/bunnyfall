// @ts-check
// The last registered reader supplies the climate, season, underground flag, and dungeon wall picture at a point.

let reader = null;

export function registerPlace(read) { reader = read; }

export function placeNow(at) {
  try { return reader?.(at) ?? {}; } catch { return {}; }
}
