# Royal Caravan Phase B (the Star Reader Menu) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Star Reader its menu:
- **Read the Stars:** a decorative chart of tonight's sky;
- **Stargazing:** a toggle that darkens the room and brightens the core;
- **Royal upgrades:** today's star menu;
- **Close.**

**Architecture:**
- **Pure modules:** the reading (constellations, moon shading, the poetic lines) lives in pure, testable modules.
- **Windows:** a canvas window draws the chart, and a small root menu in the Broker skin routes to each action.
- **Stargazing:** a local flag on the royal host, read by the room's lights.

**Tech Stack:** plain JS (ES modules, `// @ts-check`), 2D canvas, `node:test`, Playwright for the screenshots.

**Spec:** `docs/archive/superpowers/specs/2026-12-02-royal-caravan-phase-b-design.md`. Phase A context:
`docs/archive/superpowers/specs/2026-12-02-royal-caravan-design.md` and `2026-12-02-royal-caravan-notes.md`.

## Global Constraints

- **Decorative only:** nothing gives a bonus, a reward or any effect on the character. Nothing is sent to the server or
  to other players.
- **Palette:** royal purple `#291C40`, midnight blue `#18263D`, antique gold `#C5A05A`, astral blue `#A3D9EF`. Reuse
  `ROYAL_PALETTE` from `src/world/royalCaravanArt.js`.
- **The menu's rows:** for the owner, `read`, `gaze`, `upgrades`, `close`, in that order. For a guest in someone
  else's Royal Caravan: `read`, `gaze`, `close`.
- **The reading:** the same for every player on the same game date, and different on different dates. All text goes
  through `t()`, then `node tools/l10nExtract.mjs`.
- **The rings:** they never jump. Their angles stay `ringTurns(t)`, and Stargazing changes only lights.
- **The switch:** `royalWagon` in `src/mods/contentOff.js` stays `false` in every commit.
- **Host files:** `worldModes.js` and `world.js` must not grow (`node tools/worldBudgetCheck.mjs`).
- **Before each push:** `npm run check` passes.

## Review Focus

1. **Every game date gives a reading.** Every date (any year, day 0 to 29, every month) gives a full reading with no
   `undefined` and no empty line. Also the 12th month and year 0. Pinned in Task 1.
2. **Stargazing ends whenever the player stops looking.** It ends when the player leaves the room by any path (door,
   teleport or homing, through `leaveRoom`) or when another window opens. It never survives into the next room.
   Pinned in Task 3.
3. **A guest never reaches the upgrades.** A guest's Star Reader opens the menu without `upgrades`. Pinned in Task 2.
4. **The moon disc is right at every phase.** New is dark, full is lit, waxing is lit on the right and waning on the
   left. Pinned in Task 1.
5. **Stargazing doesn't fight the menu.** Opening the menu while stargazing, or pressing Stargazing twice, leaves one
   consistent state. Pinned in Task 3.

---

### Task 1: The reading (constellations, moons, words)

**Files:**
- Create: `src/world/constellations.js`, `src/systems/royalWagon/starReading.js`
- Test: `tools/royalCaravan.test.mjs` (append)

**Interfaces:**
- **Produces:**
  - `CONSTELLATIONS`: a frozen array of 12, indexed like `birthSignNames()` (by month). Each entry is
    `{ stars: [[x, y, mag]], lines: [[i, j]] }`, with x and y in the unit disc and mag in 1..3.
  - `moonLit(fraction)`: `fraction` is the value of `lunarPhaseFractionsFromMinutes` (0..8, with 4 at full). It
    returns `{ lit: 0..1, side: 'right' | 'left' | 'none' }`: waxing lights the right, waning lights the left.
  - `skyReading(gameMinutes)` returns
    `{ sign: number, signName: string, date: string, masser: { fraction, lit, side }, secunda: { fraction, lit, side }, lines: [string, string, string] }`.
    - `lines[0]` comes from the sign.
    - `lines[1]` comes from Masser's phase, bucketed into 8.
    - `lines[2]` comes from Secunda's phase. Its wording picks from a pool, seeded by the day of the year.
  - Uses `dateFromClassicMinutes`, `birthSignName`, `dayName` and `monthName` from `src/world/gameDate.js`.

