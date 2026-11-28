export const TIER_MARKS = Object.freeze({
  magic: '#6f9ee8', rare: '#e4c34f', legendary: '#e07a2e', aetheric: '#bfe8ff', artifact: '#b57bee', gilded: '#ff3b4a',
});
export const TIER_GEM_PX = 9;
export const TIER_GEM_GAP_PX = 7;

const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export function tierMarkCss({ scope = '', wash, washAlpha, edge, selGround = null, bang = false }) {
  const b = bang ? ' !important' : '';
  const at = (s) => (scope ? `${scope} ${s}` : s);
  const out = [
    `${at('.wplaque-row[data-rarity]')} { margin: 0 calc(-1 * var(--wp-pad-x, 14px))${b}; padding: 0 var(--wp-pad-x, 14px)${b}; }`,
    `${at('.wplaque-row[data-rarity] > span:first-child::before')} { content: ''${b}; display: inline-block${b}; width: ${TIER_GEM_PX}px${b}; height: ${TIER_GEM_PX}px${b}; margin-right: ${TIER_GEM_GAP_PX}px${b}; vertical-align: 0${b}; box-shadow: 0 0 0 1px ${edge}, 1px 2px 0 rgba(0,0,0,0.45)${b}; }`,
  ];
  for (const [k, c] of Object.entries(TIER_MARKS)) {
    const w = wash(k);
    out.push(`${at(`.wplaque-row[data-rarity="${k}"]`)} { background: linear-gradient(90deg, ${rgba(w, washAlpha)}, ${rgba(w, washAlpha * 0.35)} 55%, ${rgba(w, 0)} 92%)${b}; }`);
    out.push(`${at(`.wplaque-row.sel[data-rarity="${k}"]`)} { background: linear-gradient(90deg, ${rgba(w, Math.min(1, washAlpha * 1.5))}, ${rgba(w, washAlpha * 0.5)} 60%, ${rgba(w, 0.04)} 100%)${selGround ? `, ${selGround}` : ''}${b}; }`);
    out.push(`${at(`.wplaque-row[data-rarity="${k}"] > span:first-child::before`)} { background: ${c}${b}; }`);
  }
  out.push(`${at('.wplaque-row[data-rarity="gilded"] > span:first-child::before')} { box-shadow: inset 0 0 0 2px #f6c945, 0 0 0 1px ${edge}, 0 0 5px rgba(255, 59, 74, 0.8), 1px 2px 0 rgba(0,0,0,0.45)${b}; }`);
  return out.join('\n');
}
