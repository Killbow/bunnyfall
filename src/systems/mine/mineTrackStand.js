// @ts-check
// BUNNYFALL (2026-12-21, mine track): stands a cavern's track, timber and carts (src/world/mine/mineTrack.js) as one draw
// once the baked pieces have loaded, and takes it down with the mine.
import { identity } from '../../world/mat4.js';
import { loadMineTrack, mergeMineTrack, mineTrackPlan } from '../../world/mine/mineTrack.js';

/**
 * @param {{ renderer: any, ctx: any, layout: any, live: () => boolean, load?: typeof loadMineTrack }} deps
 *   live: whether the mine this was asked for is still the one stood (a load that lands later is dropped otherwise)
 */
export function standMineTrack({ renderer, ctx, layout, live, load = loadMineTrack }) {
  const plan = mineTrackPlan(layout);
  if (!plan.length || !renderer?.createMesh) return;
  void load(renderer).then((pieces) => {
    if (!pieces || !live()) return;
    let gpu = null;
    try { gpu = renderer.createMesh(mergeMineTrack(plan, pieces)); } catch (e) { console.warn('[mine] the track would not build', /** @type {any} */ (e)?.message ?? e); }
    if (!gpu) return;
    const draw = { gpu, object: { matrix: identity() }, hidden: false, noShadow: false, texRemap: null };
    ctx.dynamicDraws?.push(draw);
    ctx.addTeardown?.(() => {
      const i = ctx.dynamicDraws?.indexOf(draw) ?? -1;
      if (i >= 0) ctx.dynamicDraws.splice(i, 1);
      try { renderer.destroyMesh?.(gpu); } catch { }
    });
  }).catch(() => {});
}
