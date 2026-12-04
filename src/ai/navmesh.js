// Navmesh baked from collider geometry; the AI's one entry point is findPath(chf, start, goal), which returns
// waypoints or null.
/* global Buffer, btoa, atob */
function surfaceY(c, x, z) {
  if (!c.ramp) return c.top;
  const span = c.axis === 'x' ? (x - c.x0) / (c.x1 - c.x0) : (z - c.z0) / (c.z1 - c.z0);
  const t = span < 0 ? 0 : span > 1 ? 1 : span;
  return c.yLo + (c.yHi - c.yLo) * t;
}

export const REACH_LEVEL_M = 1;
export function reachableFrom(chf, start) {
  const mesh = chf?.mesh;
  if (!mesh || !mesh.polys.length || !start) return null;
  const s = locatePoly(chf, start[0], start[2], start[1]);
  if (s < 0) return null;
  const seen = new Uint8Array(mesh.polys.length);
  seen[s] = 1;
  const stack = [s];
  while (stack.length) { const cur = stack.pop(); for (const q of mesh.polys[cur].neis) if (q >= 0 && !seen[q]) { seen[q] = 1; stack.push(q); } }
  return (p) => {
    const pi = locatePoly(chf, p[0], p[2], p[1]);
    if (pi < 0 || seen[pi] !== 1) return false;
    const y = chf.colliders ? surfHNear(chf.colliders, p[0], p[2], chf.ground, polyRefY(mesh, pi)) : polyRefY(mesh, pi);
    return Number.isFinite(y) && Math.abs(y - p[1]) <= REACH_LEVEL_M;
  };
}

export const AGENT = {
  radius: 0.4,
  height: 1.7,
  maxStep: 0.4,
  maxSlope: 0.7,
  cs: 0.25,
  ch: 0.2,
};

export function coarsenAgent(colliders, agent = AGENT, budget = 250000, target = 80000) {
  let xmn = Infinity, xmx = -Infinity, zmn = Infinity, zmx = -Infinity;
  for (const c of colliders) { if (c.rayOnly) continue; if (c.x0 < xmn) xmn = c.x0; if (c.x1 > xmx) xmx = c.x1; if (c.z0 < zmn) zmn = c.z0; if (c.z1 > zmx) zmx = c.z1; }
  const raw = ((xmx - xmn) / agent.cs) * ((zmx - zmn) / agent.cs);
  if (raw <= budget) return undefined;
  const cs = Math.min(1.05, agent.cs * Math.sqrt(raw / target));
  return { ...agent, cs };
}

export function buildNav(colliders, agent = AGENT, holes = [], ground = null) {
  const { cs, ch } = agent;
  let xmin = Infinity, xmax = -Infinity, zmin = Infinity, zmax = -Infinity, top = 0;
  for (const c of colliders) {
    if (c.rayOnly) continue;
    xmin = Math.min(xmin, c.x0); xmax = Math.max(xmax, c.x1);
    zmin = Math.min(zmin, c.z0); zmax = Math.max(zmax, c.z1);
    top = Math.max(top, c.ramp ? Math.max(c.yLo, c.yHi) : c.top);
  }
  let ybase = 0; if (ground) { ybase = ground.min ?? -6; }
  const ymin = ybase - ch, ymax = top + ch;
  const nx = Math.max(1, Math.ceil((xmax - xmin) / cs));
  const nz = Math.max(1, Math.ceil((zmax - zmin) / cs));
  const ny = Math.max(1, Math.ceil((ymax - ymin) / ch));
  const cells = Array.from({ length: nx * nz }, () => []);

  const addSpan = (ix, iz, y0, y1, topW) => {
    let smin = Math.floor((y0 - ymin) / ch), smax = Math.ceil((y1 - ymin) / ch);
    if (smin < 0) smin = 0;
    if (smax > ny) smax = ny;
    if (smax <= smin) return;
    const list = cells[ix + iz * nx];
    let lo = smin, hi = smax, top = topW, i = 0;
    while (i < list.length) {
      const s = list[i];
      if (s.smax < lo) { i++; continue; }
      if (s.smin > hi) break;
      if (s.smax > hi) { hi = s.smax; top = s.walkable; }
      lo = Math.min(lo, s.smin); list.splice(i, 1);
    }
    list.splice(i, 0, { smin: lo, smax: hi, walkable: top });
  };

  const inHole = holes.length ? (x, z) => holes.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) : null;
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const cx = xmin + (ix + 0.5) * cs, cz = zmin + (iz + 0.5) * cs;
    if (inHole && inHole(cx, cz)) continue;
    addSpan(ix, iz, ymin, ground ? ground.at(cx, cz) : 0, true);
  }

  for (const c of colliders) {
    if (c.rayOnly) continue;
    const base = c.ramp ? Math.min(c.yLo, c.yHi) : (c.bottom != null ? c.bottom : (c.top < 0 ? ymin : 0));
    // noNavTop stamps false outright: solid for movement and rays, never nav floor.
    const slopeOK = c.noNavTop ? false : c.ramp ? Math.abs((c.yHi - c.yLo) / (c.axis === 'x' ? c.x1 - c.x0 : c.z1 - c.z0)) <= agent.maxSlope : true;
    const ix0 = Math.max(0, Math.floor((c.x0 - xmin) / cs)), ix1 = Math.min(nx - 1, Math.ceil((c.x1 - xmin) / cs) - 1);
    const iz0 = Math.max(0, Math.floor((c.z0 - zmin) / cs)), iz1 = Math.min(nz - 1, Math.ceil((c.z1 - zmin) / cs) - 1);
    const ob = c.obb;
    const dil = ob ? cs * 0.71 : 0;
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
      const cx = xmin + (ix + 0.5) * cs, cz = zmin + (iz + 0.5) * cs;
      if (ob) {
        const rx = cx - ob.cx, rz = cz - ob.cz;
        const lu = Math.abs(rx * ob.cs + rz * ob.sn), lw = Math.abs(-rx * ob.sn + rz * ob.cs);
        if (lu > ob.hu + dil || lw > ob.hw + dil) continue;
      }
      const sx = cx < c.x0 ? c.x0 : cx > c.x1 ? c.x1 : cx;
      const sz = cz < c.z0 ? c.z0 : cz > c.z1 ? c.z1 : cz;
      addSpan(ix, iz, base, surfaceY(c, sx, sz), slopeOK);
    }
  }
  return { agent, cs, ch, xmin, zmin, ymin, nx, nz, ny, cells, ground };
}

export function cellTopY(nav, ix, iz) {
  const list = nav.cells[ix + iz * nav.nx];
  if (!list || !list.length) return null;
  return nav.ymin + list[list.length - 1].smax * nav.ch;
}

export function navDebugFaces(nav) {
  if (!nav) return [];
  const { cs, ch, xmin, zmin, ymin, nx, nz } = nav;
  const out = [];
  const lo = [40, 90, 140], hi = [245, 130, 60];
  let maxTop = ymin + ch;
  for (let i = 0; i < nx * nz; i++) { const y = cellTopY(nav, i % nx, (i / nx) | 0); if (y != null && y > maxTop) maxTop = y; }
  const span = maxTop - ymin || 1;
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const yTop = cellTopY(nav, ix, iz);
    if (yTop == null) continue;
    const t = (yTop - ymin) / span, y = yTop + 0.02;
    const col = [lo[0] + (hi[0] - lo[0]) * t, lo[1] + (hi[1] - lo[1]) * t, lo[2] + (hi[2] - lo[2]) * t];
    const x0 = xmin + ix * cs, x1 = x0 + cs, z0 = zmin + iz * cs, z1 = z0 + cs;
    out.push({ p: [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], n: [0, 1, 0], c: col });
  }
  return out;
}

const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1];

