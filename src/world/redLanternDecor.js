// @ts-check
// The Red Lantern pieces, from the scene the owner shared: a jade iron lantern glowing through red glass (a floor one
// and a table one), melted pillar candles, a candle shelf, a bed heaped with white linen and a pink potion flask.
// Built by code like the home pieces (homeDecorMore.js) and painted on the same archive (homeDecorMoreArt.js); the
// bed is slept in (decorUse.js). Metres, y up, standing on the floor at their origin, front towards -z.
import { MeshBench, prism, add, scl } from './galleonMesh.js';
import { UP, meshOf, block, cushion, turned, bead, disc, flameQuads, sphere, hoop, ellipse } from './decorMeshKit.js';
import { MORE_DECOR_ARCHIVE as A, MORE_TEX as T } from './homeDecorMoreArt.js';
import { registerMoreDecor } from './homeDecorMore.js';
import { registerCustomModel } from './customModels.js';
import { decorKey } from '../homes/decorCatalogue.js';
import { decorNaming } from '../homes/decorNames.js';
import { t } from '../ui/textManager.js';

/** The Red Lantern pieces, in catalogue order. `name` is the English name; the list shows it through t(). */
export const RED_LANTERN_PIECES = Object.freeze([
  ['redlantern', 'Red lantern'], ['lanternsmall', 'Small red lantern'], ['pillarcandles', 'Melted pillar candles'],
  ['candleshelf', 'Candle shelf'], ['linenbed', 'Bed of white linen'], ['potion', 'Pink potion flask'],
].map(([id, name], i) => Object.freeze({ id, model: 991887 + i, nameKey: `home.decor.${id}`, name })));
// Literal t() calls, so tools/l10nExtract.mjs finds each name.
const NAMES = Object.freeze({
  redlantern: () => t('home.decor.redlantern', 'Red lantern'), lanternsmall: () => t('home.decor.lanternsmall', 'Small red lantern'),
  pillarcandles: () => t('home.decor.pillarcandles', 'Melted pillar candles'), candleshelf: () => t('home.decor.candleshelf', 'Candle shelf'),
  linenbed: () => t('home.decor.linenbed', 'Bed of white linen'), potion: () => t('home.decor.potion', 'Pink potion flask'),
});
const modelOf = (id) => /** @type {number} */ (RED_LANTERN_PIECES.find((p) => p.id === id)?.model);
/** The pieces slept in when used, as a room's beds are (decorUse.js decorBed). */
export const RED_LANTERN_BED_MODELS = Object.freeze(new Set([modelOf('linenbed')]));
const light = (color, range, intensity) => Object.freeze({ color: Object.freeze(color), range, intensity });
const LIGHTS = Object.freeze({
  redlantern: light([1, 0.28, 0.2], 7, 1.4), lanternsmall: light([1, 0.3, 0.22], 4.5, 0.9),
  pillarcandles: light([1, 0.75, 0.45], 5, 0.9), candleshelf: light([1, 0.78, 0.48], 5, 0.8),
});

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
// Each side of a square: its outward normal and the right hand of someone facing it.
const SIDES = [[[0, 0, -1], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0]], [[-1, 0, 0], [0, 0, 1]]];

/** A pillar of tallow from `p`, `h` tall, its drips painted down from the top (tileV = h), lit. */
function pillar(b, p, h, r) {
  prism(b, T.tallow, p, add(p, [0, h, 0]), r, r * 0.96, 12, { smooth: true, tileV: h });
  flameQuads(b, T.flame, add(p, [0, h, 0]), 0.022, 0.075);
}

