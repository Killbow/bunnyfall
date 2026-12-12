// @ts-check
// A stone arch bridge over a deep mountain valley, rim to rim, its deck paved like the road (world/riverCrossings.js).
import { MeshBench, colliderOf, planarUv, add, sub, scl, dot, cross, norm } from './galleonMesh.js';
import { meshOf } from './decorMeshKit.js';
import { BRIDGE_ARCHIVE, BRIDGE_TEX } from './bridgeKit.js';
export { findValleySpan, findChordSpan } from './crossingPlan.js';

const TILE = [2, 2];
const TILE_ROAD = [6.4, 6.4];
const ROAD_DECK_SLOT = 99;
const ROAD_TILE_RECORD = 46;

function boxer(b, c) {
  return (rec, lo, hi, { top = rec, solid = true } = {}) => {
    const [x0, y0, z0] = lo, [x1, y1, z1] = hi;
    if (!(x1 > x0 + 1e-4 && y1 > y0 + 1e-4 && z1 > z0 + 1e-4)) return;
    const P = (i, j, k) => [[x0, x1][i], [y0, y1][j], [z0, z1][k]];
    /** @type {Array<[number[], number[][]]>} */
    const sides = [
      [[1, 0, 0], [P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)]],
      [[-1, 0, 0], [P(0, 0, 0), P(0, 1, 0), P(0, 1, 1), P(0, 0, 1)]],
      [[0, 1, 0], [P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)]],
      [[0, -1, 0], [P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)]],
      [[0, 0, 1], [P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)]],
      [[0, 0, -1], [P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)]],
    ];
    for (const [n, pts] of sides) {
      const uvs = pts.map((p) => planarUv(p, n, TILE));
      if (solid && c) c.poly(0, pts, uvs, n);
      b.poly(n[1] > 0 ? top : rec, pts, uvs, n);
    }
  };
}

function quad(b, c, rec, pts, n, solid = true, tile = TILE) {
  const uvs = pts.map((p) => planarUv(p, n, tile));
  b.poly(rec, pts, uvs, n);
  if (solid && c) c.poly(0, pts, uvs, n);
}

/** Closed 6-face convex hexahedron from 4 bottom corners and 4 matching top corners, oriented outward. */
function closedHex(b, c, rec, lo4, hi4, { top = rec, topTile = TILE, solid = true } = {}) {
  const all = [...lo4, ...hi4];
  const center = scl(all.reduce((acc, p) => add(acc, p), [0, 0, 0]), 1 / 8);
  const emit = (pts, r, tile) => {
    const fc = scl(pts.reduce((acc, p) => add(acc, p), [0, 0, 0]), 1 / 4);
    let n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    if (dot(n, sub(fc, center)) < 0) n = scl(n, -1);
    quad(b, c, r, pts, n, solid, tile);
  };
  emit(hi4, top, topTile);
  emit(lo4, rec, TILE);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    emit([lo4[i], lo4[j], hi4[j], hi4[i]], rec, TILE);
  }
}

/** Sloped extruded prism along x from (xa, ya0..ya1) to (xb, yb0..yb1) across z in [z0, z1]. */
function slopedBox(b, c, rec, xa, xb, ya0, ya1, yb0, yb1, z0, z1, { top = rec, topTile = TILE, solid = true } = {}) {
  const dx = xb - xa;
  if (!(dx > 1e-4 && z1 > z0 + 1e-4 && ya1 > ya0 + 1e-4 && yb1 > yb0 + 1e-4)) return;
  const dyT = yb1 - ya1, lT = Math.hypot(dx, dyT) || 1, nTop = [-dyT / lT, dx / lT, 0];
  const dyB = yb0 - ya0, lB = Math.hypot(dx, dyB) || 1, nBot = [dyB / lB, -dx / lB, 0];
  quad(b, c, top, [[xa, ya1, z0], [xb, yb1, z0], [xb, yb1, z1], [xa, ya1, z1]], nTop, solid, topTile);
  quad(b, c, rec, [[xa, ya0, z1], [xb, yb0, z1], [xb, yb0, z0], [xa, ya0, z0]], nBot, solid);
  quad(b, c, rec, [[xa, ya0, z1], [xb, yb0, z1], [xb, yb1, z1], [xa, ya1, z1]], [0, 0, 1], solid);
  quad(b, c, rec, [[xb, yb0, z0], [xa, ya0, z0], [xa, ya1, z0], [xb, yb1, z0]], [0, 0, -1], solid);
  quad(b, c, rec, [[xa, ya0, z0], [xa, ya0, z1], [xa, ya1, z1], [xa, ya1, z0]], [-1, 0, 0], solid);
  quad(b, c, rec, [[xb, yb0, z1], [xb, yb0, z0], [xb, yb1, z0], [xb, yb1, z1]], [1, 0, 0], solid);
}

