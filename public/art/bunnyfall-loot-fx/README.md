# Loot glow sheets

Looping sprite sheets played by `src/items/lootGlow.js` at the foot of each find that draws a line of light (Rare and
better). Rendered from Binbun3D's Godot Loot VFX by `tools/lootGlowBake.mjs`, which also writes
`src/items/lootGlowSheets.js`. Each sheet is the pack's ground effect repainted in its rarity's colour, its loop
crossfaded, and its alpha lifted so it still shows over snow.

| sheet | source effect (loot_effects/effects/ground) |
| --- | --- |
| `rare.png` | `ground_loot_vfx_rare` |
| `legendary.png` | `ground_loot_vfx_legendary` |
| `aetheric.png` | `ground_loot_vfx_epic` |
| `artifact.png` | `ground_loot_vfx_epic` |
| `gilded.png` | `ground_loot_vfx_mythic` |

Licence: CC0 1.0 (public domain), https://creativecommons.org/publicdomain/zero/1.0/ . Author: Binbun3D
(https://binbun3d.itch.io/loot-vfx). Attribution is not required; it is given in `src/ui/credits.js`.
