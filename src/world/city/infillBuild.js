// @ts-check
// GRAND CITIES, Part 6: what the infill houses (infill.js, townhouse.js) wear: the pictures of the nearest house that
// wears a house's wall set (a window bay 1.2 to 2.2 m across, a storey 2.6 to 4.2 m) and has a roof, so a street keeps
// its look.

/**
 * A finder of the pictures for a townhouse at (x, z), from the town's buildings and the probe that measured them
 * (cityTowerBuild.js townBuildingsOf). Null where no house within 80 m wears a house's pictures.
 * @param {{ key: number, box: number[] }[]} buildings in the town's frame
 * @param {{ wallOf: (key: number) => any, roofOf: (key: number) => any }} probe
 * @returns {(x: number, z: number) => { wall: import('./buildingProbe.js').WallPicture, roof: import('./buildingProbe.js').WallPicture } | null}
 */
export function infillPicturesOf(buildings, probe) {
  const dressed = [];
  for (const b of buildings) {
    const wall = probe.wallOf(b.key), roof = probe.roofOf(b.key);
    if (!wall || !roof || wall.tileU < 1.2 || wall.tileU > 2.2 || wall.tileV < 2.6 || wall.tileV > 4.2) continue;
    dressed.push({ x: (b.box[0] + b.box[3]) / 2, z: (b.box[2] + b.box[5]) / 2, pics: { wall, roof } });
  }
  return (x, z) => {
    let best = null, bd = 80 * 80;
    for (const d of dressed) { const dd = (d.x - x) ** 2 + (d.z - z) ** 2; if (dd < bd) { bd = dd; best = d.pics; } }
    return best;
  };
}

/**
 * The infill houses as the street pieces' planner sees buildings (propPlan.js): a footprint rect, the door's corners
 * and its outward normal, so their doors' ways stay free. No type: a shut house wears no sign.
 * @param {import('./infill.js').InfillHouse[]} houses @param {(spec: any) => { x: number, z: number, w: number, h: number }} doorOf townhouse.js townhouseDoor
 */
export function infillAsBuildings(houses, doorOf) {
  return houses.map((h, i) => {
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw), at = (x, y, z) => [h.x + c * x + s * z, h.y + y, h.z - s * x + c * z];
    const d = doorOf(h.spec), xs = h.corners.map((p) => p[0]), zs = h.corners.map((p) => p[1]);
    return {
      key: -(i + 1), type: null, rects: [[Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]],
      door: { a: at(d.x - d.w / 2, 0, d.z), b: at(d.x + d.w / 2, d.h, d.z) }, normal: [-s, 0, -c],
    };
  });
}
