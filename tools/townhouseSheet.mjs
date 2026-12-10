// GRAND CITIES: the townhouse kit (src/world/city/townhouse.js) and the covered bridge (src/world/city/skybridge.js) on
// one contact sheet, for the owner to judge before placement: each piece from street height three-quarters on and from
// above, in a town's own wall and roof pictures (the classic records, through its climate, as cityPlan.mjs draws them),
// beside a 1.8 m figure. The townhouses are picked to show every roof the kit makes (roofLook): dormers, one and two
// stacks, clay and oak ridges, bargeboards, a finial, a weather vane.
// Run: ARENA2_PATH=/path/to/arena2 [STYLE=desert|mountain|temperate|swamp] node tools/townhouseSheet.mjs [out.png] [region] [town]
// (STYLE: the town's style, cityStyle; the desert's houses are flat-roofed. The town's own by default.)
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { writePng } from './pngIO.mjs';
import { target, orthoView, fitOrtho, drawMesh, blit } from './lib/softRaster.mjs';
import { openWorld } from './lib/townModel.mjs';

const A = process.env.ARENA2_PATH;
if (!A) { console.error('set ARENA2_PATH'); process.exit(2); }
const [out = 'tools/shots/city/townhouses.png', regionName = 'Daggerfall', locName = 'Daggerfall'] = process.argv.slice(2);
const { townhouseMesh, roofLook, TOWNHOUSE_LAW, jettyOf } = await import('../src/world/city/townhouse.js');
const { cityStyle } = await import('../src/world/city/biomeLook.js');
const { townBuildingsOf } = await import('../src/world/city/cityTowerBuild.js');
const bridges = await import('../src/world/city/skybridge.js').catch(() => null);

const world = await openWorld(A), town = world.openTown(regionName, locName);
if (!town) { console.error(`no ${locName} in ${regionName}`); process.exit(2); }
const style = process.env.STYLE ?? cityStyle(town.climate);
console.log(`  style ${style}`);
const { list, probe } = townBuildingsOf(town.frames);
// The town's most worn wall that fits the kit, and its roof.
const tally = new Map();
// The desert's flat-roofed houses have no roof picture: dressed by their walls alone (infillBuild.js).
for (const b of list) {
  const wall = probe.wallOf(b.key), roof = probe.roofOf(b.key) ?? (style === 'desert' && wall ? { ...wall, record: 1 } : null);
  if (!wall || !roof || wall.tileU < 1.2 || wall.tileU > 2.2 || wall.tileV < 2.6 || wall.tileV > 4.2) continue;
  const k = `${wall.archive}_${wall.record}`;
  tally.set(k, { pics: { wall, roof }, n: (tally.get(k)?.n ?? 0) + 1 });
}
const sets = [...tally.values()].sort((a, b) => b.n - a.n).map((t) => t.pics);
console.log("  sets", sets.slice(0, 4).map((p) => `${p.wall.archive}:${p.wall.record}/${p.roof.archive}:${p.roof.record}`).join(" "));
if (!sets.length) { console.error('no wall picture the kit can wear'); process.exit(1); }

// Houses that show each roof: the first spec (of a small walk over widths, depths, storeys and doors) whose look fits.
const want = [
  ['gable, finial', (s, r) => s.gableToStreet && r.crown === 'finial'],
  ['gable, weather vane', (s, r) => s.gableToStreet && r.crown === 'vane'],
  ['gable, plain', (s, r) => s.gableToStreet && r.crown === 'none' && r.stacks],
  ['eave, dormers, two stacks', (s, r) => !s.gableToStreet && r.dormers && r.stacks === 2],
  ['eave, dormers, one stack', (s, r) => !s.gableToStreet && r.dormers && r.stacks === 1 && s.storeys === 2],
  ['eave, no dormers', (s, r) => !s.gableToStreet && !r.dormers && r.stacks],
];
const L = TOWNHOUSE_LAW, pieces = [];
for (const [name, fits] of want) {
  let found = null;
  for (const bays of [2, 3, 4, 5]) for (const storeys of [3, 2, 4]) for (const d of [8.5, 7, 10, 5.6]) for (let door = -2; door <= 2 && !found; door += 0.4) {
    if (found) break;
    const s = { w: bays * L.bay, d, storeys, gableToStreet: name.startsWith('gable'), door, chimney: 0.35 };
    if (!s.gableToStreet && bays < 3) continue;
    if (fits(s, roofLook(s))) found = s;
  }
  if (!found) { console.log(`  (no spec shows ${name})`); continue; }
  pieces.push({ name, parts: [[townhouseMesh(found, sets[pieces.length % sets.length], style), null]], spec: found });
}
// The bridges as the street sees them: across a street of `span` metres between two three-storey houses facing each
// other, at their second floor (their walls there stand two jetties out over the street).
const turned = (x, y, z, yaw) => { const c = Math.cos(yaw), sn = Math.sin(yaw); return [c, 0, -sn, 0, 0, 1, 0, 0, sn, 0, c, 0, x, y, z, 1]; };
if (bridges?.bridgeMesh) for (const [span, look] of [[4.8, 0], [8, 1]]) {
  const pics = sets[0], storey = pics.wall.tileV, d = 7, a = { w: 3 * L.bay, d, storeys: 3, gableToStreet: true, door: 0, chimney: 0.4 }, c = { ...a, w: 4 * L.bay, gableToStreet: false, chimney: 0.6 };
  const out = span / 2 + 2 * jettyOf(style) + d / 2;   // a house's middle from the street's
  const parts = [[townhouseMesh(a, pics, style), turned(0, 0, -out, Math.PI)], [townhouseMesh(c, sets[1 % sets.length], style), turned(0, 0, out, 0)], [bridges.bridgeMesh({ span, look, style }, pics), turned(0, 2 * storey, 0, 0)]];
  pieces.push({ name: `covered bridge, ${span} m street`, parts, spec: null });
}

