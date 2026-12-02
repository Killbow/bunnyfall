// Royal Caravan phase D: the caparisons. Royal purple and gold cloth painted onto the 3D horse's own texture, as a
// cached dressed look of the horse rig, and only on a royal team's horses in harness.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAPARISON, dressHorseTexelRows, dressedLookKey } from '../src/world/horseCaparison.js';
import { ROYAL_PALETTE } from '../src/world/royalCaravanArt.js';
import { createHorseRig, HORSE3D_LOOKS_KEPT } from '../src/world/horseRig.js';
import { horseTexelMap } from '../src/world/horseModel.js';
import { horseLookCode, HORSE_LOOK_CODE_MAX } from '../src/travel/horseCoats.js';
import { createHorseCartPool } from '../src/travel/horseCartPool.js';
import { HCC_WIRE_KIND } from '../src/travel/horseCartWire.js';
import { WAGON_KINDS, WAGON_KIND_ORDER } from '../src/travel/wagonKinds.js';
import { quatAngleAxis, quatForward } from '../src/world/quat.js';

const courser = () => JSON.parse(readFileSync(new URL('../src/assets/horse/courser.json', import.meta.url), 'utf8'));
const wagonBake = (kind) => JSON.parse(readFileSync(new URL(`../src/assets/wagons/${kind}.json`, import.meta.url), 'utf8'));
const near = (got, want, eps, what) => want.forEach((w, k) => assert.ok(Math.abs(got[k] - w) <= eps, `${what}: [${[...got].slice(0, 3)}] vs [${want}]`));

test('the caparison: purple blanket, gold border, legs and head untouched', () => {
  assert.deepEqual([...CAPARISON.purple], [0x29, 0x1c, 0x40]);
  assert.deepEqual([...CAPARISON.gold], [0xc5, 0xa0, 0x5a]);
  assert.deepEqual(CAPARISON.purple, ROYAL_PALETTE.purple);
  assert.deepEqual(CAPARISON.gold, ROYAL_PALETTE.gold);
  assert.ok(Object.isFrozen(CAPARISON) && Object.isFrozen(CAPARISON.blanket) && Object.isFrozen(CAPARISON.crinet));
  const B = CAPARISON.blanket, s = CAPARISON.stars, edge = CAPARISON.border;
  // One row of hide texels per probe point, each with a known place on the body; the last is not hide.
  const mid = Math.round((B.from + B.to) / 2 / s) * s;
  const probes = [
    { at: [mid, Math.round(B.belly / 2 / s) * s], want: 'purple' }, // between the stars, in the blanket's field
    { at: [mid, s * 2], want: 'purple' },
    { at: [mid, B.belly - edge / 2], want: 'gold' }, // the band along the blanket's hem
    { at: [B.from + edge / 2, B.belly / 2], want: 'gold' }, // its front edge, at the withers
    { at: [B.to - edge / 2, B.belly / 2], want: 'gold' }, // its back edge, at the croup
    { at: [mid, B.belly + 0.05], want: 'same' }, // below the belly line
    { at: [mid, 0.7], want: 'same' }, // a leg
    { at: [CAPARISON.crinet.from - 0.06, 0.08], want: 'same' }, // the head, ahead of the neck
    { at: [mid, s * 2], want: 'same', hide: 0 },
    { at: [mid, s * 2], want: 'same', alpha: 0 },
  ];
  const width = 4, height = probes.length, n = width * height;
  const map = { width, height, hide: new Uint8Array(n), body: new Float32Array(n * 3) };
  const src = new Uint8Array(n * 4);
  probes.forEach((p, y) => {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      map.hide[i] = p.hide ?? 1;
      map.body[i * 3] = p.at[0]; map.body[i * 3 + 1] = p.at[1]; map.body[i * 3 + 2] = (x - 1.5) * 0.05;
      // A brown coat with its folds: each texel a different value.
      const v = 90 + x * 20;
      src.set([v, Math.round(v * 0.66), Math.round(v * 0.4), p.alpha ?? 255], i * 4);
    }
  });
  const out = new Uint8Array(src);
  dressHorseTexelRows(src, out, width, map, 0, height);
  probes.forEach((p, y) => {
    const values = [];
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4, px = out.subarray(o, o + 4);
      if (p.want === 'same') assert.deepEqual([...px], [...src.subarray(o, o + 4)], `probe ${y} unchanged`);
      else { near(px, p.want === 'purple' ? CAPARISON.purple : CAPARISON.gold, 24, `probe ${y} ${p.want}`); assert.equal(px[3], 255); values.push(px[0] + px[1] + px[2]); }
    }
    // The folds still show: a lighter source texel gives a lighter cloth.
    if (values.length) assert.ok(values[width - 1] > values[0], `probe ${y} keeps its shading`);
  });
  // The crinet runs along the neck's top.
  const neck = new Uint8Array(src);
  const c = CAPARISON.crinet, m1 = { width: 1, height: 1, hide: new Uint8Array([1]), body: new Float32Array([(c.from + c.to) / 2, (c.top0 + c.top1) / 2, 0]) };
  dressHorseTexelRows(src.subarray(0, 4), neck.subarray(0, 4), 1, m1, 0, 1);
  assert.notDeepEqual([...neck.subarray(0, 3)], [...src.subarray(0, 3)], 'the crinet is dressed');
  // A few stars sit in the blanket's field.
  let golden = 0;
  const G = 40, grid = { width: G, height: G, hide: new Uint8Array(G * G).fill(1), body: new Float32Array(G * G * 3) };
  const big = new Uint8Array(G * G * 4);
  for (let i = 0; i < G * G; i++) {
    const x = i % G, y = (i - x) / G;
    grid.body[i * 3] = B.from + edge * 2 + ((B.to - B.from - edge * 4) * x) / G;
    grid.body[i * 3 + 1] = edge + ((B.belly - edge * 3) * y) / G;
    big.set([120, 80, 50, 255], i * 4);
  }
  const dressed = new Uint8Array(big);
  dressHorseTexelRows(big, dressed, G, grid, 0, G);
  for (let i = 0; i < G * G; i++) if (dressed[i * 4] > 120) golden++;
  assert.ok(golden > 0 && golden < G * G * 0.3, `stars: ${golden} gold texels of ${G * G}`);
  assert.notEqual(dressedLookKey(0), 0);
  for (const code of [0, 1, 7, 300, HORSE_LOOK_CODE_MAX]) {
    const k = dressedLookKey(code);
    assert.ok(Number.isInteger(k) && (k < 0 || k > HORSE_LOOK_CODE_MAX), `the dressed key of ${code} is no coat code`);
  }
});

