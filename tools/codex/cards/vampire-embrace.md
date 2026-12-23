---
slug: vampire-embrace
title: "The Embrace: Vampire Players Turning Willing Players"
domain: systems
kind: subcard
parent: balance-arc-lycanthropy-and-vampirism
files:
  - src/systems/vampire/embrace.js
  - src/systems/vampire/embraceHost.js
  - src/net/onlineWorld.js
  - src/net/wire.js
  - src/ui/socialMenu.js
  - src/ui/duelPrompt.js
  - tools/vampireEmbrace.test.mjs
  - tools/embracePairProbe.mjs
routes: []
tables: []
replacesBible: []
related:
  - coop-throw
  - vampire-vitae-blood-and-feeding
invariants:
  - "The offer and its answers ride the `coop` frame (`embrace` with the clan in `n`, `embraced`, `noembrace` with a reason code in `n`). The client sends them only when the relay is `world311` or newer (`relaySupportsEmbrace`, `online.embraceOk`); an older relay closes the socket on unknown coop kinds."
  - "Only the receiver's own client changes the receiver: `takeEmbrace` starts a classic vampirism infection (`startInfection`) with `chosenClan` set, or sets `chosenClan` on a running fever that has none. The turn then follows the classic schedule (dream, fever, death video, waking) and `turnMayProceed` lets it finish without a Court."
  - "The receiver refuses a vampire, another curse or pending curse, a fever already promised to a clan, and a character below level 2. Range is `EMBRACE_RANGE_M` (5 m), checked when offering and again when accepting. An offer lapses after `EMBRACE_ASK_TTL_MS` (60 s)."
traps:
  - "The relay does not check that the offerer is a vampire. That is accepted: the receiver can only change their own character, the same thing a Court lets them choose alone."
  - "The fever is a normal infection, so Cure Disease at a temple still ends it before the turn."
tags:
  - vampire
  - online
  - social
---

A vampire player gets "Offer the Embrace" in another player's peer menu when they stand within 5 m. The other player sees a prompt at the top of the screen (the duel prompt's third slot) naming the bloodline, and can also accept from the peer menu. Accepting starts the fever with the offerer's clan already chosen; declining or letting it lapse tells the offerer.