const solid = (positions, indices) => ({ positions, uvs: new Array((positions.length / 3) * 2).fill(0), indices, subMeshes: [{ startIndex: 0, primitiveCount: indices.length / 3 }] });
const groundMesh = (r) => solid([-r, 0, -r, r, 0, -r, r, 0, r, -r, 0, r], [0, 1, 2, 0, 2, 3]);
function figureMesh(fx, fz) {
  const positions = [], indices = [];
  const box = (y0, y1, w) => {
    const x0 = fx - w / 2, x1 = fx + w / 2, z0 = fz - w / 3, z1 = fz + w / 3, b = positions.length / 3;
    positions.push(x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1);
    for (const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7]]) indices.push(b + f[0], b + f[1], b + f[2], b + f[0], b + f[2], b + f[3]);
  };
  box(0, 0.85, 0.36); box(0.85, 1.55, 0.46); box(1.55, 1.8, 0.24);
  return solid(positions, indices);
}

const CW = 520, CH = 520, views = [[-2.45, 0.18], [-2.45, 0.85]], bridgeViews = [[-1.25, 0.12], [-2.2, 0.3]], PER = 2, W = CW * views.length * PER;
const H = CH * Math.ceil(pieces.length / PER), sheet = new Uint8Array(W * H * 4);
const report = [];
const at4 = (M, x, y, z) => (M ? [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]] : [x, y, z]);
pieces.forEach(({ name, parts, spec }, k) => {
  const P = [];
  for (const [m, M] of parts) for (let i = 0; i < m.positions.length; i += 3) P.push(...at4(M, m.positions[i], m.positions[i + 1], m.positions[i + 2]));
  let top = -Infinity, reach = 0;
  for (let i = 0; i < P.length; i += 3) { top = Math.max(top, P[i + 1]); reach = Math.max(reach, Math.hypot(P[i], P[i + 2])); }
  const tris = parts.reduce((n, [m]) => n + m.indices.length / 3, 0);
  report.push(`${name}: ${tris} triangles${parts.length > 1 ? ` (the bridge ${parts[2][0].indices.length / 3})` : ''}, ${top.toFixed(1)} m tall${spec ? `, ${spec.w.toFixed(1)} x ${spec.d} m, ${spec.storeys} storeys` : ''}`);
  (parts.length > 1 ? bridgeViews : views).forEach(([yaw, pitch], col) => {
    const t = target(CW, CH), v = orthoView(yaw, pitch), fig = figureMesh(-reach * 0.55, -reach * 0.75);
    const pts = []; for (const src of [P, fig.positions]) for (let i = 0; i < src.length; i += 3) pts.push([src[i], Math.max(0, src[i + 1]), src[i + 2]]);
    const cam = { ...fitOrtho(t, v.view, pts), forward: v.forward };
    for (const [m, M] of parts) drawMesh(t, cam, m, M, town.pictureOf);
    drawMesh(t, cam, fig, null, null, { flat: [70, 54, 44] });
    drawMesh(t, cam, groundMesh(reach * 1.4 + 2), null, null, { flat: [118, 112, 96] });
    blit(sheet, W, t, ((k % PER) * views.length + col) * CW, Math.floor(k / PER) * CH);
  });
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, writePng({ width: W, height: H, data: sheet }));
console.log(report.join('\n'));
console.log(`wrote ${out}: ${PER} to a row, in order ${pieces.map((p) => p.name).join(', ')}`);
