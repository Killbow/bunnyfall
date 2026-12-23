# Fantasy Props MegaKit home pieces

Fifteen props from the free (Standard) part of Quaternius's Fantasy Props MegaKit, baked by
`tools/propsDecorBake.mjs` into `props.json` and `props.bin` and served as home decor by
`src/world/propsKitDecor.js`.

| Piece | Kit file |
| --- | --- |
| Anvil on a log | Anvil_Log |
| Workbench | Workbench |
| Whetstone wheel | Whetstone |
| Iron cauldron | Cauldron |
| Barrel of apples | Barrel_Apples |
| Crate of carrots | FarmCrate_Carrot |
| Oak barrel | Barrel |
| Wooden crate | Crate_Wooden |
| Tall cabinet | Cabinet |
| Shelf of bottles | Shelf_Small_Bottles |
| Pile of coins | Coin_Pile_2 |
| Small iron cage | Cage_Small |
| Training dummy | Dummy |
| Market stall | Stall_Empty |
| Narrow bed | Bed_Twin1 |

Changes made in the bake: the 2048-texel trim sheets are shrunk to 128 and graded by hand (darker oak, blackened iron), vertex colours are turned into tinted
copies of the sheets, the stall's banner is recoloured to the game's crimson and gold, cloth is made two-sided,
and each piece is turned to face -z. At run time every picture is fitted to Daggerfall's palette (dfLook).

Source: https://quaternius.com (Fantasy Props MegaKit). Licence: CC0 1.0 Universal (public domain),
https://creativecommons.org/publicdomain/zero/1.0/
