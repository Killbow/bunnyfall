# Design notes: Travel

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/travel/passSteer.js`

WILD LANDS: finding the way through. The land leaves its passes on a lattice of lanes (world/cliffForms.js) and its
rivers' crossings in the river file (world/riverField.js); this module points a traveller at them.
  passToward: water ahead the traveller cannot cross (a cart: any river or lake but at a ford; a rider: a great river
  or a lake) sends them to the nearest crossing that takes them (a cart never a footbridge), its near end, then, once
  there, its far end; anything else ahead is a wall, and the way is the nearest centre line ahead of the lane family
  running most along the heading, carried half a spacing on along that lane so the traveller is through the wall's
  ramp before heading on.
  lineBlocked: ground steeper than the walk limit, or water the traveller cannot cross, on a straight line.
Used by the Travel Options steering (travel/travelSteer.js steerDrive), the raid muster's march
(worldEvents/raidMuster.js) and the wilderness chase (characters/enemyMotor.js). Ground units: gx, gy samples
(6.4 m), heights in units (1.25 m). More: tools/codex/cards/wild-lands-way-through.md.