/** Closed stone arch opening with watertight spandrel body and projecting archivolt trim ribbons. */
function drawArchSpan(b, x0, x1, yTopAt, yCrown, ySpring, hw, rec = BRIDGE_TEX.ashlar, segs = 12, trim = 0.16) {
  const h = (x1 - x0) / 2, xm = (x0 + x1) / 2;
  if (!(h > 0.25)) return;
  const rise = Math.max(0.2, Math.min(h, yCrown - ySpring));
  const R = (h * h + rise * rise) / (2 * rise), cy = yCrown - R;
  const t0 = Math.asin(Math.min(1, h / R));
  const band = Math.min(0.65, h * 0.18);
  const arc = [], topY = [], outer = [];
  for (let k = 0; k <= segs; k++) {
    const t = -t0 + (2 * t0 * k) / segs;
    const x = xm + R * Math.sin(t), y = cy + R * Math.cos(t);
    const nx = -Math.sin(t), ny = -Math.cos(t);
    arc.push([x, y, nx, ny]);
    topY.push(Math.max(y + 0.08, yTopAt(x)));
    outer.push([x - nx * band, y - ny * band]);
  }
  const hwTrim = hw + trim;
  const hwTrimIn = hw - 0.08;
  for (let k = 0; k < segs; k++) {
    const [xa, ya, nxa, nya] = arc[k], [xb, yb, nxb, nyb] = arc[k + 1];
    const yta = topY[k], ytb = topY[k + 1];
    const nx = (nxa + nxb) / 2, ny = (nya + nyb) / 2;
    const dx = xb - xa, dyT = ytb - yta, lT = Math.hypot(dx, dyT) || 1;
    const nTop = [-dyT / lT, dx / lT, 0];
    const soffit = [[xa, ya, -hw], [xb, yb, -hw], [xb, yb, hw], [xa, ya, hw]];
    b.poly(rec, soffit, soffit.map((p) => [p[2] / TILE[0], p[0] / TILE[1]]), [nx, ny, 0]);
    quad(b, null, rec, [[xa, yta, -hw], [xb, ytb, -hw], [xb, ytb, hw], [xa, yta, hw]], nTop, false);
    for (const z of [-hw, hw]) {
      const sgn = Math.sign(z);
      quad(b, null, rec, [[xa, ya, z], [xb, yb, z], [xb, ytb, z], [xa, yta, z]], [0, 0, sgn], false);
    }
    if (k === 0) quad(b, null, rec, [[xa, ya, -hw], [xa, ya, hw], [xa, yta, hw], [xa, yta, -hw]], [-1, 0, 0], false);
    if (k === segs - 1) quad(b, null, rec, [[xb, yb, hw], [xb, yb, -hw], [xb, ytb, -hw], [xb, ytb, hw]], [1, 0, 0], false);
    if (trim > 0) {
      const oa = outer[k], ob = outer[k + 1];
      const tan = norm([xb - xa, yb - ya, 0]);
      for (const sgn of [-1, 1]) {
        const zIn = sgn * hwTrimIn, zOut = sgn * hwTrim;
        quad(b, null, BRIDGE_TEX.paving, [[xa, ya, zOut], [xb, yb, zOut], [ob[0], ob[1], zOut], [oa[0], oa[1], zOut]], [0, 0, sgn], false);
        quad(b, null, BRIDGE_TEX.paving, [[xa, ya, zIn], [xb, yb, zIn], [ob[0], ob[1], zIn], [oa[0], oa[1], zIn]], [0, 0, -sgn], false);
        quad(b, null, BRIDGE_TEX.paving, [[oa[0], oa[1], zIn], [ob[0], ob[1], zIn], [ob[0], ob[1], zOut], [oa[0], oa[1], zOut]], [-nx, -ny, 0], false);
        quad(b, null, BRIDGE_TEX.paving, [[xa, ya, zIn], [xb, yb, zIn], [xb, yb, zOut], [xa, ya, zOut]], [nx, ny, 0], false);
        if (k === 0) quad(b, null, BRIDGE_TEX.paving, [[xa, ya, zIn], [xa, ya, zOut], [oa[0], oa[1], zOut], [oa[0], oa[1], zIn]], scl(tan, -1), false);
        if (k === segs - 1) quad(b, null, BRIDGE_TEX.paving, [[xb, yb, zIn], [xb, yb, zOut], [ob[0], ob[1], zOut], [ob[0], ob[1], zIn]], tan, false);
      }
    }
  }
}

