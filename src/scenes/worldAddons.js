// @ts-check
// Hooks run in registration order; a throw is logged and the next hook still runs.
// A hook in UNWIRED throws on register until the host calls it.

// `exteriorPeople(batches, canvas, fr, dt)`: outdoors, on the people pass (scenes/frame/peopleFrame.js): an addon's
// walkers draw their bodies and push their billboards into `batches`.
// `motorAxes(axes, mv, yaw)`: on a walking frame, before the motor: an addon may write `axes.forward` and `axes.strafe`
// (scenes/frame/motorFrame.js). `mv` is the movement keys held this frame.
export const WORLD_ADDON_HOOKS = Object.freeze(['preModal', 'motorAxes', 'postMotor', 'exteriorSim', 'exteriorDraw', 'exteriorPeople', 'translucentDraw',
  'indoorFrame', 'originRebase', 'modeChange', 'dispose']);

const UNWIRED = new Set(['originRebase', 'modeChange']);

export function createWorldAddons() {
  /** @type {Record<string, Function[]>} */
  const hooks = Object.fromEntries(WORLD_ADDON_HOOKS.map((k) => [k, []]));
  /** @param {string} kind @param {any} [a] @param {any} [b] @param {any} [c] @param {any} [d] */
  function run(kind, a, b, c, d) {
    const list = hooks[kind];
    for (let i = 0; i < list.length; i++) {
      try { list[i](a, b, c, d); } catch (e) { console.error(`[worldAddons] ${kind} hook failed`, e); }
    }
  }
  return {
    /** @param {Record<string, any>} addon */
    register(addon) {
      for (const k of WORLD_ADDON_HOOKS) {
        if (typeof addon[k] !== 'function') continue;
        if (UNWIRED.has(k)) throw new Error(`worldAddons: the world host does not call the ${k} hook yet; wire its call site in world.js or scenes/frame/ in the same change`);
        hooks[k].push(addon[k]);
      }
    },
    run,
    /** @returns {boolean} */
    preModal() {
      const list = hooks.preModal;
      for (let i = 0; i < list.length; i++) {
        try { if (list[i]() === true) return true; } catch (e) { console.error('[worldAddons] preModal hook failed', e); }
      }
      return false;
    },
    dispose() {
      run('dispose');
      for (const k of WORLD_ADDON_HOOKS) hooks[k].length = 0;
    },
  };
}
