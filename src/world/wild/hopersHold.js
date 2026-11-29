import { HOLD_X, HOLD_Y, HOLD_NAME, REWARDS } from '../../net/hopersHold.js';
import { APP_ROOT } from '../../platform/appRoot.js';
import { decodePng } from '../../render/textureReplacement.js';
import { toColor32 } from '../../formats/color32Order.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { markEventWaypoint } from '../../maps/mapWaypoints.js';
import { registerLegendary } from '../../items/lootRarity.js';
import { openHold } from '../../ui/hopersHold.js';

for (const r of REWARDS.filter(r => r.kind === 'imprint')) registerLegendary({
  ...r, group: 'Weapons', shopOnly: true, affixes: [], lore: 'Taught by the Lungaris of Hoper\'s Hold.', hint: HOLD_NAME,
});

export function createHoldHost(deps) {
  const key = 'hopers-hold:noble', archive = 31941, record = '0#0', height = 2.25;
  const px = Math.floor(HOLD_X), py = Math.floor(HOLD_Y);
  let batch, target, loading = false, retry = 0, marked = false, win;
  function frame() {
    target = null;
    if (!marked && typeof localStorage !== 'undefined') {
      const flag = 'bunnyfall.hopersHold.mark';
      const previous = !!localStorage.getItem(flag);
      const result = markEventWaypoint({ mx: HOLD_X, my: HOLD_Y, name: HOLD_NAME, color: 'lime' }, previous);
      if (previous || result?.waypoint) {
        marked = true; localStorage.setItem(flag, '1');
      }
    }
    if (deps.mode?.() !== 'exterior') return;
    const tr = deps.pixelTranslation(px, py);
    if (!tr) return;
    const x = tr[0] + (HOLD_X - px) * 819.2, z = tr[2] + (py + 1 - HOLD_Y) * 819.2;
    const feet = deps.cam?.() ?? deps.feet?.();
    if (!feet || Math.hypot(feet[0] - x, feet[2] - z) > 900) return;
    const y = deps.heightAt(x, z);
    if (!Number.isFinite(y)) return;
    if (!batch) {
      if (!loading && performance.now() >= retry) {
        loading = true;
        fetch(new URL('art/bunnyfall-npcs/Theja.png', APP_ROOT)).then(async res => {
          if (!res.ok) throw Error(String(res.status));
          const img = await decodePng(new Uint8Array(await res.arrayBuffer()));
          deps.renderer.uploadTexture(archive, record, toColor32(img));
          batch = deps.renderer.createBillboardBatch(archive, record, { w: height * img.width / img.height, h: height }, [[0,0,0]]);
        }).catch(() => { retry = performance.now() + 15000; }).finally(() => { loading = false; });
      }
      return;
    }
    batch.origin = [x,y,z];
    target = { key, aabb: { min: [x-.5,y,z-.5], max: [x+.5,y+height,z+.5] }, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE, noSurface: false };
  }
  return { frame, ours: k => k === key, batches: () => target ? [batch] : [], targets: () => target ? [target] : [],
    hoverName: k => k === key ? { title: 'Lungaris Noble', subs: [HOLD_NAME] } : null,
    activate(mode) {
      if (!target) return false;
      if (mode === 'info' || mode === 'steal') deps.say?.('The Lungaris noble keeps the settlement ledger close.');
      else if (!win || win.done) { win = openHold(deps); deps.show?.(win); }
      return true;
    },
  };
}
