// @ts-check
// WORLD-04: the rest spot at each built landmark (three benches round a fire, landmarkPixel.js) is something to
// point at and press: the hover names the landmark, a press tells its line (landmarkLore.js) and marks it if the
// walk in did not. A kit target source (bestiary/kitTargets.js), so no host grows for it.
import { addKitTargets, KIT_TARGET_PREFIX } from '../../bestiary/kitTargets.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { landmarkLore } from './landmarkLore.js';
import { isMarked, landmarkFoundText, markLandmark } from './landmarkMarks.js';
import { t } from '../../ui/textManager.js';

const KEY = `${KIT_TARGET_PREFIX}rest:`;
/** The fire's box, metres either side and up. */
const FIRE_HALF = 0.9, FIRE_UP = 1.4;

export const restHoverText = (/** @type {string} */ name) => t('landmarks.rest.hover', 'Rest spot: {name}', { name });

/**
 * @param {{ built: Map<any, any>, state: { pixelTranslation: (px: number, py: number, out: number[]) => number[] },
 *   eye: () => number[] | null, outdoors: () => boolean, say: (text: string) => void, today?: () => number }} deps
 */
export function createLandmarkRestInfo(deps) {
  const t3 = [0, 0, 0];
  /** The rest spots near the eye, by key: site and the fire's scene spot. @type {Map<string, { site: any, at: number[] }>} */
  let near = new Map();
  const place = () => {
    near = new Map();
    const e = deps.eye();
    if (!e || !deps.outdoors()) return near;
    for (const p of deps.built.values()) {
      for (const stood of p?.landmarks ?? []) {
        const f = stood.fire, s = stood.site;
        if (!f || !s) continue;
        const tr = deps.state.pixelTranslation(s.px, s.py, t3), at = [tr[0] + f[0], tr[1] + f[1], tr[2] + f[2]];
        if (Math.hypot(at[0] - e[0], at[2] - e[2]) <= RAY_DISTANCE) near.set(`${KEY}${s.id}`, { site: s, at });
      }
    }
    return near;
  };
  const off = addKitTargets({
    targets: () => [...place()].map(([key, { at }]) => ({
      key, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE,
      aabb: { min: [at[0] - FIRE_HALF, at[1], at[2] - FIRE_HALF], max: [at[0] + FIRE_HALF, at[1] + FIRE_UP, at[2] + FIRE_HALF] },
    })),
    hoverName: (key) => { const n = near.get(key); return n ? { title: restHoverText(n.site.name) } : null; },
    activate: (key) => {
      const n = near.get(key);
      if (!n) return false;
      if (!isMarked(n.site.id)) markLandmark(n.site.id, deps.today?.() ?? 0);
      deps.say(landmarkFoundText(n.site.name, landmarkLore(n.site)));
      return true;
    },
  });
  return { dispose: off, near: () => place() };
}