- [ ] **Step 1: Write the failing tests:**
  - `test('twelve original constellations, well formed')`:
    - there are 12 entries, each with 4 to 9 stars;
    - every star satisfies `hypot(x, y) <= 0.9`;
    - every line's indices are valid and the lines join all the stars into one connected figure;
    - no two entries deep-equal each other.
  - `test('moon light follows its phase')`:
    - `moonLit(0).lit < 0.05` (new);
    - `moonLit(4).lit > 0.95` (full);
    - `moonLit(2).side === 'right'` and `moonLit(6).side === 'left'`;
    - `lit` rises from 0 to 4 and falls from 4 to 8 (checked at 0.5 steps).
  - `test('a reading for every date, the same for everyone on a date')`:
    - for each month 0..11, day 0..29 and year in [0, 405]: the reading has 3 non-empty lines, none containing
      'undefined', and `signName === birthSignNames()[month]`;
    - `skyReading(m)` deep-equals `skyReading(m)`;
    - noon and 23:00 of the same date give the same `lines`;
    - at least 20 distinct line triples across one year.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL (module
  missing).
- [ ] **Step 3: Implement both modules.**
  - The constellations are original shapes, loosely evoking each sign (The Ritual, The Lover, The Lord, The Mage, The
    Shadow, The Steed, The Apprentice, The Warrior, The Lady, The Tower, The Atronach, The Thief).
  - The text has at least 12 sign lines and 8 phase lines for each moon, all through `t('royal.read.*', ...)`.
- [ ] **Step 4: Run the tests and extract the strings.** Run `node --test tools/royalCaravan.test.mjs`, then
  `node tools/l10nExtract.mjs`. Expected: PASS, with the new keys extracted.
- [ ] **Step 5: Commit:** "Royal Caravan: the stars' reading, twelve constellations and the moons".

### Task 2: The windows (the root menu and the sky chart)

**Files:**
- Create: `src/ui/starChartWindow.js` and `src/ui/starReaderMenu.js`
- Modify: `src/systems/royalWagon/royalWagonHost.js` (`activateRoom`, `roomTargets`, `roomHoverName`)
- Test: `tools/royalCaravan.test.mjs`

**Interfaces:**
- **Consumes:**
  - `skyReading` and `CONSTELLATIONS` from Task 1;
  - `createStarMenu` (`src/ui/starMenuWindow.js`) for upgrades;
  - the host's `myRoyalRoom()` and `shownRoyalRoom()` (`royalWagonHost.js`).
- **Produces:**
  - `readerMenuRows({ owner })` returns `['read', 'gaze', 'upgrades', 'close']` for the owner and
    `['read', 'gaze', 'close']` otherwise.
  - `createStarReaderMenu({ owner, gazing, onRead, onGaze, onUpgrades, onClose })` returns a window object shaped like
    `createStarMenu`'s (same `deps.show` contract, `done` flag). It uses the Broker skin, and its rows are labelled
    `t('royal.menu.read', 'Read the Stars')`, `t('royal.menu.gaze', 'Stargazing')` (or `'Stop stargazing'` when
    `gazing`), `t('royal.menu.upgrades', 'Royal upgrades')` and `t('royal.menu.close', 'Close')`.
  - `createStarChart({ reading, nowMs: () => number, onClose })` returns a window object. Its canvas draws:
    - the brass ring frame and a midnight-blue field;
    - the constellation with twinkling stars (mag, and `sin(t)` per star);
    - Masser and Secunda lit per `moonLit`;
    - the date and the three lines.
  - `chartLayout(width, height)` is pure and returns
    `{ cx, cy, r, moons: [{ x, y, r }, { x, y, r }], textY }`, all inside the canvas.
  - **The host:**
    - `roomTargets` and `roomHoverName` now use `shownRoyalRoom()`, so a guest can press the reader too;
    - `activateRoom` opens `createStarReaderMenu` with `owner = !!myRoyalRoom()`;
    - "upgrades" opens today's star menu (only for the owner);
    - "read" opens the chart for `skyReading(deps.minutes())` (add a `minutes` dep if the host lacks one: the game
      minutes `world.js` already holds);
    - the existing refusal checks for guest or offline still gate only the upgrades.

- [ ] **Step 1: Write the failing tests:**
  - `test('the owner gets four rows, a guest three without upgrades')` uses `readerMenuRows`.
  - `test('a guest presses the reader and never reaches the upgrades')`:
    - set up the host with a visit room (`{ visit: { privateRoom: 'x' } }`, as in the phase A test) and a fake `show`;
    - after `activateRoom(STAR_READER_KEY)`, the shown window's rows have no `upgrades`, and `createStarMenu` is never
      called.
  - `test('the chart layout stays inside the canvas')`: for (320, 240), (800, 600) and (1920, 1200), the circle and
    both moons lie within the canvas, and `textY` is below the circle's bottom.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement the windows and the host wiring.**
  - Follow `starMenuWindow.js` for the skin, overlay registration and close-on-outside-tap.
  - Animate the chart with `requestAnimationFrame` while it is open, and stop when it closes.
