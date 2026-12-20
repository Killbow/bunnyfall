# Town travel pace: x5 to x15

**Intent.** The owner asked for "better speed in cities instead of just x5". Accelerated travel through a town crawls
compared with roads (x100) and open country (x60).

**Why it was x5.** Set with OW-TOWN-WALK (commit 9cf449bdac, Oct 2026), when the owner asked for town travel to slow
down and follow the streets instead of bumping into buildings. Nothing was measured to pick the number.

**What limits it.** Acceleration lengthens each physics step (`motor.js`: `FIXED_DT * timeScale`). A street run aims a
fixed 2.4 m ahead (`STREET_LOOK`). Once a frame covers more than that (around x15-20 for a running traveller), the walk
overshoots corners and grinds walls, and the steering's headway budget can stop it as stuck. Walls can't be passed
(`collider._move` sub-steps long moves). Residents and wagons are dodged by the feelers, with less warning at speed.

**Approaches considered.**
- Raise the fixed cap (chosen by the owner): one constant, both travel modes.
- Fast on straight runs, slow before corners: quicker on main streets without corner grinding, more code.
- A separate town speed dial: player control, but bounded by the same corner limit.

**Design.** `TOWN_PACE_MAX` = 15 (owner approved x15). It feeds `travelOptions.js` (`wayPace`, `applyRate`) and
`travelViewWorld.js` (the governor's `tvInTown()` hold), so Travel Options journeys and the Overworld view both get it.
x15 keeps a frame under the 2.4 m aim and matches the ring walk (`MAX_CIRCUMNAVIGATION_ACCEL`).

**Non-goals.** No change to road/open caps, the street path search, or the look-ahead.

**Verification.** No test suite in the repo and no pure logic changed. In-game check needed after deploy: a journey
across a walled city (e.g. Daggerfall) turning corners cleanly at x15.