export function buildCompact(nav, agent = nav.agent) {
  const { cs, ch, nx, nz, ny, xmin, zmin, ymin, cells } = nav;
  const climb = Math.floor(agent.maxStep / ch);
  const headroom = Math.ceil(agent.height / ch);
  const spans = Array.from({ length: nx * nz }, () => []);

  for (let i = 0; i < nx * nz; i++) {
    const col = cells[i];
    for (let k = 0; k < col.length; k++) {
      const floor = col[k].smax, clear = (k + 1 < col.length ? col[k + 1].smin : ny + headroom) - floor;
      spans[i].push({ floor, clear, walkable: clear >= headroom && col[k].walkable, dist: 0, reg: 0, con: [-1, -1, -1, -1] });
    }
  }

  const span = (ix, iz, s) => spans[ix + iz * nx][s];

  const link = () => {
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) for (const a of spans[ix + iz * nx]) {
      a.con = [-1, -1, -1, -1];
      if (!a.walkable) continue;
      for (let d = 0; d < 4; d++) {
        const jx = ix + DX[d], jz = iz + DZ[d];
        if (jx < 0 || jz < 0 || jx >= nx || jz >= nz) continue;
        const nb = spans[jx + jz * nx];
        for (let t = 0; t < nb.length; t++) {
          const b = nb[t];
          if (!b.walkable || Math.abs(b.floor - a.floor) > climb) continue;
          if (Math.min(a.floor + a.clear, b.floor + b.clear) - Math.max(a.floor, b.floor) < headroom) continue;
          a.con[d] = t; break;
        }
      }
    }
  };

  const calcDist = () => {
    for (let i = 0; i < nx * nz; i++) for (const a of spans[i]) {
      if (!a.walkable) continue;
      a.dist = a.con[0] < 0 || a.con[1] < 0 || a.con[2] < 0 || a.con[3] < 0 ? 0 : 0xffff;
    }
    const sweep = (ix, iz, pairs) => { for (const s of spans[ix + iz * nx]) { if (!s.walkable) continue;
      for (const [d, e] of pairs) {
        if (s.con[d] < 0) continue;
        const jx = ix + DX[d], jz = iz + DZ[d], b = span(jx, jz, s.con[d]);
        if (b.dist + 2 < s.dist) s.dist = b.dist + 2;
        if (b.con[e] < 0) continue;
        const c = span(jx + DX[e], jz + DZ[e], b.con[e]);
        if (c.dist + 3 < s.dist) s.dist = c.dist + 3;
      } } };
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) sweep(ix, iz, [[2, 3], [3, 0]]);
    for (let iz = nz - 1; iz >= 0; iz--) for (let ix = nx - 1; ix >= 0; ix--) sweep(ix, iz, [[0, 1], [1, 2]]);
  };

  link();
  calcDist();
  const erodeThr = (agent.radius / cs) * 2;
  for (let i = 0; i < nx * nz; i++) for (const a of spans[i]) if (a.walkable && a.dist < erodeThr) a.walkable = false;
  link();
  calcDist();

  return { agent, cs, ch, xmin, zmin, ymin, nx, nz, ny, spans, climb, headroom, ground: nav.ground ?? null };
}

export function compactDebugFaces(chf) {
  const { cs, ch, xmin, zmin, ymin, nx, nz, spans } = chf;
  let maxD = 1;
  for (let i = 0; i < nx * nz; i++) for (const a of spans[i]) if (a.walkable && a.dist < 0xffff && a.dist > maxD) maxD = a.dist;
  const edge = [70, 200, 90], mid = [240, 220, 70];
  const out = [];
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) for (const a of spans[ix + iz * nx]) {
    if (!a.walkable) continue;
    const t = Math.min(1, a.dist / maxD), y = ymin + a.floor * ch + 0.03;
    const col = [edge[0] + (mid[0] - edge[0]) * t, edge[1] + (mid[1] - edge[1]) * t, edge[2] + (mid[2] - edge[2]) * t];
    const x0 = xmin + ix * cs, x1 = x0 + cs, z0 = zmin + iz * cs, z1 = z0 + cs;
    out.push({ p: [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], n: [0, 1, 0], c: col });
  }
  return out;
}

export function buildRegions(chf, opts = {}) {
  const { nx, nz, spans, cs } = chf;
  const mergeArea = opts.mergeRegionArea ?? Math.round(2 / (cs * cs));
  const minComponent = opts.minComponentArea ?? Math.round(4 / (cs * cs));

  let N = 0;
  for (let i = 0; i < nx * nz; i++) for (const s of spans[i]) s.g = s.walkable ? N++ : -1;
  const dist = new Int32Array(N), reg = new Int32Array(N), buf = new Int32Array(N);
  const nbr = new Int32Array(N * 4).fill(-1);
  const owner = new Array(N);
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) for (const s of spans[ix + iz * nx]) {
    if (!s.walkable) continue;
    const g = s.g; dist[g] = s.dist; owner[g] = s;
    for (let d = 0; d < 4; d++) { const t = s.con[d]; if (t >= 0) nbr[g * 4 + d] = spans[(iz + DZ[d]) * nx + ix + DX[d]][t].g; }
  }

  const expand = (maxIter, lvl) => {
    const fringe = [];
    for (let g = 0; g < N; g++) if (reg[g] === 0 && dist[g] >= lvl) fringe.push(g);
    for (let iter = 0; maxIter < 0 || iter < maxIter; iter++) {
      for (const g of fringe) {
        if (reg[g] !== 0) { buf[g] = 0; continue; }
        let r = 0, best = 0x7fffffff;
        for (let d = 0; d < 4; d++) { const n = nbr[g * 4 + d]; if (n >= 0 && reg[n] !== 0 && dist[n] + 2 < best) { best = dist[n] + 2; r = reg[n]; } }
        buf[g] = r;
      }
      let changed = 0;
      for (const g of fringe) if (reg[g] === 0 && buf[g] !== 0) { reg[g] = buf[g]; changed++; }
      if (!changed) break;
    }
  };

  const stack = [];
  const flood = (seed, lvl, r) => {
    const fl = lvl >= 2 ? lvl - 2 : 0;
    stack.length = 0; stack.push(seed); reg[seed] = r;
    let count = 0;
    while (stack.length) {
      const g = stack.pop();
      let touchesOther = false;
      for (let d = 0; d < 4; d++) { const n = nbr[g * 4 + d]; if (n >= 0 && reg[n] !== 0 && reg[n] !== r) { touchesOther = true; break; } }
      if (touchesOther) { reg[g] = 0; continue; }
      count++;
      for (let d = 0; d < 4; d++) { const n = nbr[g * 4 + d]; if (n >= 0 && reg[n] === 0 && dist[n] >= fl) { reg[n] = r; stack.push(n); } }
    }
    return count > 0;
  };

  let maxDist = 0; for (let g = 0; g < N; g++) if (dist[g] > maxDist) maxDist = dist[g];
  let level = (maxDist + 1) & ~1, regionId = 1;
  while (level > 0) {
    level = level >= 2 ? level - 2 : 0;
    expand(8, level);
    for (let g = 0; g < N; g++) if (reg[g] === 0 && dist[g] >= level) { if (flood(g, level, regionId)) regionId++; }
  }
  expand(-1, 0);

  const nreg = regionId;
  const count = new Int32Array(nreg);
  const adj = Array.from({ length: nreg }, () => new Set());
  for (let g = 0; g < N; g++) { const r = reg[g]; if (!r) continue; count[r]++;
    for (let d = 0; d < 4; d++) { const n = nbr[g * 4 + d]; if (n < 0) continue;
      if (reg[n] && reg[n] !== r) adj[r].add(reg[n]);
      else if (!reg[n]) for (let d2 = 0; d2 < 4; d2++) { const m = nbr[n * 4 + d2]; if (m >= 0 && reg[m] && reg[m] !== r) adj[r].add(reg[m]); }
    } }

  const remap = new Int32Array(nreg); for (let r = 0; r < nreg; r++) remap[r] = r;
  const resolve = (r) => { while (remap[r] !== r) r = remap[r]; return r; };

  for (const r0 of [...Array(nreg).keys()].filter((r) => r > 0).sort((a, b) => count[a] - count[b])) {
    const r = resolve(r0); if (r === 0 || count[r] >= mergeArea || count[r] === 0) continue;
    let best = 0, bestC = -1;
    for (const m0 of adj[r]) { const m = resolve(m0); if (m !== r && count[m] > bestC) { bestC = count[m]; best = m; } }
    if (!best) continue;
    remap[r] = best; count[best] += count[r]; count[r] = 0;
    for (const m0 of adj[r]) { const m = resolve(m0); if (m !== best) { adj[best].add(m); adj[m].add(best); } }
  }

  const comp = new Int32Array(nreg).fill(-1), compArea = [];
  for (let r = 1; r < nreg; r++) { const rr = resolve(r); if (count[rr] === 0 || comp[rr] >= 0) continue;
    const id = compArea.length, q = [rr]; comp[rr] = id; let area = 0;
    while (q.length) { const x = q.pop(); area += count[x];
      for (const y0 of adj[x]) { const y = resolve(y0); if (count[y] > 0 && comp[y] < 0) { comp[y] = id; q.push(y); } } }
    compArea.push(area);
  }
  let largestComp = 0; for (let i = 1; i < compArea.length; i++) if (compArea[i] > compArea[largestComp]) largestComp = i;
  // With anchors, the union of their components is the play area; with none landing, the largest component wins.
  const anchors = opts.anchors ?? (opts.anchor ? [opts.anchor] : null);
  const keep = new Set();
  if (anchors) {
    for (const a of anchors) {
      const ax = Math.floor((a.x - chf.xmin) / chf.cs), az = Math.floor((a.z - chf.zmin) / chf.cs);
      if (ax < 0 || az < 0 || ax >= chf.nx || az >= chf.nz) continue;
      let pick = null, pickDy = Infinity; const ay = a.y ?? 0;
      for (const s of chf.spans[ax + az * chf.nx]) { if (s.g === undefined || s.g < 0) continue; const rr = resolve(reg[s.g]); if (!rr || count[rr] <= 0 || comp[rr] < 0) continue;
        const dy = Math.abs((chf.ymin + s.floor * chf.ch) - ay); if (dy < pickDy) { pickDy = dy; pick = comp[rr]; } }
      if (pick != null && compArea[pick] >= minComponent) keep.add(pick);
    }
  }
  if (!keep.size) keep.add(largestComp);
  const culled = new Uint8Array(nreg);
  for (let r = 1; r < nreg; r++) { const rr = resolve(r); if (count[rr] > 0 && (!keep.has(comp[rr]) || compArea[comp[rr]] < minComponent)) culled[rr] = 1; }

  const finalId = new Int32Array(nreg); let M = 0;
  for (let r = 1; r < nreg; r++) { const rr = resolve(r); if (count[rr] > 0 && !culled[rr] && finalId[rr] === 0) finalId[rr] = ++M; }
  for (let g = 0; g < N; g++) { const s = owner[g], rr = resolve(reg[g]);
    if (!rr || culled[rr]) { s.walkable = false; s.reg = 0; } else s.reg = finalId[rr]; }
  for (let i = 0; i < nx * nz; i++) for (const s of spans[i]) delete s.g;

  chf.nreg = M;
  return chf;
}