- [ ] **Step 4: Run the tests and the checks.** Run
  `node --test tools/royalCaravan.test.mjs tools/royalWagon.test.mjs && node tools/l10nExtract.mjs && node tools/worldBudgetCheck.mjs`.
  Expected: PASS. Update any phase A test that pinned guest targets as `[]`, and name it in the report.
- [ ] **Step 5: Commit:** "Royal Caravan: the Star Reader's menu and tonight's sky chart".

### Task 3: Stargazing

**Files:**
- Modify: `src/systems/royalWagon/royalWagonHost.js` and `src/systems/royalWagon/royalRoomDraw.js`. If a one-term
  hook is needed for the room's own light, also modify `src/scenes/worldModes.js` on an existing line.
- Test: `tools/royalCaravan.test.mjs`

**Interfaces:**
- **Consumes:** Task 2's menu (`onGaze`, the `gazing` flag); `roomLights()` and `leaveRoom()` from phase A.
- **Produces:**
  - Host `stargazing()` returns a boolean. `setStargazing(on)` turns it on only in a shown royal room; otherwise it
    stays false.
  - While gazing, `roomLights()`:
    - scales the lantern's colour by `GAZE_DIM = 0.2`;
    - scales the core's by `GAZE_GLOW = 1.8`, after the pulse.
  - `roomDim()` returns 1, or `GAZE_DIM` while gazing, for the interior frame's own lights.
    - Find the interior frame's light list or ambient for the room. If it can be scaled, scale it by
      `host.royalWagon?.roomDim?.() ?? 1` on an existing line.
    - Otherwise darken only the royal lights, and say so in the report.
  - It turns off on:
    - `leaveRoom()`;
    - opening any window from the reader menu other than the toggle;
    - the toggle pressed again.
  - While gazing, a short hint line is said once: `t('royal.gaze.hint', 'Stargazing: press the Star Reader again to
    stop.')`.

- [ ] **Step 1: Write the failing tests:**
  - `test('stargazing dims the lantern and brightens the core, rings untouched')`:
    - the lantern's colour is 0.2× and the core's 1.8× the normal values at the same `nowMs`;
    - the ring draw matrices are identical with gazing on and off.
  - `test('stargazing ends on leaving the room and never carries over')`: set it, call `leaveRoom()`, then expect
    false; entering another royal room keeps it false.
  - `test('stargazing only starts in a shown royal room')`: in the caravan room or outdoors, `setStargazing(true)`
    leaves it false.
  - `test('toggling twice and opening the chart leave one state')`:
    - toggle twice gives false;
    - toggle once and then open "read" gives false.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement it** as described under Interfaces.
- [ ] **Step 4: Run the tests and checks.** Run
  `node --test tools/royalCaravan.test.mjs tools/royalWagon.test.mjs && node tools/worldBudgetCheck.mjs`. Expected:
  PASS.
- [ ] **Step 5: Commit:** "Royal Caravan: stargazing darkens the room and lights the reader".

### Task 4: Screenshots and cards

**Files:**
- Modify: `tools/royalCaravanShots.mjs`
- Modify: `tools/codex/cards/royal-wagon.md`, the `docs/GUIDE.md` row, and
  `docs/archive/superpowers/specs/2026-12-02-royal-caravan-notes.md` (the phase B line)

- [ ] **Step 1: Extend the shot script** with an option (for example `--phase=b`). It saves to
  `/tmp/claude-0/-home-user-bunnyfall/487d2c0d-fa1c-5160-8126-36d55ad16f3f/scratchpad/royal-shots-b/`:
  - `menu-owner.png`: the reader menu as the owner;
  - `chart-night.png`: Read the Stars at 23:30;
  - `chart-other-month.png`: Read the Stars on a date in another month, a different sign;
  - `gaze-off-night.png` and `gaze-on-night.png`: the same view without and with Stargazing.

  The switch flips only in memory, as in phase A. `ARENA2_PATH` is `/home/claude/dfdata/arena2`; run
  `sh tools/fetch-data.sh` if it is missing.
- [ ] **Step 2: Run the script and look at every picture.**
  - The chart is legible.
  - The constellation and both moons are visible.
  - `gaze-on` is visibly darker than `gaze-off`, with the core brighter.
  - No text says `undefined`.

  Fix and re-run until all of that holds.
- [ ] **Step 3: Update the card and the GUIDE row.** The card stays at 250 words or fewer. Run
  `npm run codex:check && npm run check`. Expected: both exit 0, and `git diff --quiet src/mods/contentOff.js` holds.
- [ ] **Step 4: Commit:** "Royal Caravan: phase B shots and cards".
