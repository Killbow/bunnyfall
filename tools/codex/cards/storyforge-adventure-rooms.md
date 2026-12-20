---
slug: storyforge-adventure-rooms
title: "Storyforge: Adventure Rooms and Admission"
domain: multiplayer
kind: subcard
parent: poi-editor-and-approvals-overview
files:
  - src/net/storyforge/adventureRoom.js
  - server/src/worker/entry.js
  - tools/adventureRoom.test.mjs
  - docs/archive/renaissance/STORYFORGE.md
routes: []
tables: []
related:
  - storyforge-project-capabilities
invariants:
  - "An adventure run has its own relay room, adv: and a 16-hex run id (ADV_ROOM), keyed the way Elite Breach keys eg: rooms."
  - "While ADV_ROOMS_LIVE is false, the relay entry refuses every adv: key with 404 'no such adventure', well-formed or not, so no run key reaches a plain Room that admits anyone."
  - "advAdmitRefusal checks a verified order's claims: kind advadmit, s equal to the asking account, ar equal to the room's run. Signature and expiry stay with verifyOrder (identityToken.js)."
traps:
  - "The relay hands any key with an unknown prefix to a plain Room with no admission check. Do not open adv: rooms (ADV_ROOMS_LIVE) before a room brain verifies advadmit orders, and add advadmit to ORDER_KINDS with its own field rules at the same time."
  - "Location rooms (dungeon:, interior:) are keyed by map id alone; they isolate nothing between groups."
---

The hybrid Storyforge model sends a party from the shared world into an isolated adventure space and back. That space
is one relay room per run. This card covers the key law and the admission check (roadmap SF3, Storyforge 0.1); the
room brain, the `advadmit` order issued by the account service and the run registry with pinned revisions come in
Storyforge 0.3. The relay change needs a relay deploy to take effect on the live server.
