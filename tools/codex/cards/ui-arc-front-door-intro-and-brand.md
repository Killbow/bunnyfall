---
slug: ui-arc-front-door-intro-and-brand
title: "Front Door, Held Title Intro, Brand Mark, and Landing Page"
domain: ui
kind: subcard
parent: ui-arc-overview
files:
  - src/ui/enhancedMenu.js
  - src/ui/enhancedChunk.js
  - src/ui/introScreen.js
  - src/ui/introCue.js
  - src/audio/introTheme.js
  - src/ui/brandMark.js
  - src/ui/supportAsks.js
  - src/ui/enhancedStyle.js
  - src/ui/pixelifyFive.js
  - src/main.js
  - index.html
  - play/index.html
routes: []
tables: []
replacesBible:
  - "10-UI/UI-Arc.md"
related:
  - scene-router-and-boot-doors
  - ui-arc-overview
invariants:
  - "One front door (src/ui/enhancedMenu.js) serves both skins and opens before the ARENA2 folder pick; ensureData (src/main.js) waits until a game door is chosen."
  - "The held intro title (TITLE_HELD_TIME, requestDraw in src/ui/introScreen.js) is the landing pad for game doors; WebGL and IntroTheme are disposed before game boot."
  - "Enhanced menu chunks preload one at a time through requestIdleCallback in src/ui/enhancedChunk.js, fire-and-forget."
traps:
  - "index.html at the root has zero script tags; its images are the logo (./src/assets/branding/bunnyfall.png) and the trinkets in public/art/bunnyfall-decor, which the desktop launcher shares (launcher-parchment-face). The game lives at play/index.html."
  - "BRAND_LOGO_OPTICAL_SHIFT = 0.02 (BR7 Bunnyfall wordmark) replaced the older dragon-mark shift; do not restore translateX(-10%)."
  - "The game's player-facing name is Campfire: Embertales (2026-12-21). The logo file keeps its name, bunnyfall.png, and is 1600 x 534: the width/height attributes (brandMark.js, tavernFrontDoor.js, index.html, app/launcher/index.html) and --intro-doors-top (.17 of the title width) follow that shape. Save keys, storage keys, the desktop data folder, appId and installer file names still say Bunnyfall on purpose."
  - "Pixelify Sans needs font-variant-ligatures: none or 'fi' renders wrongly."
  - "Pixelify Sans's own 5, 2, Z, C, B, G and small c misread at interface sizes; the family 'Pixelify Five' (src/ui/pixelifyFive.js, built by tools/pixelifyGlyphs.py) replaces them and must stay first in every pixel stack. app/launcher/launcher.css carries the same data URI."
  - "land('skipped') calls theme.unlock() at once, inside the skipping gesture, so the browser's user activation reaches the audio context even when the player skips during loading."
  - "The whole gate host listens for the click, and a click or tap while the gate is preparing starts playback, not only a click on the Begin button."
dfu: []
tags:
  - front-door
  - intro
  - branding
  - landing
  - fonts
---

# Front Door, Held Title Intro, Brand Mark, and Landing Page

A single front-door menu and held intro backdrop precede the `ARENA2` asset check, pairing sequential idle chunk preloading with Bunnyfall branding and pixel typography rules.

- **Front Door and Held Intro Backdrop:** `src/ui/enhancedMenu.js` serves both skins before `ensureData` in `src/main.js` prompts for `ARENA2`, while `src/ui/enhancedChunk.js` preloads menu chunks one by one via `requestIdleCallback`. `src/ui/introScreen.js` (`TITLE_HELD_TIME`, `requestDraw`) and `src/ui/introCue.js` (`introTitleAt`, `introSunAt`, `introAtmosphereAt`) drive the intro backdrop alongside `IntroTheme` in `src/audio/introTheme.js` (`src/assets/intro/theme.mp3`), disposing WebGL and audio before game boot.
- **Branding and Static Entry Points:** Root `index.html` is a static landing page with zero scripts, dressed as the desktop launcher is (parchment, a `wood.png` rail, the still rabbit, the cube by the Play press and the rabbit hauling the cube by the credits, from `public/art/bunnyfall-decor`; faces from `public/fonts/pixel`), whereas the game runs at `play/index.html`. `src/ui/brandMark.js` exports `BRAND_LOGO_URL`, `BRAND_LOGO_ALT = 'Campfire: Embertales'`, `BRAND_LOGO_OPTICAL_SHIFT = 0.02`, and `brandMark`.
- **Tokens, Support Marks, and Fonts:** `src/ui/enhancedStyle.js` defines `ENHANCED_TOKENS`, `ENHANCED_CSS`, `FONT_DISPLAY`, `FONT_DATA`, and `FONT_BRAND`. `src/ui/supportAsks.js` provides `SUPPORT_ASKS`, `SUPPORT_MARKS_CSS`, `markCss`, and `MARK_BODY_ROWS`, while `src/ui/pixelifyFive.js` exports `PIXEL_FONT_CSS`, `PIXEL_READ_CSS`, and `PIXEL_FAMILIES` with `font-variant-ligatures: none`.
