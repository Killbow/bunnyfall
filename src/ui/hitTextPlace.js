// @ts-check
// Tells the hit text where enemies are on screen, from the scene's last drawn view and its enemy lists.
import { projectToScreen } from '../player/tapRay.js';
import { setFoeProjector, setFoeLocator, foeHeadPos } from './spellFeedbackIndicators.js';

/** @param {{ view: () => { proj: any, view: any } | null, size: () => { w: number, h: number }, rect: (w: number, h: number) => any,
 *   foes: () => Iterable<any> }} scene
 * @returns {() => void} */
export function mountHitTextPlace({ view, size, rect, foes }) {
  setFoeProjector((pos) => {
    const v = view();
    if (!v?.proj || !v?.view) return null;
    const { w, h } = size();
    const r = rect(w, h);
    const at = projectToScreen(pos, w, h, v.proj, v.view, r, true);
    const below = projectToScreen([pos[0], pos[1] - 1, pos[2]], w, h, v.proj, v.view, r, true);
    return { ...at, w, h, meter: at.front && below.front ? Math.abs(below.y - at.y) : 0 };
  });
  setFoeLocator((entity) => {
    for (const f of foes()) if (f?.entity === entity) return foeHeadPos(f);
    return null;
  });
  return () => { setFoeProjector(null); setFoeLocator(null); };
}
