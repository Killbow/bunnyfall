// The wild critters lab (critters.html): the game's renderer draws every creature's strip from
// public/art/bunnyfall-critters/, one column per kind and one row per pose (front walk, back walk, idle, eat), and the
// real world addon (world/critters/critterHost.js) on flat open ground behind them, with no world data.
// ?pose=front|back|idle|eat shows one row; ?t=seconds sets the animation clock; ?still holds it.
// tools/crittersLabProbe.mjs takes its screenshots.
import { Renderer } from '../render/renderer.js';
import { perspective, lookAt, mirrorProjectionX } from '../world/mat4.js';
import { CRITTER_ARCHIVE, CRITTER_KINDS, NATIVE_PER_METRE, critterFrame, critterOf } from '../world/critters/critterLaw.js';
import { createCritterArt, critterRecord } from '../world/critters/critterArt.js';
import { createCritters } from '../world/critters/critterHost.js';

const params = new URLSearchParams(location.search);
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('c'));
canvas.width = window.innerWidth; canvas.height = window.innerHeight;
canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
const renderer = new Renderer(canvas);
const art = createCritterArt({ renderer });

const POSES = /** @type {const} */ (['front', 'back', 'idle', 'eat']);
const rows = params.get('pose') ? POSES.filter((p) => p === params.get('pose')) : POSES;
const GAP = 1.7, ROW = 2.4;
const cells = [];
rows.forEach((pose, r) => CRITTER_KINDS.forEach((kind, k) => {
  const c = critterOf({ cell: `${k},${r}`, day: 0, kind, x: 0, z: 0, yaw: 0, seed: 1 });
  c.act = pose === 'front' || pose === 'back' ? 'walk' : pose === 'eat' ? 'eat' : 'idle';
  c.back = pose === 'back';
  cells.push({ c, at: [(k - (CRITTER_KINDS.length - 1) / 2) * GAP, 0, r * ROW], batch: null });
}));

// The real host on flat dry ground around the eye, 40 m behind the parade.
const eye = [0, 7, -8];
const host = createCritters({
  renderer, art, on: () => true, ready: () => true, day: () => Number(params.get('day') ?? 3),
  here: () => ({ x: eye[0] * NATIVE_PER_METRE, z: eye[2] * NATIVE_PER_METRE }),
  sceneOf: (nx, nz) => [nx / NATIVE_PER_METRE, 0, nz / NATIVE_PER_METRE], inTown: () => false, wet: () => false,
  items: () => [], saved: () => {}, hint: () => {},
});

let clock = Number(params.get('t') ?? 0), last = performance.now();
window.__frame = 0;
window.__crittersLab = () => ({ drawn: cells.filter((e) => e.batch).length, cells: cells.length, live: host._live.size });
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!params.has('still')) clock += dt;
  const aspect = canvas.width / canvas.height;
  const proj = mirrorProjectionX(perspective((50 * Math.PI) / 180, aspect, 0.05, 400));
  const at = [0, 0.4, (rows.length - 1) * ROW * 0.5];
  const view = lookAt(eye, at, [0, 1, 0]);
  renderer.setLighting(new Float32Array([0.55, 0.55, 0.52]), 0.9, new Float32Array([1, 0.96, 0.88]));
  renderer.setFog('exp2', 0.0001, 0, 0, [0, 0, 0, 1]);
  renderer.setClearColor([0.33, 0.42, 0.33, 1]);
  renderer.beginFrame(proj, view, new Float32Array([0.3, 0.8, 0.5]));
  const batches = [];
  for (const e of cells) {
    const size = art.size(e.c.kind);
    if (!size) continue;
    e.c.anim = clock;
    const rec = critterRecord(e.c.kind, critterFrame(e.c));
    if (!e.batch) { e.batch = renderer.createBillboardBatch(CRITTER_ARCHIVE, rec, { w: size.w, h: size.h }, [[0, 0, 0]]); e.batch.origin = [...e.at]; }
    e.batch.record = rec;
    batches.push(e.batch);
  }
  host.exteriorPeople(batches, canvas, { mwv: { eye } }, dt);
  renderer.drawBillboards(batches, new Float32Array([-view[0], -view[4], -view[8]]), new Float32Array([0, 1, 0]));
  renderer.resolveFrame();
  const s = window.__crittersLab();
  document.getElementById('note').textContent = `parade ${s.drawn}/${s.cells}  host critters ${s.live}  t ${clock.toFixed(1)}s`;
  window.__frame++;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
