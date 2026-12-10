---
slug: "custom-paperdoll-looks"
title: "Custom Paperdoll Looks: Skins by Situation or Hand"
domain: "characters"
kind: "subcard"
parent: "characters-paperdoll-and-bodies"
files:
  - "src/characters/skinResolve.js"
  - "src/characters/skinLooks.js"
  - "src/characters/skinSituation.js"
  - "src/characters/customSkins.js"
  - "src/net/skinRiders.js"
  - "src/render/skinSwapPuff.js"
  - "src/ui/skinLooksPanel.js"
  - "src/ui/skinRing.js"
  - "server-account/src/skins.js"
routes:
  - "/v1/skins/looks/get"
  - "/v1/skins/looks/set"
tables:
  - "skin_looks"
related:
  - "characters-paperdoll-and-bodies"
invariants:
  - "`resolveSkin` (`src/characters/skinResolve.js`) is pure: the first matching situation in the order beast, swim, ride, drawn, rest, inside, dungeon, town, night wins, then the character default, then the account worn skin, then the usual paperdoll."
  - "`createSkinLooks` (`src/characters/skinLooks.js`) applies a situation's look only after it has held unchanged for `SKIN_SETTLE_MS` (150 ms), and nothing before `skinsKnown()`. A hand pick applies at once and holds until a different approved rule or fallback wins. Looks cache locally under `bunnyfall.skinLooks.<charId>`, and `currentSkinLooks()` returns the live instance."
  - "`skin_looks` (migration 0232) is read and written through `/v1/skins/looks/get` and `/v1/skins/looks/set`, and a skin ban clears a player's looks."
  - "`peerLook` (`src/net/remotePlayers.js`) keeps showing a peer's previous skin (never one worn before a plain look) for up to `SKIN_HOLD_MS` (8000 ms) while the new art loads, and `skinArtState` reports `failed` when it cannot. `RemotePlayers` keeps drawing the old doll until the new one is composed."
  - "`createSkinRiders` (`src/net/skinRiders.js`) seats a skinned rider on the shipped 3D horse, lifting the doll to the seat, for self and peers, but not in the zoomed-out travel view or first person."
  - "`SkinRing` is an unbound-by-default action, and `skinRing` stays closed while the mode wheel is open. Its last option resumes automatic rules."
traps:
  - "Add new look routes to `ROUTES` in `server-account/src/service.js` as well as the handler, or the service returns `not-found`."
  - "`createOwnPuffGate` (`src/render/skinSwapPuff.js`) limits the TEXTURE.379 swap burst to one for your own change, so a skin change that settles again must not play the effect twice."
tags:
  - paperdoll
  - skins
  - looks
---

# Custom Paperdoll Looks

Each character has a default skin plus rules per situation. The world checks those rules before indoor and outdoor frames take separate paths. `skinSituation.js` reads the world state, `resolveSkin` picks the skin, and `skinLooks.js` applies it once settled and saves it to the account service. Players choose by hand from the Looks button (`skinLooksPanel.js`), `/skin <name>` (`skinCommands.js`, `chatSafetyHost.js`) or the ring. `setLookSkin`, `lookSkinId`, `lookSkinKnown`, `approvedSkins` and `refreshSkins` in `customSkins.js` carry the look to the doll that peers and the inventory draw.
