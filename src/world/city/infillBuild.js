// @ts-check
// Grand cities: infill houses wear the pictures of the nearest house with a wall set and a roof.
// Notes: docs/notes/grand-cities.md.

/**
 * A finder of the pictures for a townhouse at (x, z); null where no house within 80 m wears a house's pictures.
 * In the desert (`flat`) a house is dressed by its walls alone: requiring a roof there would dress every townhouse in
 * the few pitched buildings' pictures (Sentinel: set 58's planks).
 * @param {{ key: number, box: number[] }[]} buildings in the town's frame
 * @param {{ wallOf: (key: number) => any, roofOf: (key: number) => any }} probe @param {{ flat?: boolean }} [o]
 * @returns {(x: number, z: number, seed?: number) => { wall: import('./buildingProbe.js').WallPicture, roof: import('./buildingProbe.js').WallPicture & { key: number } } | null}
 */
export function infillPicturesOf(buildings, probe, { flat = false } = {}) {
  const dressed = [];
  for (const b of buildings) {
    const wall = probe.wallOf(b.key), roof = probe.roofOf(b.key) ?? (flat && wall ? { ...wall, record: 1 } : null);
    if (!wall || !roof || wall.tileU < 1.2 || wall.tileU > 2.2 || wall.tileV < 2.6 || wall.tileV > 4.2) continue;
    dressed.push({ x: (b.box[0] + b.box[3]) / 2, z: (b.box[2] + b.box[5]) / 2, pics: { wall, roof: { ...roof, key: b.key } } });
  }
  // The walls of the nearest dressed building, so a street keeps its look; the roof one of the distinct roofs of the
  // four nearest, by `seed` (townhouse.js houseHash), so a row reads as several builders' work and not one stamp. The
  // roof carries the `key` of the building it is borrowed from, whose roof material (roofLaw.js) the house takes too.
  return (x, z, seed = 0) => {
    const near = dressed.map((d) => ({ d, dd: (d.x - x) ** 2 + (d.z - z) ** 2 })).filter((o) => o.dd < 80 * 80).sort((a, b) => a.dd - b.dd).slice(0, 4);
    if (!near.length) return null;
    const roofs = [];
    for (const { d } of near) if (!roofs.some((r) => r.archive === d.pics.roof.archive && r.record === d.pics.roof.record)) roofs.push(d.pics.roof);
    return { wall: near[0].d.pics.wall, roof: roofs[(seed >>> 0) % roofs.length] };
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