/** Closed triangular river cutwater / buttress spur embedded into +/-z faces of a stone pier. */
function drawCutwater(b, xc, pw, yBot, yTop, hw, tip = 2.4) {
  if (!(yTop > yBot + 1e-4)) return;
  const x0 = xc - pw / 2, x1 = xc + pw / 2;
  for (const s of [-1, 1]) {
    const zBase = s * (hw - 0.15), zTip = s * (hw + tip);
    const faces = [
      [[x0, yBot, zBase], [xc, yBot, zTip], [xc, yTop, zTip], [x0, yTop, zBase]],
      [[xc, yBot, zTip], [x1, yBot, zBase], [x1, yTop, zBase], [xc, yTop, zTip]],
    ];
    for (const pts of faces) {
      const ux = pts[1][0] - pts[0][0], uz = pts[1][2] - pts[0][2];
      const len = Math.hypot(ux, uz) || 1;
      const n = [-s * (uz / len), 0, s * (ux / len)];
      b.poly(BRIDGE_TEX.ashlar, pts, pts.map((p) => planarUv(p, n, TILE)), n);
    }
    quad(b, null, BRIDGE_TEX.ashlar, [[x0, yBot, zBase], [x1, yBot, zBase], [x1, yTop, zBase], [x0, yTop, zBase]], [0, 0, -s], false);
    const topCap = [[x0, yTop, zBase], [xc, yTop, zTip], [x1, yTop, zBase]];
    b.poly(BRIDGE_TEX.paving, topCap, topCap.map((p) => planarUv(p, [0, 1, 0], TILE)), [0, 1, 0]);
    const botCap = [[x0, yBot, zBase], [xc, yBot, zTip], [x1, yBot, zBase]];
    b.poly(BRIDGE_TEX.ashlar, botCap, botCap.map((p) => planarUv(p, [0, -1, 0], TILE)), [0, -1, 0]);
  }
}

function buildRoadApproaches(b, c, put, xLo, xHi, hw, deckY, groundAt, footAt, deckTopRec, deckTopTile) {
  const recWall = BRIDGE_TEX.ashlar;
  for (const s of [-1, 1]) {
    const xe = s < 0 ? xLo : xHi;
    const ye = deckY(xe);
    const xOut = xe + s * 4.5;
    const gOut = Math.min(ye + 0.04, Math.max(ye - 0.45, groundAt(xOut)));
    const yApron = Math.min(ye - 0.06, gOut - 0.05);
    const foot = Math.min(footAt(xe) - 12, footAt(xOut) - 6, ye - 6, yApron - 6);
    const hwF = hw + 0.85;
    closedHex(
      b, c, recWall,
      [[xe, foot, -hw], [xOut, foot, -hwF], [xOut, foot, hwF], [xe, foot, hw]],
      [[xe, ye, -hw], [xOut, yApron, -hwF], [xOut, yApron, hwF], [xe, ye, hw]],
      { top: deckTopRec, topTile: deckTopTile, solid: true },
    );

    const bx0 = xe - 0.72, bx1 = xe + 0.72;
    const gPier = Math.min(footAt(xe) - 12, ye - 6);
    for (const sz of [-1, 1]) {
      const z0 = sz < 0 ? -hw - 0.72 : hw - 0.22, z1 = sz < 0 ? -hw + 0.22 : hw + 0.72;
      put(recWall, [bx0 - 0.12, gPier, z0 - 0.12], [bx1 + 0.12, ye + 0.28, z1 + 0.12], { top: BRIDGE_TEX.paving, solid: false });
      put(recWall, [bx0, ye - 0.1, z0], [bx1, ye + 2.15, z1], { top: BRIDGE_TEX.paving });
      put(recWall, [bx0 - 0.14, ye + 2.1, z0 - 0.14], [bx1 + 0.14, ye + 2.42, z1 + 0.14], { top: BRIDGE_TEX.paving, solid: false });
      put(BRIDGE_TEX.paving, [bx0 + 0.22, ye + 2.38, z0 + 0.22], [bx1 - 0.22, ye + 2.75, z1 - 0.22], { solid: false });
    }

    const wSegs = [
      [0.42, 4.8, hw + 0.2, hw + 1.35, ye + 1.25, ye + 0.85],
      [4.55, 9.2, hw + 1.28, hw + 2.7, ye + 0.88, Math.min(ye + 0.88, Math.max(ye - 0.25, groundAt(xe + s * 9.2)) + 0.42)],
    ];
    for (const [d0, d1, zA0, zB0, yA, yB] of wSegs) {
      const xA = xe + s * d0, xB = xe + s * d1;
      const gBot = Math.min(footAt(xA), footAt(xB), ye) - 10;
      for (const sz of [-1, 1]) {
        const zInA = sz * zA0, zInB = sz * zB0, zo = sz * 0.52;
        const zOutA = zInA + zo, zOutB = zInB + zo;
        closedHex(
          b, c, recWall,
          [[xA, gBot, zInA], [xB, gBot, zInB], [xB, gBot, zOutB], [xA, gBot, zOutA]],
          [[xA, yA, zInA], [xB, yB, zInB], [xB, yB, zOutB], [xA, yA, zOutA]],
          { top: BRIDGE_TEX.paving, solid: true },
        );
        const pad = sz * 0.06;
        closedHex(
          b, null, BRIDGE_TEX.paving,
          [[xA, yA - 0.06, zInA - pad], [xB, yB - 0.06, zInB - pad], [xB, yB - 0.06, zOutB + pad], [xA, yA - 0.06, zOutA + pad]],
          [[xA, yA + 0.14, zInA - pad], [xB, yB + 0.14, zInB - pad], [xB, yB + 0.14, zOutB + pad], [xA, yA + 0.14, zOutA + pad]],
          { top: BRIDGE_TEX.paving, solid: false },
        );
      }
    }
  }
}

