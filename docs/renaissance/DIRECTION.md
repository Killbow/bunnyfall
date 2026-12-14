# Creative direction

Bunnyfall is Daggerfall's Iliac Bay, shared by a small group of friends. It already has more systems than most
games of its size: crafting, Companies and their land, homes, mines, forts, masteries and abilities, Honor, world
events, regional quests, vampires, trade. The direction is **depth over breadth**: make what exists feel deliberate,
readable and connected before anything new is added.

The reference games are studied for principles, not copied:

| Game | The principle Bunnyfall takes | What Bunnyfall does not take |
|---|---|---|
| Final Fantasy XIV | Information hierarchy: a fight explains itself through telegraphs, cast bars and clear status | Jobs, hotbar bloat, raid structure for every fight |
| For Honor | Commitment: an attack has a start, a moment it lands, and a recovery the player has to own | A directional guard system the classic swing model does not support |
| Monster Hunter | Enemies as opponents with patterns to learn, and preparation that changes the fight | Mandatory consumable taxes, hard elemental counters |
| Crimson Desert | A world that looks inhabited between destinations | Photoreal rendering beyond the engine and budget |
| Elden Ring | Discovery without a marker: places worth finding, danger that announces itself | Punishing difficulty as a goal |

## Pillars, made concrete

| Pillar | What it means in Bunnyfall | Test |
|---|---|---|
| Responsiveness | Every press is acknowledged: buffered if early, refused visibly if not allowed | No input is silently dropped (FEEL-02, FEEL-03) |
| Readability | The player can tell what is coming, what hit them and what they can do | Every damaging enemy move above trivial has a tell (FOES-01, FOES-04); HUD readouts are truthful (READ-07, READ-08, UX-01) |
| Expression | Weapon families, schools and builds play differently, not just with different numbers | Owned by the combat audit's balance layer; the feel work adds commitment and defence choices |
| Discovery | Wandering finds things a marker did not announce | A landmark, a ruin or a place gives something to remember (WORLD-04, WORLD-08) |
| Physicality | Impact, weight and recovery are felt, not only read in a tooltip | A landed blow commits the player (FEEL-01, fixed); blocks and hits answer visibly (FEEL-05) |
| Cohesion | Systems feed each other | Gathering and crafting can help hold Company land (LOOP-04); currencies keep a use (LOOP-02) |
| Respect for player time | Longevity from mastery and choice, not from caps and chores | No new daily obligations; fewer clicks for common acts (UX-05) |

## Rules for every change in this initiative

1. Fix the interaction before dressing it. No effect hides a broken mechanic.
2. Extend the module that already does the job. The audits found working foundations for telegraphs (`src/ai/`),
   discovery (landmarks, POIs), the interface kit (`src/ui/kit/`) and the balance layer (`src/combat/balance/`).
3. One PR-sized change at a time, each with a test or probe that fails before and passes after.
4. The server stays authoritative where it already is; cosmetic feedback never decides an outcome.
5. Anything that changes the economy, removes a system, or alters lore waits for the owner (`DECISIONS.md`).
6. A change players notice gets a CHANGELOG line; a changed rule gets its codex card updated.
