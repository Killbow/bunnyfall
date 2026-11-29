// @ts-check
export const SEA_BOUNTY_MIN = 100;
export const SEA_BOUNTY_MAX = 50_000;
export const SEA_BOUNTY_POSTS = Object.freeze([500, 2000, 10_000]);
export const SEA_WANTED_DAYS = 14;
export const SEA_BOARD_MAX = 12;
// A post's request id: one asked twice is one post.
export const SEA_BOUNTY_RID_RE = /^[A-Za-z0-9_-]{8,40}$/;

export const seaBountyGoldOk = (n) => Number.isSafeInteger(n) && n >= SEA_BOUNTY_MIN && n <= SEA_BOUNTY_MAX;

export function readSeaBoard(v) {
  if (!v || typeof v !== 'object' || !Array.isArray(v.wanted)) return null;
  const gold = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const wanted = v.wanted.slice(0, SEA_BOARD_MAX)
    .filter((w) => w && typeof w.char === 'string' && w.char.length <= 40 && typeof w.name === 'string' && w.name.length > 0 && w.name.length <= 64)
    .map((w) => ({ char: w.char, name: w.name, kills: gold(w.kills), bounty: gold(w.bounty) }));
  return { wanted, owed: gold(v.owed), refund: gold(v.refund), mine: gold(v.mine), prizes: gold(v.prizes), back: gold(v.back) };
}