// --- The red lantern: jade iron on four ball feet, red glass on every side with the fire behind it, a centre
// mullion and a filigree band on each pane, brass trim, a ribbed dome roof, a finial and a carrying ring. `s` scales it.
function lantern(b, s) {
  const W = 0.15 * s, y0 = 0.1 * s, y1 = 0.62 * s, band = y0 + (y1 - y0) * 0.74;
  for (const [sx, sz] of CORNERS) sphere(b, T.jade, [sx * (W + 0.01 * s), 0.025 * s, sz * (W + 0.01 * s)], 0.025 * s, { rings: 4, sides: 8 });
  cushion(b, T.jade, [-W - 0.035 * s, 0.03 * s, -W - 0.035 * s], [W + 0.035 * s, y0, W + 0.035 * s], 0.015 * s);
  for (const [n, r] of SIDES) {
    const P = (a, y, out = 0) => add(add(scl(n, W + out), scl(r, a * W)), [0, y, 0]);
    b.poly(T.redGlass, [P(-1, y0), P(1, y0), P(1, y1), P(-1, y1)], [[0, 0], [1, 0], [1, 1], [0, 1]], n);
    const o = 0.006 * s;
    prism(b, T.jade, P(0, y0, o), P(0, y1, o), 0.008 * s, 0.008 * s, 4);
    prism(b, T.jade, P(-1, band, o), P(1, band, o), 0.007 * s, 0.007 * s, 4);
    for (const a of [-0.5, 0.5]) hoop(b, T.brass, ellipse(P(a, band + 0.05 * s, o + 0.002 * s), r, UP, 0.03 * s, 0.035 * s, 8), 0.004 * s, 4);
    bead(b, T.brass, P(0, band, o + 0.004 * s), n, 0.012 * s, 0.01 * s, 6);
  }
  for (const [sx, sz] of CORNERS) prism(b, T.jade, [sx * W, y0, sz * W], [sx * W, y1, sz * W], 0.018 * s, 0.018 * s, 8, { smooth: true });
  cushion(b, T.jade, [-W - 0.035 * s, y1, -W - 0.035 * s], [W + 0.035 * s, y1 + 0.05 * s, W + 0.035 * s], 0.012 * s);
  block(b, T.brass, [-W - 0.04 * s, y1 + 0.008 * s, -W - 0.04 * s], [W + 0.04 * s, y1 + 0.02 * s, W + 0.04 * s], { tile: [0.1, 0.1] });
  const top = y1 + 0.05 * s;
  turned(b, T.jade, [[0, top, 0], [0, top + 0.03 * s, 0], [0, top + 0.12 * s, 0], [0, top + 0.21 * s, 0], [0, top + 0.27 * s, 0]], [W * 1.32, W * 1.28, W * 1.02, W * 0.55, 0.03 * s], 8);
  bead(b, T.jade, [0, top + 0.31 * s, 0], UP, 0.03 * s, 0.05 * s);
  hoop(b, T.jade, ellipse([0, top + 0.41 * s, 0], [1, 0, 0], UP, 0.05 * s, 0.05 * s, 10), 0.011 * s, 5);
}
function redlanternModel() { const b = new MeshBench(A); lantern(b, 0.9); return meshOf(b, 'Red lantern'); }
function lanternsmallModel() { const b = new MeshBench(A); lantern(b, 0.4); return meshOf(b, 'Small red lantern'); }

// --- The pillar candles: five of them on an oak tray, burnt down to different heights, standing in their own wax. ---
function pillarcandlesModel() {
  const b = new MeshBench(A);
  cushion(b, T.oak, [-0.2, 0, -0.13], [0.2, 0.025, 0.13], 0.008);
  disc(b, T.tallow, [0, 0.027, 0], 1, 20, { scale: [0.17, 0.11] });
  for (const [x, z, h, r] of [[-0.1, 0.04, 0.32, 0.045], [0.03, 0.05, 0.24, 0.05], [0.12, -0.03, 0.16, 0.04], [-0.04, -0.06, 0.12, 0.038], [0.14, 0.07, 0.28, 0.035]]) pillar(b, [x, 0.025, z], h, r);
  return meshOf(b, 'Melted pillar candles');
}

// --- The candle shelf: an oak shelf on jade iron brackets, three brass candlesticks lit and a little clay jar. ----
function candleshelfModel() {
  const b = new MeshBench(A), W = 0.45, y = 0.18;
  cushion(b, T.oak, [-W, y - 0.04, -0.12], [W, y, 0.1], 0.01);
  for (const x of [-0.32, 0.32]) {
    block(b, T.jade, [x - 0.015, 0, 0.07], [x + 0.015, y - 0.04, 0.1]);
    prism(b, T.jade, [x, 0.02, 0.085], [x, y - 0.04, -0.07], 0.01, 0.01, 5);
    sphere(b, T.brass, [x, 0.02, 0.085], 0.018, { rings: 4, sides: 6 });
  }
  for (const [x, h] of [[-0.28, 0.2], [0, 0.13], [0.24, 0.16]]) {
    turned(b, T.brass, [[x, y, -0.01], [x, y + 0.015, -0.01], [x, y + 0.06, -0.01], [x, y + 0.08, -0.01]], [0.05, 0.03, 0.014, 0.032], 10);
    pillar(b, [x, y + 0.08, -0.01], h, 0.022);
  }
  turned(b, T.clay, [[0.38, y, 0], [0.38, y + 0.01, 0], [0.38, y + 0.07, 0], [0.38, y + 0.1, 0]], [0.03, 0.04, 0.035, 0.025], 8);
  return meshOf(b, 'Candle shelf');
}

