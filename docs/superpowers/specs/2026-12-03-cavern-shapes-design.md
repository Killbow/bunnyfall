# Cavern shapes: hall kinds, verticality and rough rock

Date: 2026-12-03. Follows `2026-12-03-deep-caverns-design.md` (Phase 1, built on this branch, not yet merged or live).

## Intent

Phase 1's caverns read as "the old domes, bigger": every hall is one squashed bubble with a few side bubbles and pillars
on one flat floor, and the whole mine falls about 66 m over 500 m, so it plays as a long gentle slope. The owner wants
caverns that feel like Deep Rock Galactic caves: different kinds of hall, real height (cliffs, shafts, ledges), and
irregular rock. Success is a mine that, rendered from outside (`node tools/cavernRender.mjs <dir>`), no longer looks
like a string of beads, and that, walked through, has places you climb, places you drop, and places you look down into.

## Words

- A **zone** is a region of the plan (a `section`): its halls and grottos, entered past the breakable rock wall that
  gates it (Phase 1 puts one in the tunnel into every region after the first).

## Goals

- Four new hall kinds beside today's bubble hall (which becomes the rarer kind):
  - **Chimney**: narrow and very tall, ledges spiralling up its walls.
  - **Ravine**: a long crack, a walkway along one wall, a drop to a lower floor.
  - **Terraced cavern**: wide, stepping down in 2-3 tiers.
  - **Sinkhole**: a hall whose floor opens into the hall below.
- Real verticality, the owner's choice "climb and drop":
  - The **main route is always walkable**: every zone down to the bottom room can be reached on foot, with ramps and
    switchbacks, so a character with poor climbing never gets stuck.
  - **Cliffs** you climb with the climbing skill or jump down from (fall damage).
  - **Shafts** that drop straight down inside a zone: optional shortcuts you climb.
  - **Climbing pays**: ledges and climb-only pockets hold the richest ore.
- Rougher rock everywhere: overhangs, lumpy walls, stalactites from ceilings.
- About **120-200 m** from the mouth to the bottom room (today about 66 m).
- **Fair edges**: drop edges get a low lip of rock, so nobody walks off by accident while fighting; jumping down is a
  choice.
- **Enemies, owner's choice A**: when a player is somewhere they cannot walk to, mine enemies gather below for a few
  seconds, then back off into the dark, and come back when the player is reachable again. Flying enemies still reach.

## Non-goals

- The bottom room (the den) keeps today's shape; it gets its own big hall shape with the boss (Phase 2).
- No new enemy movement (no wall-crawlers): the owner picked "wait, then slink off" over climbing creatures.
- No fixed ladders or ropes at cliffs (the owner rejected that option). The existing rope shortcuts (mouth to every hall
  reached) stay as they are.
- No change to dome mines, the mining minigame, haul receipts or the reset rules.

## Anti-goals (a failure even if it works)

- **A low gallery** (wide, low ceiling, a forest of pillars or stalagmites): rejected by the owner because enemies get
  stuck. For the same reason, **no stalagmites rising from floors** anywhere enemies walk.
- A route to the bottom that needs a climb.
- Enemies crowding forever under a ledge, or a ledge that makes the player unhittable while they shoot down at a stuck
  crowd.
- A fall a player did not choose that kills a level-1 character.
- A mine that a mid-low PC cannot build in a couple of seconds or render smoothly.

## Constraints (facts from the code)

- **Who reads the plan.** `cavernLayout(mineId, reset)` (`src/net/mine/cavernLayout.js`) is pure and runs on the page,
  the relay (`server/src/world/mine.js` via `mineBrain.js`) and the account service (`server-account/src/profHarvest.js`
  via `src/net/mine/mineVeins.js`). The relay reads only counts and identities (sections, chamber ids, walls and
  `weak`, holes and their `ore`/`rich`, rocks' `hp`/`s`/`tunnel`, tunnels' `from`/`to`, `halls.length`). The account
  service reads walls' and holes' **x and z** (vein slots depend on their xz distance). **No server reads any y.** So the
  plan may put things at any height; xz must stay deterministic, as it is.
