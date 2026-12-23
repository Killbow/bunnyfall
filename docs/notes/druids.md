# Druids: tuning notes

All numbers live in `src/systems/druid/druidIds.js` and are placeholders that nobody has playtested.

## Magicka costs

Each druid spell carries one cheap classic slot. It sets the cost and the length of the spell, and its live entry
marks the spell as worn. The rest of each spell is code in `druidRuntime.js`, because the classic slots that would
do the same work cost far more:

| Spell | Classic slot | Level 1, skills 30 | Level 10, skills 50 | Level 25, skills 75 |
| --- | --- | --- | --- | --- |
| Bear | Free Action | 14 | 11 | 7 |
| Spider | Climbing + Jumping | 30 | 23 | 14 |
| Rat | Detect Treasure | 46 | 35 | 21 |
| Bat | Levitate | 56 | 42 | 27 |
| Fish | Water Breathing | 14 | 11 | 7 |
| Entangle | Slow, area at range, 2 rounds | 40 | 30 | 18 |
| Spore Bloom | Free Action, 5 rounds | 20 | 15 | 9 |
| Barkskin | Shield 1, 6 rounds | 50 | 38 | 22 |
| Commune with Nature | Detect Enemy, 4 rounds | 56 | 42 | 25 |

For comparison, the first draft built from full classic slots cost, at level 1 with skills 30: Bear 590 (Shield
20-30 plus Regenerate), Entangle 934 (Paralyze 60% plus Slow, area), Spore Bloom about 260 (Resist Poison 100%).

## Done in code

- Bear: a pool of extra health (20 + 4 per level) taken before your own health; 1 health every 5 seconds.
- Entangle: each foe it reaches stays slowed for 4 rounds and has a 60% chance of a one-round root (paralyze).
- Barkskin: damage taken x0.8; a quarter of each blow goes back to the attacker.
- A classic slot whose effect already runs from another spell renews that entry instead of starting one;
  `holdDruidEntry` then adds a marker entry so the shape or Barkskin still counts.