export function regionDebugFaces(chf) {
  const { cs, ch, xmin, zmin, ymin, nx, nz, spans } = chf;
  const colour = (r) => { const h = ((r * 0.61803398875) % 1) * 6, x = 1 - Math.abs((h % 2) - 1);
    const [R, G, B] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
    return [55 + R * 185, 55 + G * 185, 55 + B * 185]; };
  const out = [];
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) for (const s of spans[ix + iz * nx]) {
    if (!s.walkable || !s.reg) continue;
    const y = ymin + s.floor * ch + 0.04;
    const x0 = xmin + ix * cs, x1 = x0 + cs, z0 = zmin + iz * cs, z1 = z0 + cs;
    out.push({ p: [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], n: [0, 1, 0], c: colour(s.reg) });
  }
  return out;
}

export function buildContours(chf, opts = {}) {
  const { nx, nz, spans, ch, ymin } = chf;
  const maxError = opts.maxError ?? 0.5;

  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) for (const s of spans[ix + iz * nx]) {
    if (!s.walkable || !s.reg) { s.cf = 0; continue; }
    let f = 0;
    for (let rd = 0; rd < 4; rd++) {
      const t = s.con[rd]; let rn = 0;
      if (t >= 0) { const nb = spans[(iz + DZ[rd]) * nx + ix + DX[rd]][t]; rn = nb.walkable ? nb.reg : 0; }
      if (rn !== s.reg) f |= 1 << rd;
    }
    s.cf = f;
  }

  const walk = (ix, iz, s) => {
    const raw = [];
    let rd = 0; while ((s.cf & (1 << rd)) === 0) rd++;
    const startDir = rd; let cx = ix, cz = iz, cur = s;
    do {
      if (cur.cf & (1 << rd)) {
        let px, pz;
        if (rd === 0) { px = cx + 1; pz = cz; } else if (rd === 1) { px = cx + 1; pz = cz + 1; }
        else if (rd === 2) { px = cx; pz = cz + 1; } else { px = cx; pz = cz; }
        const t = cur.con[rd]; let rn = 0;
        if (t >= 0) { const nb = spans[(cz + DZ[rd]) * nx + cx + DX[rd]][t]; rn = nb.walkable ? nb.reg : 0; }
        raw.push({ x: px, z: pz, y: ymin + cur.floor * ch, rn });
        cur.cf &= ~(1 << rd);
        rd = (rd + 1) & 3;
      } else {
        const t = cur.con[rd];
        cx += DX[rd]; cz += DZ[rd]; cur = spans[cz * nx + cx][t];
        rd = (rd + 3) & 3;
      }
    } while (!(cur === s && rd === startDir));
    return raw;
  };

  const distSq = (p, a, b) => {
    const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
    let t = 0; if (d2 > 0) t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / d2));
    const ex = a.x + t * dx - p.x, ez = a.z + t * dz - p.z; return ex * ex + ez * ez;
  };

  const simplify = (raw) => {
    const n = raw.length;
    let anchors = [];
    for (let i = 0; i < n; i++) if (raw[i].rn !== raw[(i + n - 1) % n].rn) anchors.push(i);
    if (anchors.length < 2) {
      let lo = 0, hi = 0;
      for (let i = 0; i < n; i++) { const v = raw[i];
        if (v.x < raw[lo].x || (v.x === raw[lo].x && v.z < raw[lo].z)) lo = i;
        if (v.x > raw[hi].x || (v.x === raw[hi].x && v.z > raw[hi].z)) hi = i; }
      anchors = lo < hi ? [lo, hi] : [hi, lo];
    } else anchors.sort((a, b) => a - b);
    const keep = new Set(anchors), me2 = maxError * maxError;
    for (let a = 0; a < anchors.length; a++) {
      const run = []; for (let k = anchors[a]; ; k = (k + 1) % n) { run.push(k); if (k === anchors[(a + 1) % anchors.length]) break; }
      const dp = (lo, hi) => {
        if (hi <= lo + 1) return;
        let mk = -1, md = me2;
        for (let k = lo + 1; k < hi; k++) { const p = raw[run[k]], d = distSq(p, raw[run[lo]], raw[run[hi]]);
          // Ties break by (x,z) so the kept vertex is the same from either neighboring region's walk.
          if (d > md || (d === md && mk >= 0 && (p.x < raw[run[mk]].x || (p.x === raw[run[mk]].x && p.z < raw[run[mk]].z)))) { md = d; mk = k; } }
        if (mk >= 0) { keep.add(run[mk]); dp(lo, mk); dp(mk, hi); }
      };
      dp(0, run.length - 1);
    }
    const out = [];
    for (let i = 0; i < n; i++) if (keep.has(i)) out.push({ x: raw[i].x, z: raw[i].z, y: raw[i].y, rn: raw[i].rn });
    return out;
  };

  const area2 = (v) => { let a = 0; for (let i = 0, j = v.length - 1; i < v.length; j = i++) a += v[j].x * v[i].z - v[i].x * v[j].z; return a; };

  const contours = [];
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) for (const s of spans[ix + iz * nx]) {
    if (!s.walkable || !s.reg || s.cf === 0) continue;
    const raw = walk(ix, iz, s);
    if (raw.length < 3) continue;
    const verts = simplify(raw);
    if (verts.length >= 3) contours.push({ reg: s.reg, verts, rawLen: raw.length, hole: area2(verts) < 0 });
  }

  for (let i = 0; i < nx * nz; i++) for (const s of spans[i]) delete s.cf;
  chf.contours = contours;
  return contours;
}

