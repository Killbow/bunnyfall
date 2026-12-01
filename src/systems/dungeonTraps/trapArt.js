// @ts-check
// Dungeon Traps: the traps' pictures and models, made at run time. The mod builds its traps from Unity primitives
// tinted at run time; these are the same shapes, as meshes for renderer.createMesh, in a pseudo-archive of their own.
import { flatMesh, seededRandom } from '../../world/flatMesh.js';
import { GLYPH_SPELLS, PLATE_SIZE } from './trapLaw.js';

// Registered in world/eliteGates/pseudoArchives.js, which keeps every pseudo-archive number unique.
export const TRAP_ARCHIVE = 112396;
export const TRAP_ART = Object.freeze({ plate: 0, iron: 1, black: 2, steel: 3, stone: 4, soot: 5, wood: 6 });
/** A glyph's three looks: faint, flaring, spent. */
export const glyphRecord = (spell, state) => 16 + spell * 3 + state;

const SIZE = 64;

function picture(fill) {
  const colors = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const [r, g, b, a = 255] = fill(x, y);
    const i = (y * SIZE + x) * 4;
    colors[i] = Math.max(0, Math.min(255, r)); colors[i + 1] = Math.max(0, Math.min(255, g)); colors[i + 2] = Math.max(0, Math.min(255, b)); colors[i + 3] = a;
  }
  return { width: SIZE, height: SIZE, colors };
}

function noisy(base, spread, seed) {
  const rnd = seededRandom(seed);
  const n = Array.from({ length: SIZE * SIZE }, () => rnd());
  return (x, y) => { const k = (n[y * SIZE + x] - 0.5) * spread; return [base[0] + k, base[1] + k, base[2] + k]; };
}

/** A worn flagstone, a shade darker at its seam: the loose stone a careful eye picks out. */
function plateArt() {
  const grain = noisy([118, 112, 102], 34, 7);
  return picture((x, y) => {
    const edge = Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y);
    const [r, g, b] = grain(x, y);
    const k = edge < 2 ? 0.45 : edge < 4 ? 0.8 : 1;
    return [r * k, g * k, b * k];
  });
}

function glyphArt(spell, state) {
  const rgb = GLYPH_SPELLS[spell].rgb;
  const strength = state === 0 ? 0.55 : state === 1 ? 1 : 0.25;
  const tint = state === 2 ? [90, 88, 84] : rgb;
  const c = (SIZE - 1) / 2;
  const star = [];
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 4 * Math.PI / 5; star.push([c + Math.cos(a) * c * 0.62, c + Math.sin(a) * c * 0.62]); }
  const segDist = (px, py, [ax, ay], [bx, by]) => {
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  };
  return picture((x, y) => {
    const r = Math.hypot(x - c, y - c) / c;
    let ink = 0;
    if (Math.abs(r - 0.92) < 0.05 || Math.abs(r - 0.74) < 0.035) ink = 1;
    else if (r > 0.76 && r < 0.9 && Math.abs(Math.sin(Math.atan2(y - c, x - c) * 12)) > 0.93) ink = 0.8;
    else for (let k = 0; k < 5; k++) if (segDist(x, y, star[k], star[(k + 1) % 5]) < 1.1) { ink = 1; break; }
    if (!ink) return [0, 0, 0, 0];
    return [tint[0] * strength * ink, tint[1] * strength * ink, tint[2] * strength * ink, 255];
  });
}

/** Every picture of the archive, as [record, albedo, emission | null]. */
export function trapPictures() {
  const out = [
    [TRAP_ART.plate, plateArt(), null],
    [TRAP_ART.iron, picture(noisy([58, 55, 52], 18, 11)), null],
    [TRAP_ART.black, picture(() => [6, 6, 6]), null],
    [TRAP_ART.steel, picture(noisy([128, 128, 136], 26, 13)), null],
    [TRAP_ART.stone, picture(noisy([104, 96, 86], 50, 17)), null],
    [TRAP_ART.soot, picture(noisy([22, 18, 16], 14, 19)), null],
    [TRAP_ART.wood, picture((x, y) => { const k = 14 * Math.sin(y * 0.9 + Math.sin(x * 0.3) * 2); return [96 + k, 66 + k, 40 + k]; }), null],
  ];
  for (let s = 0; s < GLYPH_SPELLS.length; s++) for (let st = 0; st < 3; st++) {
    const art = glyphArt(s, st);
    out.push([glyphRecord(s, st), art, st === 2 ? null : art]);
  }
  return out;
}

function model(b, record) {
  const indices = new Uint32Array(b.p.length / 3);
  for (let i = 0; i < indices.length; i++) indices[i] = i;
  return { positions: new Float32Array(b.p), normals: new Float32Array(b.n), uvs: new Float32Array(b.uv), indices,
    subMeshes: [{ textureArchive: TRAP_ARCHIVE, textureRecord: record, startIndex: 0, primitiveCount: indices.length / 3 }] };
}

