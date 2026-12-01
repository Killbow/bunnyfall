// @ts-check
// R5.5 (fix plan R5.5, 13 C11, GAP-05): THE CONSUMABLE NUMBERS. A leaf like ./defence.js: its reader
// (src/items/restoreCooldown.js) sits under modules balanceConfig.js imports.
// A restoring draught (Healing, Heal True, Purification, Restore Power, a cauldron brew with one of those traits, a
// Welkynd Stone) starts a wait for its kind: health and magicka each have their own. Classic Daggerfall has none, so a
// Heal True (5 + 19 per level: 1.7-1.9x the reference player's health from level 10) returned a fighter to full
// between any two blows (STA-04, GAP-05). The wait is short enough that drinking after a fight, or once per exchange
// in one, is untouched; the bottle a wait refuses is not used up.
export const CONSUMABLES = Object.freeze({
  RESTORE_WAIT_S: Object.freeze({ health: 10, magicka: 10 }),
});
