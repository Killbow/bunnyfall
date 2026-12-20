# The Mech Companion (deep caverns, Phase 4)

Phase 4 of `docs/archive/superpowers/specs/2026-12-03-deep-caverns-design.md` ("Phase 4: The mech companion"). The owner asked
for Phases 3 and 4 to be built overnight without questions: every call below that the parent spec did not make is
marked **(call)** and is the owner's to overturn.

## Why

The caverns pay a lot of ore; the kit ladder (Phase 3) is the short sink, the mech is the long one. It is a show-off
reward as much as a fighter: a mechanical companion that follows its maker, shoots enemies alongside them, and grows
visibly with each upgrade. The top steps need Vaskarra's mech parts, so the biggest ore pile alone cannot finish it.

## What it is

- **One mech per character**, built and then upgraded at the Mining Society's desk (the Cartographers' clerk, a new
  **Mech** tab). **(call)** the desk is the workshop: it already sells the Society's kit and the ladder.
- **Eight steps**, bought in order with the character's own Stores ore; the last two also take mech parts
  (`mine_mech_parts`, Phase 2; bound by nature: a count on the account, never an item, so they cannot be traded,
  sold or marketed). Step 1 builds it.
- **Taking it along**: on the Mech tab, "Take it with you" / "Leave it at the workshop". **(call)** taken from the
  desk only, so it is a choice made in town. Out, it takes one of the three companion slots
  (`companionSlots.js`); with the slots full it cannot be taken. The choice is kept in the character's save.
- **It follows and fights** through the shared follower placement (`crewAshore.js`), as thralls do: an allied foe
  stood behind the player in every place (outside, in buildings, in dungeons and mines). **(call)** its fighting body
  is the classic **Archer** (mobile 141), so it shoots with the existing bow rules (6 to 51 m, enemy-aimed arrows)
  and the existing ally targeting; its sprite is never drawn, the mech's model is.
- **It never dies.** When its health would reach 0 it falls apart (the companion leave effect) and rebuilds itself
  after **180 game minutes** (`MECH_REBUILD_MIN`), then rejoins on its own. **(call)** the time.
- **Other players see it**: a companion already reaches them as a puppet in the foes frame (`cp`, `cn`); a new
  top-level field `cm` (the step of each companion that is a mech, parallel to `cp`) makes their page draw the mech's
  model at its step instead of the sprite. **(call)** foes-frame data passes through the relay unchanged, so this needs
  no relay change or version bump.

## Strength

Thralls are captured foes scaled by quality: a rank III thrall has 1.22 to 1.33 times its foe's health, a rank V
1.44 to 1.5, and rank gives no damage bonus. The mech is the Archer foe stood at the usual companion level, then:

| Step | Name | Health x | Damage x | Shots x | Needs level | Cost (Stores own ore; parts) |
|---|---|---|---|---|---|---|
| 1 | Frame | 1.3 | 1.0 | 1.0 | 1 | 500 iron, 200 copper |
| 2 | Iron plating | 1.4 | 1.0 | 1.0 | 1 | 800 iron, 300 tin |
| 3 | Twin barrels | 1.45 | 1.1 | 1.25 | 8 | 1000 iron, 400 copper, 200 silver |
| 4 | Braced frame | 1.55 | 1.15 | 1.25 | 12 | 1500 iron, 500 silver |
| 5 | Triple barrels | 1.65 | 1.2 | 1.5 | 16 | 2000 iron, 800 gold, 50 mithril |
| 6 | Silver plating | 1.8 | 1.3 | 1.5 | 20 | 3000 iron, 1000 silver, 100 ebony |
| 7 | Ore heart | 1.95 | 1.45 | 1.75 | 24 | 4000 iron, 1500 gold, 150 adamantium, 1 mech part |
| 8 | Masterwork | 2.15 | 1.6 | 2.0 | 28 | 4500 iron, 2000 silver, 200 orichalcum, 200 mithril, 2 mech parts |

