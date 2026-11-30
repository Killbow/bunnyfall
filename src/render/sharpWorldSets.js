// @ts-check
// The world programs for the current world filter. A world set built for Sharp has its world-art samples rewritten
// (render/sharpTexels.js); one built for the other filters has them plain. When the filter goes into or out of Sharp,
// the classic set and the lighting lane's set are swapped for their twins at the start of the next frame, the same
// frame the textures take the new filter (render/liveWorldSampling.js), and whichever was installed is installed
// again. A twin is built the first time it is wanted and kept, so switching back costs nothing.
import { SHARP, sharpenWorldFs } from './sharpTexels.js';
import { worldFilterMode } from './worldTextureFilter.js';

/** @typedef {{ readonly sharp: boolean, readonly source: object }} WorldSet */

/** Each built set and its twin on the other side of Sharp. @type {WeakMap<WorldSet, WorldSet>} */
const twins = new WeakMap();

export function sharpWanted() {
  return worldFilterMode() === SHARP;
}

/**
 * A fragment shader as a set builds it: rewritten for a Sharp set, as it is otherwise. The terrain's clip and snow
 * variants are built from the set's plain terrain shader and come through here too.
 * @param {{ readonly sharp?: boolean }} set @param {string} fs @returns {string}
 */
export function setFragment(set, fs) {
  return set.sharp ? sharpenWorldFs(fs) : fs;
}

/** @param {any} renderer @param {WorldSet} set @param {boolean} sharp @returns {WorldSet} */
function twinOf(renderer, set, sharp) {
  if (set.sharp === sharp) return set;
  let twin = twins.get(set);
  if (!twin) {
    twin = /** @type {WorldSet} */ (renderer._buildWorldSet({ ...set.source, sharp }));
    twins.set(set, twin);
    twins.set(twin, set);
  }
  return twin;
}

/**
 * Once a frame, before anything draws: brings the classic and lane sets to the current filter.
 * @param {any} renderer
 */
export function followSharpWorldSets(renderer) {
  const sharp = sharpWanted();
  const classic = renderer._classicSet, lane = renderer._laneSet;
  if (classic.sharp === sharp && (!lane || lane.sharp === sharp)) return;
  const installed = renderer._worldSet;
  renderer._classicSet = twinOf(renderer, classic, sharp);
  renderer._laneSet = lane ? twinOf(renderer, lane, sharp) : null;
  if (installed === classic) renderer._installWorldSet(renderer._classicSet);
  else if (lane && installed === lane) renderer._installWorldSet(renderer._laneSet);
}