// --- The linen bed: a dark oak bed heaped with white sheets and pillows, a red silk runner across its foot. -------
function linenbedModel() {
  const b = new MeshBench(A), W = 0.8, L = 1.05;
  for (const [sx, sz] of CORNERS) block(b, T.oak, [sx * W - 0.05, 0, sz * L - 0.05], [sx * W + 0.05, 0.08, sz * L + 0.05]);
  block(b, T.oak, [-W, 0.08, -L], [W, 0.3, L]);
  block(b, T.oak, [-W - 0.03, 0.08, L - 0.06], [W + 0.03, 1.05, L], { tile: [0.6, 0.6] });
  cushion(b, T.oak, [-W - 0.05, 1.05, L - 0.08], [W + 0.05, 1.1, L + 0.02], 0.015);
  for (const s of [-1, 1]) bead(b, T.jade, [s * (W + 0.02), 1.14, L - 0.03], UP, 0.035, 0.04);
  cushion(b, T.sheet, [-W + 0.01, 0.3, -L + 0.01], [W - 0.01, 0.5, L - 0.07], 0.06);
  block(b, T.sheet, [-W - 0.03, 0.12, -L - 0.03], [W + 0.03, 0.47, L - 0.1], { skip: [[0, 1, 0], [0, -1, 0], [0, 0, 1]], tile: [0.8, 0.8] });
  for (const [x, z, sx, sy, sz] of [[-0.3, -0.3, 0.35, 0.09, 0.4], [0.25, -0.05, 0.4, 0.1, 0.45], [0, -0.72, 0.6, 0.07, 0.28], [-0.35, 0.3, 0.3, 0.08, 0.3]]) {
    sphere(b, T.sheet, [x, 0.49, z], 1, { rings: 6, sides: 12, scale: [sx, sy, sz] });
  }
  for (const s of [-1, 1]) cushion(b, T.sheet, [s > 0 ? 0.04 : -W + 0.08, 0.5, L - 0.45], [s > 0 ? W - 0.08 : -0.04, 0.66, L - 0.12], 0.06);
  cushion(b, T.sheet, [-0.28, 0.56, L - 0.32], [0.28, 0.72, L - 0.1], 0.06);
  block(b, T.crimson, [-W - 0.035, 0.2, -0.78], [W + 0.035, 0.53, -0.48], { skip: [[0, -1, 0]] });
  return meshOf(b, 'Bed of white linen');
}

// --- The potion flask: a round flask of pink potion on a brass ring stand, a long glass neck and a cork. ----------
function potionModel() {
  const b = new MeshBench(A);
  for (let k = 0; k < 3; k++) prism(b, T.brass, at((k * 2 * Math.PI) / 3, 0.075, 0), at((k * 2 * Math.PI) / 3, 0.07, 0.07), 0.006, 0.006, 4);
  hoop(b, T.brass, ellipse([0, 0.07, 0], [1, 0, 0], [0, 0, 1], 0.07, 0.07, 12), 0.006, 4);
  sphere(b, T.potion, [0, 0.1, 0], 0.075, { rings: 7, sides: 12 });
  prism(b, T.mirror, [0, 0.165, 0], [0, 0.29, 0], 0.024, 0.018, 10, { smooth: true, caps: [false, false] });
  hoop(b, T.mirror, ellipse([0, 0.29, 0], [1, 0, 0], [0, 0, 1], 0.021, 0.021, 10), 0.005, 4);
  prism(b, T.oak, [0, 0.28, 0], [0, 0.33, 0], 0.017, 0.02, 8, { smooth: true });
  sphere(b, T.potion, [0.07, 0.009, -0.06], 0.03, { rings: 4, sides: 8, scale: [1, 0.3, 1] });
  return meshOf(b, 'Pink potion flask');
}

const BUILDERS = Object.freeze({
  redlantern: redlanternModel, lanternsmall: lanternsmallModel, pillarcandles: pillarcandlesModel, candleshelf: candleshelfModel,
  linenbed: linenbedModel, potion: potionModel,
});

/** A Red Lantern piece's model, built fresh, or null for any other id. */
export function redLanternModel(id) {
  const p = RED_LANTERN_PIECES.find((x) => x.model === Number(id));
  return p ? BUILDERS[p.id]() : null;
}

/** Their catalogue entries, after the second home batch: offered wherever furniture is, at the size price. */
export function redLanternEntries() {
  return Object.freeze(RED_LANTERN_PIECES.map(({ id, model }) => {
    const key = decorKey({ model }), kind = id === 'linenbed' ? 'bed' : 'furniture';
    const { group, also } = decorNaming(key, kind), l = LIGHTS[id] ?? null;
    return Object.freeze({
      key, model, flat: null, kind, name: NAMES[id](), count: 0, storage: false,
      light: l ? Object.freeze({ ...l, color: [...l.color] }) : null, from: 'room', outside: false, nude: false, group, also,
    });
  }));
}

let registered = false;
/** Registers the six models once, and the second batch whose archive holds their pictures; later calls return 0. */
export function registerRedLantern() {
  if (registered) return 0;
  registered = true;
  for (const { model } of RED_LANTERN_PIECES) registerCustomModel(model, () => redLanternModel(model), () => true, { climateFree: true });
  registerMoreDecor();
  return RED_LANTERN_PIECES.length;
}
