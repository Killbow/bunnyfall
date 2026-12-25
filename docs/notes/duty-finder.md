# Duty Finder

Instanced linear dungeons for parties of up to four, queued from the Hunters' Lodge clerk (D - Duty Finder).
Rules: `src/net/duty/dutyLaw.js`. Server: `server-account/src/duty.js`, migration `0272_duty_finder.sql`.
Card: `tools/codex/cards/duty-finder.md`.

## How a run works

- The leader of a party (or a player alone) queues for a duty. "Queue" waits until whole parties make exactly four;
  "Go now" starts with the party as it is.
- The account service forms the run, gives it a random number (1 to 499999), and every member sees "Your duty is
  ready". Entering counts one of the day's runs, once per run; going back into the same run is free.
- The run's dungeon is a made location: map id `spawnedMapId(40, run % 1000, floor(run / 1000))`, so the relay room
  `dungeon:m<id>` holds only that run.
- Since 2026-12-25 the dungeon is the duty's own hall (`src/world/duty/dutyHall.js`): one way with no side passages
  over five blocks, following the duty's route (`HALL_ROUTES`), which turns two or three times. In order: an entrance
  room with the classic exit door, a corridor, a room of foes, a ramp down, the first boss arena, two rooms of foes, a
  second ramp, the second arena, an antechamber with two guards and the last arena. Each block is written once in its
  own frame (entering west, leaving east, north or south) and turned into place. Each block is a registered model
  (`dutyHallModel.js`) in its duty's own pictures (`dutyLooks.js`), with built details from `dutyHallDress.js`:
  - Sunken Barrow: mossy crypt stone, tomb slabs set in the walls (TEXTURE.073), carved keystones over doorways (125),
    sarcophagi, bone piles and gravestones, candle wheels; near-round arenas (chamfer 12).
  - Orcstone Hold: rough rock, timber frames in every corridor, beams and posts, cloth banners (211.43-46), weapons,
    barrels, an anvil; square war halls with two rows of posts.
  - Ember Vault: dark iron panels with a frieze, lava seams (157.1) along the foot of every wall, fire-crowned statues
    (202), hanging fire orbs; octagonal arenas.
  - The Breach: castle stone, heraldry (057) high on the walls, broken columns with rubble, lanterns on long chains,
    fewer lights; square halls.
  Set pieces (`look.rooms`, `pitParts`): the first room of each duty is sunk. Orcstone Hold and The Breach have a void
  chasm (VOID_DEPTH 14 m, no floor, so a fall hits the dungeon void rescue) crossed by a walkway 3.2 m / 2.6 m wide;
  the Ember Vault has a lava trench (0.9 m deep, steps at each end) beside a 4 m causeway, and `hall.burns` makes
  `dutyStage` hurt LAVA_HURT (4% of top health) every LAVA_TICK_S (0.5 s) while the player stands in it; the Sunken
  Barrow's is a 0.35 m flooded nave with tombs in the water. Rooms with `lantern` get a raised ceiling well over the
  middle; rooms with `gallery` get a ledge, rail and posts round the walls (Orcstone and Breach halls). Room size and
  height overrides per duty are in `dutyLooks.js` `rooms`. Lava numbers are placeholders for owner review.
  Before, the row was five classic interior blocks picked by seed, joined only at their edges: each block was a maze
  and most of the row could not be walked to from the entrance (a flood from the entrance of the Sunken Barrow reached
  only the first boss).
- Three bosses are added to the layout's enemy list (`dutyFoes.js` `dutyHallFoes`) at their arena's spot, so the
  room's seat runs them like any layout foe. Their corpses are empty.
- Each arena has two gates (`src/systems/duty/dutyStage.js`): the one ahead stays shut while its boss stands; the one
  behind shuts 2.5 s after the boss is pulled, for a player inside. Walking in plays the boss's title card (the Legend
  fights' show: letterbox, card, bar, song); each phase has its line; a fall has its card. After the last boss, a rift
  and an exit door stand at the far end of the hall.
