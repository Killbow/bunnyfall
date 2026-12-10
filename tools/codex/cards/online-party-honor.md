---
slug: online-party-honor
title: "Party Honor, Skill XP, and the Honor Shop"
domain: multiplayer
kind: subcard
parent: online-coop-overview
files:
  - src/party/honorLaw.js
  - src/party/partyWorld.js
  - src/characters/skills.js
  - src/net/wire.js
  - src/net/social.js
  - src/ui/socialPanel.js
  - server/src/message/frames/party.js
  - server/src/social/honor.js
  - server/src/social/accounts.js
  - server/src/social/honorShop.js
  - server-account/src/honorDecor.js
  - src/homes/honorShopLaw.js
  - src/homes/honorShopArt.js
  - src/homes/honorShopWorld.js
  - src/net/honorShopProof.js
  - src/ui/decorPanel.js
  - tools/honorShopRooms.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - honor-and-progression-budgets
  - online-coop-party-quest-trade-and-ally-cast
  - classic-skill-advancement-and-leveling-order
invariants:
  - "The hub credits one account-wide Honor point per ten accumulated eligible minutes."
  - "Both members must be within 30 meters, share a scene and layer, and have moved, looked, or acted within two minutes."
  - "Honor Shop purchases are permanent account unlocks. The relay signs them, and the account service verifies new online placements and aura redemptions."
  - "Each eligible teammate adds 50% of the original skill tally after existing skill rules determine eligible credit, two teammates at most (x2.0); the hub sends its own capped figure as `m` (R5.2, see honor-and-progression-budgets)."
  - "The decorator shows the Honor Shop where honorShopRoom(room) holds: an online home or hall, a Caravan or Royal Caravan room, a bought house or a ship; never a yard or a template. Caravan rooms, houses and ships keep honor pieces in the save as their other pieces, with no account check. The Wayfarer Lantern marks the travel map only from an online home or hall (a room with mapId and buildingKey)."
  - "The decorator reads the social state through `deps.social`, which worldModes takes from `host.social`; world.js passes `social: () => social` to createWorldModes. Without it the Honor Shop tab and the Friends/Party access lists stay empty."
  - "At most HONOR_POINTS_DAY_MAX (48) Honor points are credited per account per UTC day."
traps:
  - "Outdoor room poses use 40 native horizontal units per meter. Heights and regular interiors use meters."
  - "Honor coordinates and activity samples are private to the relay. The client expires eligibility when hub updates stop."
dfu: []
tags:
  - party
  - honor
  - skill
---

# Party Honor, Skill XP, and the Honor Shop

The party socket sends a periodic pose sample even while standing still. The hub measures active time from its own clock and saves the Honor balance and partial progress on the social account. The latest party socket speaks for the account. The Party panel shows the balance.

The client also checks the nearby party bodies before applying the hub's skill XP bonus, and never applies more than the hub's own figure. The boost applies to skill tallies, including eligible tallies above the skill soft cap.

The Honor Shop is part of the Decorate panel for online homes, halls, caravan rooms, bought houses and ships. Its page shows the balance, how Honor is earned (one point per HONOR_POINT_MS together), and each reward as a card with its picture, what it does, its cost and how much more Honor it needs. The Wayfarer Lantern marks one selected building per client account and verifies its presence before free travel. The Party Map Table renders the world with friends whose party or traveller location is visible. The Hearthfire Aura joins the player wardrobe when redeemed through the shop.
