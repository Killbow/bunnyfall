// @ts-check
// Measures the open city gate (CITY_GATE_OPEN_MODEL_ID) from the game's own ARCH3D.BSA, in metres, for the Royal
// Caravan's gate rule (src/travel/royalRoad.js CITY_GATE_CLEAR). The passage runs along the model's z. A height is
// clear at x when a line along z at (x, height) meets no triangle; the passage is the widest clear run of x just above
// the ground. Its clear width is the narrowest run, at the passage's middle, from the ground to its clear height (the
// open leaves and their bars stand in it); its clear height is the lowest underside over the passage's middle.
// Run: ARENA2_PATH=/home/claude/dfdata/arena2 node tools/royalGateProbe.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Arch3dFile } from '../src/formats/arch3dFile.js';
import { dfMeshToModel } from '../src/world/meshReader.js';
import { CITY_GATE_OPEN_MODEL_ID } from '../src/world/rmbLayout.js';
import { offTrack, rigFitsGate, CITY_GATE_CLEAR } from '../src/travel/royalRoad.js';
import { MEASURED } from '../src/world/wagonModels.js';
import { WAGON_KINDS } from '../src/travel/wagonKinds.js';

const ABOVE = 1e-3;

/** @param {string} arena2 */
export function gateModel(arena2) {
  const arch = new Arch3dFile();
  arch.load(new Uint8Array(readFileSync(`${arena2}/ARCH3D.BSA`)));
  return dfMeshToModel(arch.getMesh(arch.getRecordIndex(CITY_GATE_OPEN_MODEL_ID)), () => ({ width: 64, height: 64 }));
}

/** The x runs the triangles cover on the line y = h (their projection on the model's xy plane). */
function blockedAt(P, I, h) {
  const out = [];
  for (let t = 0; t < I.length; t += 3) {
    const xs = [];
    for (let k = 0; k < 3; k++) {
      const a = I[t + k] * 3, b = I[t + ((k + 1) % 3)] * 3;
      const ya = P[a + 1], yb = P[b + 1];
      if ((ya - h) * (yb - h) > 0 || ya === yb) continue;
      xs.push(P[a] + ((h - ya) / (yb - ya)) * (P[b] - P[a]));
    }
    if (xs.length) out.push([Math.min(...xs), Math.max(...xs)]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
/** The clear run of x at height h around x = c, or null when c is covered. */
function clearRun(P, I, h, c) {
  let lo = -Infinity, hi = Infinity;
  for (const [a, b] of blockedAt(P, I, h)) {
    if (a <= c && c <= b) return null;
    if (b < c) lo = Math.max(lo, b); else hi = Math.min(hi, a);
  }
  return [lo, hi];
}

/** @param {any} model */
export function measureModel(model) {
  const P = model.positions, I = model.indices;
  let x0 = Infinity, x1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); }
  // The passage: the widest clear run inside the model just above the ground.
  let best = null, at = x0;
  for (const [a, b] of [...blockedAt(P, I, ABOVE), [x1, x1]]) {
    if (a > at && (!best || a - at > best[1] - best[0])) best = [at, a];
    at = Math.max(at, b);
  }
  if (!best) throw new Error('royalGateProbe: no passage at the ground');
  const mid = (best[0] + best[1]) / 2;
  // The lowest underside over the middle: the first height whose line meets a triangle there.
  let height = Infinity;
  for (let t = 0; t < I.length; t += 3) {
    const v = [0, 1, 2].map((k) => I[t + k] * 3);
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3];
      if ((P[a] - mid) * (P[b] - mid) > 0 || P[a] === P[b]) continue;
      const y = P[a + 1] + ((mid - P[a]) / (P[b] - P[a])) * (P[b + 1] - P[a + 1]);
      if (y > ABOVE) height = Math.min(height, y);
    }
  }
  // Widths change only at a vertex height, so the narrowest is found just above and below each one.
  const ys = new Set([ABOVE, height - ABOVE]);
  for (let i = 1; i < P.length; i += 3) if (P[i] > ABOVE && P[i] < height) { ys.add(P[i] - ABOVE); ys.add(P[i] + ABOVE); }
  let width = Infinity;
  for (const y of ys) {
    if (y <= 0 || y >= height) continue;
    const r = clearRun(P, I, y, mid);
    width = Math.min(width, r ? r[1] - r[0] : 0);
  }
  const widthAt = (/** @type {number} */ h) => { const r = clearRun(P, I, Math.max(ABOVE, h), mid); return r ? r[1] - r[0] : 0; };
  return { width, height, mid, passage: best, widthAt };
}

/** @param {string} arena2 @returns {{ width: number, height: number }} */
export function measureGate(arena2) {
  const m = measureModel(gateModel(arena2));
  const r3 = (/** @type {number} */ v) => Math.round(v * 1000) / 1000;
  return { width: r3(m.width), height: r3(m.height) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arena2 = process.env.ARENA2_PATH;
  if (!arena2) { console.error('royalGateProbe: set ARENA2_PATH'); process.exit(2); }
  const m = measureModel(gateModel(arena2));
  console.log(`city gate model ${CITY_GATE_OPEN_MODEL_ID}: passage x ${m.passage[0].toFixed(3)} .. ${m.passage[1].toFixed(3)}, middle ${m.mid.toFixed(3)}`);
  for (let h = 0; h <= 5 + 1e-9; h += 0.5) console.log(`  clear width at ${h.toFixed(1)} m: ${m.widthAt(h).toFixed(3)} m`);
  console.log(`  narrowest clear width (ground to clear height): ${m.width.toFixed(3)} m`);
  console.log(`  clear height: ${m.height.toFixed(3)} m`);
  const rig = WAGON_KINDS.royal.hitch - MEASURED.royal.rearZ;
  console.log(`offTrack(R, ${rig.toFixed(2)}) (rig = hitch - rearZ):`);
  for (const R of [8, 10, 12, 15, 20]) console.log(`  R ${R} m: ${offTrack(R, rig).toFixed(3)} m`);
  console.log('measureGate:', JSON.stringify(measureGate(arena2)), 'kept:', JSON.stringify(CITY_GATE_CLEAR));
  console.log(`royal: 2 * overX ${2 * MEASURED.royal.overX} m, crownY ${MEASURED.royal.crownY} m; rigFitsGate() = ${rigFitsGate()}`);
}
