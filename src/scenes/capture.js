// @ts-check
// Scene capture for the intro: with ?capture (used with ?cinema), the renderer keeps a CPU copy of every outdoor mesh,
// terrain surface, flat batch and texture it uploads, and window.__capture() writes the land round the camera into one
// scene: meshes merged by texture, terrain grids with their tile maps, flat batches, and the pictures they use. The
// intro film's renderer (tools/introRender/) draws it; tools/cinema.mjs bake drives the capture.
//
// Nothing here runs without ?capture. Positions are written relative to `origin` (a point in the world frame the page
// is drawing in at capture time), so one capture is one consistent frame whatever the floating origin did before.

export function captureOn(search = globalThis.location?.search ?? '') {
  return new URLSearchParams(search).has('capture');
}

/** Wraps the four upload methods on the Renderer class so each keeps what it was given. @param {any} Renderer */
export function installCapture(Renderer) {
  if (!captureOn() || Renderer.prototype.__captured) return;
  const P = Renderer.prototype;
  P.__captured = true;
  const createMesh = P.createMesh, createTerrainSurface = P.createTerrainSurface, createBillboardBatch = P.createBillboardBatch, uploadTexture = P.uploadTexture;
  P.createMesh = function (model, opts) {
    const out = createMesh.call(this, model, opts);
    if (out && model?.positions) out._cpu = { positions: model.positions.slice(), normals: model.normals?.slice() ?? null, uvs: model.uvs?.slice() ?? null, indices: model.indices.slice(), subMeshes: model.subMeshes.map((s) => ({ ...s })) };
    return out;
  };
  P.createTerrainSurface = function (positions, normals, indices, own) {
    const out = createTerrainSurface.call(this, positions, normals, indices, own);
    if (out) out._cpu = { positions: positions.slice(), normals: normals.slice(), indices: indices.slice() };
    return out;
  };
  P.createBillboardBatch = function (archive, record, size, centers, opts = {}) {
    const out = createBillboardBatch.call(this, archive, record, size, centers, opts);
    if (out && !opts.dynamic) out._cpu = { archive, record, size: { ...size }, centers: centers.map((c) => [c[0], c[1], c[2]]), scales: opts.scales ? Array.from(opts.scales) : null };
    return out;
  };
  const pictures = new Map();
  P.uploadTexture = function (archive, record, color32, opts = {}) {
    if (color32?.colors && color32.width && !pictures.has(`${archive}_${record}`)) pictures.set(`${archive}_${record}`, { w: color32.width, h: color32.height, rgba: new Uint8Array(color32.colors) });
    return uploadTexture.call(this, archive, record, color32, opts);
  };
  P.__pictures = pictures;
  // The ground's tile arrays (one layer a tile), kept by archive.
  const tiles = new Map(), steps = P.uploadTileArraySteps;
  P.uploadTileArraySteps = function (archive, layers) {
    if (!tiles.has(archive) && layers?.length) tiles.set(archive, { w: layers[0].width, h: layers[0].height, layers: layers.map((l) => new Uint8Array(l.colors.buffer, l.colors.byteOffset, l.width * l.height * 4).slice()) });
    return steps.call(this, archive, layers);
  };
  P.__tiles = tiles;
}

/**
 * Collects the scene round `origin` (world frame) out to `radius` metres. Returns a plain object of typed arrays.
 * @param {{ built: Map<string, any>, state: any, renderer: any, origin: number[], radius: number }} o
 */