function buildAlpineDeckAndParapets(b, c, put, xLo, xHi, hw, deckY, { towerXs = [], midX = 0, deckTopRec, deckTopTile }) {
  const T = 0.72, pt = 0.46;
  const ya = deckY(xLo), yb = deckY(xHi);
  slopedBox(b, c, BRIDGE_TEX.ashlar, xLo, xHi, ya - T, ya, yb - T, yb, -hw, hw, { top: deckTopRec, topTile: deckTopTile, solid: true });
  slopedBox(b, null, BRIDGE_TEX.ashlar, xLo, xHi, ya - T - 0.42, ya - 0.08, yb - T - 0.42, yb - 0.08, -hw - 0.46, hw + 0.46, { top: BRIDGE_TEX.paving, solid: false });
  for (let x = xLo + 3; x <= xHi - 3; x += 4.0) {
    const y = deckY(x);
    for (const sz of [-1, 1]) {
      const z0 = sz < 0 ? -hw - 0.42 : hw - 0.35, z1 = sz < 0 ? -hw + 0.35 : hw + 0.42;
      put(BRIDGE_TEX.ashlar, [x - 0.24, y - T - 0.95, z0], [x + 0.24, y - T - 0.22, z1], { solid: false });
    }
  }
  for (const sz of [-1, 1]) {
    const z0 = sz < 0 ? -hw : hw - pt, z1 = sz < 0 ? -hw + pt : hw;
    slopedBox(b, c, BRIDGE_TEX.ashlar, xLo, xHi, ya - 0.05, ya + 1.04, yb - 0.05, yb + 1.04, z0, z1, { top: BRIDGE_TEX.paving, solid: true });
    slopedBox(b, null, BRIDGE_TEX.paving, xLo, xHi, ya + 1.0, ya + 1.22, yb + 1.0, yb + 1.22, z0 - 0.09, z1 + 0.09, { solid: false });
  }
  const span = xHi - xLo;
  const nMarks = Math.max(4, Math.round(span / 16));
  for (let i = 1; i < nMarks; i++) {
    const x = xLo + (span * i) / nMarks;
    if (towerXs.some((tx) => Math.abs(x - tx) < 6) || Math.abs(x - midX) < 5) continue;
    const y = deckY(x);
    for (const sz of [-1, 1]) {
      const z0 = sz < 0 ? -hw - 0.48 : hw - 0.3, z1 = sz < 0 ? -hw + 0.3 : hw + 0.48;
      put(BRIDGE_TEX.ashlar, [x - 0.52, y - 1.5, z0], [x + 0.52, y + 1.42, z1], { top: BRIDGE_TEX.paving, solid: false });
      put(BRIDGE_TEX.paving, [x - 0.6, y + 1.38, z0 - 0.08], [x + 0.6, y + 1.58, z1 + 0.08], { solid: false });
    }
  }
  {
    const y = deckY(midX);
    for (const sz of [-1, 1]) {
      const z0 = sz < 0 ? -hw - 0.85 : hw - 0.35, z1 = sz < 0 ? -hw + 0.35 : hw + 0.85;
      put(BRIDGE_TEX.ashlar, [midX - 1.3, y - 2.6, z0], [midX + 1.3, y + 1.62, z1], { top: BRIDGE_TEX.paving, solid: false });
      put(BRIDGE_TEX.paving, [midX - 1.45, y + 1.58, z0 - 0.1], [midX + 1.45, y + 1.84, z1 + 0.1], { solid: false });
    }
  }
  for (const tx of towerXs) {
    const y = deckY(tx);
    for (const sz of [-1, 1]) {
      const zIn = sz < 0 ? -hw - 1.6 : hw - 0.35;
      const zOut = sz < 0 ? -hw + 0.35 : hw + 1.6;
      put(BRIDGE_TEX.ashlar, [tx - 3.6, y - 2.8, zIn], [tx + 3.6, y - 0.05, zOut], { top: BRIDGE_TEX.paving, solid: false });
      put(BRIDGE_TEX.ashlar, [tx - 3.1, y - 4.6, zIn + (sz < 0 ? 0.5 : 0)], [tx + 3.1, y - 2.65, zOut - (sz > 0 ? 0.5 : 0)], { solid: false });
      for (const sx of [-1, 1]) {
        const px0 = tx + sx * 2.5 - 0.85, px1 = tx + sx * 2.5 + 0.85;
        const pz0 = sz < 0 ? -hw - 1.65 : hw + 0.05, pz1 = sz < 0 ? -hw - 0.05 : hw + 1.65;
        put(BRIDGE_TEX.ashlar, [px0, y - 0.25, pz0], [px1, y + 2.05, pz1], { top: BRIDGE_TEX.paving, solid: false });
        put(BRIDGE_TEX.paving, [px0 - 0.12, y + 2.0, pz0 - 0.12], [px1 + 0.12, y + 2.32, pz1 + 0.12], { solid: false });
      }
      const rz0 = sz < 0 ? -hw - 1.6 : hw + 1.12, rz1 = sz < 0 ? -hw - 1.12 : hw + 1.6;
      put(BRIDGE_TEX.ashlar, [tx - 2.65, y - 0.2, rz0], [tx + 2.65, y + 1.25, rz1], { top: BRIDGE_TEX.paving, solid: false });
      put(BRIDGE_TEX.paving, [tx - 2.75, y + 1.2, rz0 - 0.08], [tx + 2.75, y + 1.44, rz1 + 0.08], { solid: false });
    }
  }
}

