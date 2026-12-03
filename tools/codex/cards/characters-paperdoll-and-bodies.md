---
slug: characters-paperdoll-and-bodies
title: Characters, Paperdoll, and 3D Bodies
domain: characters
kind: overview
files:
  - src/ui/paperDoll.js
  - src/ui/paperDollBack.js
  - src/ui/dollBackPieces.js
  - src/characters/customSkins.js
  - src/characters/npcBodies.js
  - src/characters/foeBodies.js
  - src/ui/chargen.js
invariants:
  - "src/ui/paperDoll.js composites 110x184 indexed layers CPU-side in PaperDollRenderer order while preserving reverse layer hit-testing for GetEquipIndex."
  - "paperdollItemImage selects male or female artifact texture archives from the gender of the current wearer rather than the original minter."
  - "src/characters/npcBodies.js and src/characters/foeBodies.js enforce shared distance and per-frame skinning budgets before falling back to billboards."
  - "refreshPaperDoll compares the entity race, gender, and face with the loaded art through paperDollIdentityDrift and reloads the art on drift, rather than relying on an earlier preload."
  - "Item layers blit with under, the background alone, so a mask pixel (index 0xff, or a mask image on RGBA layers) restores the background. Body and head layers pass no under and skip masked pixels."
  - "loadArtSet and composeDoll read none of _art, _deps, or _live, so composePaperDollPixels composes the doll of a peer from its own art cache while the inventory keeps showing the player doll."
  - "composeDoll draws the first worn cloak lining first (Cloak2 before Cloak1), adds it to the click layout, and stops. slotAtPaperDoll walks the layout from the last layer back, so it tests the lining last."
  - "createDollTracker in src/ui/paperDollBack.js parks written pixels at alpha 254 after each mark, because a blit writes 255, so the next mark sees only its own writes; finish restores 255 before the buffer is used."
  - "createDollTracker records each layer's own outline (left and right edge per row, of the pixels its blit wrote) and its back piece key; dollBackPixels fits a grey piece from src/ui/dollBackPieces.js to that outline, mirrored, and tints it with the layer's average colour. A layer with no piece, or a piece that failed to load, keeps the procedural shading."
  - "loadRecord in src/ui/paperDoll.js places archive 237 records 52 and 54 at offset (237, 43) instead of their stored offset; a cleanup must not remove it."
traps:
  - "ChargenFlow sets this.isCustom = true upon opening the custom class builder and leaves it set on cancel, routing later standard class selections through custom starting gear and spells."
  - "Synthesizing rear sprites without per-pixel layer ownership from src/ui/paperDollBack.js misdraws rear equipment on peer bodies."
  - "preloadPaperDollArt assigns _deps only after loadArtSet succeeds, because composeDoll reads race and gender from _deps and a failed load must not pair them with the previous art set."
  - "refreshPaperDoll assigns _pixels, _live, and _layout together after composeDoll finishes, so an early return leaves the previous composite paired with its own click layout."
  - "slotAtPaperDoll decides a hit on an RGBA layer by its alpha byte, because those bitmaps carry no indexed data array. Indexed layers hit on any index other than 0 and 0xff."
dfu:
  - Assets/Scripts/Game/UserInterface/PaperDoll.cs
  - Assets/Scripts/Game/Utility/PaperDollRenderer.cs
  - Assets/Scripts/Game/UserInterfaceWindows/CreateCharClassSelect.cs
tags:
  - paperdoll
  - characters
  - nif-rigs
  - chargen
  - artifacts
---

# Characters, Paperdoll, and 3D Bodies

Character visuals combine classic indexed-bitmap paperdolls, custom online skins, and budgeted 3D NIF rigs.

- **Layered and custom paperdolls:** `src/ui/paperDoll.js` composites `110x184` indexed layers CPU-side in `PaperDollRenderer` order: cloak linings, nude body, nudity censor welds, head, and `paperdollOrder` equipment, retaining reverse layer hit-testing for `GetEquipIndex`. `dollBackPixels` (`src/ui/paperDollBack.js`) synthesizes rear sprites from per-pixel layer ownership, painting each layer with a tinted grey back piece (`backPieceOf`, `loadBackPieces` in `src/ui/dollBackPieces.js`, art in `public/art/bunnyfall-doll-backs/`) where one exists, and `skinArtOf` (`src/characters/customSkins.js`) loads approved front/back RGBA custom skins.
- **Wearer-gender artifact lookup:** `paperdollItemImage` (`src/ui/paperDoll.js`) selects `ARTIFACT_FEMALE_TEXTURE_ARCHIVE` or `ARTIFACT_MALE_TEXTURE_ARCHIVE` from the gender of the current wearer rather than the original minter so traded armor and weapon artifacts display the right silhouette.
- **3D NIF rigs:** `src/characters/npcBodies.js` (`NPC_BODY_TIERS`, `NPC_FRAME_TIERS`, `createFrameBudget`) and `src/characters/foeBodies.js` (`foeSeed`) assemble GPU-skinned 3D NIF rigs within shared distance and per-frame skinning budgets, falling back to classic billboards outside the cut.
- **Sticky `isCustom` wizard flag:** `ChargenFlow` (`src/ui/chargen.js`) matches `CreateCharClassSelect.cs` by setting `this.isCustom = true` when opening the custom class builder and never clearing it on cancel, routing a subsequently chosen standard class through custom starting gear and spell sets.
