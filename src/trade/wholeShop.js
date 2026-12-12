// @ts-check
// The whole-shop window: every shelf of an open shop shown in one Buy window, so a player no longer walks from shelf
// to shelf. The shelves keep their own stock (each is still its own record in the room's shared loot, under the
// 64-item cap); this only gathers them into one list for the window and puts what is left back where it came from.
//
// The trade window moves items in and out of the list it is given (basket and back), so the list is a real array,
// not a live view. `settle()` writes it back onto the shelves: an item goes back to the shelf it came from, and an
// item the window made (part of a split stack, an endless restock, a returned stack) lands on the first shelf, which
// is the counter's shelf where sold goods land too. Call it after a deal and when the window closes.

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
