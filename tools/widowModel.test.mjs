// BUNNYFALL (2026-12-03, cavern boss): Vaskarra's body (src/world/mine/widowModel.js) - a spider body of meshKit pieces,
// eight legs posed in code, her ore parts where her law names them - and her top half, a paperdoll
// (src/world/mine/widowDoll.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WIDOW_RECORDS, WIDOW_BODY, WIDOW_LEG, widowBodyModel, widowLegModel, widowPartModel, widowLegPose, widowPartAt, widowSegMatrix, widowPictures,
} from '../src/world/mine/widowModel.js';
import { WIDOW, WIDOW_PARTS } from '../src/net/mine/mineWidowLaw.js';
import { WIDOW_LOOK, widowDollTexture } from '../src/world/mine/widowDoll.js';
import { meshKitBounds } from '../src/world/eliteGates/meshKit.js';
import { MINE_ART_ARCHIVE } from '../src/world/mine/mineArt.js';

const PHASES = ['sleep', 'wake', 'roam', 'windup', 'charge', 'stuck', 'free', 'spit', 'dead'];
const TS = [0, 0.13, 0.25, 0.5, 0.77, 1];
const d3 = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const finite = (/** @type {any} */ m) => [...m.positions, ...m.normals].every(Number.isFinite);

test('her records follow the rope\'s, and every model packs on the mine\'s art with finite numbers', () => {
  assert.deepEqual(WIDOW_RECORDS, { body: 330, legs: 331, parts: [332, 333, 334, 335, 336], mark: 337 });
  for (const m of [widowBodyModel(), widowLegModel(), ...WIDOW_PARTS.map((p) => widowPartModel(p.id))]) {
    assert.ok(m.positions.length > 0 && m.positions.length % 9 === 0);
    assert.ok(finite(m));
    assert.ok(m.subMeshes.every((s) => s.textureArchive === MINE_ART_ARCHIVE));
  }
  assert.deepEqual(widowBodyModel().subMeshes.map((s) => s.textureRecord), [WIDOW_RECORDS.body, WIDOW_RECORDS.mark]);
  assert.deepEqual(widowLegModel().subMeshes.map((s) => s.textureRecord), [WIDOW_RECORDS.legs]);
  WIDOW_PARTS.forEach((p) => assert.deepEqual(widowPartModel(p.id).subMeshes.map((s) => s.textureRecord), [WIDOW_RECORDS.parts[p.id]]));
  // a picture for every record she draws with
  const pics = widowPictures();
  for (const rec of [WIDOW_RECORDS.body, WIDOW_RECORDS.legs, WIDOW_RECORDS.mark, ...WIDOW_RECORDS.parts]) assert.ok(pics[rec]?.colors?.length === pics[rec].width * pics[rec].height * 4, `${rec}`);
});

test('she stands about 4.4 m across on her legs, her body inside that', () => {
  const feet = Array.from({ length: 8 }, (_, i) => widowLegPose('roam', 0, i, 0).foot);
  const span = Math.max(...feet.map((f) => f[0])) - Math.min(...feet.map((f) => f[0]));
  assert.ok(Math.abs(span - 2 * WIDOW.bodyR) < 0.45, `span ${span}`);
  const b = meshKitBounds(widowBodyModel().positions).box;
  assert.ok(b[3] - b[0] < span && b[0] > -WIDOW.bodyR && b[3] < WIDOW.bodyR, `${b}`);
  assert.ok(b[1] > 0.3, 'her body clears the floor');
});

