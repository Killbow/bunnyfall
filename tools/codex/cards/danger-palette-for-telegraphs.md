---
slug: danger-palette-for-telegraphs
title: "Danger Palette for Every Attack Warning"
domain: combat
kind: subcard
parent: enemy-telegraphs-poise-and-punish
files:
  - src/render/dangerPalette.js
  - src/render/foeTelegraph.js
  - src/render/gateTelegraph.js
  - src/render/telegraphStyle.js
  - src/ai/foeBlows.js
  - src/ui/enhancedMenu.js
  - tools/dangerPalette.test.mjs
  - tools/dangerPaletteProbe.mjs
routes: []
tables: []
related:
  - enemy-telegraphs-poise-and-punish
  - shield-guard-and-parry
invariants:
  - "A winding-up foe's body glint (`foeGlint` in `src/ai/tactics.js`) takes its colour through `blowColorOf` with the Danger colors palette, like the floor mark under it; a signature colour is kept (tools/glintPalette.test.mjs)."
  - "`BLOW_COLOR` and `IRON_COLOR` live in render/dangerPalette.js (ai/foeBlows.js re-exports them); the module imports no settings code, the passes hand in `getPref`."
  - "`blowColorOf` maps the standard orange to the palette's `poise` and the red (or any iron blow) to its `iron`; any other colour (a signature) is kept. The standard palette is the old pair."
  - "FoeTelegraphPass reads `dangerPalette` and `telegraphFill` each draw: colour per blow, `uFillK` dims the inside only (telegraphStyleK), and the High contrast palette turns on the contrast pattern."
  - "GateTelegraphRenderer maps attack and path shapes to the Elite Gates palette's `danger` colour on non-standard palettes; safe ground, torment and ground pools keep theirs; the spire pass is painted by egAccess.js already."
  - "Every non-standard blow pair stays at least 50 apart (CIELAB, egCvdDistance) under normal, protan, deutan and tritan vision; standard orange and red are under 10 apart for deutan."
traps:
  - "Puppet blows are painted on each client from their guard, so no wire change follows a palette change."
dfu: []
tags:
  - combat
  - accessibility
  - telegraph
---

# Danger Palette for Every Attack Warning

Renaissance R2 (READ-04). The Accessibility "Danger colors" and "Danger fill" choices used to reach only the Elite
Gates. Now ordinary enemy telegraphs and gate bosses follow them too. On Standard, orange blows can be interrupted and
red hatched ones cannot; Deutan-Protan draws amber and violet, Tritan teal and red, High contrast yellow and magenta
with the dotted pattern. `tools/dangerPaletteProbe.mjs` compiles the pass in a browser and reads each palette back.