/** A box from min to max, all six faces. */
function box(b, [x0, y0, z0], [x1, y1, z1]) {
  const v = (x, y, z) => [x, y, z];
  b.quad(v(x0, y1, z0), v(x1, y1, z0), v(x1, y1, z1), v(x0, y1, z1), [0, 1, 0]);
  b.quad(v(x0, y0, z0), v(x0, y0, z1), v(x1, y0, z1), v(x1, y0, z0), [0, -1, 0]);
  b.quad(v(x0, y0, z1), v(x0, y1, z1), v(x1, y1, z1), v(x1, y0, z1), [0, 0, 1]);
  b.quad(v(x0, y0, z0), v(x1, y0, z0), v(x1, y1, z0), v(x0, y1, z0), [0, 0, -1]);
  b.quad(v(x1, y0, z0), v(x1, y0, z1), v(x1, y1, z1), v(x1, y1, z0), [1, 0, 0]);
  b.quad(v(x0, y0, z0), v(x0, y1, z0), v(x0, y1, z1), v(x0, y0, z1), [-1, 0, 0]);
}

const SPIKE_ROWS = 4, SPIKE_SPACING = 0.36;
export const SPIKE_HEIGHT = 0.75;
const grid = (fn) => { for (let x = 0; x < SPIKE_ROWS; x++) for (let z = 0; z < SPIKE_ROWS; z++) fn((x - (SPIKE_ROWS - 1) / 2) * SPIKE_SPACING, (z - (SPIKE_ROWS - 1) / 2) * SPIKE_SPACING); };

export const BLADE_RADIUS = 0.65;

/** Every model, local to the trap's floor point (y up). Directional ones face +z: their matrix turns them. */
export function trapModels() {
  const half = PLATE_SIZE / 2;
  const plate = flatMesh(PLATE_SIZE); box(plate, [-half, 0.002, -half], [half, 0.03, half]);

  const holes = flatMesh(1);
  grid((cx, cz) => { const r = 0.08; holes.quad([cx - r, 0.006, cz - r], [cx + r, 0.006, cz - r], [cx + r, 0.006, cz + r], [cx - r, 0.006, cz + r], [0, 1, 0]); });

  const spikes = flatMesh(0.3);
  grid((cx, cz) => {
    const h = 0.07, tip = [cx, SPIKE_HEIGHT, cz];
    const base = [[cx - h, 0, cz - h], [cx - h, 0, cz + h], [cx + h, 0, cz + h], [cx + h, 0, cz - h]];
    for (let s = 0; s < 4; s++) {
      const a = base[s], c = base[(s + 1) % 4];
      spikes.tri(a, tip, c, [(a[0] + c[0]) / 2 - cx, 0.2, (a[2] + c[2]) / 2 - cz]);
    }
  });

  const slot = flatMesh(1); box(slot, [-0.15, -0.04, 0], [0.15, 0.04, 0.03]);
  const dartSlot = flatMesh(1); box(dartSlot, [-0.03, -0.03, 0], [0.03, 0.03, 0.03]);
  const arrow = flatMesh(0.5); box(arrow, [-0.012, -0.012, -0.7], [0.012, 0.012, 0]);
  const arrowHead = flatMesh(0.2); arrowHead.tri([-0.03, 0, -0.08], [0.03, 0, -0.08], [0, 0, 0.04], [0, 1, 0]); arrowHead.tri([-0.03, 0, -0.08], [0, 0, 0.04], [0.03, 0, -0.08], [0, -1, 0]);

  // The blade: a half-disc, flat side up at y = 0, swinging in the local xy plane (x along the swing).
  const blade = flatMesh(0.5);
  const seg = 12, t = 0.02;
  for (let k = 0; k < seg; k++) {
    const a0 = Math.PI + (k / seg) * Math.PI, a1 = Math.PI + ((k + 1) / seg) * Math.PI;
    const p0 = [Math.cos(a0) * BLADE_RADIUS, Math.sin(a0) * BLADE_RADIUS], p1 = [Math.cos(a1) * BLADE_RADIUS, Math.sin(a1) * BLADE_RADIUS];
    blade.tri([0, 0, t], [p0[0], p0[1], t], [p1[0], p1[1], t], [0, 0, 1]);
    blade.tri([0, 0, -t], [p1[0], p1[1], -t], [p0[0], p0[1], -t], [0, 0, -1]);
    blade.quad([p0[0], p0[1], -t], [p1[0], p1[1], -t], [p1[0], p1[1], t], [p0[0], p0[1], t], [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 0]);
  }
  const bladeArm = flatMesh(0.5); box(bladeArm, [-0.035, -1, -0.035], [0.035, 0, 0.035]);
  const mount = flatMesh(0.5); box(mount, [-0.15, -0.1, -0.15], [0.15, 0, 0.15]);

  // Bear trap: a pan, and one jaw (bar and six teeth) laid flat outward along +z; the other is the same turned round.
  const pan = flatMesh(0.3); box(pan, [-0.08, 0, -0.08], [0.08, 0.024, 0.08]);
  const jaw = flatMesh(0.3);
  box(jaw, [-0.31, -0.012, 0.2 - 0.017], [0.31, 0.012, 0.2 + 0.017]);
  for (let i = 0; i < 6; i++) { const x = -0.25 + i * 0.1; box(jaw, [x - 0.012, 0, 0.2 - 0.012], [x + 0.012, 0.07, 0.2 + 0.012]); }
  box(jaw, [-0.01, -0.008, 0], [0.01, 0.008, 0.2]);

  // Gas vent: a dark pit under six slats in a frame, a metre across.
  const pit = flatMesh(1); pit.quad([-0.45, 0.004, -0.45], [0.45, 0.004, -0.45], [0.45, 0.004, 0.45], [-0.45, 0.004, 0.45], [0, 1, 0]);
  const vent = flatMesh(0.5);
  box(vent, [-0.54, 0, 0.46], [0.54, 0.04, 0.54]); box(vent, [-0.54, 0, -0.54], [0.54, 0.04, -0.46]);
  box(vent, [0.46, 0, -0.46], [0.54, 0.04, 0.46]); box(vent, [-0.54, 0, -0.46], [-0.46, 0.04, 0.46]);
  for (let i = 0; i < 6; i++) { const x = -0.5 + (i + 1) / 7; box(vent, [x - 0.025, 0, -0.48], [x + 0.025, 0.03, 0.48]); }

  const glyph = flatMesh(PLATE_SIZE, (v) => [v[0] / PLATE_SIZE + 0.5, v[2] / PLATE_SIZE + 0.5]);
  glyph.quad([-half, 0.008, -half], [half, 0.008, -half], [half, 0.008, half], [-half, 0.008, half], [0, 1, 0]);

  const nozzle = flatMesh(0.3); box(nozzle, [-0.06, -0.06, 0], [0.06, 0.06, 0.1]);
  const soot = flatMesh(1); soot.quad([-0.3, -0.25, 0.008], [0.3, -0.25, 0.008], [0.3, 0.25, 0.008], [-0.3, 0.25, 0.008], [0, 0, 1]);

  return {
    plate: model(plate, TRAP_ART.plate), holes: model(holes, TRAP_ART.black), spikes: model(spikes, TRAP_ART.steel),
    slot: model(slot, TRAP_ART.black), dartSlot: model(dartSlot, TRAP_ART.black), arrow: model(arrow, TRAP_ART.wood), arrowHead: model(arrowHead, TRAP_ART.iron),
    blade: model(blade, TRAP_ART.steel), bladeArm: model(bladeArm, TRAP_ART.iron), mount: model(mount, TRAP_ART.iron),
    pan: model(pan, TRAP_ART.iron), jaw: model(jaw, TRAP_ART.iron),
    pit: model(pit, TRAP_ART.black), vent: model(vent, TRAP_ART.iron),
    nozzle: model(nozzle, TRAP_ART.iron), soot: model(soot, TRAP_ART.soot),
    glyphs: GLYPH_SPELLS.map((_, s) => [0, 1, 2].map((st) => model(glyph, glyphRecord(s, st)))),
    rocks: [1, 2, 3, 4].map((seed) => rockModel(seed)),
  };
}

