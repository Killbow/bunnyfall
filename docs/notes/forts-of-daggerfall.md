# Design notes: Forts of Daggerfall

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/mods/forts/traps/fortTrapLaw.js`

BUNNYFALL: Forts of Daggerfall phase 5, traps and gimmicks: the pure rules. Which fort deals which feature (FortDeck.cs),
which keep gimmicks a fort draws (FortGimmicks.cs BuildGimmicks), how hard each trap hits, how a player notices or
disarms one, and how long a sprung trap stays sprung. No DOM, no renderer, no clock: days and rolls are passed in.

Each group has its own setting (fortsofdaggerfall: Traps, Gimmicks, SecondWays, Entrances, Ladders), off by default,
and every group also needs the forts (Enabled) and Dungeon Systems (dungeonsystems Enabled), whose mechanisms the
traps are built from. With a group off the fort is built exactly as before.

Balance, set against Bunnyfall's player, not the mod's (each line says what it was and why):
- Bunnyfall's class foes hit 2-6 a blow (combat audit ENM-13) and Dungeon Traps' spikes 5-12 + half the level
  (trapLaw.js). A fort trap is one surprise among a garrison's blows, so none should take more than about a third of
  a level-1 character's health (about 30) on its own, and each must warn before it bites.
- Murder holes: the mod dropped 12 with falloff (DungeonExplosion, radius 2.3). Here 6-11 + 0.4 a level, the same
  falloff. The warning: three slots in the passage roof are always in sight, and the stones fall 0.55 s after the
  scrape and the line "Something scrapes in the dark above you", time to step clear.
- Caltrops: 2 a step, as the mod. The mod also halved speed for 3 s; Bunnyfall's motor has no slow to hand outdoors,
  so that part is not ported. The spikes are drawn on the floor; walking round them is the counter. Two a step does
  not need scaling: it only adds up for someone who stands in them.
- Rolling barrels: a barrel was 4, a powder keg's blast 14 (radius 2.8). Here a barrel 3-6 + 0.2 a level, a keg 8-14 +
  0.4 a level. The upright barrel at the stair head is the telltale, and a rumble and a line come before the first
  barrel; the three come 0.55 s apart, so a player who turns back is hit by one at most.
- Darts: three darts of 3 (9 in all, "a sting, not a death at level 1"). Here Dungeon Systems' dart (2-4 + 0.5 a
  level) three times. The worn flagstone and the slot in the wall are both drawn; a click comes 0.25 s first.
- Hanging logs and powder kegs are the player's weapons against a garrison (the mod: 30 and 35). Here logs 18-26 +
  0.8 a level, kegs 20-30 + 1 a level, hitting everyone beneath or near, player included. Outdoors Bunnyfall has no
  way to strike a prop, so they answer to Activate: the logs drop 0.3 s after the rope is cut (the gantry shows where
  they land) and a keg's fuse burns 2 s, long enough to walk out of the 3.4 m blast.
- Rotten wall walk and floorboards: the mod's own collapse (1 s and 0.4 s after the first step) and the fall that
  follows, which the motor's fall damage prices. The timbers are drawn darker and groan on the first step.
- Garrisons do not set off plates here (the mod's EnemiesSetOffTraps was on): phase 3's patrols walk fixed rings
  through the courtyard and would spend every plate before the player arrived.
- A sprung or disarmed trap stays so for REARM_DAYS. The mod kept its records for good; Bunnyfall's garrisons come back
  (fortPeopleLaw.js), and a new garrison resets the place.
- Noticing and disarming use Dungeon Traps' rules (trapLaw.js detectChance, disarmResult), so a fort's traps and a
  dungeon's read the same: within 6 m a hidden trigger is noticed at 10 + half Stealth + a fifth of Luck above 50
  (+20 sneaking), rolled once a visit; a noticed one is named on hover, described in Info mode and disarmed in Steal
  mode with Lockpicking (96-100 sets it off).

## `src/mods/forts/people/fortPeopleLaw.js`

BUNNYFALL: Forts of Daggerfall phase 3, the forts' people: the pure rules. Who stands where (FortSoldiers.cs
SoldierSlots, FortLeaders.cs LeaderSlot, FortArchers.cs ArcherPosts, FortBallistas.cs BallistaTowers), what they are
worth (stats, loot, the Bounty Warden's pay) and what a fort remembers (FortPopulation). No DOM, no network, no clock:
days are passed in.

Numbers set against Bunnyfall's rules, not the mod's (each one says what it was and why):
- Soldiers, archers, raiders and ballista crews are class enemies at the place's encounter level (wildLevel.js), as
  every other open-world class foe; the mod raised none of them. They roll no elite or champion mark: a garrison is
  many foes in one place, and Bunnyfall's marks are for lone foes and named ones.
- A fort lord was "player level + 2 (orcs + 3), health (30 + 10 x level) x 1.2 for orcs, stats 45 + 2 x level" (the
  mod sets them after DFU levels the enemy). Here the lord is a champion (champions.js: double health, x1.25 damage,
  one trait), two levels above the encounter level (orcs three), so it scales with the same curve as every Bunnyfall
  foe and peers draw it the same (the champion mark rides the wire, a raised health would be refused by spawnGrants).
- Lord loot was "40 + 15 x level + up to 8 x level gold, a weapon or armour piece one in two, a potion one in three,
  a magic item 12%". The champion's own loot roll already brings the rare item (lootRarity CHAMPION_SOURCE), so the
  magic item is dropped; the gold keeps the mod's base without the random part (Unleveled Loot divides corpse gold by
  level, so a fixed purse stays readable); the weapon or armour and the potion stay.
- The Bounty Warden paid "120-250 gold a head, x0.75-1.25 by Mercantile". The owner asked for at least ten times a
  first draft of 80-160 and for Welkynd Shards on top, so a fort lord is worth the trip: a head is 800-1600 gold, the
  same Mercantile scale, then the Lodge's rank share (lodgeBountyGold, +10% a rank), plus 3-6 Welkynd Shards
  (headShards, fixed per head; an orc warchief's head 2 more) and the board's +2 Hunters' Lodge standing.
- A crewed ballista's bolt was 15 (Dungeon Systems: 10-18 + 0.5 a level). Bunnyfall's class foes hit 2-6 a blow
  (combat audit ENM-13), so a bolt every three seconds out-damaged the whole garrison: 6-12 + 0.3 a level ('fortBolt'
  in dsChecks.js).
- Hounds keep the mod's dog: 18-32 health, 2-7 a bite, level 4, the same as a classic wolf-sized monster.
- Bodius Copper-Beard was "player + 8 (at least 16), health 200 + 10 x level". Here: a champion (stalwart, triple
  health) four levels above the encounter level, the way the lords are built.

## `src/mods/forts/quests/fortQuestLaw.js`

BUNNYFALL: Forts of Daggerfall phase 4, the quests' pure rules (FortQuests.cs, FortQuestPools.cs, FortConquest.cs,
FortMainQuest.cs, FortText.cs). No DOM, no world: the actions (fortQuestActions.js) and the hosts read these.

Balance against Bunnyfall's rules. Every number changed from the C#, and why:
- Quest gold. `give pc _reward_` pays Daggerfall's own quest gold, so Bunnyfall's reward rules (party share, the
  questline scaling) already apply; unchanged. `fort pay pc` puts a quest gold item's amount straight in the purse as
  the mod did (the item's amount is the quest's own gold roll, not scaled again), but once per item: the C# paid again
  when a reloaded quest ran the line a second time (FortPayGold, item.goldPaid).
- Sword of Vocco (FortRewards.cs). The mod's sword cast the dearest fire spell Daggerfall allows on every hit
  (Wildfire), raised Short Blade, regenerated health at all times and weighed next to nothing. Here it is a Legendary
  record like the other unique quest rewards (bestiary/bossGear.js, the Sentinel's gear): an ebony shortsword with
  Cast When Strikes Wizard's Fire (the cheapest fire strike, 480 against Wildfire's 1020), +26 damage, +10 fire,
  +25 Short Blade, and Hist-Sap's regeneration as its power (1% health a round, 2% below half, the cap every other
  regenerating Legendary has). No feather weight: no Legendary weighs less than its make. Bound to the character.
- Lady Karis's allowance (FortMainQuest.PayAllowance). 250 + 50 x level gold every week for ever was more than most
  quests pay; ALLOWANCE_BASE + ALLOWANCE_PER_LEVEL x level, about one ordinary quest's gold a week.
- Pools (QuestList-FortsOfDaggerfall.txt). The mod added twelve rows to the vanilla givers' pools at full weight. Here
  at most one fort quest takes part in any one draw (POOL_FORT_ROWS), and only one whose kind of fort is near the
  player (its place row named a fort within POOL_REACH map pixels), so the guilds', regional and questline quests keep
  their share of the boards.
- Reputation, legal repute, the conquest's war costs, Bodius's price and the ransom are the scripts' and the C#'s, and
  within the ranges Daggerfall's own quests use; unchanged.

## `src/mods/forts/people/fortGarrison.js`

BUNNYFALL: Forts of Daggerfall phase 3, the forts' people in the open world (FortSoldiers.cs LinkSoldiers,
FortLeaders.cs LinkLeader, FortArchers.cs LinkArchers, FortKennels, FortPrisoners, FortCages, FortCityTies, and the
crews of FortBallistas). A world addon (exteriorSim): a fort the pixel build raised (fortPixel.js fortRecords) gets its
people while a player stands within FORT_NEAR of it, and loses them past FORT_FAR.

- A town fort: half its townsfolk are soldiers of the region (fortPeopleLaw soldierSlots), its guard posts soldiers,
  its wall walks and keep roof archers (some walking their stretch), its ballista towers a crew, a fort near a city a
  patrol of two on a ring round it, and its keep cage maybe a captive outlaw. All of them calm until one of them is
  struck: then the ones within ALERT_RADIUS turn on the player.
- A raider fort: the plan's inhabitants (the mod's Populate), its lord (a champion, fortPeopleLaw leaderLevel and
  leaderTrait) in the plan slot it takes, brigand archers on the walls, crews on the ballista towers, hounds on a stake
  in the courtyard, captives in the cages. Its lord's death clears the fort: on the next visit the band is gone
  (FortLeaders.Disband) until REGARRISON_DAYS later; his corpse carries his head (fortHeads.js) and his spoils.
- Every fort's state (the lord's death day, the fallen, opened cages, loose hounds) is saved under
  `fortsofdaggerfall.people`, and shared in a room: one player streams a fort's people (its garrison site,
  `px,py:fort.g`) and the others draw puppets; the facts ride a claimed site `px,py:fort.<day>.<cages>.<hounds>` that
  every player merges (fortPeopleLaw mergeFacts).
Hooks left for later phases: `onFortSession` (the traps and quests phases add their own people), `fortState(mapId)`.

## `src/mods/forts/traps/fortTraps.js`

BUNNYFALL: Forts of Daggerfall phase 5, the world's trap host: a world addon (exteriorSim, exteriorDraw) that gives each
fort with trap records (world/forts/fortTrapBuild.js) its own small Dungeon Systems host while a player stands within
FORT_NEAR of it, as the ballistas do (people/fortBallistas.js), and drops it past FORT_FAR. The parts are
fortTrapParts.js's; the rules fortTrapLaw.js's.

What it adds on top of Dungeon Systems: the notice and disarm layer (a hidden plate within DETECT_RANGE is rolled once
a visit against Stealth and Luck; a noticed one is named on hover, described in Info mode and disarmed in Steal mode
with Lockpicking, the Dungeon Traps rules), and the memory: a fort's Dungeon Systems records are saved in the
'fortsofdaggerfall.traps' book and kept for REARM_DAYS, its broken ladders for LADDER_REPAIR_DAYS.
Garrisons do not set off plates (fortTrapLaw.js says why). Keys are 'ds:ft<mapId>:<n>', so two forts' hosts and the
ballistas' never share one in the exterior collider.