- **Not live yet.** No cavern has been played; the generator can change freely. All three runtimes must run the same
  generator, so the relay version moves (and `MINE_CAVERN_RELAY_MIN` with it), and the existing guard keeps a newer page
  out of a mine on an older relay.
- **Falls** (`src/scenes/shared.js:698`): damage = `trunc(5 x (d - 5) x (1 - fallLess))`; nothing at 5 m or less. A
  level-1 character has about 33-55 HP, so **11-16 m can kill**. Foes take the same.
- **Climbing** works on any collider triangle, the cavern mesh included (`src/player/climbing.js`, `src/player/motor.js`).
  The enhanced parkour climb needs wall faces with |normal.y| <= 0.64 (within 50 degrees of vertical) and ledge tops
  with normal.y >= 0.64; overhangs do not hold it. Classic climbing has no height cap; enhanced has a grip that lasts
  6-30 s (longer resting still).
- **Enemy walking map** (`src/ai/navBake.js`, `navmesh.js`): baked once from the collider at 0.25 m cells; steps over
  0.4 m or slopes over 35 degrees split it; only parts connected to the player's first position are kept. Nothing
  coarsens it today (`coarsenAgent` is never called). A bigger cavern costs bake time.
- **Enemies never give up today**: a hostile with no path pushes straight at the player forever (`enhancedMotor.js`,
  `enemyMotor.js` giveUpTimer resets while it sees the player). The classic motor refuses to walk off a drop of more
  than about 1.5 m and cannot climb.
- **Flat-floor assumptions on the page** that must go:
  - Lamps and lamp lights, and wall markers and targets, stand at `ch.c[1]` (`src/systems/mine/mineHost.js`).
  - Wave foes spawn from `ch.c[1] + 0.9` and look 4 m down for a floor (`src/systems/mine/mineFoes.js`,
    `sceneMount.js` placeFoeFreely).
  - A rope "reach" needs the feet within 3 m of `ch.c[1]` (`mineRopes.js`).
  - Torches cast from `ch.c[1] + 1.2` (`mineLocation.js`).
  - Drills, ore clusters and hole targets use `hole.at[1]` raw and assume flat ground within about 1 m.
- **Budget** (owner: target mid-low PCs): today's mine is about 140k triangles, built in about 1 s here.

## Approaches

1. **The plan decides the shapes (picked).** `cavernLayout` learns the hall kinds: each hall becomes a set of floors
   (main floor, tiers, ledges, a lower floor) joined by walkable ramps or by cliffs, plus shafts between zones. Every ore
   hole, wall slot, lamp hook and spawn point gets the true height of the floor it sits on. `cavernField` adds the rough
   rock on top. Trade-off: the most plan code, but true cliffs and ledges exist, and the ore on a ledge is really on
   the ledge.
2. **Roughness from rock noise alone.** Keep the plan, sculpt the field harder. Cheap, but it cannot make real cliffs or
   ledges, and ore holes would sit on floors that no longer exist.
3. **Hand-made hall pieces** (authored shapes, rotated and joined). Most control per piece, but heavy authoring and
   little variety.

The owner handed over the how; approach 1 is the call.

## What was decided

### Hall kinds

