// @ts-check
import { previewWearer } from '../../items/appearances.js';
import { appearanceSig } from '../../net/appearanceLaw.js';
import { composeDollFor, paperDollArtLoaded } from '../paperDoll.js';
import { createFpArm, fpArm } from '../../combat/fpArm.js';
import { armBuildOptsOf, armRenderer } from '../../combat/weaponRig.js';
import { isEnhancedPlus } from '../uiSkin.js';
import { equipTableOf } from '../../characters/equip.js';

export const PREVIEW_FIGURE_H = 384;
export const PREVIEW_KEEP = 8;

function standKey(/** @type {any} */ stand) {
  let slots = [];
  try { slots = equipTableOf(stand) ?? []; } catch { slots = []; }
  const worn = slots.map((it) => (it ? `${it.group}.${it.templateIndex}.${it.material}.${it.variant}.${it.dye}.${appearanceSig(it)}` : '')).join('|');
  return `${stand?.race}|${stand?.gender}|${stand?.faceIndex}|${worn}`;
}

/** @param {{ entity: any, arm?: any, renderer?: () => any, createRig?: () => any, buildOpts?: (e: any) => any, composeDoll?: (e: any) => Promise<any>, dollArt?: () => boolean, plus?: () => boolean }} deps */
export function createWardrobePreview({ entity, arm = fpArm, renderer = armRenderer, createRig = createFpArm, buildOpts = armBuildOptsOf, composeDoll = composeDollFor, dollArt = paperDollArtLoaded, plus = isEnhancedPlus }) {
  /** @type {Map<string, any>} */
  const memo = new Map();
  let alive = true;
  /** @type {any} */
  let rig = null;
  let building = false;
  /** @type {{ key: string, stand: any, onReady?: () => void } | null} */
  let want = null;
  const keep = (/** @type {string} */ key, /** @type {any} */ v) => {
    memo.delete(key);
    memo.set(key, v);
    while (memo.size > PREVIEW_KEEP) memo.delete(/** @type {string} */ (memo.keys().next().value));
  };
  async function pump() {
    if (building || !want || !alive) return;
    const job = want;
    want = null;
    building = true;
    let px = null;
    try {
      rig ??= createRig();
      rig.attach(renderer(), null);
      const res = await rig.build(buildOpts(job.stand));
      if (alive && res?.ok) px = rig.figure({ yaw: 0, height: PREVIEW_FIGURE_H });
    } catch { px = null; }
    building = false;
    // A body still building when the window shut is unloaded as it lands.
    if (!alive) { release(); return; }
    keep(job.key, px?.width && px?.height && px?.data ? { kind: 'body', width: px.width, height: px.height, data: px.data } : false);
    job.onReady?.();
    pump();
  }
  function bodyFigure(/** @type {any} */ stand, /** @type {string} */ key, /** @type {(() => void) | undefined} */ onReady) {
    if (memo.has(key)) return memo.get(key);
    // A look passed over before it was built is dropped.
    if (want && want.key !== key) memo.delete(want.key);
    memo.set(key, null);
    want = { key, stand, onReady };
    pump();
    return null;
  }
  function dollFigure(/** @type {any} */ stand, /** @type {string} */ key, /** @type {(() => void) | undefined} */ onReady) {
    if (memo.has(key)) return memo.get(key);
    memo.set(key, null);
    Promise.resolve(composeDoll(stand)).then((px) => {
      if (!alive) return;
      const data = px?.rgba ? new Uint8ClampedArray(px.rgba.buffer, px.rgba.byteOffset, px.rgba.length) : null;
      keep(key, data ? { kind: 'doll', width: px.width, height: px.height, data } : false);
      onReady?.();
    }).catch(() => { if (alive) keep(key, false); });
    return null;
  }
  function figure(/** @type {any} */ item, /** @type {any} */ look, /** @type {(() => void) | undefined} */ onReady) {
    if (!alive || !item) return null;
    const stand = previewWearer(entity, item, look ?? null);
    const key = standKey(stand);
    if (plus() && arm?.canThirdPerson?.()) {
      const body = bodyFigure(stand, `body|${key}`, onReady);
      // A body that cannot be built falls through to the doll.
      if (body !== false) return body ?? { kind: 'body', data: null };
    }
    if (!dollArt()) return null;
    const doll = dollFigure(stand, `doll|${key}`, onReady);
    return doll === false ? null : doll ?? { kind: 'doll', data: null };
  }
  function release() {
    try { rig?.unload?.(); } catch { }
    rig = null;
  }
  function dispose() {
    alive = false;
    want = null;
    memo.clear();
    if (!building) release();
  }
  return { figure, dispose };
}
