# Lane: validation (2026-12-16)

Branch `claude/lane-validation`, from `claude/combat-depth-coop-1797349328` (PR #478). Phase 7 work: two live clients,
the measured sweep, an accessibility pass. Every row below has a log line, a test or a screenshot behind it.

## 1. Two-client harness

- `tools/lib/twoClients.mjs`: runs the relay and the account service through `selfhost/start.mjs` (the
  `selfhost/relay.toml` and `accounts.toml` the owner's box runs, relay `world307`) on throwaway ports and data. One
  offline boot composes the classic start's save; each client is a guest account with its own realm character holding
  that save, booted online in its own browser context. `formParty` joins them through the real hub frames
  (`party.invite` by peer, `party.accept`); `settleWindows` answers the name window and the notices. Probe-only seams
  are edited into the served modules, never into the repository.
- `tools/twoClientProbe.mjs` (`--only e2,c3,c4,c2,f3`, `SHOTS=dir`): the five checks below, pass/fail, screenshots,
  exit 1 on a failure. About 15 minutes here. Each scenario starts with both players on the start marker.

What the probe forces (everything after it runs the real code): both players get 5000 health and a Kite shield with a
drawn saber; C2 and F3 hold a host-owned foe on the joiner (`__peerCandidate`), because the AI always takes the nearest
body; E2 places the Sorcerer on open floor 8 to 14 m away (the summon spot keeps to the 2 to 4 m start room).

## 2. Results with two live clients

`node tools/twoClientProbe.mjs`, the final run: **8 of 8 checks pass, 11.0 minutes** (stage ready after 246 s).
Screenshots from that run in `validation/`.

| Item | Check | Result | Evidence |
|---|---|---|---|
| E2 | an enemy cast's wind-up seen by the owner and the other peer | PASS | owner 2 wind-ups, joiner 2; the joiner drew the second 427 ms after the owner (the first pairing, 1760 ms, is the joiner's watcher starting after the puppet appeared). `validation/e2-host-cast.png`, `e2-joiner-cast.png`: the orange lane on both screens |
| C3 | springboard off a crouching party mate | PASS | spring mark on; boost 1.784, rise 1.46 m; "You leap off ..." on the jumper, "... leaps off you." on the base. `validation/c3-host-spring-mark.png` (gold chevron) |
| C3 | control: off a standing party mate | PASS | boost 1.030, rise 0.44 m, no lines |
| C4 | party throw: the mate flies, both told | PASS | peer-menu row enabled; 4.43 m along, 1.0 m up; "You throw ..." / "... throws you." `validation/c4-joiner-thrown.png` |
| C4 | a second throw inside the cool-down refused | PASS | "... can't be thrown right now." |
| C2 | cover marks on both reticles | PASS | holder `covering`, mate `covered`, the holder's `gd` 10 on the mate. `validation/c2-host-covering.png`, `c2-joiner-covered.png` |
| C2 | a covered blow: the mate told, the holder pays | PASS | "Covered by ..." / "You cover ..."; the holder's guard struck 4.8 foe-seconds before the read. `validation/c2-joiner-cover-line.png` |
| F3 | a puppet foe's blow parried by the peer, held by its owner | PASS | joiner parried at ...840.174; owner hold (`ws: 1`) at ...840.072; the joiner's puppet `staggered` at ...840.387 (one machine, one clock; 20 ms polls) |

Earlier runs failed E2 (before the fix in section 3; then the spawn spot) and once C2 (the joiner still where the last
throw put it); both were the probe's own setup, fixed by placing the Sorcerer and returning both players to the start
marker before each scenario.

Measured on the way (the exploration runs, same build):

- C3: the jump's boost factor is 1.758 off a crouching mate (√3 times the character's own 1.015), the rise 1.42 m;
  off a standing mate 1.015 and 0.42 m. Crouch is a toggle (DFU), and the `gd` bit clears on the peer when it drops.
- C4: the thrown player travelled 4.43 m and rose 1.0 m (the design says about 4.5 m and 1 m).
- C2: `gd` 10 (guard up, Kite) reaches the mate; the holder's reticle shows the bar below the guard brackets, the
  mate's the bar above. A covered blow says "Covered by" and "You cover" and stamps the holder's guard.
- F3: the joiner parried; the owner held its orc 71 ms (wall) later; the joiner's puppet went `staggered` for about
  3.2 s. Earlier, by hand: three parries in five timed raises, each answered by an owner hold.
- E2: the joiner drew each cast wind-up 103 and 527 ms after the owner; the orange lane shows on both screens.

## 3. Bug found and fixed