export function contourDebugFaces(chf) {
  const { cs, xmin, zmin, spans } = chf;
  void spans;
  const colour = (r) => { const h = ((r * 0.61803398875) % 1) * 6, x = 1 - Math.abs((h % 2) - 1);
    const [R, G, B] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
    return [55 + R * 200, 55 + G * 200, 55 + B * 200]; };
  const out = [], W = 0.05, LIFT = 0.07;
  for (const c of chf.contours || []) {
    const col = colour(c.reg), v = c.verts;
    for (let j = 0; j < v.length; j++) {
      const a = v[j], b = v[(j + 1) % v.length];
      const ax = xmin + a.x * cs, az = zmin + a.z * cs, ay = a.y + LIFT;
      const bx = xmin + b.x * cs, bz = zmin + b.z * cs, by = b.y + LIFT;
      let dx = bx - ax, dz = bz - az; const len = Math.hypot(dx, dz) || 1; const px = (-dz / len) * W, pz = (dx / len) * W;
      out.push({ p: [ax + px, ay, az + pz, bx + px, by, bz + pz, bx - px, by, bz - pz, ax - px, ay, az - pz], n: [0, 1, 0], c: col });
      out.push({ p: [ax - W * 2, ay + 0.01, az - W * 2, ax + W * 2, ay + 0.01, az - W * 2, ax + W * 2, ay + 0.01, az + W * 2, ax - W * 2, ay + 0.01, az + W * 2], n: [0, 1, 0], c: [250, 250, 250] });
    }
  }
  return out;
}

export function buildPolyMesh(chf, opts = {}) {
  const nvp = opts.nvp ?? 6;
  const maxArea2 = 2 * ((opts.maxArea ?? 12) / (chf.cs * chf.cs));
  const contours = chf.contours || [];

  const ch = chf.ch ?? 0.2;
  const verts = [], vmap = new Map();
  let curReg = 0;
  // A vertex welds to one at the same (x,z) only from the same region or within two voxels in height, so stacked
  // floors stay apart.
  const vid = (v) => { const k = v.x + ',' + v.z; const l = vmap.get(k);
    if (l) for (const i of l) { const w = verts[i]; if (w.reg === curReg || Math.abs(w.y - v.y) <= 2 * ch + 1e-6) return i; }
    const i = verts.length; verts.push({ x: v.x, z: v.z, y: v.y, reg: curReg }); if (l) l.push(i); else vmap.set(k, [i]); return i; };
  const V = (gi) => verts[gi];

  const area2 = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
  const collin = (a, b, c) => area2(a, b, c) === 0;
  const left = (a, b, c) => area2(a, b, c) > 0;
  const leftOn = (a, b, c) => area2(a, b, c) >= 0;
  const xorb = (p, q) => (!!p) !== (!!q);
  const between = (a, b, c) => !collin(a, b, c) ? false : (a.x !== b.x ? (a.x <= c.x) === (c.x <= b.x) : (a.z <= c.z) === (c.z <= b.z));
  const intersectProp = (a, b, c, d) => (collin(a, b, c) || collin(a, b, d) || collin(c, d, a) || collin(c, d, b)) ? false
    : xorb(left(a, b, c), left(a, b, d)) && xorb(left(c, d, a), left(c, d, b));
  const intersect = (a, b, c, d) => intersectProp(a, b, c, d) || between(a, b, c) || between(a, b, d) || between(c, d, a) || between(c, d, b);

  const diagonalie = (poly, i, j) => { const n = poly.length, a = poly[i], b = poly[j];
    for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; if (k === i || k1 === i || k === j || k1 === j) continue;
      if (intersect(a, b, poly[k], poly[k1])) return false; } return true; };
  const inCone = (poly, i, j) => { const n = poly.length, a = poly[i], a1 = poly[(i + 1) % n], a0 = poly[(i + n - 1) % n], b = poly[j];
    return leftOn(a, a1, a0) ? (left(a, b, a0) && left(b, a, a1)) : !(leftOn(a, b, a1) && leftOn(b, a, a0)); };
  const diagonal = (poly, i, j) => inCone(poly, i, j) && inCone(poly, j, i) && diagonalie(poly, i, j);

  const triangulate = (pts) => {
    const poly = pts.slice(), tris = [];
    while (poly.length > 3) {
      const n = poly.length; let best = -1, bestLen = Infinity;
      for (let i = 0; i < n; i++) { const i2 = (i + 2) % n;
        if (diagonal(poly, i, i2)) { const a = poly[i], b = poly[i2], len = (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
          if (len < bestLen) { bestLen = len; best = i; } } }
      if (best < 0) { for (let i = 0; i < n; i++) if (left(poly[i], poly[(i + 1) % n], poly[(i + 2) % n])) { best = i; break; } }
      if (best < 0) break;
      const i1 = (best + 1) % poly.length;
      tris.push([poly[best], poly[i1], poly[(best + 2) % poly.length]]);
      poly.splice(i1, 1);
    }
    if (poly.length === 3) tris.push([poly[0], poly[1], poly[2]]);
    return tris;
  };

  const sharedEdge = (pa, pb) => { for (let i = 0; i < pa.length; i++) { const a0 = pa[i], a1 = pa[(i + 1) % pa.length];
    for (let j = 0; j < pb.length; j++) if (a0 === pb[(j + 1) % pb.length] && a1 === pb[j]) return [i, j]; } return null; };
  const polyArea2 = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = V(p[i]), r = V(p[(i + 1) % p.length]); a += q.x * r.z - r.x * q.z; } return a; };
  const mergeValue = (pa, pb) => {
    const s = sharedEdge(pa, pb); if (!s) return -1;
    const la = pa.length, lb = pb.length; if (la + lb - 2 > nvp) return -1;
    if (polyArea2(pa) + polyArea2(pb) > maxArea2) return -1;
    const [ea, eb] = s, va = pa[ea], vb = pa[(ea + 1) % la];
    const paPrev = pa[(ea + la - 1) % la], paNext = pa[(ea + 2) % la];
    const pbPrev = pb[(eb + lb - 1) % lb], pbNext = pb[(eb + 2) % lb];
    if (!leftOn(V(paPrev), V(va), V(pbNext))) return -1;
    if (!leftOn(V(pbPrev), V(vb), V(paNext))) return -1;
    const A = V(va), B = V(vb); return (A.x - B.x) ** 2 + (A.z - B.z) ** 2;
  };
  const mergePolys = (pa, pb) => { const [ea, eb] = sharedEdge(pa, pb), la = pa.length, lb = pb.length, out = [];
    for (let k = 0; k < la - 1; k++) out.push(pa[(ea + 1 + k) % la]);
    for (let k = 0; k < lb - 1; k++) out.push(pb[(eb + 1 + k) % lb]); return out; };

  // Every triangle is cut against one global lattice, so both sides of a shared edge get identical cuts and portals
  // match.
  const pitch = Math.max(2, Math.floor(Math.sqrt(opts.maxArea ?? 12) / chf.cs));
  const clipHalf = (ring, ax, c, keepLE) => {
    const out = [], side = (v) => (ax ? v.z : v.x) - c;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], sa = side(a), sb = side(b);
      const inA = keepLE ? sa <= 0 : sa >= 0, inB = keepLE ? sb <= 0 : sb >= 0;
      if (inA) out.push(a);
      if (inA !== inB) { const t = sa / (sa - sb), s = (v) => Math.round(v * 8) / 8, y = a.y + (b.y - a.y) * t; out.push(ax ? { x: s(a.x + (b.x - a.x) * t), z: c, y } : { x: c, z: s(a.z + (b.z - a.z) * t), y }); }
    }
    return out;
  };
  const sliceTri = (tri) => {
    let cells = [tri];
    for (const ax of [0, 1]) {
      const lo = Math.min(...tri.map((v) => ax ? v.z : v.x)), hi = Math.max(...tri.map((v) => ax ? v.z : v.x));
      for (let c = Math.ceil(lo / pitch) * pitch; c < hi; c += pitch) {
        const next = [];
        for (const r of cells) { const A = clipHalf(r, ax, c, true), B = clipHalf(r, ax, c, false); if (A.length >= 3) next.push(A); if (B.length >= 3) next.push(B); }
        cells = next;
      }
    }
    const clean = (ids) => { const o = []; for (const gi of ids) if (o[o.length - 1] !== gi) o.push(gi); while (o.length > 1 && o[o.length - 1] === o[0]) o.pop(); return o; };
    const unpinch = (r) => { for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (r[i] === r[j]) return [...unpinch(r.slice(i, j)), ...unpinch([...r.slice(0, i), ...r.slice(j)])]; return [r]; };
    return cells.map((r) => clean(r.map(vid))).flatMap(unpinch)
      .filter((r) => r.length >= 3 && polyArea2(r) > 0)
      .flatMap((r) => r.length > nvp ? triangulate(r.map(V)).map((t) => t.map(vid)) : [r]);
  };

  // Hole contours are bridged into their outer loop so a path cannot run through a pillar; an unbridgeable hole is
  // left out.
  const mergeHoles = (outer, holes) => {
    let poly = outer.slice();
    const leftmostOf = (hv) => { let m = 0; for (let i = 1; i < hv.length; i++) if (hv[i].x < hv[m].x || (hv[i].x === hv[m].x && hv[i].z < hv[m].z)) m = i; return m; };
    const sorted = holes.map((hv) => ({ verts: hv, lm: leftmostOf(hv) })).sort((a, b) => (a.verts[a.lm].x - b.verts[b.lm].x) || (a.verts[a.lm].z - b.verts[b.lm].z));
    for (const h of sorted) {
      const target = h.verts[h.lm];
      const order = poly.map((v, i) => ({ i, d: (v.x - target.x) * (v.x - target.x) + (v.z - target.z) * (v.z - target.z) })).sort((a, b) => a.d - b.d);
      let bi = -1;
      for (const cand of order) {
        const a = poly[cand.i]; let ok = true;
        for (let k = 0; k < poly.length && ok; k++) { const pp = poly[k], q = poly[(k + 1) % poly.length]; if (pp === a || q === a) continue; if (intersect(a, target, pp, q)) ok = false; }
        for (const oh of sorted) for (let k = 0; k < oh.verts.length && ok; k++) { const pp = oh.verts[k], q = oh.verts[(k + 1) % oh.verts.length]; if (pp === target || q === target) continue; if (intersect(a, target, pp, q)) ok = false; }
        if (ok) { bi = cand.i; break; }
      }
      if (bi < 0) continue;
      const rot = [...h.verts.slice(h.lm), ...h.verts.slice(0, h.lm)];
      poly = [...poly.slice(0, bi + 1), ...rot, rot[0], poly[bi], ...poly.slice(bi + 1)];
    }
    return poly;
  };
  const holesByReg = new Map();
  for (const c of contours) if (c.hole) { let l = holesByReg.get(c.reg); if (!l) { l = []; holesByReg.set(c.reg, l); } l.push(c.verts); }

  const polys = [];
  for (const c of contours) {
    if (c.hole) continue;
    curReg = c.reg;
    const loop = holesByReg.has(c.reg) ? mergeHoles(c.verts, holesByReg.get(c.reg)) : c.verts;
    let rp = triangulate(loop).flatMap(sliceTri);
    // BUNNYFALL (2026-12-03, cavern shapes): only polygons sharing an edge can merge, so each round reads the pairs an
    // edge index finds rather than every pair (a big cavern region took 10+ s); the best pair and its tie-break (the
    // first pair in index order) are the ones the scan over every pair chose.
    for (;;) { let bi = -1, bj = -1, bv = -1;
      /** @type {Map<number, number[]>} */
      const byEdge = new Map();
      for (let i = 0; i < rp.length; i++) { const p = rp[i];
        for (let e = 0; e < p.length; e++) { const k = p[e] * 16777216 + p[(e + 1) % p.length], l = byEdge.get(k); if (l) l.push(i); else byEdge.set(k, [i]); } }
      for (let i = 0; i < rp.length; i++) { const p = rp[i];
        for (let e = 0; e < p.length; e++) { const l = byEdge.get(p[(e + 1) % p.length] * 16777216 + p[e]); if (!l) continue;
          for (const j of l) { if (j <= i) continue; const v = mergeValue(rp[i], rp[j]);
            if (v > bv || (v === bv && v >= 0 && (i < bi || (i === bi && j < bj)))) { bv = v; bi = i; bj = j; } } } }
      if (bv < 0) break;
      const m = mergePolys(rp[bi], rp[bj]); rp.splice(bj, 1); rp.splice(bi, 1); rp.push(m);
    }
    for (const p of rp) polys.push({ verts: p, reg: c.reg, neis: new Array(p.length).fill(-1) });
  }

  linkPolyNeighbours(polys);

  chf.mesh = { verts, polys, nvp };
  buildLocateIndex(chf.mesh);
  return chf.mesh;
}