- Health x multiplies the foe's health (as a thrall's quality does), Damage x its `damageScale`, Shots x its chance
  to loose an arrow each tick (`BOW_SHOT_CHANCE`).
- **Capped by the owner's character level**: a step's numbers count only from its **Needs level**; below it the mech
  fights as the highest step its maker's level allows, while it still looks as built. Its blows also stay under the
  existing ally damage cap (`FOES.ALLY`, by the owner's level), which applies to every companion.
- Steps 1 and 2 sit with a mid-to-high thrall, 3 to 5 with rank V, 6 to 8 clearly past it. **(call)** every number.
- **(call)** the costs: iron throughout, copper/tin/silver/gold as the mid seams, each rich ore once or twice; 3 mech
  parts in all (about 37 kills at the 8% roll, shared by friends as each kill pays every account that fought).

## Looks

Its model is built in code (meshKit, as Vaskarra's body): a four-legged walker with a gun turret. Each step adds
visible pieces:

- 1: a bare iron frame, four legs, one barrel.
- 2: iron plates on the body.
- 3: a second barrel.
- 4: a bigger, braced frame (scale 1.15).
- 5: a third barrel.
- 6: the plates turn silver, with ebony trim.
- 7: a glowing adamantium heart in the chest.
- 8: orichalcum crest and barrel bands, scale 1.3: recognisable at a glance.

Its legs step while it walks. Plating takes the tint of the metal paid with (`MINE_ORE_TINT`). Its pictures are
uploaded to whichever renderer draws it (records 340 to 347 of `MINE_ART_ARCHIVE`; Vaskarra's moved to 330 to 336, clear of the mine surfaces' 310-312 and 320-322).

## The record

- Migration **0252** adds `mine_mech (player, char_id, step INTEGER 0..8)`, one row a character, cascading with the
  player.
- **`/v1/society/mech`** buys the next step: `{ character, step }`. One batch moves `step-1 -> step`, debits each
  ore from `prof_stores` (`origin = 'own'`, guarded) and the parts from `mine_mech_parts` (guarded), or refuses:
  `mech-order` (not the next step; a replayed click), `mech-top`, `ore-short`, `parts-short`, `mech-off`,
  `need-account`. `ACCOUNT_VERSION` `acct209`.
- `/v1/society` returns `mech` (the step), `mechParts` and the ores the next step asks for.
- The page reads the step from `/v1/society` when the mech is out and after a step is bought. **(call)** the page
  is trusted with its own mech's strength, as it is with every companion's (companions fight on their owner's page).

## Goals, non-goals, anti-goals

- **Goals**: build and eight steps; follows and shoots; level cap; rebuilds; looks per step; peers see it; a card;
  changelog lines.
- **Non-goals**: mining; a mech inventory or gear; naming it; more than one mech; selling it back.
- **Anti-goals**: a maxed mech that outclasses a low-level maker; ore or parts taken twice; a page that breaks when a
  peer sends a bad `cm`; a mech taking a fourth companion slot; a dead mech that stays gone.

## Constraints

- `npm run check`; new route in `ROUTES` and handled in `playRoutes.js`; `selfhost/accounts.toml` in step.
- Content switch `mechCompanion` in `src/mods/contentOff.js` (on); off: no Mech tab, buys refused, the mech is not
  stood and no `cm` is sent.
- New code in dedicated modules; hosts get one-line hooks (`tools/worldBudgetCheck.mjs`).
- The desk is a legacy window: the tab reuses `row()` and `hint()`, no new colours.

## Approaches

1. **An allied Archer foe with its sprite hidden and the mech's model drawn at it** (chosen): every rule a companion
   needs (following, slots, targeting, arrows, the ally cap, peers' puppets, knockouts) already exists; the mech adds
   only its strength, its model and one field for peers.
2. **A new entity with its own movement, aiming and projectiles**: full control of how it fights, but it re-builds
   following, targeting, hits, saves and networking that companions already have, in every place.
3. **A cosmetic mech beside an invisible thrall-like foe**: the same as 1 with two things to keep in step; no gain.
