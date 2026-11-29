// @ts-check
export const YARD_DRAW_M = 300;
export const YARD_RANGE_TIERS = Object.freeze([0, 75, 150, YARD_DRAW_M]);
// The yardRange default in ui/uiPrefs.js is the same number written out, so change both together.
export const YARD_RANGE_DEFAULT = YARD_DRAW_M;
export const yardRangeOf = (v) => (YARD_RANGE_TIERS.includes(v) ? v : YARD_RANGE_DEFAULT);
