// @ts-check
// BUNNYFALL: the Legend chapters' boss arenas as one piece for the world to hold. Each arena host (James's town, Odile's
// hall, Corvin's orrery) is a made level with the same shape: a quest line asks for it (legendBus.js openLegendArena),
// the host asks the world to take the player in, the world builds its location from `hit`, stands the host's pieces
// into the built context with `stand`, and calls `frame` while the player is there. `look` is the light, haze and sky
// the world gives it. The world (scenes/worldModes.js) speaks only to this registry, so a new chapter adds a host here
// and nothing to the world's own files.

/**
 * @typedef {{ ambient: readonly number[], fog: any, night: boolean, sky: boolean, gazing: boolean }} LegendStageLook
 * @typedef {{ yaw: number, pitch: number, eye: number[] }} LegendStageView
 * @typedef {{
 *   name: string,
 *   isHere: (loc: any) => boolean,
 *   hit: (r: any, blocks: any) => any,
 *   arriveYaw: number,
 *   look: LegendStageLook,
 *   ask: (ask: { part?: string|null }) => boolean,
 *   stand: (ctx: any, where: any) => void,
 *   frame: (where: any, at: number[]|null, view: LegendStageView) => void,
 *   swing?: (eye: number[], fwd: number[]) => void,
 *   state: () => any,
 * }} LegendStageHost
 */

/** @param {LegendStageHost[]} hosts */
export function createLegendStages(hosts) {
  const byName = new Map(hosts.map((h) => [h.name, h]));
  /** The host whose arena the location is, or null. */
  const hostOf = (/** @type {any} */ loc) => hosts.find((h) => h.isHere(loc)) ?? null;
  return {
    hosts,
    hostOf,
    /** @param {string} name */
    host: (name) => byName.get(name) ?? null,
    /** The made level for an ask the named host made (`r.stage`), or null. */
    hit: (/** @type {any} */ r, /** @type {any} */ blocks) => byName.get(r?.stage)?.hit(r, blocks) ?? null,
    /** Stands the arena's own pieces into a built context, before its start marker is read. */
    stand: (/** @type {any} */ ctx, /** @type {any} */ where) => { hostOf(where)?.stand(ctx, where); },
    /** The arena's look, or null outside every arena. */
    look: (/** @type {any} */ loc) => hostOf(loc)?.look ?? null,
    /** @param {any} where @param {number[]|null} at @param {LegendStageView} view */
    frame: (where, at, view) => { hostOf(where)?.frame(where, at, view); },
    /** A melee swing's hit frame inside an arena (scenes/dungeonContext.js, through legendBus.js legendSwing). */
    swing: (/** @type {any} */ where, /** @type {number[]} */ eye, /** @type {number[]} */ fwd) => { hostOf(where)?.swing?.(eye, fwd); },
    /** For the probe: the arena stood in and its host's state. */
    state: (/** @type {any} */ where) => { const h = hostOf(where); return h ? { stage: h.name, ...(h.state() ?? {}) } : null; },
  };
}
