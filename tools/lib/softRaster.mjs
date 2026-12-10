// A small software rasterizer for the GPU-free sheets (tools/cityPropSheet.mjs, tools/cityPlan.mjs): textured,
// z-buffered, lit by one sun and an ambient term, with an orthographic or a perspective eye. Pictures are top-down
// RGBA and sampled as the game samples them: u across, v up, v = 1 the picture's top row, repeating.

export const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A `W`x`H` target filled with a vertical sky gradient from `top` to `low`. */
export function target(W, H, top = [150, 178, 206], low = [212, 222, 228]) {
  const img = new Uint8ClampedArray(W * H * 4), zb = new Float32Array(W * H).fill(Infinity);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = y / H, i = (y * W + x) * 4;
    for (let k = 0; k < 3; k++) img[i + k] = top[k] + (low[k] - top[k]) * t;
    img[i + 3] = 255;
  }
  return { W, H, img, zb };
}

/** Samples a top-down picture at (u, v). */
export function sample(pic, u, v) {
  if (!pic) return [255, 0, 255];
  const fu = u - Math.floor(u), fv = v - Math.floor(v);
  const x = Math.min(pic.width - 1, Math.floor(fu * pic.width)), y = Math.min(pic.height - 1, Math.floor((1 - fv) * pic.height));
  const i = (y * pic.width + x) * 4;
  return [pic.data[i], pic.data[i + 1], pic.data[i + 2]];
}

/**
 * A perspective eye at `eye` looking at `at`, `fov` radians across the height. Returns `project(p)` giving
 * [screenX, screenY, depth] or null behind the near plane, and the eye's forward axis.
 */
export function perspective(t, eye, at, fov = 0.9, near = 1) {
  const f = norm([at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  const k = t.H / 2 / Math.tan(fov / 2);
  return {
    forward: f,
    project: (p) => {
      const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], z = dot(d, f);
      if (z < near) return null;
      return [t.W / 2 + (dot(d, r) * k) / z, t.H / 2 - (dot(d, u) * k) / z, z];
    },
  };
}

/** An orthographic eye from `yaw` and `pitch`, fitted later by `fit`: returns `view(p)` and the eye's forward axis. */
export function orthoView(yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const view = (p) => { const x = p[0] * cy - p[2] * sy, z0 = p[0] * sy + p[2] * cy; return [x, p[1] * cp - z0 * sp, p[1] * sp + z0 * cp]; };
  return { view, forward: [-sy * cp, -sp, -cy * cp] };
}

/** The ortho projection that fits `points` (view space) into the target with a margin. */
export function fitOrtho(t, view, points, margin = 0.9) {
  let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (const p of points) { const v = view(p); lo = [Math.min(lo[0], v[0]), Math.min(lo[1], v[1])]; hi = [Math.max(hi[0], v[0]), Math.max(hi[1], v[1])]; }
  const scale = Math.min((t.W * margin) / (hi[0] - lo[0] || 1), (t.H * margin) / (hi[1] - lo[1] || 1));
  const ox = t.W / 2 - ((lo[0] + hi[0]) / 2) * scale, oy = t.H / 2 + ((lo[1] + hi[1]) / 2) * scale;
  return { ortho: true, project: (p) => { const v = view(p); return [ox + v[0] * scale, oy - v[1] * scale, -v[2]]; } };
}

/** Applies a column-major 4x4 matrix to a point. */
export const at4 = (M, x, y, z) => (M ? [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]] : [x, y, z]);

/**
 * Draws a mesh ({positions, uvs, indices, subMeshes}) placed by `M` (or null). `pictureOf(archive, record)` gives a
 * top-down picture; `flat` paints one colour instead. Faces are lit by their own geometric normal (two-sided).
 * @param {{ sun?: number[], ambient?: number, flat?: number[]|null, cull?: boolean }} [o]
 */
