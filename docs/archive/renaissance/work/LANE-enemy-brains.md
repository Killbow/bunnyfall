# Lane: enemy brains (E6, E4, C5, C2 pip)

Branch `claude/lane-enemy-brains`, from `claude/combat-depth-coop-1797349328` (PR #478). The parent folds this file
into ROADMAP, HANDOFF and DECISIONS.

## Status

| ID | Status | Evidence / tests | Left |
|---|---|---|---|
| E6 | done | `src/bestiary/profiles.js`, `src/ai/profileTactics.js`; `node tools/tellDuel.mjs --profiles` (each archetype leads on its signature with profiles, none does without); `tools/fightProfiles.test.mjs` (17 mutations caught); `tools/fightProfilesProbe.mjs` in the browser: a bear pack engages and the last bear runs once two fall, no page error. `tellDuel --tell` and `--guard` targets as on the base (MASSIVE was already missed on main) | Not seen with two live clients (nothing new travels: the owner runs the brain). Profiles act with Enhanced AI on only, as every tell |
| E4 | done | `src/systems/sifrit/sifritBeat.js`, the director, `sd` on her record (kept by `validFoeRecord`); `tools/sifritBeat.test.mjs` (14 tests: two directors with different clocks, players and copies through the record's door; a late joiner, an owner gone quiet, an owner page stalled, lagging health and the Iron gate, a held window, the clock arriving mid-fight; every mutation of these checks fails it). `tools/sifritSyncProbe.mjs`, two online pages in one court on a local relay: rounds 1-3 found the three bugs below (fixed); rounds 4-5 ended when her zones killed the level-1 probe characters (the probe now makes them hardy and refuses a run where a page leaves); round 6 **PASS**: 43 zones seen by both pages, the same landing time on the shared clock (0 ms apart), none on one page only, none withdrawn | The probe compares zone, shape and landing time, not aimed positions (those are pinned by the node test). Her loose stand passing to an heir when the owner leaves was not tried in the browser |
| C5 | done (throw, springboard); cover in node | `tools/coopPairProbe.mjs` on `tools/lib/onlinePair.mjs`, two online pages on a local relay (this branch's, with the `coop` frame), **PASS**: a party formed through the relay's social frames; the second crouched and the first saw the springboard mark, leapt off and was told so, the second was told "leaps off you", both heard it; the first threw the second (4.17 m), both were told and heard it; no page error. Changelog lines were already in | Cover stays on `tools/coopMoves.test.mjs` (a browser guard needs a shield, a drawn weapon and the Guard button). Keys go into the game's input ring through a probe hook: in these online pages a real keydown never reached it (`keys` empty while C was held, no window or text field up, the page focused). Not diagnosed; worth a look, see below. Production needs the relay deployed (world307) |
| C2 pip | already built | The pip and marks landed on the base branch in 5290e77b (`hudCrosshair.js` `setCrosshairCoop`: bar above when covered, bar below when covering, gold chevron for the springboard); `tools/coopSoundsHud.test.mjs` 7/7 pass here. ROADMAP's C2 row ("HUD pip not built") is stale | Nothing to build; fold the row |

### Found on the way

- `tools/castTell.test.mjs` "touch spell" was flaky on the base (2 in 12 runs): in reach, the Imp may roll a melee
  wind-up (BLOW_CHANCE) before the spell's. Fixed by fixing the roll in that test.
- `tools/puppetParry.test.mjs` was flaky on the base: its third test builds a second pair of clients while the
  first pair's landed blow is still registered, and `windupNear` held the new orc's wind-up past the loop's 5 s cap
  (seeds 208, 211, 526, 597, 698 fail on the base). Fixed with a reset when a pair is built and a 20 s cap; 0 of 1200
  seeded runs fail. An ordinary Orc is a duelist now and may feint, so the test clears a feint on its wind-up.
- E4, found by the two-client probe (not by the node test, which fed the director directly): the client's
  `validFoeRecord` (`src/net/wire.js`) rebuilds a foe record from known fields, so the beat `sd` was dropped on arrival;
  and in her court she is a layout foe on every client, so the copy another client runs carries no `puppet` mark and
  both clients led the script and sized her health. Fixed (`sd` in `validFoeRecord`; the director asks the host's
  `isPuppetFoe`; a follower starts on the first beat because its copy's own senses see nobody). The node test now goes
  through `validFoeRecord` and builds both copies as layout foes; each fix's removal fails it.
- E4, second browser round: steps drifted between the pages. The director ran on `tacticsNow`, the foes' clock, which
  advances by clamped frame steps and stops while a window holds the dungeon, so it cannot be mapped onto the relay's
  clock (in software GL a page draws a frame every few seconds). Online the director now runs on the shared clock
  (implementation choice: her script no longer pauses for one player's open window online, since the court is one
  fight; offline it still does). Steps always begin at their due time, and a step a follower chose that the owner's
  beat contradicts is withdrawn where not landed and replaced.
- Full suite at the end: 3514 tests, 3512 pass, 2 fail (the cavern wall-clock pair, pass alone). Earlier: 3500, 5 fail, two of them
  were the puppetParry flake above (fixed).
## E6 design: fight profiles by creature id

FOES-enemies.md section 4 is the full framework (combos, phases, roles for every kit). This is its first, smaller
slice: an archetype per creature id that **steers the existing brain** (`src/ai/tactics.js`). The combat model, the
blow shapes, the wire and the kit files stay as they are.

- `src/bestiary/profiles.js`: pure data. Six archetypes, each a frozen table of knobs the brain already has; a map from
  every classic and Enemy Expansion id (0-290, 384-398, classes 128-146) to one archetype. No imports, so the relay
  can read it if it ever needs to.
- `src/ai/profileTactics.js`: the door, like `bestiary/kitTactics.js`. `profileFor(ent)` answers null for a kit file
  (the file decides), Sifrit, a staff boss, a revenant (their own edges and balance targets) and an arena bout.
- Profiles act only with the tactics brain on (Enhanced AI, or a kit file's `always`), as every tell does.
- Online: the owner runs the brain; peers see motion and the blow records they already receive. Profiles are keyed
  by mobileType, so every client holds the same table and nothing new travels.

| Archetype | Waiting (stance) | Engaged | After its blow | Morale |
|---|---|---|---|---|
| Brute | ring (`presses`) | slower, heavier wind-ups (x1.15), cooldown x1.25 | stands still 1.2-1.8 s (the punish window); never backs off when hurt | never flees |
| Duelist | ring | feints at any tier (blade shapes, `FEINT_GAP` kept), cooldown x0.8 | classic | backs off when hurt (classic) |
| Pack hunter | `flanks`: off the target's shoulder | classic | hop back | breaks (flees) once half its pack on this target is dead |
| Caster | ranged kite at 9-12 m (classic 6-7) | classic | classic | flees when cornered and hurt, alone |
| Swarm | ring, one more attacker token than others | cooldown x1.5 (few big shapes) | classic | the last of three or more runs |
| Stalker | new `stalks` stance: behind the target's facing | holds its blow until the target's back is turned, or 3 s of patience | backs off out of reach after every blow | classic |

Verification: `node tools/tellDuel.mjs --profiles` fights one representative per archetype (and a pack of three, a
swarm of five) against a scripted player who turns toward the nearest foe at a limited rate and kills foes on a
script. Each archetype has a signature measure and a target that only it meets (TARGETS in the report); a node test
runs a small sample of the same report.

## E4 design: Sifrit's director in step between clients

FOES-06: each client in her court plays its own copy of the script (`sifritDirector.js`): an unseeded `Math.random`,
its own start (the moment it first sees her), and the local player as `me` (Breeze and Twist aim at whoever runs the
copy; the wiring passes no `others`, so Demon Spray marks only the local player). Two players see different zones.

**The owner leads, the others follow; the beat rides her foe record.** No new frame and no relay change: the relay
passes foe records whole (`_foesBounded` only drops records over their stat bounds). The client's own record door,
`validFoeRecord`, needed the field added; older clients drop it and play their own copy as before. "The owner" is the
client the host says runs her copy (`isPuppetFoe`): in her court she is a layout foe on every client.

- The owner (the client whose Sifrit is not a puppet) runs the timeline as today, with three changes: a fight seed
  drawn when the fight starts; each step's choices from `patternRng(seed, n)`, so a step is the same wherever it is
  built; and its aims from the court's players in a fixed order (sorted by id, the local player included) instead of
  "me". Breeze and Twist aim at a focus player drawn from that list; Demon Spray marks the first four.
- It writes the beat on her record (`sd`, accepted by `validFoeRecord`): `[n, t, seed, flags]` (step number, the step's start on the relay's shared
  clock in ms mod 2^30, the fight seed, bit 0 Twisted Iron, bit 1 hurt). The step changes a few times a minute, so the
  record's delta key changes as rarely.
- A follower (her copy is a puppet) that heard a beat in the last 20 s plays exactly that step from its start on the
  shared clock, built from the same seed, step and order; zones whose landing is already past are skipped. It no
  longer schedules on its own. With no beat heard (an older owner), it plays its own copy as today.
- If the owner leaves, the new owner continues from the last step it followed, with the same seed.
- Unchanged: health scaling stays on the owner; each client still judges only its own player in each zone.
- Tolerance: zones aimed at a player are placed from each client's view of that player (a pose a frame or two old),
  so they can differ by a stride; which mechanic, its cardinals, its target and its start agree.

Verification: a node test runs two directors in one process, an owner and a follower with different local clocks and
different local players, fed through the record's wire form, and checks that every step's zones, focus and start
agree; a two-client browser probe (local relay, two pages in her court) compares the zone ids and start times both
pages report.

## C5 design: the co-op moves on two screens

C5 is the last co-op item: a check with two live clients of what C1-C4 built, and the changelog. The changelog lines
for throw, springboard, cover and their sounds and marks are already in (2026-12-15). Nothing here is at an approval
boundary (D-16 settled who may throw whom), so it is built as a probe, not new game code.

- `tools/lib/onlinePair.mjs`: two guest characters online on one composed save against a local relay and account
  service (the `partyLootProbe` set-up, shared now with `tools/sifritSyncProbe.mjs`). The local relay is this branch's,
  so it already has the `coop` frame (world307) that production needs deployed.
- `tools/coopPairProbe.mjs`: the two form a party through the relay's social frames (`party.invite`, `party.accept`);
  the second crouches (the real C key) and the first must see the springboard mark, jump (the real Space key), leap off
  and be told so, while the second is told "leaps off you"; both hear the springboard. Then the first throws the second
  from the peer menu's action (trying up to eight facings, since the thrown player's game refuses a throw into a wall
  or a drop): both are told, both hear it, and the thrown player moves more than a metre.
- Cover is left to `tools/coopMoves.test.mjs` (two hosts in node through the real blow-taken registry): raising a
  guard in a browser needs a shield, a drawn weapon and a held Guard button, which the probe cannot press (the default
  is the mouse's back button).


## Open findings for the parent

- In the online probe pages (`tools/coopPairProbe.mjs`), a Playwright keydown never reached the world's input ring:
  `keys` stayed empty while C was held, with no window up (`overlayHeld` false, no talk overlay), keys live, the page
  focused and no text field focused. An empty `#enhanced-notice .notice` stayed on both pages. Offline probes press keys
  fine (`climbProbe.mjs`). Not diagnosed; it may be a probe artefact or a real input hold after an online load.
- Sifrit's script now runs on the relay's shared clock online, so it no longer pauses while one player has a window
  open (offline it still does). An implementation choice, noted in case the owner wants otherwise.