test('a segment model drawn from a to b runs from a to b', () => {
  const a = [1, 2, 3], b = [2.5, 0.5, 4], m = widowSegMatrix(a, b);
  const at = (/** @type {number[]} */ p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
  assert.ok(d3(at([0, 0, 0]), a) < 1e-9 && d3(at([0, 1, 0]), b) < 1e-9);
  const bb = meshKitBounds(widowLegModel().positions).box;
  assert.ok(Math.abs(bb[1]) < 0.02 && Math.abs(bb[4] - 1) < 0.02, 'the leg runs y 0..1');
});

test('her feet keep to the floor while she roams and inside her body in every phase; knees join thigh and shin', () => {
  for (const ph of PHASES) for (const t of TS) for (let i = 0; i < 8; i++) {
    const { hip, knee, foot } = widowLegPose(ph, t, i, 9);
    for (const v of [hip, knee, foot]) assert.ok(v.every(Number.isFinite));
    if (ph === 'stuck') assert.deepEqual({ hip, knee, foot }, widowLegPose(ph, 0, i, 9));
    if (ph === 'roam' || ph === 'charge') assert.ok(Math.abs(foot[1]) < 0.05, `${ph} ${t} leg ${i}: foot y ${foot[1]}`);
    assert.ok(Math.hypot(foot[0], foot[2]) <= WIDOW.bodyR + 0.01, `${ph} ${t} leg ${i}: foot out ${Math.hypot(foot[0], foot[2])}`);
    assert.ok(Math.abs(d3(hip, knee) - WIDOW_LEG.thigh) < 1e-6, `${ph} thigh`);
    assert.ok(Math.abs(d3(knee, foot) - WIDOW_LEG.shin) < 1e-6, `${ph} ${t} leg ${i}: shin ${d3(knee, foot)}`);
    assert.ok(knee[1] >= Math.min(hip[1], foot[1]) - 1e-6, 'her knees bend up');
  }
  // left legs on her left (+x), right on her right; she walks: a foot moves through the roam
  for (let i = 0; i < 4; i++) assert.ok(widowLegPose('roam', 0, i, 0).foot[0] > 0 && widowLegPose('roam', 0, i + 4, 0).foot[0] < 0);
  assert.ok(d3(widowLegPose('roam', 0, 0, 9).foot, widowLegPose('roam', 0.25, 0, 9).foot) > 0.05);
  // dead, her legs curl over her: drawn on her back, her feet point at the roof
  for (let i = 0; i < 8; i++) { const L = widowLegPose('dead', 0.5, i, 0); assert.ok(L.foot[1] < L.hip[1] - 0.5, `dead leg ${i}`); }
  // she rears in her wind-up: her front feet leave the floor
  assert.ok(widowLegPose('windup', 0.8, 0, 0).foot[1] > 0.5);
});

test('her parts sit where her law names them: leg plates on her front knees, crystals on her abdomen, the core under it', () => {
  for (const t of TS) {
    assert.deepEqual(widowPartAt(0, 'roam', t), widowLegPose('roam', t, 0, 9).knee);
    assert.deepEqual(widowPartAt(1, 'roam', t), widowLegPose('roam', t, 4, 9).knee);
    for (const id of [0, 1]) assert.deepEqual(widowPartAt(id, 'stuck', t), widowPartAt(id, 'stuck', 0));
  }
  const ab = WIDOW_BODY.abdomen;
  for (const id of [2, 3]) {
    const p = widowPartAt(id, 'stuck', 0.5);
    assert.ok(p[1] > ab.c[1] && Math.abs(d3(p, ab.c) - ab.r) < 0.4, `crystal ${id} at ${p}`);
  }
  assert.notDeepEqual(widowPartAt(2, 'stuck', 0), widowPartAt(3, 'stuck', 0));
  const core = widowPartAt(4, 'stuck', 0.5);
  assert.ok(core[1] < ab.c[1] && Math.hypot(core[0] - ab.c[0], core[2] - ab.c[2]) < ab.r, `core at ${core}`);
});

test('her top is a dark-elven woman in robes, cropped at the waist from her paperdoll', async () => {
  assert.deepEqual({ race: WIDOW_LOOK.race, gender: WIDOW_LOOK.gender }, { race: 'DarkElf', gender: 'female' });
  assert.ok(WIDOW_LOOK.items.some((it) => it.group === 'WomensClothing' && it.equipSlot === 17));
  // a doll 4 wide, 10 tall, opaque from row 1 to 8: her top is rows 1..4 (the upper half of what is drawn)
  const w = 4, h = 10, rgba = new Uint8Array(w * h * 4);
  for (let y = 1; y <= 8; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; rgba[i] = y; rgba[i + 3] = 255; }
  const up = /** @type {any[]} */ ([]);
  const renderer = { uploadTexture: (/** @type {any} */ a, /** @type {any} */ r, /** @type {any} */ p) => up.push({ a, r, p }) };
  const out = await widowDollTexture({}, renderer, async (/** @type {any} */ _d, /** @type {any} */ ent) => { assert.equal(ent.race, 'DarkElf'); return { width: w, height: h, rgba }; });
  assert.ok(out && up.length === 1);
  assert.equal(up[0].p.height, 4);
  assert.equal(up[0].p.width, 4);
  const px = new Uint8Array(up[0].p.colors.buffer);
  assert.deepEqual([px[0], px[(3 * w) * 4]], [4, 1], 'bottom-up: the waist row first, the head row last');
  assert.ok(out.h > 0.8 && out.h < 1.6 && Math.abs(out.w / out.h - 1) < 1e-9);
  assert.equal(await widowDollTexture({}, renderer, async () => null), null);
});

// BUNNYFALL (2026-12-04, her shape): a spider's waist, a seat for her torso, ore-crusted knees, a widow's hourglass,
// and dark robes.
const tris = (/** @type {any} */ m) => m.positions.length / 9;
const verts = (/** @type {any} */ m) => Array.from({ length: m.positions.length / 3 }, (_, i) => [m.positions[3 * i], m.positions[3 * i + 1], m.positions[3 * i + 2]]);

test('her body pinches to a narrow waist between the front and the abdomen', () => {
  const { thorax, abdomen } = WIDOW_BODY, z = (thorax.c[2] - thorax.r + abdomen.c[2] + abdomen.r) / 2;
  const at = verts(widowBodyModel()).filter((v) => Math.abs(v[2] - z) < 0.08);
  assert.ok(at.length > 0, `something joins them at z ${z}`);
  assert.ok(Math.max(...at.map((v) => Math.abs(v[0]))) < 0.4, `waist ${Math.max(...at.map((v) => Math.abs(v[0])))} m wide`);
  assert.ok(abdomen.c[2] + abdomen.r < thorax.c[2] - thorax.r + 0.35, 'the abdomen sits behind the front');
});

test('a seat rises under her torso, so her top grows out of the body', () => {
  const w = WIDOW_BODY.waist;
  const seat = verts(widowBodyModel()).filter((v) => Math.hypot(v[0] - w[0], v[2] - w[2]) < 0.3);
  assert.ok(Math.max(...seat.map((v) => v[1])) >= w[1] - 0.08, 'the body reaches her waist');
});

test('her leg plates are crusts of ore nuggets, not boxes, and stay on her knee', () => {
  for (const id of [0, 1]) {
    const m = widowPartModel(id), b = meshKitBounds(m.positions).box;
    assert.ok(tris(m) >= 40, `plate ${id}: ${tris(m)} triangles`);
    const normals = new Set(Array.from({ length: m.normals.length / 3 }, (_, i) => [0, 1, 2].map((k) => m.normals[3 * i + k].toFixed(1)).join()));
    assert.ok(normals.size > 12, `plate ${id}: faceted every way (${normals.size} normals)`);
    assert.ok(Math.max(...b.map(Math.abs)) <= 0.42, `plate ${id} within its knee: ${b}`);
  }
});

test('a red hourglass on her abdomen marks her a widow', () => {
  assert.ok(Number.isInteger(WIDOW_RECORDS.mark));
  const m = widowBodyModel(), mark = m.subMeshes.find((s) => s.textureRecord === WIDOW_RECORDS.mark);
  assert.ok(mark && mark.primitiveCount >= 2, 'the body draws the mark');
  const pic = widowPictures()[WIDOW_RECORDS.mark];
  let red = 0;
  for (let i = 0; i < pic.colors.length; i += 4) if (pic.colors[i] > 150 && pic.colors[i + 1] < 80 && pic.colors[i + 3] > 0) red++;
  assert.ok(red > pic.width * pic.height * 0.25, 'the mark is red');
});

test('her pictures are not a repeating checker: neighbouring texels are smooth', () => {
  const p = widowPictures()[WIDOW_RECORDS.body];
  let jump = 0, n = 0;
  for (let y = 0; y < p.height; y++) for (let x = 1; x < p.width; x++) { const i = (y * p.width + x) * 4; jump += Math.abs(p.colors[i] - p.colors[i - 4]); n++; }
  assert.ok(jump / n < 6, `mean step ${jump / n}`);
});

test('her robes are dyed dark, not the orange they were', async () => {
  const { DYE_COLORS } = await import('../src/characters/dyes.js');
  assert.equal(WIDOW_LOOK.items[0].dye, DYE_COLORS.Grey);
});

test('her iron knees read as dark iron, not pale lumps', () => {
  const p = widowPictures()[WIDOW_RECORDS.parts[0]];
  let sum = 0;
  for (let i = 0; i < p.colors.length; i += 4) sum += (p.colors[i] + p.colors[i + 1] + p.colors[i + 2]) / 3;
  assert.ok(sum / (p.width * p.height) < 120, `mean ${sum / (p.width * p.height)}`);
});

test('her eyes stand proud of her carapace, so they show', () => {
  const m = widowBodyModel(), { thorax } = WIDOW_BODY, R = [0.7, 0.42, thorax.r];
  const eyes = m.subMeshes.find((s) => s.textureRecord === WIDOW_RECORDS.mark);
  const all = verts(m).slice(eyes.startIndex, eyes.startIndex + eyes.primitiveCount * 3).filter((v) => v[2] > thorax.c[2]);
  const out = all.filter((v) => Math.hypot((v[0] - thorax.c[0]) / R[0], (v[1] - thorax.c[1]) / R[1], (v[2] - thorax.c[2]) / R[2]) > 1.02);
  assert.ok(out.length > all.length * 0.25, `${out.length} of ${all.length} mark vertices outside the carapace`);
});
