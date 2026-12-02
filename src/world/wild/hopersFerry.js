// @ts-check
// BUNNYFALL (2026-12-01, the owner): THE HOLD'S FERRY. A Lungaris ship captain at Hoper's Hold (net/hopersHold.js FERRY_X,
// FERRY_Y) opens the same ship fast-travel map the city captains do (scenes/world.js openImmersiveMap), so players can
// sail back to the mainland. A leaf the Cromwark host carries, as Theja's and Nareli's are.
import { FERRY_X, FERRY_Y, FERRY_NAME, FERRY_TITLE, HOLD_NAME } from '../../net/hopersHold.js';
import { billboardSize } from '../rmbFlats.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';

// The Immersive Travel carriage driver's flat, so the captain reads as one of the fast-travel people.
const ARCHIVE = 184, RECORD = 25;

export function createFerryHost(/** @type {any} */ deps) {
  const key = 'hopers-hold:ferry';
  const px = Math.floor(FERRY_X), py = Math.floor(FERRY_Y);
  /** @type {any} */ let batch = null, target = null, size = null;
  let loading = false, failed = false;
  function load() {
    if (loading || failed || size || !deps.getTexture) return;
    loading = true;
    Promise.resolve(deps.getTexture(ARCHIVE)).then((tex) => {
      if (!tex || RECORD >= tex.recordCount) { failed = true; return; }
      if (!deps.renderer.textures?.has?.(`${ARCHIVE}_${RECORD}#0`)) deps.uploadRecordFrame?.(ARCHIVE, RECORD, 0);
      size = billboardSize(tex, RECORD);
    }, () => { failed = true; }).finally(() => { loading = false; });
  }
  function frame() {
    target = null;
    if (deps.mode?.() !== 'exterior') return;
    const tr = deps.pixelTranslation(px, py);
    if (!tr) return;
    const x = tr[0] + (FERRY_X - px) * 819.2, z = tr[2] + (py + 1 - FERRY_Y) * 819.2;
    const feet = deps.cam?.() ?? deps.feet?.();
    if (!feet || Math.hypot(feet[0] - x, feet[2] - z) > 900) return;
    const y = (deps.standAt ?? deps.heightAt)(x, z); // on the plaza or dock built there, not the ground under it
    if (!Number.isFinite(y)) return;
    if (!batch) {
      load();
      if (!size) return;
      batch = deps.renderer.createBillboardBatch(ARCHIVE, `${RECORD}#0`, size, [[0, 0, 0]]);
    }
    batch.origin = [x, y, z];
    target = { key, aabb: { min: [x - 0.5, y, z - 0.5], max: [x + 0.5, y + size.h, z + 0.5] }, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE, noSurface: false };
  }
  return {
    frame, ours: (/** @type {string} */ k) => k === key, batches: () => (target ? [batch] : []), targets: () => (target ? [target] : []),
    hoverName: (/** @type {string} */ k) => (k === key ? { title: FERRY_NAME, subs: [`${FERRY_TITLE} · ${HOLD_NAME}`] } : null),
    activate(/** @type {string} */ mode) {
      if (!target) return false;
      if (mode === 'info' || mode === 'steal') deps.say?.(`${FERRY_NAME} coils a rope and watches the tide.`);
      else if (!deps.ship?.()) deps.say?.(`"No crossing today," says ${FERRY_NAME}.`);
      return true;
    },
  };
}
