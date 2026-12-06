---
slug: rp-storyteller-tools
title: "RP Storyteller Tools: NPC Lines, Narration, Scene Notes, Sounds, Music, Handouts, Beacons, Grants"
domain: multiplayer
kind: overview
parent: null
files:
  - src/net/storytellerLaw.js
  - server/src/social/storyteller.js
  - src/net/onlineFrames/story.js
  - src/rp/storyteller/storytellerHost.js
  - src/rp/storyteller/storyCommands.js
  - src/rp/storyteller/storyParchment.js
  - src/rp/storyteller/storyBeacons.js
  - src/rp/storyteller/dmPanel.js
  - src/rp/storyteller/dmLines.js
  - src/net/storytellerClient.js
  - server-account/src/storyteller.js
  - server-account/src/routes/storytellerRoutes.js
  - server-account/migrations/0248_storyteller_grants.sql
  - server-account/migrations/0249_scene_beacons.sql
  - src/audio/music.js
routes:
  - /v1/staffcmd/storyteller
  - /v1/staff/storyteller
  - /v1/beacons/list
  - /v1/beacons/open
  - /v1/beacons/close
tables:
  - scene_beacons
related:
  - staff-panel-overview
  - rp-dm-tab
invariants:
  - "Rights: `storyRight(a, nowS)` is true for the `dev` or `dm` glyph (the /dm roles) or a token claim `sy` (the grant's end, unix seconds) still in the future. The mint signs `sy` from `players.storyteller_until`; the relay copies it onto the attachment in `_named` and `helloFrame`, so a new grant needs a reconnect (the game relinks once when the relay refuses and the account holds one)."
  - "One relay frame `t: 'story'`, kinds npc, narrate, scene, sound, music, handout, ask; `storyIn` on the wire, `storyOut` in the game. Anyone may `ask`; the rest need rights. Scene notes and music live in room storage `story:here` for STORY_KEEP_MS (6 h)."
  - "NPC lines and sounds fan out by `inRange` from the given place `p` (wire coordinates); the game keeps an NPC line only within CHAT_SAY_RANGE of it. The ChatLog line carries `npc: { name, pos, by }` and `onNpcLine` tells listeners (speech bubbles)."
  - "Narration (`/narrate`, STORY_NARRATE_MAX 400) fans out like an NPC line but carries no name; the game shows it as a Local line marked `dm` within SOUND_RANGE of `p`."
  - "A handout's optional `f` names its sender: absent keeps the storyteller's character name, `''` sends none, any other name passes `storyNpcName`. Players never see the storyteller behind a chosen sender."
  - "Scene music holds the track with `music.hold(record)`: every other ask plays it and stop/fade wait until `hold(null)`."
  - "Beacons: one standing per player, 4 h (`BEACON_HOURS`), storytellers up to 24 h; author, staff or a /dm role closes one; others hide it locally. Text masked on the service."
  - "Switch: `storyteller` in src/mods/contentOff.js (client and relay)."
tags:
  - rp
  - storyteller
  - beacon
---

# RP Storyteller Tools

Chat commands in `storyCommands.js`: `/npc`, `/narrate`, `/scene`, `/sound`, `/music`, `/handout [from "Name"]`, `/beacon`, `/storyteller` (help, or staff lending: `/storyteller <player> <hours>`; the staff panel's "Lend storyteller tools" does the same with an audit row). The host is built once in `scenes/world.js`; the chat box asks `storytellerCommand` first in `net/onlineSessionWorld.js`. It asks the relay what its room holds whenever the area session's room changes, so anyone entering sees the scene note once as a parchment toast and hears the scene's music. The chat box's DM tab sends these same commands (card rp-dm-tab). Beacons ride the held map's festival list as `beacon:` marks painted red by `inkMap.js`.
