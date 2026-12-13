// @ts-check
// The whole-shop window: every shelf of an open shop in one Buy window. The shelves keep their own stock; this only
// gathers them and puts what is left back.
// Notes: docs/notes/trade.md.

/** @typedef {{ items: any[] | null }} Shelf */

/**
 * @param {Shelf[]} shelves every shelf of the shop, each already stocked for today
 * @returns {{ items: any[], wholeShop: true, settle: () => void }}
 */
export function gatherShop(shelves) {
  /** @type {Map<any, number>} */
  const origin = new Map();
  const items = [];
  shelves.forEach((s, i) => {
    for (const it of s.items ?? []) { origin.set(it, i); items.push(it); }
  });
  return {
    items,
    wholeShop: true,
    settle() {
      /** @type {any[][]} */
      const back = shelves.map(() => []);
      for (const it of items) back[origin.get(it) ?? 0]?.push(it);
      shelves.forEach((s, i) => {
        if (Array.isArray(s.items)) { s.items.length = 0; s.items.push(...back[i]); } else s.items = back[i];
      });
      // What is on a shelf now counts as from that shelf, for the next deal in the same window.
      origin.clear();
      back.forEach((list, i) => { for (const it of list) origin.set(it, i); });
    },
  };
}
