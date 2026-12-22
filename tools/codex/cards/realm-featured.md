---
slug: realm-featured
title: "Featured Note on Notices of the Realm"
domain: ui
kind: subcard
parent: quest-engine-overview
files:
  - src/ui/realmFeatured.js
  - src/ui/worldEventsBoard.js
routes: []
tables: []
related:
  - story-arcs
invariants:
  - "Content calls `registerFeaturedNotice({ id, order, content, isOn, heading, kicker, body, line, action })`; the board shows the first switched-on note by order across its top."
  - "`line(world)` gets what the board heard this session (`sentinel`, `cannon`), so a note can name a realm outcome without asking the server again."
  - "The board opens itself once a session, and again on a device whose last seen featured id (localStorage `campfire.eventsBoard.featuredSeen`) differs from the one featured now."
  - "A note's action is the window's one primary button; the foot's To the road and the Discord link step down while it shows."
traps:
  - "Every part of a note is read inside a try: a note that throws is drawn without that part and never breaks the board."
  - "The board redraws every 1.5 s, but not while a press is busy, so an action's promise keeps its button."
tags:
  - ui
  - events
  - story
---

# Featured Note

Notices of the Realm (`worldEventsBoard.js`) is the first window a returning player sees. The featured slot lets a story beat, such as Chapter III's opening quest, sit above the standing event notes with one action that takes the player there.
