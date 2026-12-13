// @ts-check
// The whole-shop window: every shelf of an open shop in one Buy window. The shelves keep their own stock; this only
// gathers them and puts what is left back. With `order` (shopOrder.js) `ordered()` keeps like items together.
// Notes: docs/notes/trade.md.

/** @typedef {{ items: any[] | null }} Shelf */

/**
 * @param {Shelf[]} shelves every shelf of the shop, each already stocked for today
 * @param {{ order?: ((a: any, b: any) => number) | null }} [opts]
 * @returns {{ items: any[], wholeShop: true, ordered: () => any[], settle: () => void }}
 */
export function gatherShop(shelves, { order = null } = {}) {
  /** @type {Map<any, number>} */
  const origin = new Map();
  const items = [];
  shelves.forEach((s, i) => {
    for (const it of s.items ?? []) { origin.set(it, i); items.push(it); }
  });
  const ordered = () => (order ? items.sort(order) : items);
  ordered();
  return {
    items,
    wholeShop: true,
    ordered,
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