- Kinds: bubble (today's, rarer), chimney, ravine, terraced, sinkhole. The den is unchanged.
- **Chimney**: a tall, narrow room (much taller than wide). Ledges climb its walls in a spiral; the lowest are reached by
  a walkable ramp, higher ones by climbing between them. The top ledges hold climb-only ore.
- **Ravine**: long and narrow. A walkway runs along one wall (this is the walkable route); the floor of the crack is
  lower. Dropping in is a choice; the far end of the crack climbs out or ramps up.
- **Terraced**: wide, 2-3 tiers stepping down. The main route ramps between tiers; the tier edges are cliffs you may
  jump or climb.
- **Sinkhole**: a hall with an opening in its floor, carried down as a shaft to a lower floor of its own in the same
  zone (never through another hall's ceiling: a ceiling is an overhang nobody can climb). The walkable route goes round
  and down by tunnel; the hole is the shortcut, climbed down its wall like any shaft.

### Heights

- **Jump-down cliffs are at most about 8 m** (about 15 damage, survivable at level 1). This lowers the 4-12 m first
  proposed to the owner, because 11-16 m kills a level-1 character. Anything taller is a climb-only cliff, with a lip.
- **Shafts are 15-40 m**, stay inside one zone (owner's choice: no shortcut skips a rock wall, so every rock wall
  still has to be broken to go deeper, and the relay needs no new rule), are optional, and are climbed. Zones are made
  tall enough to hold them. Their top edge has a lip.
- **Rest ledges about every 8 m** on every climb-only face (shafts, chimney walls, tall cliffs; owner's choice): a slip
  or an empty grip drops a climber at most about 8 m, which a level-1 character survives, and the enhanced climb's grip
  recovers on them. No climb-only face runs taller than about 8 m without one.
- **Lips**: a low rock rim (higher than the 0.4 m an enemy steps, low enough to hop) along drop edges. They also keep
  walking enemies from wandering off.
- **Climbable faces**: cliff and shaft walls stay within 50 degrees of vertical with no overhang, so both climbing
  systems hold. Overhangs and the roughest rock go on ceilings and on walls nobody needs to climb.

### Ore, walls, lamps and the rest

- Holes, walls, lamp hooks and spawn points carry the y of the floor they sit on; the page stands everything at its own
  y (no more `ch.c[1]`).
- **Ledges and climb-only pockets get the richest ore**: the top tier of the zone's ores and the highest `rich`. This
  is the drill holes only (rolled in the plan). Wall veins stay as they are: their materials are rolled in
  `src/net/mine/mineVeins.js`, which the account service runs, and stay section-based.
- `mineVeins` drops a wall slot with a hole within 2 m in x and z, whatever the heights, so floors stacked over each
  other keep their walls and holes apart in xz, or slots vanish on the other floor.
- Wave foes spawn on the chamber's main floor (a plan spawn point on the walkable route), not around its centre.
- A hall counts as reached (for the ropes) from any of its floors.
- Rock walls (the breakable ones) and rope shortcuts work as now.

### Rough rock

- Stronger, warped noise on walls and ceilings; overhangs; stalactites hanging from ceilings.
- Floors stay walkable near routes, ore and spawn points (bounded floor noise), so drills, ore and lamps sit right.
- No stalagmites or floor pillars on walkable floors (anti-goal).

### Enemies when the player cannot be reached

- New, for mine foes only: when a foe has had no walkable path to the player for a few seconds, it backs off to a spot
  on the walkable route out of the player's sight and waits; when the player is reachable again, it comes back.
- Flying foes keep chasing.
- Works with the enhanced motor (path search) and the classic one.

### Size and cost

- About 120-200 m from the mouth to the den; zones fall further, and sinkholes and shafts make the drop visible.
- **At most 300k triangles per mine** (the owner's call, 2026-12-03: 300k are fine) and a build under about 2 s on a mid-low PC; roughness gives way before the
  budget does.
- **Torches scale with hall size**: today's 3 m torch lights a bubble room but is lost in a 40 m hall (seen in
  the browser check). Bigger halls get more torches along their walkable route. This is a builder call, written here
  so the owner sees it.

### Checks the work must pass

- `node tools/cavernRender.mjs` shots for a spread of seeds, each new kind seen at least once.
- Per hall kind, a headless check that a wave spawns on the walkable floor and its foes can walk to a player standing
  on the main route, and that a player on a climb-only ledge sees foes back off.
- Each hall kind's climbable faces measured against the 50-degree rule; every jump-down drop measured at 8 m or less.
- The walkable route from the mouth to the den checked on the plan (grade and step limits).
- Triangle count, build time and the enemy walking-map bake time logged for the seeds checked.
- The relay probe (`tools/mineRelayProbe.mjs`) still passes.

## Left to the builder

- Exact sizes, counts and the mix of hall kinds; how the plan represents floors, tiers, ledges, cliffs and shafts.
- How kinds are chosen along the route (any kind may appear in any zone except the den's).
- The noise and stalactite method, as long as climbable faces and walkable floors keep their limits.
- How the "no path" state is detected for the classic motor, and where foes retreat to.
- Whether the walking-map bake needs coarsening for the larger caverns (measure first).
