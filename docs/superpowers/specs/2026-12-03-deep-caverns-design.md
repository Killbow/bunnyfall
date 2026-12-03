# Deep Caverns: winding caves, rock walls, the cavern boss, the kit ladder and the mech companion

Date: 2026-12-03. Status: design, awaiting the owner's approval.

## Intent

Bunnyfall's wild mines (card `caverns-mines-overview`) are a chain of domed chambers on tubes, 4 to 6 sections
downhill. They work, but every mine feels the same, and players who have mined for months sit on thousands of ores with
nothing that scales to spend them on (today's sinks: Cartographers' contracts and titles, ore sales for Argents, ship
refits, crafting).

The owner wants mining to be **fun to explore** and to give **an endgame for people with thousands of ores**:

- Caves that feel like Deep Rock Galactic's: large, winding, expansive, vertical, never the same shape twice.
- Rocks that block the way forward and are broken with melee.
- A boss at the bottom that you kill by mining parts off it with the existing hand-mining minigame ("would be so
  funny" - it should be a bit silly and fun, not grim).
- Things that use procedurally generated 3D models.
- Ore upgrades: a small kit ladder for miners, and a mechanical pet companion that follows you, shoots enemies
  alongside you, and is upgraded with large amounts of ore. The mech is a show-off reward as much as a fighter.

## Goals

1. Replace the dome-and-tube mines with large winding caverns carved from a rock volume.
2. Rock walls at chokepoints (and over side pockets) that any melee weapon breaks, shared by everyone in the mine.
3. A boss den at the bottom of every cavern; the boss is beaten by mining its ore parts off with the hand-mining act.
4. A small kit ladder (3-4 ore-bought upgrades) that makes caverns easier.
5. A mech companion, built and upgraded with ore and rare boss parts, taking one companion slot.
6. Wall, boss and mech models built in code (procedural), no new hand-made art required.

## Non-goals

- Fully diggable terrain (DRG's digging anywhere). The rock walls are the digging.
- A second mine generator kept alive long term. The dome generator survives only as a rollback switch until the new
  caverns are proven (see Rollout), then is removed.
- New ores or a new ore tier. Caverns use today's ores, depth tables and signature regions.
- Changing the motherlodes, surface nodes, or Society contracts.

## Anti-goals (would make this a failure even if it works)

- Entering a mine freezes the page or makes the game unplayable on the group's ordinary machines.
- The cave is different for two players in it, or for the relay (veins, walls or boss parts disagree).
- The mech trivialises combat: a fully upgraded mech should be clearly stronger than a top thrall, not stronger than
  the player.
- The endgame is "whoever has the biggest ore pile wins" with no reason to go down: the top mech steps must need
  boss parts.
- The boss is a damage sponge fought with weapons. It must be fought by mining.

## Constraints from the codebase

- **One pure layout, three readers.** `mineLayout(mineId, reset)` is a pure function the client, the relay
  (`server/src/world/mine.js`, `MinePart`) and the account service (`mineVeinOf` in `server-account/src/profHarvest.js`)
  all compute, drawing rolls in the same order. The new plan must stay pure, cheap, and identical across all three.
  The relay and the account service never build geometry.
- **Vein keys.** Cave veins are `cvein:<mine>:<reset>:<slot>`; slots run in one order over the mine.
  `MINE_VEINS_PER_DAY` (150) and the haul receipts (`mineReceipt.js`, `/v1/mine/haul`, `mine_hauls`) keep working.
- **Stability by section.** `mineBrain.js` keeps stability, caps, warnings, alarm and drills per section and chamber
  indices (`s`, `c`). The new plan keeps a section/region index so the brain's rules carry over.
- **Relay gate.** `MINE_RELAY_MIN` gates the client; the new frames and state shape need a bump.
- **Saves.** A mine save lands outside at the mouth (`src/saves/mineSaveLanding.js`); unchanged.
- **Companions.** All companion kinds share `COMPANION_SLOTS` (3) in `src/characters/companionSlots.js`; followers are
  placed by `src/systems/naval/crewAshore.js`. Thrall strength scales with quality (`thrallHost.js`: max health
  `x (1 + quality/200)`, ranks I-V by `thrallRank`).
- **Procedural meshes.** `src/world/eliteGates/meshKit.js` (`createMeshKit`) already builds the mine shell and the drill
  (`mineDrillModel.js`) in code.
- **House rules (CLAUDE.md).** New subsystems go in their own modules wired by the existing hosts (check
  `node tools/worldBudgetCheck.mjs`); new account-service routes go in `ROUTES` in `server-account/src/service.js`
  (`node tools/routesCheck.mjs`); new SQL is a numbered migration (next after `0249`); codex cards updated or added
  (`npm run codex:check`); a `CHANGELOG.md` line per player-visible phase; `npm run check` before a push.

## Approaches considered

For the cave's shape (the owner picked **A**):

- **A. Carved rock volume (chosen).** A 3D field of rock; the plan's areas and passages are carved out of it with
  noise; the mesh is extracted per chunk (marching cubes or an equivalent). Gives real overhangs, pillars, shafts,
  ledges and stacked caves. Most new code; meshing must run off the main thread.
- **B. Bigger, lumpier domes and tubes.** Reuses `mineModel.js`, low risk, but stays "domes on a string", which is
  what the owner wants gone.
- **C. Layered floors.** Height-mapped floors stacked in levels; easy collision, but no real overhangs and fake
  shafts.

Build order (agreed): **1 caverns + rock walls, 2 boss, 3 kit ladder, 4 mech.** Each phase ships and is tested on its
own.

## The design

### Phase 1: Caverns and rock walls

**Plan and shape are split.**

- *The plan* (`src/net/mine/`, pure, shared): a graph of **areas** (big open caverns, small grottos, vertical shafts)
  joined by **passages** (winding tubes, squeezes, ramps), grouped into **regions** that play the role today's sections
  play (stability, alarm, depth ore table, signature ore past the shallows). It also places the mouth, vein slots,
  rock walls, drill holes, and the boss den at the deepest region. Everything a server needs (indices, positions,
  ores) comes from the plan alone.
- *The shape* (`src/world/mine/`, client only): a signed-distance or density field built from the plan (areas as
  noisy blobs, passages as noisy swept capsules, plus a few pillars/overhang subtractions), sampled on a grid and
  meshed per chunk in a Web Worker. The same chunks give the collider triangles (replacing `mineColliderTris`).
  Wall-placed things (veins, holes) are snapped to the meshed surface on the client; the plan's positions are the
  truth for distance checks.

**Feel targets** (the builder tunes the numbers):

- Several large caverns per mine, at least one tall enough to feel huge, with ledges and a way down that is not one
  straight slope. Passages wind in 3D (up as well as down). The bottom is the boss den.
- Roughly 2-3x the walking length of today's mines; a careful trip to the bottom and back is a session's evening, not
  five minutes.
- The layout reshuffles on each reset as today.

**Rock walls.**

- The plan places walls in passages: some across the main way (you must break them to go deeper), some sealing side
  pockets with richer veins.
- A wall has hit points in the relay's mine state. Any melee hit on it sends a new `mn` word (e.g. `smash`) with the
  wall id; the relay applies damage from a weapon-tier table, rate-limited by the existing token gate, so damage is
  not taken from the client's word blindly. When a wall's HP reaches zero it is broken for everyone (fanned in the
  state), its collider and mesh go, and rubble remains.
- Each hit costs a little of the region's stability (like a strike) and adds alarm noise. Smashing through recklessly
  can bring the roof down; shoring still matters.
- Walls reset with the mine.
- The wall model is procedural: a lumpy rock plug fitted to the passage's cross-section, with cracks that grow as HP
  drops (visual stages).

**Carried over:** shoring with planks, warnings and collapse, the alarm and waves, strays, lamps, the drill and its
hopper, hauls and receipts, Surveyor's ore list, signature regions, the V map and Travel marks for mouths.

### Phase 2: The cavern boss

- One boss per cavern, in the den at the bottom; it wakes when a player enters the den and fights once per reset.
  Placeholder name: **the Lode Warden** (owner to name).
- **It is fought by mining.** Its body carries several ore parts (e.g. 4-6: shoulders, back crystals, arms, core).
  Each part is a target for the existing hand-mining act (`src/professions/mineAct.js`): aim at the glints, strike on
  the beat. A part's strike count comes from its ore tier as for veins. A finished act breaks that part off.
- Each part broken weakens it (removes an attack, or armour, or slows it) and drops ore. The core opens only when the
  other parts are gone; breaking the core kills it.
- It attacks while you mine, so friends protect the miner or each take a part. Weapons do not hurt it (or only stagger
  it); mining does.
- **The relay owns the fight state**: which parts are broken, by whom, and whether the boss is dead, in the mine state.
  Part breaks are claimed like vein strikes. The boss's movement and attacks are run by one client (or the relay) and
  shared; the builder picks the simplest way consistent with how mine foes run today.
- **Rewards.** Every kill: ore from each part (by depth table, more for rich mines), and Society Survey Seals or XP
  as the builder sees fit. **Low chance**: a rare **mech part** item (needed for the mech's top steps). Rewards are
  paid through a relay-signed receipt, the way hauls are, so the account service pays each once per player per kill.
- **Model:** procedural, a hulking rock-and-ore golem built from meshKit primitives with the ore parts as separate
  pieces (tinted with `MINE_ORE_TINT`) so each can be removed when broken. It should look a bit comic.

### Phase 3: The kit ladder

- 3-4 one-time upgrades bought with ore (from the character's Stores) at the Cartographers' clerk, kept per character
  next to `mine_kit`. Proposed (the builder may adjust within the spirit):
  1. **Rockbreaker** - melee damage to rock walls up.
  2. **Deep hopper** - the drill's hopper holds more and runs longer.
  3. **Bright lamps** - lamps cover a wider area and last longer.
  4. **Iron braces** - each plank shores more stability.
- Costs: hundreds to low thousands of common ore per step; the last step wants some rich ore. They are the early and
  mid-game ore sink; the mech is the long one.

### Phase 4: The mech companion

- **Takes one of the 3 companion slots** (registers with `companionSlots.js` like thralls do) and follows via the shared
  follower placement (`crewAshore.js`).
- **Strength:** base mech is about a mid-to-high thrall; each upgrade step adds health/damage/rate of fire; the final
  one or two steps push it clearly past a rank V thrall, never past the player.
- **Shoots** enemies at range alongside the player (a ranged ally). It does not mine.
- **Upgrade ladder: ~8 steps.** Early steps cost hundreds of common ore (iron, copper, silver); later steps thousands
  plus rich ores (mithril, ebony, adamantium); the top steps also need boss **mech parts**. Paid from the Stores.
- **Built and upgraded at a workshop** (the Cartographers' clerk or a workshop they point to); kept for good. It does
  not die permanently: when "destroyed" it falls apart and rebuilds itself after a while.
- **Looks show progress.** Its model is generated in code; each step adds visible pieces (more barrels, plating in the
  metal paid with, a bigger frame). A maxed mech is recognisable at a glance.
- **Other players see it**, since it is a show-off reward (see the owner's calls below).
- State lives on the account service (new table via migration, new routes listed in `ROUTES`), so the upgrade level is
  server truth; the client reads it to build the model and stats.

## Rollout

- A `deepCaverns` switch in `src/mods/contentOff.js` picks the new generator; off falls back to the dome generator.
  Once the group has played the new caverns, the dome generator is deleted. The mine's `reset` decides which layout a
  mine has, so a mine changes shape at its next reset, never under someone's feet.
- Each phase gets its `CHANGELOG.md` line(s) and codex card updates (update `caverns-mines-overview`; new cards for
  the cavern plan/shape, the boss, the kit ladder, the mech).

## The owner's decisions

- Caves in the style of Deep Rock Galactic; they **replace** the dome mines.
- Shape approach **A** (carved rock volume).
- Order: caverns + walls, boss, kit ladder, mech.
- Boss in **every cavern, at the bottom**, with a **low chance** for its rare drops.
- The mech **takes a companion slot**; base strength like a thrall; fully upgraded, stronger.
- Ore upgrades: **the mech plus a small kit ladder**.

## Calls made in writing this up (the owner may overturn)

- Plan/shape split; region index keeps today's stability and alarm rules.
- Walls broken by any melee weapon, damage judged by the relay from a weapon-tier table; hits cost stability.
- Boss is immune (or nearly) to weapons; mining is the way to hurt it.
- Mech never dies permanently; it rebuilds.
- Kit ladder contents above.
- Other players see the mech.
- A content switch for rollback.

## Left to the builder

- Grid resolution, chunk size, meshing algorithm details, worker setup, and the exact feel numbers, within the
  performance anti-goal.
- Field noise, area/passage counts, wall placement rules.
- The boss's attacks, movement, HP-free state machine, and which machine drives it.
- Exact ore costs, mech stats per step, drop chances.
- The workshop's UI within the existing clerk modal style.
