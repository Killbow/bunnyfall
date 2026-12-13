# Design notes: Trade

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/trade/counter/stallPlace.js`

BUNNYFALL: the market stall's placement ghost (Merchant's Counter, Phase C). Once a stall is rented at a Wagon Yard
(counterStall.js) the ghost stands on the ground a few paces in front of the player, green where the stall may stand
and red where it may not, with the reason on screen; Enter sets it down (paying then), R turns it, Esc puts it away
until the yard is asked again. It closes by itself when the hold's ten minutes run out.

The ground check is the client's half of the rules (net/counterStallLaw.js stallGroundRefusal): inside the town's
location rect (streamingWorld.js locationWorldRect / isInLocationRect, Daggerfall's IsPlayerInLocationRect), not in a
building's footprint (the built pixel's building boxes, DFU's static building bounds), at least 4 m from any door (the
town's door list, as pixelBuild.js reads it), not on a water tile; and, from the stalls near, 8 m from any other. The
service checks the reach and the spacing again.

## `src/trade/wholeShop.js`

The whole-shop window: every shelf of an open shop shown in one Buy window, so a player no longer walks from shelf
to shelf. The shelves keep their own stock (each is still its own record in the room's shared loot, under the
64-item cap); this only gathers them into one list for the window and puts what is left back where it came from.

The trade window moves items in and out of the list it is given (basket and back), so the list is a real array,
not a live view. `settle()` writes it back onto the shelves: an item goes back to the shelf it came from, and an
item the window made (part of a split stack, an endless restock, a returned stack) lands on the first shelf, which
is the counter's shelf where sold goods land too. Call it after a deal and when the window closes.

With `order` (trade/shopOrder.js) the list is kept sorted so like items sit together instead of each shelf's run
following the last: `ordered()` sorts it in place and is what the window reads, so a stack put back from the basket
or a piece sold to the shop takes its place too.

## `src/trade/shopOrder.js`

The order of a shop's Buy list once every shelf is gathered into one window (trade/wholeShop.js). Classic
Daggerfall and DFU show a shelf as a flat list in the order it was stocked (DaggerfallInventoryWindow
.FilterRemoteItems: "a flat list, as that is Daggerfall's behaviour"), and a shelf is stocked group by group in the
order of the shop's own item-group table, then template by template within a group (shopStock.js). Gathered
shelves would repeat that run once per shelf, so the whole list is sorted the same way instead:
  1. item group, in the shop's table order (an Armorer: armor, then weapons); groups the table does not name
     (extra stock, things the player sold) follow in DFU's ItemGroups order;
  2. template, in the group's DFU order; templates outside it (mod and Bunnyfall items) after, by index;
  3. material, lowest first (iron before steel, leather before chain);
  4. the item's full name.
Equal keys keep their gathered order (Array.prototype.sort is stable). Only the order changes: no price, no stock.
