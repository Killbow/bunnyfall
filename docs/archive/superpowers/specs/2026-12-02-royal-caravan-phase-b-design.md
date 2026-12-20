# The Royal Caravan: phase B design (the Star Reader menu)

Date: 2026-12-02. Branch: `feat/royal-wagon`. This builds on phase A
(`2026-12-02-royal-caravan-design.md`, with its notes next to it).

## Intent

The Star Reader gets the menu the owner chose: **Read the Stars**, **Stargazing**, **Royal upgrades**, **Close**.

The owner asked for "something beautiful and decorative" and left the proposal to me. Everything here is to be looked
at. Nothing gives a bonus, a reward or a combat edge. It works with no server or network, and it all stays behind the
`royalWagon` switch.

## Goals

1. **The menu.**
   - Pressing the Star Reader opens a small root menu in the Broker skin of today's star menu.
   - The owner sees all four rows.
   - A guest in someone else's Royal Caravan sees Read the Stars, Stargazing and Close. Upgrades stay the owner's.
   - "Royal upgrades" opens today's star menu (`createStarMenu`) unchanged.
2. **Read the Stars: tonight's sky chart.** A round chart in a brass ring frame, in the owner's palette (royal purple,
   midnight blue, antique gold, astral blue). It shows:
   - **The constellation** of the current month's birth sign (`birthSignName(date)`; the game has 12), drawn as stars
     joined by faint gold lines. The stars twinkle gently, driven by time.
   - **The two moons,** Masser and Secunda, each drawn as a disc lit by its real phase
     (`lunarPhaseFractionsFromMinutes`).
   - **The date** in the Tamrielic calendar: day name, day, month name, year.
   - **A short reading:** three lines of poetic text, built from the sign, Masser's phase and Secunda's phase.
     - The reading is the same for every player on the same game date, and it changes from day to day.
     - Text goes through `t()`.
     - The 12 constellation shapes are original, drawn for this game.
   - Close returns to the menu.
3. **Stargazing.** A toggle.
   - **While it is on:**
     - the room goes visibly darker (its lantern and the room's light);
     - the Star Reader's core shines brighter;
     - the real sky stays in the dome;
     - a small line on screen says how to stop.
   - **It ends** when the toggle is pressed again, when another window opens, or when the player leaves the room.
   - It is local to the player and never sent to anyone.

## Non-goals

- Furnishing (plan C).
- Travel, the world drawing, and the four-horse rule (plan D).
- Anything the server stores.
- Any change to what the upgrades do or cost.

## Anti-goals

- **No hidden effects:** no buff, reward or effect on the character, however small.
- **No look-alikes:** no copy of another game's constellation art or text.
- **No break in the rings:** they never jump when Stargazing starts or stops. They are a pure function of time, so
  Stargazing changes lights only.

## Constraints

- **Host files** (`worldModes.js`, `world.js`) must not grow. New code goes in its own modules under
  `src/systems/royalWagon/` and `src/ui/`.
- **Text:** player text goes through `t()`, then `node tools/l10nExtract.mjs`.
- **Switch:** `royalWagon` stays `false` in every commit.
- **Canvas:** the chart is drawn on a 2D canvas, without images.
- **Lights:** room lights are the two `roomLights()` give (phase A) plus whatever the room already has. Darkening the
  room uses an existing light or ambient knob if one exists. If none does, a one-term hook on an existing line.
- **Tests:** `node:test`, in `tools/royalCaravan.test.mjs`.

## Approaches

The owner gave the "what" and handed me the "how". I chose the decorative chart in a canvas window, with pure functions
for its content. The alternatives:

- **Opening the existing Firmament sky** (the passive skill tree's window). Rejected: it is a skill tree, with
  purchases. It would mix a decorative reading with character building.
- **A reading as plain text in the chat line.** Rejected: it isn't "beautiful".

## Left to the builder

- **The constellation shapes:** 4 to 9 stars each.
- **The wording:** the reading fragments, at least 12 sign lines and 8 phase lines for each moon.
- **The layout:** the chart's exact layout, its size and its animation speeds.
- **Stargazing's look:** how dark the room goes, as long as it is visibly darker on a night screenshot.
