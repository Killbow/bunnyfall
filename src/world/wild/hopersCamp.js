// BUNNYFALL (2026-11-29, the owner): NARELI, THE LUNGARIS CAMP WARDEN. A second Lungaris stands beside Theja at the settlement
// (net/hopersHold.js CAMP_X, CAMP_Y); a press on her opens the poll on what the camp raises next (ui/hopersCamp.js). A leaf the
// Cromwark host carries, as Theja's is.
import { CAMP_X, CAMP_Y, CAMP_NAME, CAMP_TITLE, HOLD_NAME } from '../../net/hopersHold.js';
import { APP_ROOT } from '../../platform/appRoot.js';
import { decodePng } from '../../render/textureReplacement.js';
import { toColor32 } from '../../formats/color32Order.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { openCamp } from '../../ui/hopersCamp.js';

export function createCampHost(/** @type {any} */ deps) {
  const key = 'hopers-hold:camp-warden', archive = 31942, record = '0#0', height = 2.25;
  const px = Math.floor(CAMP_X), py = Math.floor(CAMP_Y);
  /** @type {any} */ let batch, target = null, win;
  let loading = false, retry = 0;
  function frame() {
    target = null;
    if (deps.mode?.() !== 'exterior') return;
    const tr = deps.pixelTranslation(px, py);
    if (!tr) return;
    const x = tr[0] + (CAMP_X - px) * 819.2, z = tr[2] + (py + 1 - CAMP_Y) * 819.2;
    const feet = deps.cam?.() ?? deps.feet?.();
    if (!feet || Math.hypot(feet[0] - x, feet[2] - z) > 900) return;
    const y = (deps.standAt ?? deps.heightAt)(x, z); // on the plaza or dock built there, not the ground under it
    if (!Number.isFinite(y)) return;
    if (!batch) {
      if (!loading && performance.now() >= retry) {
        loading = true;
        fetch(new URL('art/bunnyfall-npcs/Nareli.png', APP_ROOT)).then(async (res) => {
          if (!res.ok) throw Error(String(res.status));
          const img = await decodePng(new Uint8Array(await res.arrayBuffer()));
          deps.renderer.uploadTexture(archive, record, toColor32(img));
          batch = deps.renderer.createBillboardBatch(archive, record, { w: height * img.width / img.height, h: height }, [[0, 0, 0]]);
        }).catch(() => { retry = performance.now() + 15000; }).finally(() => { loading = false; });
      }
      return;
    }
    batch.origin = [x, y, z];
    target = { key, aabb: { min: [x - 0.5, y, z - 0.5], max: [x + 0.5, y + height, z + 0.5] }, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE, noSurface: false };
  }
  return {
    frame, ours: (/** @type {string} */ k) => k === key, batches: () => (target ? [batch] : []), targets: () => (target ? [target] : []),
    hoverName: (/** @type {string} */ k) => (k === key ? { title: CAMP_NAME, subs: [`${CAMP_TITLE} · ${HOLD_NAME}`] } : null),
    activate(/** @type {string} */ mode) {
      if (!target) return false;
      if (mode === 'info' || mode === 'steal') deps.say?.(`${CAMP_NAME} counts the camp's needs on her fingers and listens to every voice.`);
      else if (!win || win.done) { win = openCamp(deps); deps.show?.(win); }
      return true;
    },
  };
}