function buildGreatArch(b, c, put, xLo, xHi, hw, water, groundAt, footAt, deckY, deckTopRec, deckTopTile, minClear = 4) {
  const fullSpan = xHi - xLo;
  const maxDepth = Math.max(18, -water);

  const targetDepth = -Math.min(maxDepth * 0.56, 78);
  const findWall = (s) => {
    for (let d = 18; d <= Math.min(72, fullSpan * 0.42); d += 2) {
      if (groundAt(s * d) >= targetDepth) return s * d;
    }
    return s * Math.min(60, fullSpan * 0.34);
  };
  let xA = Math.max(xLo + 18, findWall(-1));
  let xB = Math.min(xHi - 18, findWall(1));
  if (xB - xA < 32) {
    const mid = (xLo + xHi) / 2, h = Math.min(fullSpan * 0.38, 62);
    xA = mid - h; xB = mid + h;
  }
  if (minClear > 4) {
    xA = Math.min(xA, -16);
    xB = Math.max(xB, 16);
  }
  const archSpan = xB - xA, xm = (xA + xB) / 2, halfA = archSpan / 2;
  const yCrown = deckY(xm) - 1.6;
  const gWall = Math.max(groundAt(xA), groundAt(xB));
  const ySpringMax = yCrown - 2.0;
  const ySpringFloor = Math.min(ySpringMax, water + (minClear > 4 ? minClear + 7.8 : 4));
  const ySpring = Math.max(ySpringFloor, Math.min(ySpringMax, Math.min(yCrown - archSpan * 0.30, Math.max(gWall + 4, yCrown - archSpan * 0.52))));
  const rise = Math.max(2.0, yCrown - ySpring);

  // Follow deck slope so the arch rib never inverts or pokes through sloped decks.
  const archY = (x) => {
    const u = (x - xm) / halfA;
    return deckY(x) - 1.6 - rise * u * u;
  };

  buildAlpineDeckAndParapets(b, c, put, xLo, xHi, hw, deckY, { towerXs: [xA, xB], midX: xm, deckTopRec, deckTopTile });

  // Closed twin-ring parabolic arch rib embedded 2.2 m inside both thrust pylons.
  const N = 32;
  const hwBarrel = hw + 0.15;
  const hwRing = hw + 0.72;
  const hwRingIn = hwBarrel - 0.15;
  const xRibA = xA - 2.2, xRibB = xB + 2.2, ribSpan = xRibB - xRibA;
  const rib = [];
  for (let k = 0; k <= N; k++) {
    const x = xRibA + (ribSpan * k) / N;
    const u = Math.abs((x - xm) / halfA);
    const yTop = archY(x);
    const th = 3.8 + 3.6 * u * u;
    rib.push([x, yTop, yTop - th]);
  }
  const bandT = 1.15, bandB = 1.05;
  for (let k = 0; k < N; k++) {
    const [xa, yaTop, yaBot] = rib[k], [xb, ybTop, ybBot] = rib[k + 1];
    const dx = xb - xa, dyT = ybTop - yaTop, lT = Math.hypot(dx, dyT) || 1;
    const nTop = [-dyT / lT, dx / lT, 0];
    const dyB = ybBot - yaBot, lB = Math.hypot(dx, dyB) || 1;
    const nBot = [dyB / lB, -dx / lB, 0];

    quad(b, null, BRIDGE_TEX.ashlar, [[xa, yaTop, -hwBarrel], [xb, ybTop, -hwBarrel], [xb, ybTop, hwBarrel], [xa, yaTop, hwBarrel]], nTop, false);
    quad(b, null, BRIDGE_TEX.ashlar, [[xa, yaBot, hwBarrel], [xb, ybBot, hwBarrel], [xb, ybBot, -hwBarrel], [xa, yaBot, -hwBarrel]], nBot, false);
    if (k === 0) quad(b, null, BRIDGE_TEX.ashlar, [[xa, yaBot, -hwBarrel], [xa, yaBot, hwBarrel], [xa, yaTop, hwBarrel], [xa, yaTop, -hwBarrel]], [-1, 0, 0], false);
    if (k === N - 1) quad(b, null, BRIDGE_TEX.ashlar, [[xb, ybBot, hwBarrel], [xb, ybBot, -hwBarrel], [xb, ybTop, -hwBarrel], [xb, ybTop, hwBarrel]], [1, 0, 0], false);
    for (const sgn of [-1, 1]) {
      const zB = sgn * hwBarrel, zIn = sgn * hwRingIn, zR = sgn * hwRing;
      quad(b, null, BRIDGE_TEX.ashlar, [[xa, yaBot, zB], [xb, ybBot, zB], [xb, ybTop, zB], [xa, yaTop, zB]], [0, 0, sgn], false);
      const ua0 = yaTop - bandT, ua1 = yaTop + 0.25, ub0 = ybTop - bandT, ub1 = ybTop + 0.25;
      quad(b, null, BRIDGE_TEX.paving, [[xa, ua0, zR], [xb, ub0, zR], [xb, ub1, zR], [xa, ua1, zR]], [0, 0, sgn], false);
      quad(b, null, BRIDGE_TEX.paving, [[xa, ua0, zIn], [xb, ub0, zIn], [xb, ub1, zIn], [xa, ua1, zIn]], [0, 0, -sgn], false);
      quad(b, null, BRIDGE_TEX.paving, [[xa, ua1, zIn], [xb, ub1, zIn], [xb, ub1, zR], [xa, ua1, zR]], nTop, false);
      quad(b, null, BRIDGE_TEX.ashlar, [[xa, ua0, zR], [xb, ub0, zR], [xb, ub0, zIn], [xa, ua0, zIn]], nBot, false);
      if (k === 0) quad(b, null, BRIDGE_TEX.paving, [[xa, ua0, zIn], [xa, ua0, zR], [xa, ua1, zR], [xa, ua1, zIn]], [-1, 0, 0], false);
      if (k === N - 1) quad(b, null, BRIDGE_TEX.paving, [[xb, ub0, zR], [xb, ub0, zIn], [xb, ub1, zIn], [xb, ub1, zR]], [1, 0, 0], false);
      const la0 = yaBot - 0.15, la1 = yaBot + bandB, lb0 = ybBot - 0.15, lb1 = ybBot + bandB;
      quad(b, null, BRIDGE_TEX.paving, [[xa, la0, zR], [xb, lb0, zR], [xb, lb1, zR], [xa, la1, zR]], [0, 0, sgn], false);
      quad(b, null, BRIDGE_TEX.paving, [[xa, la0, zIn], [xb, lb0, zIn], [xb, lb1, zIn], [xa, la1, zIn]], [0, 0, -sgn], false);
      quad(b, null, BRIDGE_TEX.paving, [[xa, la0, zR], [xb, lb0, zR], [xb, lb0, zIn], [xa, la0, zIn]], nBot, false);
      quad(b, null, BRIDGE_TEX.ashlar, [[xa, la1, zIn], [xb, lb1, zIn], [xb, lb1, zR], [xa, la1, zR]], nTop, false);
      if (k === 0) quad(b, null, BRIDGE_TEX.paving, [[xa, la0, zIn], [xa, la0, zR], [xa, la1, zR], [xa, la1, zIn]], [-1, 0, 0], false);
      if (k === N - 1) quad(b, null, BRIDGE_TEX.paving, [[xb, lb0, zR], [xb, lb0, zIn], [xb, lb1, zIn], [xb, lb1, zR]], [1, 0, 0], false);
    }
  }

  {
    const ykTop = deckY(xm) - 0.45, ykBot = archY(xm) - 4.4;
    put(BRIDGE_TEX.paving, [xm - 1.9, ykBot, -hwRing - 0.22], [xm + 1.9, ykTop, hwRing + 0.22], { solid: false });
  }

  const nSpand = Math.max(6, Math.round(archSpan / 11.5) & ~1);
  const sBay = archSpan / nSpand, pwS = 1.55, hwS = hw - 0.3;
  for (let i = 0; i < nSpand; i++) {
    const xa = i === 0 ? xA - 0.6 : xA + i * sBay + pwS / 2 - 0.35;
    const xb = i === nSpand - 1 ? xB + 0.6 : xA + (i + 1) * sBay - pwS / 2 + 0.35;
    const xmid = (xa + xb) / 2, ym = archY(xmid), yTopM = deckY(xmid) - 0.52;
    if (yTopM - ym > 4.2) {
      drawArchSpan(b, xa, xb, (x) => deckY(x) - 0.52, yTopM - 1.05, Math.max(ym + 1.0, yTopM - 15), hwS, BRIDGE_TEX.ashlar, 10, 0.14);
    } else {
      slopedBox(b, null, BRIDGE_TEX.ashlar, xa, xb, archY(xa) - 2.2, deckY(xa) - 0.48, archY(xb) - 2.2, deckY(xb) - 0.48, -hwS, hwS, { solid: false });
    }
  }
  for (let i = 1; i < nSpand; i++) {
    const xc = xA + i * sBay;
    // Lower bound across column footprint so downhill corners never detach on steep arch haunches.
    const yBase = Math.min(archY(xc - pwS / 2 - 0.35), archY(xc + pwS / 2 + 0.35)) - 2.2;
    const yTop = deckY(xc) - 0.48;
    if (yTop - yBase > 1.8) {
      put(BRIDGE_TEX.ashlar, [xc - pwS / 2, yBase, -hwS], [xc + pwS / 2, yTop, hwS]);
      put(BRIDGE_TEX.paving, [xc - pwS / 2 - 0.22, yBase, -hwS - 0.2], [xc + pwS / 2 + 0.22, yBase + 1.35, hwS + 0.2], { solid: false });
      put(BRIDGE_TEX.paving, [xc - pwS / 2 - 0.2, yTop - 1.2, -hwS - 0.2], [xc + pwS / 2 + 0.2, yTop - 0.5, hwS + 0.2], { solid: false });
    }
  }

  for (const xt of [xA, xB]) {
    const gFoot = Math.min(footAt(xt - 5.8), footAt(xt), footAt(xt + 5.8)) - 16;
    const yTop = deckY(xt) - 0.45;
    const ySp = archY(xt);
    const yMid1 = Math.min(yTop - 2.5, ySp + rise * 0.42);
    const yMid2 = Math.min(yMid1 - 2.0, ySp + 4);
    put(BRIDGE_TEX.ashlar, [xt - 3.6, yMid1 - 0.5, -hw - 1.05], [xt + 3.6, yTop, hw + 1.05]);
    put(BRIDGE_TEX.paving, [xt - 4.1, yMid1 - 0.9, -hw - 1.45], [xt + 4.1, yMid1 + 0.35, hw + 1.45], { solid: false });
    put(BRIDGE_TEX.ashlar, [xt - 4.6, yMid2 - 0.5, -hw - 1.6], [xt + 4.6, yMid1 - 0.5, hw + 1.6]);
    put(BRIDGE_TEX.paving, [xt - 5.2, yMid2 - 1.1, -hw - 2.1], [xt + 5.2, yMid2 + 0.4, hw + 2.1], { solid: false });
    put(BRIDGE_TEX.ashlar, [xt - 5.8, gFoot, -hw - 2.25], [xt + 5.8, yMid2 - 0.5, hw + 2.25]);
    drawCutwater(b, xt, 7.6, gFoot + 1, yMid2 - 0.8, hw + 2.25, 2.4);
  }

  const rimMinY = [Infinity, Infinity];
  const flankSides = [[xLo + 2.4, xA - 3.2, 0], [xB + 3.2, xHi - 2.4, 1]];
  for (const [f0, f1, sideIdx] of flankSides) {
    const flen = f1 - f0;
    if (!(flen > 6)) continue;
    const nf = Math.max(2, Math.round(flen / 16.5)), fb = flen / nf, pwf = 2.3, hwf = hw - 0.1;
    const pierXs = [];
    for (let i = 0; i < nf; i++) {
      const xa = f0 + i * fb + (i === 0 ? -0.45 : pwf / 2 - 0.45);
      const xb = f0 + (i + 1) * fb - (i === nf - 1 ? -0.45 : pwf / 2 - 0.45);
      const xmid = (xa + xb) / 2, gm = groundAt(xmid), yTopM = deckY(xmid) - 0.52;
      if (yTopM - gm > 3.5) {
        const yBaySpring = Math.max(gm + 2, yTopM - 20);
        if (sideIdx === 0 && i === 0) rimMinY[0] = Math.min(rimMinY[0], yBaySpring);
        if (sideIdx === 1 && i === nf - 1) rimMinY[1] = Math.min(rimMinY[1], yBaySpring);
        drawArchSpan(b, xa, xb, (x) => deckY(x) - 0.52, yTopM - 1.2, yBaySpring, hwf, BRIDGE_TEX.ashlar, 12, 0.16);
      } else {
        const gWallBot = Math.min(footAt(xa), footAt(xb)) - 12;
        slopedBox(b, null, BRIDGE_TEX.ashlar, xa, xb, gWallBot, deckY(xa) - 0.48, gWallBot, deckY(xb) - 0.48, -hwf, hwf, { solid: false });
      }
      if (i > 0) pierXs.push(f0 + i * fb);
    }
    for (const xc of pierXs) {
      const g = Math.min(footAt(xc - 2.5), footAt(xc), footAt(xc + 2.5));
      const yTop = deckY(xc) - 0.47, drop = yTop - g;
      if (drop <= 1.2) continue;
      if (drop > 28) {
        const yStep = yTop - 22;
        put(BRIDGE_TEX.ashlar, [xc - pwf / 2, yStep - 0.4, -hwf], [xc + pwf / 2, yTop, hwf]);
        put(BRIDGE_TEX.paving, [xc - pwf / 2 - 0.35, yStep - 0.85, -hwf - 0.35], [xc + pwf / 2 + 0.35, yStep + 0.2, hwf + 0.35], { solid: false });
        put(BRIDGE_TEX.ashlar, [xc - pwf / 2 - 0.55, g - 16, -hwf - 0.45], [xc + pwf / 2 + 0.55, yStep - 0.4, hwf + 0.45]);
      } else {
        put(BRIDGE_TEX.ashlar, [xc - pwf / 2, g - 16, -hwf], [xc + pwf / 2, yTop, hwf]);
      }
    }
    const anchors = [f0, ...pierXs, f1];
    for (let k = 0; k + 1 < anchors.length; k++) {
      const xa = anchors[k], xb = anchors[k + 1], xm2 = (xa + xb) / 2;
      const yTopM = deckY(xm2) - 0.72;
      const yTie = yTopM - 22;
      if (groundAt(xm2) < yTie - 10 && groundAt(xa) < yTie - 6 && groundAt(xb) < yTie - 6) {
        put(BRIDGE_TEX.paving, [xa - 0.9, yTie - 0.85, -hwf - 0.35], [xb + 0.9, yTie + 0.15, hwf + 0.35], { solid: false });
        const yTieSpring = Math.max(groundAt(xm2) + 2, yTie - 14);
        if (sideIdx === 0 && k === 0) rimMinY[0] = Math.min(rimMinY[0], yTieSpring);
        if (sideIdx === 1 && k === anchors.length - 2) rimMinY[1] = Math.min(rimMinY[1], yTieSpring);
        drawArchSpan(b, xa + pwf / 2 - 0.35, xb - pwf / 2 + 0.35, () => yTie - 0.65, yTie - 1.9, yTieSpring, hwf + 0.25, BRIDGE_TEX.ashlar, 10, 0.12);
      }
    }
  }
  for (const [ax0, ax1, idx] of [[xLo - 0.5, xLo + 3.0, 0], [xHi - 3.0, xHi + 0.5, 1]]) {
    const am = (ax0 + ax1) / 2;
    const gAbut = Math.min(footAt(ax0 - 2), footAt(am), footAt(ax1 + 2), rimMinY[idx] - 4) - 16;
    const yTopA = Math.min(deckY(ax0), deckY(ax1)) - 0.45;
    put(BRIDGE_TEX.ashlar, [ax0, gAbut, -hw - 0.25], [ax1, yTopA, hw + 0.25]);
  }

  buildRoadApproaches(b, c, put, xLo, xHi, hw, deckY, groundAt, footAt, deckTopRec, deckTopTile);
}