function linkPolyNeighbours(polys) {
  const edgeMap = new Map();
  for (let pi = 0; pi < polys.length; pi++) { const pv = polys[pi].verts;
    for (let e = 0; e < pv.length; e++) { const a = pv[e], b = pv[(e + 1) % pv.length], k = Math.min(a, b) + ',' + Math.max(a, b);
      let l = edgeMap.get(k); if (!l) { l = []; edgeMap.set(k, l); } l.push({ pi, e, a, b }); } }
  for (const [, l] of edgeMap) if (l.length === 2 && l[0].a === l[1].b && l[0].b === l[1].a) {
    polys[l[0].pi].neis[l[0].e] = l[1].pi; polys[l[1].pi].neis[l[1].e] = l[0].pi; }
}

const _u8ToB64 = (u) => (typeof Buffer !== 'undefined' ? Buffer.from(u).toString('base64') : btoa(String.fromCharCode(...u)));
const _b64ToU8 = (s) => { if (typeof atob === 'function') { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; } return new Uint8Array(Buffer.from(s, 'base64')); };

export function bakeNavData(chf) {
  const mesh = chf.mesh, v = [];
  for (const vert of mesh.verts) v.push(vert.x, vert.z, Math.round(vert.y * 1000) / 1000);
  const walk = new Uint8Array(Math.ceil((chf.nx * chf.nz) / 8));
  for (let i = 0; i < chf.nx * chf.nz; i++) { for (const s of chf.spans[i]) if (s.walkable && s.reg) { walk[i >> 3] |= 1 << (i & 7); break; } }
  return { v, stride: 3, p: mesh.polys.map((p) => p.verts), reg: mesh.polys.map((p) => p.reg ?? 0), walk: _u8ToB64(walk), cs: chf.cs, xmin: chf.xmin, zmin: chf.zmin, nx: chf.nx, nz: chf.nz, nvp: mesh.nvp };
}

export function hydrateBakedNav(baked, colliders) {
  const st = baked.stride ?? 2;
  const verts = new Array(baked.v.length / st);
  for (let i = 0; i < verts.length; i++) verts[i] = { x: baked.v[i * st], z: baked.v[i * st + 1], y: st >= 3 ? baked.v[i * st + 2] : 0 };
  const polys = baked.p.map((vs, pi) => ({ verts: vs, reg: (baked.reg && baked.reg[pi]) || 0, neis: new Array(vs.length).fill(-1) }));
  linkPolyNeighbours(polys);
  const mesh = { verts, polys, nvp: baked.nvp };
  buildLocateIndex(mesh);
  return { mesh, cs: baked.cs, xmin: baked.xmin, zmin: baked.zmin, nx: baked.nx, nz: baked.nz, colliders, obstacles: new Map(), navEpoch: 0, walkmask: _b64ToU8(baked.walk), _flatHeights: true };
}

// Bucket lists hold ids ascending, so the indexed locate breaks ties exactly as the linear scan does.
const LOC_B = 8;
function buildLocateIndex(mesh) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const v of mesh.verts) { if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x; if (v.z < z0) z0 = v.z; if (v.z > z1) z1 = v.z; }
  if (!mesh.verts.length) { mesh.index = null; return; }
  const bx = Math.max(1, Math.ceil((x1 - x0) / LOC_B)), bz = Math.max(1, Math.ceil((z1 - z0) / LOC_B));
  const buckets = new Array(bx * bz); for (let i = 0; i < buckets.length; i++) buckets[i] = [];
  const clampB = (v, n) => (v < 0 ? 0 : v >= n ? n - 1 : v);
  for (let pi = 0; pi < mesh.polys.length; pi++) {
    const pv = mesh.polys[pi].verts;
    let px0 = Infinity, pz0 = Infinity, px1 = -Infinity, pz1 = -Infinity;
    for (const vi of pv) { const v = mesh.verts[vi]; if (v.x < px0) px0 = v.x; if (v.x > px1) px1 = v.x; if (v.z < pz0) pz0 = v.z; if (v.z > pz1) pz1 = v.z; }
    const i0 = clampB(Math.floor((px0 - x0) / LOC_B), bx), i1 = clampB(Math.floor((px1 - x0) / LOC_B), bx);
    const k0 = clampB(Math.floor((pz0 - z0) / LOC_B), bz), k1 = clampB(Math.floor((pz1 - z0) / LOC_B), bz);
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) buckets[k * bx + i].push(pi);
  }
  mesh.index = { x0, z0, bx, bz, buckets };
}

