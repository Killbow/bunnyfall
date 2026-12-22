---
slug: embertales-last-watch
title: "Embertales Chapter III: The Last Watch"
domain: quests
kind: overview
files:
  - src/quests/files/ET01.js
  - src/systems/embertales/lastWatchLaw.js
  - src/systems/embertales/lastWatchHost.js
  - src/systems/embertales/lastWatchMeshes.js
  - src/systems/embertales/embertalesFoes.js
  - src/world/wild/cromwarkHost.js
  - src/systems/questlines/qlActs.js
  - src/mods/contentOff.js
  - src/professions/expeditionItems.js
  - src/items/hoodedLantern.js
  - src/systems/embertales/dispatchNotice.js
related:
  - sentinel-garrison-event
  - quest-files-law
invariants:
  - "ET01 loads only while `quests.embertales` is on. The host starts it when a character first comes within 14 m of the courier beside Sentinel's envoy. It has no giver."
  - "Stages are courier, bell, road and back. Each waits for an act from qlActs.js (`watch-courier`, `watch-bell`, `watch-cover`, `watch-brace`, `watch-back`). In the road stage, any one of three ways ends it: the survivor brought to the camp, the cart braced, or the Judge (foe row 3136 `Cromwark_judge`, embertalesFoes.js) defeated."
  - "The bell's volley is three line zones drawn and landed by legend/legendZones.js. The first lands through the cart, breaks it and hurts no one. The other two are laid through where the player stands when their warning starts. Each warns for at least 2 s. A strike takes 18% of most health and never the last point."
  - "Walking more than 45 m from the bell, or dying, cancels the volley. Ring again to restart."
  - "The way a character chose is kept in local storage per character id (`bunnyfall.embertales.lastWatch.<id>`). The post shows it afterwards: the survivor at the camp, the braced cart, or a lit lantern at the bell."
  - "Expedition crafting: carpentry recipes `cartbrace:pine` (template 691) and `hoodedlantern:pine` (classic Lantern 248, minted by items/hoodedLantern.js, bound) are kind `expedition` and roll no quality. The cooking dish `watchstew` (template 689) drinks a plain Resist Frost when eaten (cookItems.js dishUse)."
  - "The cart takes a Cart Brace from the pack or a plank from the supply crate. The hand-in gives a Hooded Lantern if none is carried."
  - "The featured dispatch (dispatchNotice.js) shows the Sentinel vote end date from the envoy's status and never a winner while the vote runs."
traps:
  - "A quest-file act objective counts acts from its first check, which is the quest's start. The host notes each act only while its stage runs."
  - "The way is not saved with the character. On another browser the quest can be offered again."
  - "The quest does not read the Sentinel vote, so it plays the same while the vote runs."
tags:
  - embertales
  - quest
  - cromwark
---