export function collectScene({ built, state, renderer, origin, radius }) {
  const byKey = new Map();   // texture key -> { positions: number[], normals, uvs, indices }
  const terrains = [], flats = [], lights = [];
  const used = new Set();
  const near = (t, box = 4200) => Math.hypot(t[0] + 2048 - origin[0], t[2] - 2048 - origin[2]) < radius + box;
  const take = (cpu, place) => {
    const P = cpu.positions, N = cpu.normals, U = cpu.uvs;
    for (const s of cpu.subMeshes) {
      const key = `${s.textureArchive}_${s.textureRecord}`;
      let g = byKey.get(key);
      if (!g) byKey.set(key, (g = { positions: [], normals: [], uvs: [], indices: [] }));
      used.add(key);
      const remap = new Map();
      for (let k = 0; k < s.primitiveCount * 3; k++) {
        const vi = cpu.indices[s.startIndex + k];
        let ni = remap.get(vi);
        if (ni === undefined) {
          ni = g.positions.length / 3; remap.set(vi, ni);
          const p = place([P[vi * 3], P[vi * 3 + 1], P[vi * 3 + 2]], false), n = N ? place([N[vi * 3], N[vi * 3 + 1], N[vi * 3 + 2]], true) : [0, 1, 0];
          g.positions.push(p[0], p[1], p[2]); g.normals.push(n[0], n[1], n[2]);
          g.uvs.push(U ? U[vi * 2] : 0, U ? U[vi * 2 + 1] : 0);
        }
        g.indices.push(ni);
      }
    }
  };
  // A column-major 4x4 times a point (w = 1) or a direction (w = 0).
  const mul = (m, v, dir) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + (dir ? 0 : m[12]), m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + (dir ? 0 : m[13]), m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + (dir ? 0 : m[14])];
  for (const p of built.values()) {
    if (p?.px === undefined) continue;
    const t = state.pixelTranslation(p.px, p.py);
    if (!near(t)) continue;
    const at = (v, dir) => (dir ? v : [v[0] + t[0] - origin[0], v[1] + t[1] - origin[1], v[2] + t[2] - origin[2]]);
    if (p.staticBatch?._cpu) take(p.staticBatch._cpu, at);
    for (const m of p.models ?? []) {
      if (m._batched || !m.gpu?._cpu || !m.local) continue;
      take(m.gpu._cpu, (v, dir) => { const w = mul(m.local, v, dir); return dir ? w : at(w, false); });
    }
    // Any other mesh the pixel keeps (city streets, kerbs, walks, terrace tops...), drawn in the pixel's frame.
    for (const [name, v] of Object.entries(p)) {
      if (['staticBatch', 'models', 'terrain', 'batches', '_skin'].includes(name)) continue;
      for (const x of Array.isArray(v) ? v : [v]) if (x?._cpu?.subMeshes) take(x._cpu, at);
    }
    for (const tt of [p.terrain, p.terraceTops]) {
      if (!tt?._cpu) continue;
      const c = tt._cpu, pos = new Float32Array(c.positions.length);
      for (let i = 0; i < pos.length; i += 3) { pos[i] = c.positions[i] + t[0] - origin[0]; pos[i + 1] = c.positions[i + 1] + t[1] - origin[1]; pos[i + 2] = c.positions[i + 2] + t[2] - origin[2]; }
      terrains.push({ px: p.px, py: p.py, at: [t[0] - origin[0], t[1] - origin[1], t[2] - origin[2]], positions: pos, normals: Float32Array.from(c.normals), indices: Uint32Array.from(c.indices), tilemap: tt === p.terrain ? p.tilemapBytes ?? null : null, ground: p.groundArchive ?? null });
    }
    // The pixel's lights (lamps, torches, hearths), each [x, y, z] in the scene's frame.
    for (const l of p.lights ?? []) if (Array.isArray(l) && l.length >= 3) lights.push(l[0] + t[0] - origin[0], l[1] + t[1] - origin[1], l[2] + t[2] - origin[2]);
    for (const b of p.batches ?? []) {
      if (!b?._cpu) continue;
      const o = b.origin ?? t, c = b._cpu, key = `${c.archive}_${c.record}`;
      used.add(key);
      flats.push({ key, w: c.size.w, h: c.size.h, centers: Float32Array.from(c.centers.flatMap((q) => [q[0] + o[0] - origin[0], q[1] + o[1] - origin[1], q[2] + o[2] - origin[2]])), scales: c.scales ? Float32Array.from(c.scales) : null });
    }
  }
  const meshes = [...byKey].map(([key, g]) => ({ key, positions: Float32Array.from(g.positions), normals: Float32Array.from(g.normals), uvs: Float32Array.from(g.uvs), indices: Uint32Array.from(g.indices) }));
  const pictures = {};
  for (const key of used) { const pic = renderer.__pictures?.get(key); if (pic) pictures[key] = pic; }
  const grounds = {};
  for (const t of terrains) if (t.ground !== null && !grounds[t.ground]) { const g = renderer.__tiles?.get(t.ground); if (g) grounds[t.ground] = g; }
  return { origin, meshes, terrains, flats, pictures, grounds, lights: Float32Array.from(lights) };
}

/**
 * Packs a collected scene into one binary: a little-endian u32 header length, a JSON header, then every typed array
 * 4-byte aligned. The header names each array by its byte offset and length. Pictures are raw RGBA.
 * @param {ReturnType<typeof collectScene>} scene
 */
export function packScene(scene) {
  const parts = [];
  let at = 0;
  const put = (arr) => {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    const ref = { at, n: bytes.byteLength, type: arr.constructor.name };
    parts.push(bytes); at += bytes.byteLength;
    const pad = (4 - (at % 4)) % 4;
    if (pad) { parts.push(new Uint8Array(pad)); at += pad; }
    return ref;
  };
  const header = {
    version: 1, origin: scene.origin, lights: put(scene.lights),
    meshes: scene.meshes.map((m) => ({ key: m.key, positions: put(m.positions), normals: put(m.normals), uvs: put(m.uvs), indices: put(m.indices) })),
    terrains: scene.terrains.map((t) => ({ px: t.px, py: t.py, at: t.at, ground: t.ground, positions: put(t.positions), normals: put(t.normals), indices: put(t.indices), tilemap: t.tilemap ? put(Uint8Array.from(t.tilemap)) : null })),
    flats: scene.flats.map((f) => ({ key: f.key, w: f.w, h: f.h, centers: put(f.centers), scales: f.scales ? put(f.scales) : null })),
    grounds: Object.fromEntries(Object.entries(scene.grounds).map(([k, g]) => [k, { w: g.w, h: g.h, layers: g.layers.map((l) => put(l)) }])),
    pictures: Object.fromEntries(Object.entries(scene.pictures).map(([k, p]) => [k, { w: p.w, h: p.h, rgba: put(p.rgba) }])),
  };
  const json = new TextEncoder().encode(JSON.stringify(header));
  const out = new Uint8Array(4 + json.length + ((4 - ((4 + json.length) % 4)) % 4) + at);
  new DataView(out.buffer).setUint32(0, json.length, true);
  out.set(json, 4);
  let o = out.length - at;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
