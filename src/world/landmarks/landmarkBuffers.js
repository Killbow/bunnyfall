// @ts-check
// WILD LANDS PART 4: the buffers a built landmark hands across from its worker (near and far, each with its solid).
/** @param {{near: any, far: any}} m @returns {ArrayBuffer[]} */
export function transferList(m) {
  return [m.near, m.far].flatMap((g) => [g.positions, g.normals, g.uvs, g.indices, g.solid.positions, g.solid.indices].map((a) => a.buffer));
}