function fakeRenderer() {
  let id = 0;
  const live = new Set();
  const r = {
    made: 0, live,
    createSkinnedCharacterMesh: () => ({ vao: {}, count: 1, vbo: {}, floats: 1 }),
    releaseCharacterSkin: () => {},
    createCharacterTexture: () => { const t = { id: ++id }; live.add(t); r.made++; return t; },
    releaseCharacterTexture: (t) => { live.delete(t); },
    createSkinPalette: () => ({ tex: {} }),
    updateSkinPalette: () => {},
  };
  return r;
}

test('dressed is its own look, and the cache stays bounded', async () => {
  const S = 32;
  const img = { width: S, height: S, data: new Uint8Array(S * S * 4) };
  for (let i = 0; i < S * S; i++) img.data.set([120, 80, 50, 255], i * 4);
  const renderer = fakeRenderer();
  const rig = createHorseRig({ renderer, fetchJson: async () => courser(), fetchBytes: async () => new Uint8Array(0), decode: async () => ({ ...img, data: new Uint8Array(img.data) }) });
  await rig.load();
  assert.ok(rig.ready(), rig.failure() ?? 'the rig loaded');
  const textures = () => renderer.made;
  const atStart = textures();
  const code = horseLookCode({ coat: 2, pattern: 0, legs: 0, seed: 7 });
  const four = [0, 1, 2, 3].map((k) => rig.horse(k));
  const step = (hs, dressed) => hs.forEach((h) => rig.step(h, { feet: [0, 0, 0], yaw: 0, look: code, dressed }));
  for (let f = 0; f < 30 && !rig.kept().includes(dressedLookKey(code)); f++) { step(four, true); rig.tick(); }
  assert.ok(rig.kept().includes(dressedLookKey(code)), 'the dressed look was made');
  assert.equal(textures() - atStart, 1, 'one dressed texture for four horses');
  step(four, true);
  const dressedTex = four[0].mesh.ranges[0].tex;
  assert.ok(four.every((h) => h.mesh.ranges[0].tex === dressedTex));
  // The dressed texture differs from the plain one where the cloth lies.
  const plain = [rig.horse(9)];
  for (let f = 0; f < 30 && !rig.kept().includes(code); f++) { step(plain, false); step(four, true); rig.tick(); }
  assert.ok(rig.kept().includes(code), 'the plain look of the same coat was made');
  assert.equal(textures() - atStart, 2);
  step(plain, false);
  assert.notEqual(plain[0].mesh.ranges[0].tex, dressedTex, 'plain and dressed are separate textures');
  // Many dressed looks, one after another: the cache keeps its bound and frees what it drops.
  for (let f = 0; f < 30; f++) {
    for (let k = 0; k < 4; k++) rig.step(four[k], { feet: [0, 0, 0], yaw: 0, look: horseLookCode({ coat: (f + k) % 7, pattern: 0, legs: 0, seed: f * 4 + k }), dressed: true });
    rig.tick();
    assert.ok(rig.kept().length <= HORSE3D_LOOKS_KEPT + 1, `frame ${f}: ${rig.kept().length} looks kept`);
  }
  for (let f = 0; f < 400; f++) {
    for (let k = 0; k < 4; k++) rig.step(four[k], { feet: [0, 0, 0], yaw: 0, look: horseLookCode({ coat: (f + k) % 7, pattern: 0, legs: 0, seed: (f % 40) * 4 + k }), dressed: true });
    rig.tick();
  }
  assert.ok(rig.kept().length <= HORSE3D_LOOKS_KEPT + 1, `${rig.kept().length} looks kept`);
  assert.equal(renderer.live.size, rig.kept().length + 1, 'every dropped look is freed (the hair texture stays)');
});

