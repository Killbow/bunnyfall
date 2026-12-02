// @ts-check
// BUNNYFALL (2026-12-02, the owner: the 3D map lagged near Gothway, the parchment map did not): the world behind the
// World Map rests. The map covers the whole screen with its own WebGL canvas, yet the world's frame kept streaming,
// stepping its hosts and drawing the full scene under it every frame, so a heavy place (Gothway's garrison and
// bazaar) took the GPU from the map. The street gate (scenes/frame/indoorsFrame.js, beside streetHeld) holds the
// world while the map is up; the input, online and above phases still run. The first few frames still run in full,
// so the HUD phase hides the HUD under the map before the world rests.

/** Frames the world runs in full under a freshly opened World Map before it rests. */
export const WORLD_MAP_REST_AFTER = 3;

/** A World Map that is open (its window says isWorldMap and is not done). @param {any} overlay */
export const worldMapCovers = (overlay) => overlay?.isWorldMap === true && overlay.done !== true;

/**
 * One frame's question, once a frame: does the world rest under the World Map now?
 * @returns {(overlay: any) => boolean}
 */
export function createWorldMapRest() {
  let seen = 0;
  return (overlay) => {
    if (!worldMapCovers(overlay)) { seen = 0; return false; }
    seen++;
    return seen > WORLD_MAP_REST_AFTER;
  };
}
