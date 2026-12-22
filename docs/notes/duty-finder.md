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
  `dungeon:m<id>` holds only that run. Its blocks are picked once per duty, by a fixed seed, from the interior blocks
  of every classic dungeon of the duty's type, so every client builds the same row of five blocks with borders round it.
- Three bosses stand in the layout's enemy list (`dutyFoes.js`), each in place of the hostile layout enemy nearest the
  centre of its block, so the room's seat runs them like any layout foe. Their corpses are empty.
- Phases: the client that runs a boss moves it through its file's phases by health and stands its adds beside it.
- Drops: each player who saw a boss standing and is within 40 m when it falls gets their own drops, once per boss per
  run (kept in local storage under `bunnyfall.duty.spoils`).

## Numbers for the owner's review (none of these were playtested)

| What | Value | Where |
| --- | --- | --- |
| Runs a day | 8, counted per character, day = UTC (01:00 in Rome) | `DUTY_DAILY_RUNS`, `dutyDay` |
| Party size | 1 to 4 | `DUTY_PARTY_MAX` |
| Boss health by party size | 40 / 60 / 80 / 100 % of the file's top health | `DUTY_BOSS_HEALTH_SHARE` |
| Queue and run times | an unmatched ticket is dropped after 30 min; a formed run is offered for 10 min; a member can go back into a run for 3 h | `DUTY_QUEUE_S`, `DUTY_READY_S`, `DUTY_RUN_LIFE_S` |
| Duty levels | Sunken Barrow 6, Orcstone Hold 12, Ember Vault 18, The Breach 15 | `DUTIES` |
| Boss levels and health | Barrow 8-9 (460-800), Orcstone 14-15 (760-1200), Ember 19-20 (1050-1650), Breach 16-17 (850-1300) | `src/bestiary/enemies/duty-*.js`, `breach-*.js` |
| Drops per boss | one elite roll (as an elite foe) at max(duty level, player level) | `dutySpoilItems` |
| Drops for the last boss | two elite rolls and a roll on loot table T | `dutySpoilItems` |
| Loot reach | 40 m from the boss when it falls | `DUTY_LOOT_REACH_M` |

## Trust

- The day's count and run membership are checked on the account service. Drops are minted on the client, as elite
  dungeon loot already is; a modified client could mint more. Run numbers are random, so a stranger cannot guess a run's
  room, but the relay does not check membership of a run's room.
- Enemies inside the run (other than the bosses) are the classic layout's, at the dungeon's normal level.

## The Breach's bosses (for the owner's review, not playtested)

The Breach is the fourth duty (type 11 Ruined Castle, level 15; the template is Castle Faallem's, 93 interior blocks).
Its bosses sit between Orcstone Hold and the Ember Vault. The Long Shadow's rules are `src/systems/breach/shadowLaw.js`,
its director `longShadow.js`; card `tools/codex/cards/breach-long-shadow.md`.

| Boss | Base | Level | Health (four players) | Damage | Phases |
| --- | --- | --- | --- | --- | --- |
| The Wall Warden | Knight 145, grey-violet | 16 | 900-1000 | 12-32 | below 50%: double slams, rings; two Zombies |
| The Lampless Abbess | Mage 128, ash-violet | 16 | 850-950 | 10-28 | below 66%: spirals, two Ghosts; below 33%: rings and walls, a Wraith |
| The Long Shadow | Nightblade 133, near black | 17 | 1150-1300 | 12-30 | below 60%: two marks, shades; below 25%: the light dims |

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