test('the texel map carries each hide texel\'s place on the body', () => {
  const bake = courser();
  const map = horseTexelMap(bake, 32, 32);
  assert.equal(map.body.length, 32 * 32 * 3);
  let seen = 0;
  for (let i = 0; i < 32 * 32; i++) if (map.hide[i]) {
    seen++;
    const [a, d] = [map.body[i * 3], map.body[i * 3 + 1]];
    assert.ok(a > -0.1 && a < 1.2 && d > -0.1 && d < 1.0, `texel ${i}: ${a}, ${d}`);
  }
  assert.ok(seen > 100);
});

// The pool with a stub 3D rig that records what each horse was stepped with.
async function poolHarness() {
  const steps = [];
  const rig = {
    ready: () => true,
    horse: (seed) => ({ seed }),
    step: (h, o) => { h.dressed = !!o.dressed; h.feet = o.feet; steps.push(h); },
    place: () => {}, release: () => {}, seen: () => true, pose: () => {}, draw: () => true,
  };
  const renderer = { createMesh: (m) => ({ model: m }), destroyMesh() {}, drawMesh() {}, createBillboardBatch: () => ({}), destroyBillboardBatch() {}, updateMeshVertices() {} };
  const anchors = new Map();
  const pool = createHorseCartPool({
    renderer, bakedWagon: async (k) => wagonBake(k), horses3d: () => rig, peerAnchor: (id) => anchors.get(id) ?? null, collider: () => null,
    wagonKind: () => 'cart', horses: () => 1, log: { warn() {}, error() {}, info() {} },
  });
  for (const k of WAGON_KIND_ORDER) pool.partsOf(k);
  for (let i = 0; i < 20 && WAGON_KIND_ORDER.some((k) => !pool.partsOf(k)); i++) await new Promise((r) => setTimeout(r, 0));
  return { pool, steps, anchors };
}
const ROT = quatAngleAxis(30, [0, 1, 0]);
const AT = [12, 0, -40];
const wireOf = (kind, wireKind, extra = {}) => ({ w: [wireKind, AT[0], AT[1], AT[2], ROT[0], ROT[1], ROT[2], ROT[3], 0, 0], wk: WAGON_KIND_ORDER.indexOf(kind), ...extra });
function hitchOf(kind) {
  const f = quatForward(ROT), h = WAGON_KINDS[kind].hitch;
  return [AT[0] + f[0] * h, AT[1] + 0.9, AT[2] + f[2] * h];
}
async function stepped(kind, record, anchor = hitchOf(kind)) {
  const H = await poolHarness();
  H.anchors.set('p1', anchor);
  assert.ok(H.pool.applyOwner('p1', record), 'the record applies');
  H.pool.frame(1 / 60, [0, 2, 0]);
  H.steps.length = 0;
  H.pool.frame(1 / 60, [0, 2, 0]);
  return H.steps;
}

test('only a royal team is dressed', async () => {
  const caravan = await stepped('caravan', wireOf('caravan', HCC_WIRE_KIND.Trailing));
  assert.equal(caravan.length, 2);
  assert.ok(caravan.every((h) => !h.dressed), 'a Caravan team is plain');
  const royal = await stepped('royal', wireOf('royal', HCC_WIRE_KIND.Trailing));
  assert.equal(royal.length, 4);
  assert.ok(royal.every((h) => h.dressed), 'a royal pulled team is dressed');
  const horse = { h: [AT[0] + 30, AT[1], AT[2] + 30, 0, 1, 1] };
  const harnessed = await stepped('royal', wireOf('royal', HCC_WIRE_KIND.Deployed, { wh: 1, ...horse }), null);
  assert.equal(harnessed.length, 4);
  assert.ok(harnessed.every((h) => h.dressed), 'a royal team standing in harness by the parked caravan is dressed');
  const away = await stepped('royal', wireOf('royal', HCC_WIRE_KIND.Deployed, horse), null);
  assert.equal(away.length, 1);
  assert.equal(away[0].dressed, false, 'the horse ridden away from the royal is plain');
});
