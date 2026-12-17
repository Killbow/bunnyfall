---
slug: rp-profile-who-you-are
title: "RP Profile, RP Status, and Relationships"
domain: multiplayer
kind: overview
files:
  - src/net/rpProfileLaw.js
  - server-account/src/rpProfile.js
  - server-account/src/routes/rpRoutes.js
  - src/net/rpProfileClient.js
  - src/rp/rpProfileHost.js
  - src/rp/rpRoster.js
  - src/ui/rpStoryView.js
  - src/ui/rpProfileEditor.js
  - src/ui/profileWindow.js
  - src/ui/nameLayer.js
routes:
  - "/v1/rp/profile/save"
  - "/v1/rp/profile/read"
  - "/v1/rp/status"
  - "/v1/rp/relation"
  - "/v1/rp/report"
  - "/v1/rp/looking"
  - "/v1/rp/staff"
tables:
  - rp_profiles
  - rp_relations
  - rp_reports
related: []
invariants:
  - "A profile is keyed by the realm character id; other players look a profile up by that id or by the relay-vouched account (`sub`) plus the name the player shows."
  - "Profile text and relationship notes are masked by `maskText` on save and capped per field by `RP_FIELDS`; writing them takes a linked account."
  - "The pose's `rs` (1 IC, 2 OOC, 3 Looking for RP, 4 Busy, 5 AFK) is omitted at 0 and dropped by `validPose` when the `rpProfile` switch is off."
  - "Relationships are one-sided; `mutual` is shown only when both rows are public."
  - "RP7: rpRead answers `rp-none` (as for no profile) to an account the owner blocked, and rpLooking leaves such profiles out (tools/rpProfileBlock.test.mjs). The inspect window opens on Story with the peer's doll as a portrait (rp/rpPortrait.js)."
traps:
  - "`/v1/rp/profile/save` reads up to `RP_BODY_BYTES`, set in index.js's body-size ternary; the default 4 KB is too small."
  - "Busy and AFK are not restored on a new session (`rpStatusKept`)."
tags:
  - rp
  - profile
  - story
  - relationships
---

# RP Profile, RP Status, and Relationships

**Profile.** `/story` (or Write my story on your own roster name) opens `rpProfileEditor.js`: tagline, age, homeland,
faith, appearance, story, personality, likes, dislikes, hooks, and OOC notes (pronouns, preferences, limits). Saved with
`/v1/rp/profile/save` into `rp_profiles` (migration 0241).

**Story tab.** `profileWindow.js` asks `setProfileStoryTab`'s provider (`rpProfileHost.js`) for a Story tab node. A
view marked `storyOnly` (opened by `/story <name>` or Read their story) shows the story alone under the head.

**Status.** `/status <word>` or the RP status row sets it, sends it on the pose, and stores it with `/v1/rp/status`. The
overhead name tag shows it under the name. Looking for RP marks roster rows (`rpRoster.js`), using the pose of nearby
players or the `/v1/rp/looking` list.

**Relationships** (`rp_relations`, 0242): added from another player's Story tab.

**Safety.** Report from the Story tab (`rp_reports`, 0243). Staff run `/story reports`, `/story clear <name>`, and
`/story close <n>`. Viewers hide a story locally.