**A ranged enemy under the Enhanced AI's route could stand in sight forever without casting or shooting.**
Seen with two clients: a Sorcerer 11.4 m from its target, in sight, detected, full magicka, a spell selected, sat in
`engage` for minutes; 154 decide calls, 0 casts. Its yaw was -22.5 deg, the target at +1.2 deg: the cast gate
(`SPELL_YAW_DEG` 22.5) refused every roll (2 of 123 rolls were under the 1/40 chance and were blocked).
Cause: `EnhancedEnemyAI._getDestination` (`src/ai/enhancedMotor.js`) took the next navmesh corner as the destination
unless the foe was inside melee `stopDistance`; the classic `_getDestination` takes the predicted target whenever the
target is in sight and the foe has a bow or magicka. `_doRangedAttack` stands the foe still and turns it toward the
destination until within 22.5 deg of it; standing, the corner never changes. Fix: the routed motor follows the classic
rule. `tools/rangedFacing.test.mjs` (the real `_classicTick`; a caster and an archer fail without the change, the
classic motor and a melee foe on its corner are controls). After the fix the same Sorcerer cast twice in a minute on
both screens. CHANGELOG line and codex card (`enhanced-ai-routed-motor-and-flyer-aim`) updated.

Side effect to know: a ranged foe in sight but nearer than the ranged minimum (6 m) now walks straight at its target,
as with Enhanced AI off, instead of along the route.

## 4. Observations, not bugs

- Below 20 frames a second the joiner's telegraph landed before its countdown ended: fixed, see section 8.
- An online death in Privateer's Hold respawns on the start marker, beside whatever killed you; the 60 s death hold
  takes the player out of the room (each client then holds its own seat). As designed (PH1); in a test it looks like
  a dropped session.
- The classic quick start (`?classic&class=1`) composes a character with no first or last name, so the name window
  opens once in the world. As designed (Names); the harness fills it.

## 5. Phase 7 sweep

Each run alone on the 4 cores (SwiftShader takes all of them).

| Run | Result |
|---|---|
| `tellDuel --tell --fights 100` (18 s) | LIGHT held (dagger on an Orc breaks 0 %), HEAVY held (warhammer on an Orc 74.6 % of struck), FAIR held (0 blows landed out of the shape in 8 foes, 2202 wind-ups), **MASSIVE missed, worst 1.777** (below); exit 1 |
| `tellDuel --guard --fights 100` | GUARD held (worst keep 0.5), PARRY held (worst 0.2), HOLDS held (216 parries, each held); exit 0 |
| `frameProbe town` | boot 337 s; 556.6 ms CPU a frame (65 frames), 6664 GL calls, 1237 draws, 0.90 MB heap a frame, 403 DOM nodes, 0 errors |
| `frameProbe dungeon` | boot 49 s; 53.9 ms CPU a frame, 1480 GL calls, 295 draws, 0.27 MB heap a frame, 424 DOM nodes, 0 errors. Alone the dungeon draws at 18 to 19 fps here; with two clients sharing the cores, about 5 |
| `firstHourProbe` | 26 ok, 10 fail: the two stale chargen expectations, the loot overlay and the travel map (HANDOFF's known list), the four road checks that follow from the map not opening, and 502s from the offline page asking for an account service. Nothing new |

Two tool fixes on the way: `frameProbe dungeon` never got ready (20 min timeout) because underground the exterior
stream pauses with 120 tiles still queued, so `__streamIdle()` stays false; a stream that has not moved for 100 frames
now counts as settled (`tools/frameProbe.mjs`). Not fixed, worked around: `frameProbe` and `firstHourProbe` launch
Playwright's bundled shell, which this container lacks; `tools/lib/probe.mjs` and `tools/lib/twoClients.mjs` fall
back to `/opt/pw-browsers/chromium`, these two do not (run them with a preload that sets `executablePath`).

### MASSIVE (worst 1.777): the cause

The target asks that no single front blow breaks a massive foe's wind-up poise (share < 1). Against the weakest
Giant roll (18 health) the poise is the flat floor `POISE_FLOOR_MASSIVE` = 60 (`src/ai/tells.js`). A blow's weight is
damage x K, and K stacks: blunt 1.5 times two-handed 1.15 = 1.725 for a Flail. The strongest daedric Flail rolls 61.8,
so 106.6, 1.777 of the floor. Five of 36 rows pass 1.0: Flail (steel strongest 1.421, daedric reference 1.184, daedric
strongest 1.777), Warhammer daedric strongest 1.153, Dai-Katana daedric strongest 1.191. Nothing is wrong in the code;
the floor and the K stack disagree with the target. Options for the owner (FOES-12): raise the floor to about 107, cap
the K stack for massive foes, or accept two-handed blunt as the massive-breaker and change the target.

## 6. Accessibility pass over the combat HUD

A read of the code with node checks; no change made. READ-02 and READ-03 (`work/READ-readability-hud.md`) still hold.

| Cue | Reduced motion | Screen flashes | Colour only | Verdict |
|---|---|---|---|---|
| Camera kick on hit (`combatFeel.js`) | not stopped (game pref has no effect) | - | - | FAIL |
| Shield recoil, Better Ambience and spell shake | not stopped | - | - | FAIL |
| Full-screen red damage flash (`damageFlash.js`) | not stopped | no setting; every blow | - | GAP |
| Near-death flicker (`hudFlicker.js`) | not stopped | about 8.6 Hz, full screen, re-armed by hits; only DFU NearDeathWarning gates it | - | FAIL |
| Hurt edge and heartbeat (`hurtEdge.js`) | not stopped | - | position gives direction | FAIL (motion) |
| HUD CSS (low-health blink, hit numbers, poise flash, glint pulse) | OS setting only, never the game pref (14 and 10 `prefers-reduced-motion` blocks, 0 `data-ui-motion`) | - | - | partial |
| Bow full-draw flash (F4) | instant | single brightening | arm widens | PASS |
| Guard bars | static | - | bracket shape | PASS |
| Parry window open | static | - | was colour only (1.31 to 1.80:1, blue/yellow); now the bars become brackets (section 8) | fixed |
| Co-op marks (covered, covering, spring) | static | - | bar above, bar below, chevron | PASS |
| Telegraph iron vs poise | land flash not gated | - | iron keeps its rim and hatch | PASS |
| Foe body glint during a wind-up | OS setting only | - | does not follow Danger colors: `foeGlint` uses the blow's raw colour, never `blowColorOf`, so on contrast, deutan and tritan the glint stayed standard orange or red while the floor mark changed; now through `blowColorOf` (section 8) | fixed |
| Foe spell numbers: fatigue vs magicka drain | OS setting only | - | colour only (green vs blue, same size); green is also the heal colour | FAIL (low) |

Also: three low-health thresholds still (flicker 40 and 20 %, hurt edge 30 %, HUD bar 25 %); heal numbers ignore Hit
text Off (`enhancedHud.js`). This is roadmap R1, which is `ready`, not built; nothing here is a regression.

## 7. Not done

- C4's hazard refusals and the movement-key cancel were not tried live (the Hold has no ledge or water near the
  start, and a 0.15 s window cannot be hit at 5 fps); `tools/coopThrow.test.mjs` and `tools/benchThrow.test.mjs`
  cover them.