- Phases: the client that runs a boss moves it through its file's phases by health and stands its adds beside it.
- Drops: each player who saw a boss standing and is within 40 m when it falls gets their own drops, once per boss per
  run (kept in local storage under `bunnyfall.duty.spoils`).

## Boss strength and hazards (2026-12-25, for the owner's review, not playtested)

The owner found the bosses weak and not much fun. Every duty boss now has 1.5 times its health, 1.25 times its blows and
a fifth less rest between attacks, and each throws arena hazards (telegraphed on the floor) on top of its own moves.
The Grave Warden, Gutrak and the Cinder Matron gain a third phase below 25%.

| Boss | Health old | Health new | Damage old | Damage new | Rest between attacks old -> new (s) |
| --- | --- | --- | --- | --- | --- |
| Morrow the Grave-Warden | 480-560 | 720-840 | 6-18 | 8-22 | 2.2-3.4 -> 1.8-2.7 |
| The Weeping Bride | 460-540 | 690-810 | 6-16 | 8-20 | 2.2-3.4 -> 1.8-2.7 |
| Ossric the Unburied | 700-800 | 1050-1200 | 8-22 | 10-28 | 2.2-3.4 -> 1.8-2.7 |
| Gutrak Ironjaw | 800-900 | 1200-1350 | 10-28 | 12-35 | 2.2-3.4 -> 1.8-2.7 |
| Shaman Vrask | 760-860 | 1140-1290 | 10-26 | 12-32 | 2.2-3.4 -> 1.8-2.7 |
| Warlord Brugash | 1100-1200 | 1650-1800 | 12-34 | 15-42 | 2.2-3.4 -> 1.8-2.7 |
| The Cinder Matron | 1100-1200 | 1650-1800 | 14-36 | 18-45 | 2.2-3.4 -> 1.8-2.7 |
| The Ashen Seducer | 1050-1150 | 1580-1720 | 14-34 | 18-42 | 2.2-3.4 -> 1.8-2.7 |
| Kragh, Lord of Embers | 1500-1650 | 2250-2480 | 16-44 | 20-55 | 2.2-3.4 -> 1.8-2.7 |
| The Wall Warden | 900-1000 | 1350-1500 | 12-32 | 15-40 | 2.6-3.8 -> 2.1-3.0 |
| The Lampless Abbess | 850-950 | 1280-1420 | 10-28 | 12-35 | 2.2-3.4 -> 1.8-2.7 |
| The Long Shadow | 1150-1300 | 1720-1950 | 12-30 | 15-38 | 2.4-3.6 -> 1.9-2.9 |

Hazards (`dutyHazards.js`), harm as a share of the player's top health, so they matter at any level:

| Hazard | What you see | Wind-up | Harm |
| --- | --- | --- | --- |
| graves | five circles round the arena and one under you | 2.0 s | 22% |
| out | a circle round the boss: get away | 2.4 s | 30% |
| in | everything but the boss's feet: get close | 2.8 s | 30% |
| lanes / rows | three stripes across or along the arena, with safe stripes between | 2.4 s | 25% |
| cross | a cross through the boss | 2.2 s | 30% |
| quarters | two opposite quarters, then the other two 3.4 s later | 2.6 s | 30% |
| spread | a circle under every player: stand apart | 1.9 s | 20% |
| meteors | seven circles landing one after another | 2.0-3.6 s | 28% |
| haven | the whole arena but three green circles | 4.2 s | 60% |

Each boss's hazards per phase and how often they come (every 7 to 20 s) are in `dutyScripts.js`. The first comes 6 s
after the fight starts, the first of a new phase 3 s after it begins.

## Numbers for the owner's review (none of these were playtested)

