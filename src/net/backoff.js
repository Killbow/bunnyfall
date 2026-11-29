// @ts-check
export const ASK_AGAIN_NOW = Object.freeze(['offline', 'server']);

export const jittered = (/** @type {number} */ ms, rand = Math.random) => Math.max(0, Math.round(ms * (0.5 + rand())));