function ensureMeshHeights(chf) {
  if (!chf._flatHeights || !chf.colliders) return;
  const { cs, xmin, zmin, colliders } = chf;
  for (const v of chf.mesh.verts) v.y = surfHNear(colliders, xmin + v.x * cs, zmin + v.z * cs, chf.ground, v.y);
  chf._flatHeights = false;
}

export function polyMeshDebugFaces(chf) {
  const mesh = chf.mesh; if (!mesh) return [];
  ensureMeshHeights(chf);
  const { cs, xmin, zmin } = chf;
  const colour = (r) => { const h = ((r * 0.61803398875) % 1) * 6, x = 1 - Math.abs((h % 2) - 1);
    const [R, G, B] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
    return [40 + R * 175, 40 + G * 175, 40 + B * 175]; };
  const out = [], LIFT = 0.05;
  for (let pi = 0; pi < mesh.polys.length; pi++) {
    const p = mesh.polys[pi], base = colour(p.reg), j = 0.65 + 0.35 * ((pi * 0.61803398875) % 1);
    const col = [Math.min(255, base[0] * j), Math.min(255, base[1] * j), Math.min(255, base[2] * j)];
    const wp = p.verts.map((gi) => { const v = mesh.verts[gi]; return [xmin + v.x * cs, v.y + LIFT, zmin + v.z * cs]; });
    for (let k = 1; k + 1 < wp.length; k++) out.push({ p: [...wp[0], ...wp[k], ...wp[k + 1], ...wp[k + 1]], n: [0, 1, 0], c: col });
    for (let e = 0; e < wp.length; e++) { const a = wp[e], b = wp[(e + 1) % wp.length];
      const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, px = (-dz / L) * 0.03, pz = (dx / L) * 0.03;
      out.push({ p: [a[0] + px, a[1] + 0.02, a[2] + pz, b[0] + px, b[1] + 0.02, b[2] + pz, b[0] - px, b[1] + 0.02, b[2] - pz, a[0] - px, a[1] + 0.02, a[2] - pz], n: [0, 1, 0], c: [245, 245, 245] }); }
  }
  return out;
}

export function buildPolyMeshDetail(chf, colliders) {
  const mesh = chf.mesh; if (!mesh) return null;
  const { cs, xmin, zmin } = chf;
  for (const v of mesh.verts) v.y = surfHNear(colliders, xmin + v.x * cs, zmin + v.z * cs, chf.ground, v.y);
  chf.colliders = colliders;
  return mesh;
}

export function polyHeight(chf, pi, wx, wz) {
  if (!chf.colliders) return null;
  const ref = pi >= 0 && chf.mesh ? polyRefY(chf.mesh, pi) : null;
  return surfHNear(chf.colliders, wx, wz, chf.ground, ref);
}

function polyRefY(mesh, pi) {
  const py = mesh.py || (mesh.py = mesh.polys.map((p) => { let y = 0; for (const gi of p.verts) y += mesh.verts[gi].y; return y / p.verts.length; }));
  return py[pi];
}

// Collider index buckets list box ids ascending, so scan order and every tie-break match the linear scan.
const _colIdx = new WeakMap();
const NO_COLS = [];
const colCount = (colliders) => (colliders.box ? colliders.noNavTop.length : colliders.length);
function collidersAt(colliders, wx, wz) {
  let idx = _colIdx.get(colliders);
  if (!idx || idx.n !== colCount(colliders)) { idx = colliders.box ? buildPackedIndex(colliders) : buildColliderIndex(colliders); _colIdx.set(colliders, idx); }
  if (!idx.buckets) return NO_COLS;
  const i = Math.floor((wx - idx.x0) / idx.b), k = Math.floor((wz - idx.z0) / idx.b);
  if (!(i >= 0 && i < idx.bx && k >= 0 && k < idx.bz)) return NO_COLS;
  const at = k * idx.bx + i;
  return idx.buckets[at] ?? (idx.list ? (idx.buckets[at] = mintBucket(idx, colliders, at)) : NO_COLS);
}
function buildPackedIndex(set) {
  const { box } = set, n = set.noNavTop.length;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let o = 0; o < n * 6; o += 6) { if (box[o] < x0) x0 = box[o]; if (box[o + 1] > x1) x1 = box[o + 1]; if (box[o + 2] < z0) z0 = box[o + 2]; if (box[o + 3] > z1) z1 = box[o + 3]; }
  if (x0 > x1 || z0 > z1) return { n, buckets: null };
  const b = Math.max(1, (x1 - x0) / 256, (z1 - z0) / 256);
  const bx = Math.floor((x1 - x0) / b) + 1, bz = Math.floor((z1 - z0) / b) + 1;
  const span = new Int32Array(n * 4), start = new Int32Array(bx * bz + 1);
  for (let ci = 0, o = 0, s = 0; ci < n; ci++, o += 6, s += 4) {
    const i0 = span[s] = Math.floor((box[o] - x0) / b), i1 = span[s + 1] = Math.floor((box[o + 1] - x0) / b);
    const k0 = span[s + 2] = Math.floor((box[o + 2] - z0) / b), k1 = span[s + 3] = Math.floor((box[o + 3] - z0) / b);
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) start[k * bx + i + 1]++;
  }
  for (let j = 0; j < bx * bz; j++) start[j + 1] += start[j];
  const list = new Int32Array(start[bx * bz]), fill = start.slice(0, bx * bz);
  for (let ci = 0, s = 0; ci < n; ci++, s += 4) {
    for (let k = span[s + 2]; k <= span[s + 3]; k++) for (let i = span[s]; i <= span[s + 1]; i++) list[fill[k * bx + i]++] = ci;
  }
  return { n, x0, z0, b, bx, bz, buckets: new Array(bx * bz), start, list };
}
function mintBucket(idx, { box, noNavTop }, at) {
  const a = idx.start[at], z = idx.start[at + 1];
  if (a === z) return NO_COLS;
  const out = new Array(z - a);
  for (let j = a; j < z; j++) { const ci = idx.list[j], o = ci * 6; out[j - a] = { x0: box[o], x1: box[o + 1], z0: box[o + 2], z1: box[o + 3], top: box[o + 4], bottom: box[o + 5], noNavTop: noNavTop[ci] === 1 }; }
  return out;
}
function buildColliderIndex(colliders) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const c of colliders) { if (c.rayOnly) continue; if (c.x0 < x0) x0 = c.x0; if (c.x1 > x1) x1 = c.x1; if (c.z0 < z0) z0 = c.z0; if (c.z1 > z1) z1 = c.z1; }
  if (x0 > x1 || z0 > z1) return { n: colliders.length, buckets: null };
  const b = Math.max(1, (x1 - x0) / 256, (z1 - z0) / 256);
  const bx = Math.floor((x1 - x0) / b) + 1, bz = Math.floor((z1 - z0) / b) + 1;
  const buckets = new Array(bx * bz);
  for (let ci = 0; ci < colliders.length; ci++) {
    const c = colliders[ci]; if (c.rayOnly) continue;
    const i0 = Math.floor((c.x0 - x0) / b), i1 = Math.floor((c.x1 - x0) / b), k0 = Math.floor((c.z0 - z0) / b), k1 = Math.floor((c.z1 - z0) / b);
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) (buckets[k * bx + i] ??= []).push(c);
  }
  return { n: colliders.length, x0, z0, b, bx, bz, buckets };
}

