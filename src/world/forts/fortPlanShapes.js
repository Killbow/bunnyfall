// BUNNYFALL: Forts of Daggerfall's layouts in the builder's shapes: Unity's {x, y, z} vectors become [x, y, z] arrays
// and its Rects {xMin, yMin, xMax, yMax} become [x, z, width, depth]. Pure, for the game and the node tests.
/** @param {any} v */
export function planShapes(v) {
  if (Array.isArray(v)) return v.map(planShapes);
  if (!v || typeof v !== 'object') return v;
  const k = Object.keys(v);
  if (k.length === 3 && 'x' in v && 'y' in v && 'z' in v) return [v.x, v.y, v.z];
  if (k.length === 4 && 'xMin' in v && 'yMax' in v) return [v.xMin, v.yMin, v.xMax - v.xMin, v.yMax - v.yMin];
  const out = {};
  for (const key of k) out[key] = planShapes(v[key]);
  return out;
}

