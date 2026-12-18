// @ts-check
// The enemies a Detect with its own reach (Hunter's Awareness) senses. The HUD hands over each frame's markers here, and
// the world pass outlines those enemies' sprites through walls (render/sensedOutlinePass.js) on the next frame.

export const SENSED_MAX = 24;

/** @type {any[]} */
let refs = [];

/**
 * @param {Array<any> | null} detected detectedMarkers' list; only `sensed` entries count
 * @param {{ hidden?: boolean }} [opts]
 */
export function drawSensedFoes(detected, { hidden = false } = {}) {
  refs = hidden ? [] : (detected ?? []).filter((m) => m?.sensed && m.ref).slice(0, SENSED_MAX).map((m) => m.ref);
}

// The billboard batches to outline: a living enemy's own sprite (a body shown by another path keeps its batch too).
export function sensedBatches() {
  const out = [];
  for (const f of refs) if (f && !f.dead && f.batch?.vao) out.push(f.batch);
  return out;
}
