---
slug: "speaker-stage"
title: "Speaker Stage: A Person's Figure Beside the Window They Open"
domain: "ui"
kind: "overview"
files:
  - "src/ui/speakerStage.js"
  - "src/scenes/worldModes.js"
  - "src/talk/townTalk.js"
  - "tools/speakerPicture.test.mjs"
routes: []
tables: []
related:
  - "spellbook-abilities-page"
invariants:
  - "A click on a building's person (activateStaticNpc, any mode but Info) or a street person stopping to talk (townTalk) calls showSpeaker with the person's billboard archive and record; street people use their idle record (5, guards 15)."
  - "The figure shows only once a window opens: a body child that is position: fixed and covers the screen, holding a window. No window within 5 s ends it; a gap of more than 450 ms between windows ends it; one of the player's own windows (OWN_WINDOWS) ends it at once."
  - "Docking is one rule for every such window: the host and each full-screen fixed shell inside it get data-speaker-docked, and :root[data-speaker] moves their left edge to --speaker-col."
  - "A window that draws itself again (the shop's render() empties its host and builds a new shell after each move or sale) is docked by a MutationObserver on the body before it is painted; the 200 ms poll alone would show it in the middle for a moment."
  - "The picture is a mod's replacement (a loose PNG's bytes, else preloadTextureRecord + decodedTextureTopDown for attached packs, vendored and derived textures) else the classic record through configureSpeakerArt's getTexture and palette. Figures are cached per textureTierEpoch."
  - "A building's person swapped by Flat Replacer (Weeberfall) appears in the swapped picture: speakerPictureOf reads pn.flatSwap.replaceArchive/replaceRecord before the billboard's own."
traps:
  - "textureReplacementBytes returns data only for loose files: an attached mod pack (Weeberfall) is a bundle entry with image(), so reading bytes alone drew the vanilla figure."
  - "A docked host no longer covers the screen, so openWindowHosts keeps it by its data-speaker-docked mark; the mark is an empty string, so test it with == null, not for truth."
  - "Below 1000 px wide there is no figure and nothing docks."
tags:
  - "ui"
  - "talk"
  - "npc"
---

# Speaker Stage

`src/ui/speakerStage.js` shows the person you deal with (talk, shops, guilds, the bank, the tavern, any window a person opens) in a column on the left, scaled up with pixelated sampling, with their name beneath, and docks their window to the right of it instead of over the middle of the world. The column dims the world behind the figure. The Grimoire look writes the name on a strip of page.