/**
 * Builds the closed Alpine Great Arch for deep mountain valleys, matching the pixel's road texture when given.
 * @param {number} width
 * @param {{ water: number, xLo: number, xHi: number, yLo?: number, yHi?: number, groundAt: (x: number) => number, footAt?: (x: number) => number, roadArchive?: number | null, minClear?: number }} opts
 */
export function buildMountainBridge(width, { water, xLo, xHi, yLo = 0, yHi = 0, groundAt, footAt = groundAt, roadArchive = null, minClear = 4 }) {
  const b = new MeshBench(BRIDGE_ARCHIVE), c = new MeshBench(BRIDGE_ARCHIVE), put = boxer(b, c);
  const hw = width / 2;
  const deckY = (x) => yLo + ((x - xLo) / Math.max(1e-4, xHi - xLo)) * (yHi - yLo);
  const deckTopRec = roadArchive != null ? ROAD_DECK_SLOT : BRIDGE_TEX.paving;
  const deckTopTile = roadArchive != null ? TILE_ROAD : TILE;
  buildGreatArch(b, c, put, xLo, xHi, hw, water, groundAt, footAt, deckY, deckTopRec, deckTopTile, minClear);
  const mesh = meshOf(b, 'mountain-arch');
  if (roadArchive != null) {
    for (const sm of mesh.subMeshes) {
      if (sm.textureRecord === ROAD_DECK_SLOT) {
        sm.textureArchive = roadArchive;
        sm.textureRecord = ROAD_TILE_RECORD;
      }
    }
  }
  const solid = colliderOf(c.finish());
  return { mesh, colliders: { positions: solid.positions, indices: solid.indices }, channel: 0 };
}
