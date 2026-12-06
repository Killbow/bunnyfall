---
slug: bestiary-kit-overview
title: Bestiary kit
domain: combat
kind: overview
files:
  - src/bestiary/bestiaryLaw.js
  - src/bestiary/registry.js
  - src/bestiary/install.js
  - src/bestiary/kitNames.js
  - src/bestiary/entries.js
  - src/mods/contentOff.js
  - src/net/foeBounds.js
  - src/poi/poiLawV2.js
  - src/tools/staff/pages/bestiary.js
  - src/tools/staffCommandsHost.js
  - tools/bestiaryCheck.mjs
routes: []
tables: []
related:
  - bestiary-moves-and-combos
  - bestiary-pictures
  - bestiary-swaps
  - magebreaker-sentinel
invariants:
  - "A kit enemy is one file in src/bestiary/enemies/ plus one line in registry.js FILES and one t() line in kitNames.js. Ids are 3200-3583 and archives 9600-9899; only the Sentinel keeps its legacy 3144 and 9949."
  - "enemyProblems (bestiaryLaw.js) refuses a file outside its level's health and damage ceilings (KIT_CEILINGS, copied from FOE_BOUND_ROWS and ENEMY_BASICS); a boss is spared the damage ceiling."
  - "Every file has a switch, `bestiary.<slug>` in contentOff.js BESTIARY. Switched off, it never swaps in, is no /spawn name, and the relay refuses its records (foeStatsRefusal)."
  - "foeStatsRefusal refuses any kit-range id with no switched-on file; a file's bounds come from its body (FOE_BOUND_ROWS registry rows)."
traps:
  - "registry.js is read by the relay: keep it and the enemy files pure data, no DOM, no t()."
  - "tools/bestiaryCheck.mjs runs in npm run check: every named picture must exist under public/."
tags:
  - enemy
  - bestiary
  - content
---

installBestiary (scenes/shared.js) turns each switched-on file into an ENEMY_BASICS row, a career borrowed from its classic `base`, and its pictures. The staff Bestiary page lists every enemy from entries.js (classic, Expansion, one-offs, kit) and spawns one through the game's /spawn by way of the staff dock.
