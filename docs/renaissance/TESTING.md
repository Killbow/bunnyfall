# Testing the renaissance work

## Every change

1. `npm run check` (lint, host budget, routes, interface check, quests, bestiary, codex, types, build).
2. The unit tests touching the change, then the full suite: `node --test tools/*.test.mjs`. The suite is not part of
   `npm run check` yet (roadmap T1). Under parallel load two wall-clock tests can fail (`cavernBudget.test.mjs`,
   `royalRelay.test.mjs`); rerun them alone before calling it a regression (roadmap T2).
3. For gameplay changes, a browser probe (below) and, where the probe cannot reach, the manual check written in the
   roadmap item.

## Browser probes

They start their own vite dev server and need the freeware game data: `sh tools/fetch-data.sh`, then
`ARENA2_PATH=/home/claude/dfdata/arena2`. In a container whose Playwright version differs from the installed
browser, launch Chromium with `executablePath: '/opt/pw-browsers/chromium'` (for example through a small `--import`
preload that wraps `chromium.launch`), rather than installing browsers.

| Probe | What it proves | Exit |
|---|---|---|
| `tools/introOrderProbe.mjs` | No opener quest starts while character creation is open (sits 45 s on the race screen) | 1 on failure |
| `tools/dodgeRecoveryProbe.mjs` | A real double-tap dodge after a landed blow does not bring the next swing forward | 1 on failure |
| `tools/firstHourProbe.mjs` | Chargen by keyboard, the starting dungeon, a fight, loot, the way out, road, town, shop, bed | 1 on any failed check; screenshots in `SHOTS` |
| `tools/tellDuel.mjs --tell --fights 100` | Enemy telegraph rates and outcomes in a headless duel harness | report |

## Unit tests added by this work

| Test | Guards |
|---|---|
| `tools/mainSpine.test.mjs` | Openers are owed only once a character exists |
| `tools/swingRecovery.test.mjs` | A landed blow's recovery survives interrupts, melee and bow; early cancels owe nothing |
| `tools/chargenKeys.test.mjs` | Classic race box keeps an inert Return; gender takes the cursor on Return |

## Manual checks not covered by a probe

- **Event boss compass mark (READ-08):** during an Engine Fall or event pillar boss outdoors, a diamond on the compass
  points at the boss.
- **Spell damage numbers (READ-07):** a damage spell on an enemy shows a bare number in red; a heal shows "+N" in green.
- **Tavern chargen:** with a controller, the confirm button accepts the race card and "That's me".
