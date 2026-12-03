---
slug: characters-race-dolls
title: Race Dolls for the Extra Races
domain: characters
kind: subcard
files:
  - src/characters/raceDolls.js
  - src/characters/raceDollTable.js
  - src/ui/paperDoll.js
  - src/ui/paperDollBack.js
  - src/ui/chargenArt.js
  - src/ui/hudLarge.js
  - src/net/remotePlayers.js
  - src/net/wire.js
routes: []
tables: []
invariants:
  - "Each race doll body is the exact size of the body of the race it borrows art from (its artRace) and is drawn at that body's offset, so the borrowed race's armor and clothing records still fit it."
  - "dollRaceOf returns a chosen look race first, then a peer's dollRace, then the entity's own race when it has dolls, else artRaceOf, so races without dolls draw exactly as before."
  - "The look field dr is omitted when the doll race equals the art race, so a look without it keeps the bytes and cache key it always had; race on the wire stays the art race."
  - "hasOwnDoll tests own keys only (Object.hasOwn), because dr comes from peers."
traps:
  - "The doll race keeps the art race's morphology through the copied template, so deps.race may be the extra race without changing armor archives."
  - "A head's rect may start above the classic head box (long ears); it is a top-left corner on the 110x184 doll, not a classic offset."
tags:
  - paperdoll
  - races
  - chargen
  - art
---

# Race Dolls for the Extra Races

Imperial, Lilmothit, Lungaris, and Orc have their own paperdoll art in `public/art/bunnyfall-race-dolls/`: ten heads per sex (`<race>-<f|m>-head<i>.png`) and bodies in underclothes (`-1`) and without (`-0`). `RACE_DOLL_TABLE` (`src/characters/raceDollTable.js`, generated with the art) holds each head's rect and the body tone each face is drawn on, since the bodies are tinted to match their heads.

`loadArtSet` (`src/ui/paperDoll.js`) loads the art as RGBA `alt` pictures over the borrowed race's classic or Paperdoll Enhanced art, the way Rox's Argonians are drawn. The character creation face picker (`loadFaceSet`) and the large HUD portrait use the same heads. Peers see them through the look's `dr` field. The back view colors a head by the ring just inside its edge, past the dark outline the drawn heads carry.