function surfHNear(colliders, wx, wz, ground = null, nearY = null) {
  if (nearY === null || nearY === undefined) return surfH(colliders, wx, wz, ground);
  let y = null, best = Infinity;
  for (const c of collidersAt(colliders, wx, wz)) {
    if (c.rayOnly) continue;
    if (wx < c.x0 || wx > c.x1 || wz < c.z0 || wz > c.z1) continue;
    const sy = surfaceY(c, wx, wz), d = Math.abs(sy - nearY);
    if (d < best) { best = d; y = sy; }
  }
  return y === null ? (ground ? ground.at(wx, wz) : 0) : y;
}

function surfH(colliders, wx, wz, ground = null) {
  let y = -Infinity;
  for (const c of collidersAt(colliders, wx, wz)) {
    if (c.rayOnly) continue;
    if (wx < c.x0 || wx > c.x1 || wz < c.z0 || wz > c.z1) continue;
    const sy = surfaceY(c, wx, wz);
    if (sy > y) y = sy;
  }
  const floor = ground ? ground.at(wx, wz) : 0;
  return y === -Infinity ? floor : Math.max(y, floor);
}

export function detailDebugFaces(chf) {
  const mesh = chf.mesh; if (!mesh || !chf.colliders) return [];
  const { cs, xmin, zmin, nx, nz, spans } = chf, cols = chf.colliders, LIFT = 0.06;
  const colour = (r) => { const h = ((r * 0.61803398875) % 1) * 6, x = 1 - Math.abs((h % 2) - 1);
    const [R, G, B] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
    return [40 + R * 175, 40 + G * 175, 40 + B * 175]; };
  const wy = (gx, gz) => [xmin + gx * cs, surfH(cols, xmin + gx * cs, zmin + gz * cs, chf.ground) + LIFT, zmin + gz * cs];
  const out = [];
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    let reg = 0; for (const s of spans[ix + iz * nx]) if (s.walkable && s.reg) { reg = s.reg; break; }
    if (!reg) continue;
    out.push({ p: [...wy(ix, iz), ...wy(ix + 1, iz), ...wy(ix + 1, iz + 1), ...wy(ix, iz + 1)], n: [0, 1, 0], c: colour(reg) });
  }
  return out;
}

function locatePoly(chf, wx, wz, wy = null) {
  const mesh = chf.mesh, { cs, xmin, zmin } = chf, gx = (wx - xmin) / cs, gz = (wz - zmin) / cs;
  const idx = mesh.index;
  if (!idx) return locateScan(mesh, gx, gz, null, wy);
  const clampB = (v, n) => (v < 0 ? 0 : v >= n ? n - 1 : v);
  const i0 = clampB(Math.floor((gx - 2 - idx.x0) / LOC_B), idx.bx), i1 = clampB(Math.floor((gx + 2 - idx.x0) / LOC_B), idx.bx);
  const k0 = clampB(Math.floor((gz - 2 - idx.z0) / LOC_B), idx.bz), k1 = clampB(Math.floor((gz + 2 - idx.z0) / LOC_B), idx.bz);
  let cand;
  if (i0 === i1 && k0 === k1) cand = idx.buckets[k0 * idx.bx + i0];
  else { const seen = new Set(); cand = [];
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) for (const pi of idx.buckets[k * idx.bx + i]) if (!seen.has(pi)) { seen.add(pi); cand.push(pi); }
    cand.sort((a, b) => a - b); }
  return locateScan(mesh, gx, gz, cand, wy);
}

export const __locatePolyIndexed = (chf, wx, wz, wy = null) => locatePoly(chf, wx, wz, wy);

export function locatePolyLinear(chf, wx, wz) {
  const mesh = chf.mesh, { cs, xmin, zmin } = chf;
  return locateScan(mesh, (wx - xmin) / cs, (wz - zmin) / cs, null);
}

function locateScan(mesh, gx, gz, cand, gy = null) {
  const cross = (a, b) => (b.x - a.x) * (gz - a.z) - (gx - a.x) * (b.z - a.z);
  let best = -1, bestD = Infinity, lvl = -1, lvlD = Infinity;
  const n = cand ? cand.length : mesh.polys.length;
  for (let c = 0; c < n; c++) {
    const pi = cand ? cand[c] : c;
    const v = mesh.polys[pi].verts; let inside = true, d = Infinity;
    for (let i = 0; i < v.length; i++) { const a = mesh.verts[v[i]], b = mesh.verts[v[(i + 1) % v.length]];
      if (cross(a, b) < -1e-6) inside = false;
      const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz; let t = l2 ? ((gx - a.x) * dx + (gz - a.z) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      d = Math.min(d, Math.hypot(gx - (a.x + t * dx), gz - (a.z + t * dz))); }
    if (inside) { if (gy === null) return pi; const dy = Math.abs(polyRefY(mesh, pi) - gy); if (dy < lvlD) { lvlD = dy; lvl = pi; } continue; }
    if (d < bestD) { bestD = d; best = pi; }
  }
  if (lvl >= 0) return lvl;
  return bestD <= 2 ? best : -1;
}

export function addNavObstacle(chf, id, x, z, r, opts = {}) {
  if (!chf.obstacles) chf.obstacles = new Map();
  chf.obstacles.set(id, { x, z, r, block: opts.block !== false, costMul: opts.costMul || 1, num: hashObstId(id) });
  chf.navEpoch = (chf.navEpoch | 0) + 1;
}
export function removeNavObstacle(chf, id) {
  if (chf.obstacles && chf.obstacles.delete(id)) chf.navEpoch = (chf.navEpoch | 0) + 1;
}
function hashObstId(id) { let h = 0; const s = String(id); for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h || 1; }

export function syncNavObstacles(chf, bosses, enemies) {
  let ni = 0;
  for (const b of bosses) {
    const id = b.navId || (b.navId = 'boss:' + (ni++) + ':' + (b.encId || 'x'));
    const on = !b.dead && b.phase !== 'dormant';
    const prev = chf.obstacles && chf.obstacles.get(id);
    if (on && (!prev || Math.hypot(prev.x - b.x, prev.z - b.z) > 1.5)) addNavObstacle(chf, id, b.x, b.z, 2.6);
    else if (!on && prev) removeNavObstacle(chf, id);
  }
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (e.role !== 'bulwark') continue;
    const id = 'corpse:' + i, on = e.dead && e.deathT > 0;
    const prev = chf.obstacles && chf.obstacles.get(id);
    if (on && !prev) addNavObstacle(chf, id, e.x, e.z, 1.4);
    else if (!on && prev) removeNavObstacle(chf, id);
  }
}