- The F3 parry is timed by the joiner's drawing in code, not by a person's eye.
- Outdoors (the exterior foe pool) was not covered by the probe; everything above ran in Privateer's Hold.

## 8. Follow-ups from the parent (2026-12-16)

**Telegraph timing below 20 fps (was section 4).** The cause: `wl` is documented as milliseconds left to the
landing, but the owner computed it in foe seconds, which equal wall time only at 20 fps or more (the foe clock steps
at most `FOE_MAX_FRAME_DT` a frame), and the joiner turned it back into its own foe seconds, which run at another
rate. The cap itself stays: it keeps a hitch from swallowing a wind-up. Fix: `src/ai/tacticsClock.js` measures the foe
clock's rate against wall time (`tacticsRate`, over the last second; 1 when nothing ticks it, as in tests that set
the clock); the owner sends `wl` as wall ms (foe seconds left / its rate) and the peer converts with its own rate
(`src/ai/puppetBlows.js`). No wire or relay change. At 20 fps and above both rates are 1 and nothing changes. `wl` at
the wire's 3000 ms cap (an owner below about 5 fps with a long wind-up) means "at least that long": the peer draws the
blow fully wound (`heldUntil`, `blowPhase`) until the owner's landing arrives, and its landing flash plays then; if
that record never comes it lands after as long again. The owner's own drawing and landing already shared one clock.
`tools/telegraphClock.test.mjs`: two clients' clocks at 16, 140 and 280 ms a frame in each pairing; it failed by up
to 5.6 times before the fix, and the hold, the drawn phase and the late flash are each mutation-checked.
Live, two clients: with the fix the probe's F3 times the joiner's raise by the joiner's own drawing (the landing in
the middle of the 0.2 s window), as a player would. Owner foe clock at 0.33x wall: 4 raises, 3 parries, each held by
the owner. The run before it, on the fixed build but still raising by the old owner-clock workaround, parried 0 of 7:
the drawing is now the clock to trust.

**Glint and Danger colors.** `foeGlint` now colours through `blowColorOf` with `dangerOf(getPref)`.
`tools/glintPalette.test.mjs`: each palette, poise and iron, against the floor mark's colour; six of eight failed
before (standard already matched), and a signature colour is kept.

**Parry cue.** While the window is open the guard bars close in, thicken and grow inward caps on the canvas reticle
(`guardBarQuads`), and become `[` `]` brackets on the enhanced reticle (`.hud-reticle.parry`: box 34 to 30 px, a
4 px border open on the inside, no fill). `tools/parryCue.test.mjs` reads the quads and the real stylesheet (each half
mutation-checked). Measured in the real page with each theme (a clone of the live reticle, so the theme tokens and the
Grimoire dress apply): the brackets are `rgb(243,239,44)` (classic, enhanced) and `rgb(244,224,76)` (both Grimoire),
4 px, over a dark offset outline. Contrast against that outline 13.8 to 16.6:1; against a dark scene 12.9 to 14.2:1;
against a light scene 1.3 to 1.5:1, which the outline covers. The classic theme's canvas reticle has no outline: its
brackets are 1.67:1 on a light scene, as its crosshair always was (not changed here).
