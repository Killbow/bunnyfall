// @ts-check
// R8 ABILITY LOOK: one colour ramp per ability family, dark to bright, in Daggerfall's muted low-res colours (no neon).
// Shared by the pixel effects (tools/abilityFx/, baked by tools/abilityFxBake.mjs) and the pixel icons
// (ui/abilityPixelIcon.js), so a family wears the same hue on the hotbar as in the world. No imports: the bake copies it.
export const ABILITY_RAMPS = Object.freeze({
  // short blades: dusk violet and pale steel, quick hairline nicks
  "short-blade": ["#110a1a", "#2a1a44", "#47306e", "#6e52a0", "#a08ccc", "#d8ccf0", "#ffffff"],
  // long blades: cold blue steel, one clean crescent
  "long-blade": ["#0b1328", "#1c3462", "#2c5c9c", "#4c8cc8", "#8cc0e8", "#d4ecfc", "#ffffff"],
  // axes: ember and old blood, a heavy bite
  axe: ["#1a0708", "#46100e", "#7e1e12", "#b83c18", "#e4702a", "#ffb452", "#fff0c4"],
  // blunt weapons: ochre stone and dust, a shockwave
  blunt: ["#15100b", "#33271b", "#58442e", "#846a48", "#b49a6e", "#dccca0", "#fff8e4"],
  // hand-to-hand: storm-grey wind with a cold edge, a bursting star
  "hand-to-hand": ["#0b1216", "#1c2a32", "#33505c", "#58808c", "#94bcc4", "#d6ecee", "#ffffff"],
  // archery: moss green and straw gold, a piercing star
  archery: ["#0b170c", "#1c3a1c", "#365e28", "#64903a", "#a8c05a", "#ece49a", "#fffbe0"],
  // combinations: two weapons at once, rose and silver, a closing cross
  combination: ["#1a0812", "#3e1430", "#6a2252", "#a03a7c", "#d46aa8", "#f4b4d8", "#ffffff"],
  // the second weapon of a combination: plain silver
  silver: ["#0e1014", "#22262e", "#3c424e", "#646c7a", "#9aa2b0", "#d4d8e0", "#ffffff"],
  // racial abilities: coral and amber, a rune ring of the blood
  racial: ["#1e0a08", "#481a12", "#843422", "#c45838", "#ec8c62", "#ffc89e", "#fff4e8"],
  // utilities: mint, soft motes rising
  utility: ["#061712", "#0e382e", "#186656", "#2c9a84", "#62ccb2", "#b6f0e0", "#ffffff"],
  // capstones: Daggerfall gold, a crown of rays on top of the family's own look
  capstone: ["#1e1206", "#4a2c08", "#86520c", "#c48412", "#f0b424", "#ffe066", "#fff6c4"],
});