export function drawMesh(t, cam, mesh, M, pictureOf, { sun = norm([-0.5, 0.75, -0.42]), ambient = 0.46, flat = null } = {}) {
  const P = mesh.positions, UV = mesh.uvs, I = mesh.indices;
  for (const sm of mesh.subMeshes) {
    const pic = flat ? null : pictureOf(sm.textureArchive, sm.textureRecord);
    for (let q = sm.startIndex; q < sm.startIndex + sm.primitiveCount * 3; q += 3) {
      const ids = [I[q], I[q + 1], I[q + 2]];
      const w = ids.map((k) => at4(M, P[k * 3], P[k * 3 + 1], P[k * 3 + 2]));
      let n = norm(cross([w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]]));
      if (dot(n, cam.forward) > 0) n = n.map((v) => -v);   // light the side the eye sees
      const lit = ambient + (1 - ambient) * 1.15 * Math.max(0, dot(n, sun));
      const s = w.map((p) => cam.project(p));
      if (s.some((v) => !v)) continue;
      const area = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (s[1][1] - s[0][1]);
      if (Math.abs(area) < 1e-9) continue;
      const minX = Math.max(0, Math.floor(Math.min(s[0][0], s[1][0], s[2][0]))), maxX = Math.min(t.W - 1, Math.ceil(Math.max(s[0][0], s[1][0], s[2][0])));
      const minY = Math.max(0, Math.floor(Math.min(s[0][1], s[1][1], s[2][1]))), maxY = Math.min(t.H - 1, Math.ceil(Math.max(s[0][1], s[1][1], s[2][1])));
      if (minX > maxX || minY > maxY) continue;
      // Perspective-correct texture coordinates: interpolate u/z, v/z and 1/z.
      const iz = cam.ortho ? [1, 1, 1] : s.map((v) => 1 / v[2]);
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5, py = y + 0.5;
        const b0 = ((s[1][0] - px) * (s[2][1] - py) - (s[2][0] - px) * (s[1][1] - py)) / area;
        const b1 = ((s[2][0] - px) * (s[0][1] - py) - (s[0][0] - px) * (s[2][1] - py)) / area;
        const b2 = 1 - b0 - b1;
        if (b0 < 0 || b1 < 0 || b2 < 0) continue;
        const z = b0 * s[0][2] + b1 * s[1][2] + b2 * s[2][2], k = y * t.W + x;
        if (z >= t.zb[k]) continue;
        t.zb[k] = z;
        let c = flat;
        if (!c) {
          const wz = b0 * iz[0] + b1 * iz[1] + b2 * iz[2];
          const u = (b0 * UV[ids[0] * 2] * iz[0] + b1 * UV[ids[1] * 2] * iz[1] + b2 * UV[ids[2] * 2] * iz[2]) / wz;
          const v = (b0 * UV[ids[0] * 2 + 1] * iz[0] + b1 * UV[ids[1] * 2 + 1] * iz[1] + b2 * UV[ids[2] * 2 + 1] * iz[2]) / wz;
          c = sample(pic, u, v);
        }
        const i = k * 4;
        t.img[i] = c[0] * lit; t.img[i + 1] = c[1] * lit; t.img[i + 2] = c[2] * lit;
      }
    }
  }
}

/** Distance haze: blends each drawn pixel toward `color` by its depth, from `from` to `to`. */
export function haze(t, color, from, to, most = 0.6) {
  for (let k = 0; k < t.W * t.H; k++) {
    const z = t.zb[k];
    if (!Number.isFinite(z)) continue;
    const a = Math.max(0, Math.min(1, (z - from) / (to - from))) * most, i = k * 4;
    for (let c = 0; c < 3; c++) t.img[i + c] = t.img[i + c] * (1 - a) + color[c] * a;
  }
}

/** Copies a target into a sheet at (ox, oy). */
export function blit(sheet, SW, t, ox, oy) {
  for (let y = 0; y < t.H; y++) sheet.set(t.img.subarray(y * t.W * 4, (y + 1) * t.W * 4), ((oy + y) * SW + ox) * 4);
}
