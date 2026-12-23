---
slug: item-maker-own-names
title: "Item Maker Own Names: ownName, Free Renames, and the Maker Line"
domain: items
kind: subcard
parent: crafting-writs-any-goods-and-firmament-magicka-overview
files:
  - src/items/ownName.js
  - src/items/itemInfo.js
  - src/items/itemFields.js
  - src/ui/itemMakerWindow.js
  - src/ui/enhancedPorts.js
  - src/combat/pcaao.js
routes: []
tables: []
related:
  - item-maker-identified-rare-keeps-and-curse-lift
  - professions-crafting-provenance-and-master-art
invariants:
  - "A name typed at the Item Maker is stored in `ownName` (`src/items/ownName.js`, at most `OWN_NAME_MAX` = 31 characters, filtered by `textCaught`); `item.name` stays the canonical base name that code keys on."
  - "`givenItemName` (`src/items/itemInfo.js`) returns `bardName` over `ownName`, starred, for identified items only; `namePartsOf` shows it as typed, so a Masterwork or marked piece loses its `<maker>'s` prefix and material, and the heirloom house and wood suffix are not added."
  - "`pieceLines` (`src/net/recipeLaw.js`) still reads `Made by <maker>` from `item.maker`, whatever the shown name."
  - "With a name answered and no new powers or side effects picked, Enchant writes only the name and charges nothing (`renameOnly`, `_rename`); the enhanced face labels the button Save name. An empty answer removes `ownName`."
  - "`setOwnName` deletes `bardName`, so naming at the Item Maker replaces a Bards' Guild name."
traps:
  - "Items renamed before `ownName` existed carry the typed text in `item.name` and keep the prefix until renamed again; the window offers that text as the default."
  - "The item law does not judge names; `ownName` is a declared string field only."
---

Players name items at the Mages Guild Item Maker. The name the player gives replaces the whole shown name (`ownName`). The crafter stays on the item card through `pieceLines`. Naming is free when no rows are added; with rows, the name is written with the enchantment. The Bards' Guild rename (`bardName`, 10 Favor, any writable item) is shown over it.
