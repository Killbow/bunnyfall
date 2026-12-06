// The z-index ladder: where each kind of interface piece stands over the game. A leaf: no imports. New code names a
// rung; it never writes a number. The older sheets' numbers fall on these rungs already (tools/uiCheck.mjs counts
// the ones that do not).

export const Z = Object.freeze({
  world: 0,        // the game's canvas
  hud: 12,         // vitals, compass, hotbar, feeds
  hudOver: 20,     // a HUD piece that must stand over its neighbors: a banner, a prompt
  window: 30,      // a window: inventory, character sheet, trade
  windowOver: 34,  // a window opened from a window
  ghost: 39,       // a closing window's afterimage (ui/windowMotion.js)
  picker: 40,      // a picker laid over a window: the asset picker, a colour well
  modal: 60,       // a dialog that must be answered
  menu: 70,        // a context menu, a dropdown
  tip: 80,         // a tooltip
  toast: 90,       // a passing notice
  system: 100000,  // the page's own: a crash sheet, the update notice
});

// How many layers may stand on one rung, each a step above the last, before they share a step.
export const LAYERS_PER_RUNG = 4;

export const Z_CSS = `:root {\n${Object.entries(Z).map(([k, v]) => `  --ui-z-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${v};`).join('\n')}\n}`;
