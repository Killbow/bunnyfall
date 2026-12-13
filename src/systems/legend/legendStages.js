// @ts-check
// BUNNYFALL: the Legend chapters' boss arenas as one piece for the world to hold. Each arena host (James's town, Odile's
// hall, Corvin's orrery) is a made level with the same shape: a quest line asks for it (legendBus.js openLegendArena),
// the host asks the world to take the player in, the world builds its location from `hit`, stands the host's pieces
// into the built context with `stand`, and calls `frame` while the player is there. `look` is the light, haze and sky
// the world gives it. The world (scenes/worldModes.js) speaks only to this registry, so a new chapter adds a host here
// and nothing to the world's own files.

/**
 * `lamp`, when an arena has one, colours the level's lamps (and the player's own light) for a turn of the fight: an
 * [r, g, b] multiplier the world applies after it gathers the point lights (`lamps` below), or a function of a light's
 * position giving one, so that each lamp of the level can be lit or dark on its own.
 * @typedef {(x: number, y: number, z: number) => readonly number[]} LegendLampAt
 * @typedef {{ ambient: readonly number[], fog: any, night: boolean, sky: boolean, gazing: boolean, lamp?: readonly number[] | LegendLampAt | null }} LegendStageLook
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
 *   press?: () => void,
 *   castRefusal?: () => string | null,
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
    /**
     * The point lights' colours under the arena's `lamp`, or null when it has none (the world keeps its own then).
     * @param {any} loc @param {{ data: ArrayLike<number>, colors?: ArrayLike<number> | null }} lit
     */
    lamps: (loc, lit) => {
      const lamp = hostOf(loc)?.look?.lamp;
      if (!lamp || !lit?.data) return null;
      const n = Math.floor(lit.data.length / 4), out = new Float32Array(n * 3);
      const at = typeof lamp === 'function' ? lamp : null;
      for (let j = 0; j < n; j++) {
        const m = at ? at(lit.data[j * 4], lit.data[j * 4 + 1], lit.data[j * 4 + 2]) : /** @type {readonly number[]} */ (lamp);
        for (let c = 0; c < 3; c++) out[j * 3 + c] = (lit.colors?.[j * 3 + c] ?? 1) * (m?.[c] ?? 1);
      }
      return out;
    },
    /** @param {any} where @param {number[]|null} at @param {LegendStageView} view */
    frame: (where, at, view) => { hostOf(where)?.frame(where, at, view); },
    /** A melee swing's hit frame inside an arena (scenes/dungeonContext.js, through legendBus.js legendSwing). */
    swing: (/** @type {any} */ where, /** @type {number[]} */ eye, /** @type {number[]} */ fwd) => { hostOf(where)?.swing?.(eye, fwd); },
    /** The swing button pressed inside an arena (scenes/worldModes.js), before any swing it starts: a rhythm's beat. */
    press: (/** @type {any} */ where) => { hostOf(where)?.press?.(); },
    /** Why the world's cast engine refuses a spell here (a null circle), or null (scenes/worldModes.js castRefusal). */
    castRefusal: (/** @type {any} */ where) => hostOf(where)?.castRefusal?.() ?? null,
    /** For the probe: the arena stood in and its host's state. */
    state: (/** @type {any} */ where) => { const h = hostOf(where); return h ? { stage: h.name, ...(h.state() ?? {}) } : null; },
  };
}