function navOverlay(chf) {
  const mesh = chf.mesh;
  if (chf.ovEpoch === (chf.navEpoch | 0) && chf.polyBlocked) return chf;
  const N = mesh.polys.length;
  const blocked = chf.polyBlocked && chf.polyBlocked.length === N ? chf.polyBlocked.fill(0) : new Uint8Array(N);
  const costMul = chf.polyCostMul && chf.polyCostMul.length === N ? chf.polyCostMul.fill(1) : new Float32Array(N).fill(1);
  const blockId = chf.polyBlockId && chf.polyBlockId.length === N ? chf.polyBlockId.fill(0) : new Int32Array(N);
  if (chf.obstacles) for (const ob of chf.obstacles.values()) {
    const gx = (ob.x - chf.xmin) / chf.cs, gz = (ob.z - chf.zmin) / chf.cs, gr = ob.r / chf.cs, gr2 = gr * gr;
    for (let pi = 0; pi < N; pi++) {
      const v = mesh.polys[pi].verts; let hit = false, inside = true;
      for (let i = 0; i < v.length && !hit; i++) {
        const a = mesh.verts[v[i]], b = mesh.verts[v[(i + 1) % v.length]];
        if ((b.x - a.x) * (gz - a.z) - (gx - a.x) * (b.z - a.z) < 0) inside = false;
        const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
        let t = l2 ? ((gx - a.x) * dx + (gz - a.z) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = gx - (a.x + t * dx), qz = gz - (a.z + t * dz);
        if (qx * qx + qz * qz <= gr2) hit = true;
      }
      if (hit || inside) { if (ob.block) { blocked[pi] = 1; blockId[pi] = ob.num; } if (ob.costMul > costMul[pi]) costMul[pi] = ob.costMul; }
    }
  }
  chf.polyBlocked = blocked; chf.polyCostMul = costMul; chf.polyBlockId = blockId; chf.ovEpoch = chf.navEpoch | 0;
  return chf;
}


function openHeap(N, f) {
  const heap = new Int32Array(N), at = new Int32Array(N).fill(-1), seq = new Int32Array(N);
  let size = 0, next = 0;
  const less = (a, b) => f[a] < f[b] || (f[a] === f[b] && seq[a] < seq[b]);
  const put = (i, p) => { heap[i] = p; at[p] = i; };
  const up = (i) => { const p = heap[i]; while (i > 0) { const k = (i - 1) >> 1; if (!less(p, heap[k])) break; put(i, heap[k]); i = k; } put(i, p); };
  const down = (i) => {
    const p = heap[i];
    for (;;) {
      let c = 2 * i + 1; if (c >= size) break;
      if (c + 1 < size && less(heap[c + 1], heap[c])) c++;
      if (!less(heap[c], p)) break;
      put(i, heap[c]); i = c;
    }
    put(i, p);
  };
  return {
    get size() { return size; },
    push(p) { if (at[p] >= 0) { up(at[p]); return; } seq[p] = next++; put(size, p); up(size++); },
    pop() { const p = heap[0]; at[p] = -1; if (--size > 0) { put(0, heap[size]); down(0); } return p; },
  };
}

// The heuristic is centroid to centroid; measuring to the goal point could overestimate.
function polyAStar(mesh, cen, startPi, goalPi, ov, ignore) {
  const N = mesh.polys.length, g = new Float64Array(N).fill(Infinity), f = new Float64Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1), closed = new Uint8Array(N), h = (pi) => Math.hypot(cen[pi].x - cen[goalPi].x, cen[pi].z - cen[goalPi].z);
  g[startPi] = 0; f[startPi] = h(startPi); const open = openHeap(N, f); open.push(startPi);
  while (open.size) {
    const cur = open.pop();
    if (cur === goalPi) break;
    if (closed[cur]) continue; closed[cur] = 1;
    const nb = mesh.polys[cur].neis;
    for (let e = 0; e < nb.length; e++) { const q = nb[e]; if (q < 0 || closed[q]) continue;
      if (ov && ov.polyBlocked[q] && q !== goalPi && !(ignore && (ignore === -1 || ov.polyBlockId[q] === ignore))) continue;
      let ng = g[cur] + Math.hypot(cen[cur].x - cen[q].x, cen[cur].z - cen[q].z);
      if (ov) { const m = ov.polyCostMul[cur] > ov.polyCostMul[q] ? ov.polyCostMul[cur] : ov.polyCostMul[q]; if (m !== 1) ng = g[cur] + (ng - g[cur]) * m; }
      if (ng < g[q]) { g[q] = ng; came[q] = cur; f[q] = ng + h(q); open.push(q); } }
  }
  if (startPi !== goalPi && came[goalPi] < 0) return null;
  const path = [goalPi]; let c = goalPi; while (c !== startPi) { c = came[c]; if (c < 0) return null; path.push(c); }
  return path.reverse();
}

function funnel(portals) {
  const tri = (a, b, c) => (c.x - a.x) * (b.z - a.z) - (b.x - a.x) * (c.z - a.z);
  const eq = (a, b) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.z - b.z) < 1e-6;
  const pts = [portals[0].left]; let apex = portals[0].left, left = portals[0].left, right = portals[0].right, ai = 0, li = 0, ri = 0;
  for (let i = 1; i < portals.length; i++) {
    const L = portals[i].left, R = portals[i].right;
    if (tri(apex, right, R) <= 0) {
      if (eq(apex, right) || tri(apex, left, R) > 0) { right = R; ri = i; }
      else { pts.push(left); apex = left; ai = li; left = apex; right = apex; li = ai; ri = ai; i = ai; continue; }
    }
    if (tri(apex, left, L) >= 0) {
      if (eq(apex, left) || tri(apex, right, L) < 0) { left = L; li = i; }
      else { pts.push(right); apex = right; ai = ri; left = apex; right = apex; li = ai; ri = ai; i = ai; continue; }
    }
  }
  const end = portals[portals.length - 1].left; if (!eq(pts[pts.length - 1], end)) pts.push(end);
  return pts;
}

function solvePath(chf, start, goal, opts) {
  const mesh = chf.mesh; if (!mesh || !mesh.polys.length) return null;
  const ov = chf.obstacles && chf.obstacles.size ? navOverlay(chf) : null;
  const ignore = opts && opts.ignore ? hashObstId(opts.ignore) : 0;
  const { cs, xmin, zmin } = chf;
  const sPi = locatePoly(chf, start[0], start[2], start[1]), gPi = locatePoly(chf, goal[0], goal[2], goal[1]);
  if (sPi < 0 || gPi < 0) return null;
  const autoIgn = !ignore && ov && ov.polyBlocked[sPi] ? ov.polyBlockId[sPi] : 0;
  const sG = { x: (start[0] - xmin) / cs, z: (start[2] - zmin) / cs }, gG = { x: (goal[0] - xmin) / cs, z: (goal[2] - zmin) / cs };
  const cen = mesh.cen || (mesh.cen = mesh.polys.map((p) => { let x = 0, z = 0; for (const gi of p.verts) { x += mesh.verts[gi].x; z += mesh.verts[gi].z; } return { x: x / p.verts.length, z: z / p.verts.length }; }));
  let corridor = polyAStar(mesh, cen, sPi, gPi, ov, ignore || autoIgn);
  // Obstacles steer and never sever: a route that exists only through a blocked disc is still taken.
  if (!corridor && ov && !ignore) corridor = polyAStar(mesh, cen, sPi, gPi, ov, -1);
  if (!corridor) return null;
  const portals = [{ left: sG, right: sG }];
  for (let k = 0; k + 1 < corridor.length; k++) {
    const a = mesh.polys[corridor[k]], b = corridor[k + 1]; let e = -1;
    for (let i = 0; i < a.neis.length; i++) if (a.neis[i] === b) { e = i; break; }
    if (e < 0) return null;
    const head = mesh.verts[a.verts[(e + 1) % a.verts.length]], tail = mesh.verts[a.verts[e]];
    portals.push({ left: { x: head.x, z: head.z }, right: { x: tail.x, z: tail.z } });
  }
  portals.push({ left: gG, right: gG });
  const points = funnel(portals).map((c) => { const wx = xmin + c.x * cs, wz = zmin + c.z * cs; const pi = locateScan(mesh, c.x, c.z, corridor, null); return [wx, chf.colliders ? surfHNear(chf.colliders, wx, wz, chf.ground, pi >= 0 ? polyRefY(mesh, pi) : null) : 0, wz]; });
  return { polys: corridor, points };
}

export function findPath(chf, start, goal, opts) {
  return solvePath(chf, start, goal, opts)?.points ?? null;
}

export function pathDebugFaces(chf, start, goal) {
  const sol = solvePath(chf, start, goal); if (!sol) return [];
  const mesh = chf.mesh, { cs, xmin, zmin } = chf, cols = chf.colliders, out = [];
  const W = (q, lift) => [xmin + q.x * cs, (cols ? surfH(cols, xmin + q.x * cs, zmin + q.z * cs, chf.ground) : 0) + lift, zmin + q.z * cs];
  for (const pi of sol.polys) { const v = mesh.polys[pi].verts.map((gi) => mesh.verts[gi]);
    for (let k = 1; k + 1 < v.length; k++) out.push({ p: [...W(v[0], 0.08), ...W(v[k], 0.08), ...W(v[k + 1], 0.08), ...W(v[k + 1], 0.08)], n: [0, 1, 0], c: [70, 110, 205] }); }
  const P = sol.points;
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1, nx = (-dz / len) * 0.13, nz = (dx / len) * 0.13;
    out.push({ p: [a[0] + nx, a[1] + 0.2, a[2] + nz, b[0] + nx, b[1] + 0.2, b[2] + nz, b[0] - nx, b[1] + 0.2, b[2] - nz, a[0] - nx, a[1] + 0.2, a[2] - nz], n: [0, 1, 0], c: [255, 228, 60] }); }
  for (const p of P) { const s = 0.2; out.push({ p: [p[0] - s, p[1] + 0.22, p[2] - s, p[0] + s, p[1] + 0.22, p[2] - s, p[0] + s, p[1] + 0.22, p[2] + s, p[0] - s, p[1] + 0.22, p[2] + s], n: [0, 1, 0], c: [255, 90, 90] }); }
  return out;
}
