# Testing the renaissance work

## Every change

1. `npm run check` (lint, host budget, routes, interface check, quests, bestiary, codex, types, the full test suite
   through `npm test`, build). Set `ARENA2_PATH` first or about 35 tests skip. The suite takes about 7 minutes on 4
   cores; while iterating, run the unit tests touching the change with `node --test tools/<name>.test.mjs`.
2. Timing tests must survive a loaded or slower machine without going soft.
   - A test that waits waits for the state it checks, not a count of ticks (`royalRelay`).
   - A test that times work stretches its ceiling by the yardstick in `tools/lib/workClock.mjs`: a fixed workload run in the same process, on the same clock, before and after the timed work (`cavernBudget` in CPU time, `cavernMesh` on the wall clock). The ceiling only grows by the slowdown measured there and then, so a real regression still fails.
   - CPU time alone was not enough. Under the full parallel suite it still rose by about 25% (shared cores and caches).
3. For gameplay changes, a bench check (below) for player-side timing and rules, a browser probe for what the bench
   does not reach, and otherwise the manual check written in the roadmap item.

## The node bench (prefer it)

`tools/lib/bench.mjs` runs the real test character, `PlayerMotor`, weapon rig and combat code in node, stepped on a
fake clock (it replaces `performance.now`) with scripted input: `hold`, `release`, `tap`, `doubleTap`, `attack`,
`step`, `run`, `until`, and foes: `foe(mobileType, { at })` stands a real enemy entity on open ground and `strike()` runs
the real `PlayerWeapon.resolveHit` through the shared melee sight (60 degree view, no walls). No browser and no GL, so a check needing exact timing runs in about a second and gives the same
answer every time. Use one bench per test file. Checks skip without ARENA2.

Why: in this container the world boots in about 60 s and a frame takes 0.75 to 1.5 s in software GL. An 8 s CPU
profile of the running world gave 10.35 s of samples, 9.2 s native (GL and compositing) and about 1 s of game
JavaScript, and stubbing `renderer.render` did not shorten frames. Inputs that depend on wall-clock windows (the
250 ms double tap) cannot happen at that frame rate, so browser probes cannot test them.

| Bench check | What it proves |
|---|---|
| `tools/benchStrike.test.mjs` | A nord warrior's swing lands on a rat in front and in reach after its wind-up, and not on one behind or six metres away; fails when reach or the view test is broken |
| `tools/benchDodge.test.mjs` | A real double-tap dodge through the motor after a landed longsword blow is heard once, cuts the swing, keeps the rest as a lockout, and the next swing comes no sooner than an uninterrupted one; with the setting off a double tap does nothing. Fails without the `endLoadoutAttack` fix |

What the bench does not cover: the scene hosts' frame wiring (exterior, dungeon), rendering, the HUD, the DOM
windows, foe AI and the relay. Those still need a browser probe or a manual check.

## Frame baselines (WORLD-10)

`node tools/frameProbe.mjs wilds fort landmark`, 2026-12-16, branch `claude/world-ready-items`, software GL on the 4-core container.
Compare a later run with `node tools/frameAb.mjs`. In every scene almost all of a frame is native work ("(program)" in
the profile): the game's own JavaScript is about 16 ms of the wilds' frame and 22 ms of the landmark's.

| Scene | Where | CPU ms/frame | GL calls/frame | Draws | Heap B/frame |
|---|---|---|---|---|---|
| wilds | pixel 162,140, noon | 777 | 7282 | 1723 | 755,596 |
| fort | Fort Ashgate, 15:00 | 950 | 6624 | 1249 | 822,341 |
| landmark | the Eternal Beacon's site, 22:00 | 1613 | 6815 | 1051 | 817,913 |

## Browser probes

They start their own vite dev server and need the freeware game data: `sh tools/fetch-data.sh`, then
`ARENA2_PATH=/home/claude/dfdata/arena2`. New probes build on `tools/lib/probe.mjs` (`startProbe`: server, browser
with software GL, `until`, `check` with a screenshot on failure, exit code). It falls back to the preinstalled
Chromium at `/opt/pw-browsers/chromium` when the project's Playwright expects a browser build that is missing.
Probes that walk need `&play` in the address: `?shot` alone is the fly camera, where the weapon never steps.

| Probe | What it proves | Exit |
|---|---|---|
| `tools/introOrderProbe.mjs` | No opener quest starts while character creation is open (sits 45 s on the race screen) | 1 on failure |
| `tools/hudReadProbe.mjs` | The arrow count shows with a bow drawn; the Reduced motion switch reaches the HUD sheets | 1 on failure |
| `tools/frameProbe.mjs <scene>` | A frame's CPU, GL calls, draws and heap per scene. `wilds`, `fort` and `landmark` (WORLD-10) start at a map pixel or a landmark through `?shot&at=` (world/worldProbes.js) | 1 when a scene is not measured |
| `tools/firstHourProbe.mjs` | Chargen by keyboard, the starting dungeon, a fight, loot, the way out, road, town, shop, bed | 1 on any failed check; screenshots in `SHOTS` |
| `tools/dangerPaletteProbe.mjs` | The enemy telegraph pass compiles and draws each Danger colors palette and the Danger fill (reads pixels back; `--shots` saves one picture a palette) | 1 on failure |
| `tools/coopSoundsProbe.mjs` | The co-op sounds rendered through a real OfflineAudioContext (heard, never clipping, short) and the enhanced reticle's co-op marks with the real stylesheet (`--shots` saves the picture) | 1 on failure |
| `tools/dungeonKillProbe.mjs` | A dungeon kill through the dungeon pool's own `damageFoe` (the shared death arm, L3): the foe dies, leaves a lootable corpse, takes no second death | 1 on failure |
| `tools/tellDuel.mjs --tell --fights 100` | Enemy telegraph rates and outcomes in a headless duel harness | report |
| `tools/twoClientProbe.mjs` | Two live clients in one party on `selfhost/start.mjs` (relay and accounts), in Privateer's Hold: E2 cast wind-ups on both peers, C3 springboard (and its control), C4 throw and its cool-down, C2 cover marks and a covered blow, F3 puppet parry held by its owner. `--only e2,c3,...`, `SHOTS=dir`; about 11 minutes. The harness is `tools/lib/twoClients.mjs` | 1 on failure |

## Unit tests added by this work

| Test | Guards |
|---|---|
| `tools/mainSpine.test.mjs` | Openers are owed only once a character exists |
| `tools/swingRecovery.test.mjs` | A landed blow's recovery survives interrupts, melee and bow; early cancels owe nothing |
| `tools/chargenKeys.test.mjs` | Classic race box keeps an inert Return; gender takes the cursor on Return |
| `tools/dodgeSetting.test.mjs` | The dodge is heard once; the setting off stops dodges |
| `tools/combatPreview.test.mjs` | Every test preset has first and last names, so the name window does not open over a test start |

## Manual checks not covered by a probe

- **Event boss compass mark (READ-08):** during an Engine Fall or event pillar boss outdoors, a diamond on the compass
  points at the boss.
- **Spell damage numbers (READ-07):** a damage spell on an enemy shows a bare number in red; a heal shows "+N" in green.
- **Tavern chargen:** with a controller, the confirm button accepts the race card and "That's me".
