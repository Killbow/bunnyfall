# Design notes: Systems

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/systems/royalWagon/royalRoomDraw.js`

ROYAL CARAVAN (2026-12-02): the royal room's per-frame pieces. The interior frame draws the room's opaque block, then
the game's own sky over what nothing claimed (worldModes.js, under royalWagonHost.js skyIndoors), then this: the
dome's brass ribs, the Star Reader's four rings each turned by elapsed time about the sphere's centre,
its core, and last the dome's glass: opaque star glass that lights itself, the Nowhere Tavern's night sky. The reader's pedestal stands in the room's block (caravanRoomHost.js),
where it collides and shows on the automap, so it is not drawn here. The brass lantern over zone B
(royalDecorModels.js) is drawn after the ribs, opaque and casting no shadow, its light at its glass's heart. The
meshes go up once per room entry and are released on leaving (world.js onInteriorLeave -> leaveRoom) or when another
room or renderer takes their place. Two lights: a warm
lantern over zone B (zone A has the block's hanging lantern) and the core's glow, its strength the core's pulse.
STARGAZING (phase B): while the player gazes, the lantern burns at GAZE_DIM and the core at GAZE_GLOW over its pulse;
lights only, the rings keep ringTurns(t).