function rockModel(seed) {
  const rnd = seededRandom(seed * 31 + 5);
  const b = flatMesh(0.5);
  const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z]) => {
    const k = 0.42 + rnd() * 0.15;
    return [x * k * (0.8 + rnd() * 0.4), y * k * (0.6 + rnd() * 0.3), z * k * (0.8 + rnd() * 0.4)];
  });
  for (const sx of [0, 1]) for (const sy of [2, 3]) for (const sz of [4, 5]) {
    const a = v[sx], c = v[sy], d = v[sz];
    b.tri(a, c, d, [a[0] + c[0] + d[0], a[1] + c[1] + d[1], a[2] + c[2] + d[2]]);
  }
  return model(b, TRAP_ART.stone);
}

/** A column-major matrix: scale, then a turn of `yaw` about y, then `roll` about the local z (after yaw), then move. */
export function trapMatrix(out, pos, yaw = 0, { roll = 0, pitch = 0, scale = 1, sy = scale } = {}) {
  const cy = Math.cos(yaw), syw = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // R = Ry(yaw) * Rz(roll) * Rx(pitch)
  const rz = [[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]];
  const rx = [[1, 0, 0], [0, cp, -sp], [0, sp, cp]];
  const ry = [[cy, 0, syw], [0, 1, 0], [-syw, 0, cy]];
  const mul = (a, b) => a.map((row, i) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
  const r = mul(mul(ry, rz), rx);
  const s = [scale, sy, scale];
  for (let c = 0; c < 3; c++) for (let rr = 0; rr < 3; rr++) out[c * 4 + rr] = r[rr][c] * s[c];
  out[3] = 0; out[7] = 0; out[11] = 0;
  out[12] = pos[0]; out[13] = pos[1]; out[14] = pos[2]; out[15] = 1;
  return out;
}