| What | Value | Where |
| --- | --- | --- |
| Runs a day | 8, counted per character, day = UTC (01:00 in Rome) | `DUTY_DAILY_RUNS`, `dutyDay` |
| Party size | 1 to 4 | `DUTY_PARTY_MAX` |
| Boss health by party size | 40 / 60 / 80 / 100 % of the file's top health | `DUTY_BOSS_HEALTH_SHARE` |
| Queue and run times | an unmatched ticket is dropped after 30 min; a formed run is offered for 10 min; a member can go back into a run for 3 h | `DUTY_QUEUE_S`, `DUTY_READY_S`, `DUTY_RUN_LIFE_S` |
| Duty levels | Sunken Barrow 6, Orcstone Hold 12, Ember Vault 18, The Breach 15 | `DUTIES` |
| Boss levels and health | Barrow 8-9 (690-1200), Orcstone 14-15 (1140-1800), Ember 19-20 (1580-2480), Breach 16-17 (1280-1950) | `src/bestiary/enemies/duty-*.js`, `breach-*.js` |
| Drops per boss | one elite roll (as an elite foe) at max(duty level, player level) | `dutySpoilItems` |
| Drops for the last boss | two elite rolls and a roll on loot table T | `dutySpoilItems` |
| Loot reach | 40 m from the boss when it falls | `DUTY_LOOT_REACH_M` |

## Trust

- The day's count and run membership are checked on the account service. Drops are minted on the client, as elite
  dungeon loot already is; a modified client could mint more. Run numbers are random, so a stranger cannot guess a run's
  room, but the relay does not check membership of a run's room.
- Enemies inside the run (other than the bosses) are fixed by the hall: 15 per duty, of the duty's dungeon type
  (`dutyHall.js` FOES), at the dungeon's normal level.
- The gates and hazards are each client's own: a modified client could walk through a gate or ignore a hazard.

## The Breach's bosses (for the owner's review, not playtested)

The Breach is the fourth duty (type 11 Ruined Castle, level 15; the template is Castle Faallem's, 93 interior blocks).
Its bosses sit between Orcstone Hold and the Ember Vault. The Long Shadow's rules are `src/systems/breach/shadowLaw.js`,
its director `longShadow.js`; card `tools/codex/cards/breach-long-shadow.md`.

| Boss | Base | Level | Health (four players) | Damage | Phases |
| --- | --- | --- | --- | --- | --- |
| The Wall Warden | Knight 145, grey-violet | 16 | 1350-1500 | 15-40 | below 50%: double slams, rings; two Zombies |
| The Lampless Abbess | Mage 128, ash-violet | 16 | 1280-1420 | 12-35 | below 66%: spirals, two Ghosts; below 33%: rings and walls, a Wraith |
| The Long Shadow | Nightblade 133, near black | 17 | 1720-1950 | 15-38 | below 60%: two marks, shades; below 25%: the light dims |

The Long Shadow's strikes:

| What | Value | Where |
| --- | --- | --- |
| Shadow length | 4 m at the light, +0.75 m per metre away, at most 14 m; below 25%: 6 m, +1 m, at most 18 m | `SHADOW_LEN` |
| Strike gap | 12 s, 10 s below 60%, 7 s below 25%; the first 5 s after the pull or a hand-over | `SHADOW_GAP_S`, `SHADOW_FIRST_S` |
| Ground tell | 1.9 s, 1.8 s, 1.6 s | `SHADOW_WINDUP_S` |
| Lane | 2.2 m wide, from the shadow's end to 1.5 m past the feet | `SHADOW_LANE_HALF_W`, `SHADOW_OVERSHOOT_M` |
| Marks | one; two players below 60% when two or more stand within 30 m of the light (the second 0.6 s after the first lands) | `shadowMarks`, `SHADOW_SECOND_S` |
| Harm | the boss's target: its blow times 2.5; anyone else in the lane: 15% of their health | `SHADOW_LANE_MULT`, kitShots `KIT_BYSTANDER_SHARE` |
| Shades | one Lightless Shade at the lane's end per strike below 60%, at most 3 standing | `SHADOW_SHADES_MAX` |
