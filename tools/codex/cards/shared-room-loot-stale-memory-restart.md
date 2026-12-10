---
slug: shared-room-loot-stale-memory-restart
title: "Shared Room Loot Stale Memory Generation Restart"
domain: online-coop
kind: subcard
parent: shared-room-loot-champion-base-overview
files:
  - src/items/roomLootHost.js
  - src/scenes/dungeonContext.js
routes: []
tables: []
replacesBible:
  - "01-Overview/bugs/Field-Bugs-2026-10-25b.md"
related:
  - shared-room-loot-champion-base-overview
  - online-coop-shared-dungeon-and-interior-rooms
invariants:
  - "A host holding an unmatchable saved container record with no live peer calls restartStaleContainer: clears staleMemory and _lootUnreadable, resets the container to its unborn state, and bumps _roomNextGen past the stale generation."
  - "bodyGeneration = max(death time, _roomNextGen); newer generations supersede older ones on every client."
  - "roomTakeSeat restarts held stale records when a joiner becomes host, unless a readable record arrived."
  - "A body in _retyping is not restarted; its record lands after the rebuild."
traps:
  - "Solo players hit this when sharedWorld memory differs from the current roll (crossing level 3 between visits, or an update changing the base chain)."
  - "Live peer mismatches and saved room records on non-host clients are not read."
dfu: []
tags:
  - room-loot
  - shared-world
  - generations
---

# Shared Room Loot Stale Memory Generation Restart

When persisted `sharedWorld` room memory carries a container record whose base signature `h` no longer matches the current roll, `src/items/roomLootHost.js` and `src/scenes/dungeonContext.js` allow the room host to supersede the stale memory generation rather than leaving the container permanently unreadable.

## Stale Memory vs. Live Peer Mismatches

Solo and returning players encounter stale memory records when crossing `CHAMPION_MIN_LEVEL` (`3`) between dungeon visits or after an update modifies the deterministic base loot chain. Live records arriving from an active peer, as well as memory records held on non-host clients, remain marked `_lootUnreadable`.

When the host holds an unmatchable memory record with no active peer, it invokes `restartStaleContainer`. That helper clears `staleMemory` and `_lootUnreadable`, resets the container to unborn state, and advances `_roomNextGen` past the stale generation. A corpse calculated with `bodyGeneration = max(death time, _roomNextGen)` then broadcasts a higher generation that supersedes older terms on every client. Any body currently in `_retyping` skips the restart until its rebuild finishes, and `roomTakeSeat` restarts held stale memory records whenever a joiner promotes to host unless a readable record has already arrived.
