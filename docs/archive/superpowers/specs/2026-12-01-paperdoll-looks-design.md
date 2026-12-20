# Paperdoll looks: switching in game, a look per character, automatic swaps

Project 1 of 4 in the custom paperdoll expansion. The others, in order, each get their own design later:

2. Upload and review tools: preview against a normal player with a template, resubmit in the same slot, an in-game toast on approval.
3. Richer skins (optional): side views and animation frames.
4. Skins in the world: inspect a player's skin and author, your skin on a mannequin or hireling.

## Intent

Bunnyfall is played by a small group of friends who roleplay. Today a custom paperdoll is chosen once, on the
main menu, for the whole account, and stays on until you go back to the menu. The owner wants a look that follows
the roleplay: it changes when you mount a horse, walk into a building, draw a weapon, and so on, and everyone nearby
sees the change live. Players can also switch by hand at any time while playing.

## How it works today

- A skin is a front and a back PNG with a height (0.5 to 1.2), approved by staff (`src/net/skinLaw.js`,
  `server-account/src/skins.js`). An account keeps up to 15.
- One worn skin per account, in `skin_worn` (player -> skin_id), set from the main menu tavern paperdoll and the
  Paperdoll button (`src/ui/skinsMenu.js`, `src/ui/skinsPanel.js`). `skin_worn` is also read by the Discord tavern
  patrons (`discordIntegration.js`, `discordTavernPatrons.js`).
- `src/characters/customSkins.js` holds the worn id and fetches art by id. `composeLook` in `src/net/remotePlayers.js`
  puts the worn id in the look as `sk`.
- **The look is already live.** `onlineWorld.js` checks the look every second (`ONLINE_LOOK_CHECK_MS`) and sends it
  when it changes. Viewers fetch the new skin's art by id and draw it only if it is approved, belongs to the wearer
  (`art.owner === peer.sub`) and is not hidden by them (`skinShownFor`). So a swap needs no server call: it is the
  look changing.
- Characters have stable ids (`characterIdOf` in `src/characters/characterId.js`); the account service already stores
  per-character rows checked with `CHAR_ID_RE` (camps, contracts, decor).

## Goals

1. **Switch in game**: a Paperdoll tab on the character sheet, a `/skin` chat command, and a quick-pick ring.
2. **A look per character**: each character has its own default skin and its own rules.
3. **Automatic swaps**: rules of the form "in this situation, wear this skin", applied live.
4. Everyone nearby sees every change within about 2 to 3 seconds. (Claude's call: a look reaches the relay at most
   once every 2 seconds, `LOOK_HZ_MAX` in `src/net/wire.js` and `_meterLook` in the relay, shared with gear changes.
   Staying inside that keeps this client-only, with no relay change; check the look more often than once a second so
   a swap goes out at the first allowed moment.)

## Non-goals

- Weapons and shields drawn over a skin (dropped: too hard with the current doll).
- Side views and animation frames (project 3).
- Upload preview, resubmit, approval toast (project 2).
- Inspect and mannequins (project 4).
- Player-ordered rules or combined conditions ("riding AND night"). The order is fixed; see below.
- Switching only at an inn or a wardrobe. Switching works anywhere.

## Anti-goals (a failure even if it works)

- Looks flickering on others when a situation toggles quickly (drawing and sheathing a weapon, stepping in and out
  of water).
- A peer's body vanishing or turning into the plain doll for a moment while the new skin's art loads.
- Getting around "Hide skin": a hidden player stays drawn as their ordinary look whatever rule they trigger.
- A swap changing anything but the drawing: hit box, reach and eye height stay as they are.
- A server call per swap.

## Situations and their order (owner delegated this; Claude's call)

Fixed order, first match wins. A situation with no skin set is skipped.

1. Werewolf or other beast form: the game's own form always wins, no skin (as today).
2. Swimming or underwater.
3. Riding a horse. Carts and boats do not count (Claude's call); the other rules apply there. See "Skinned riders"
   below: this needs new drawing work.
4. Weapon drawn.
5. Resting.
6. Inside a building.
7. In a dungeon.
8. In town.
9. Night.
10. The character's default skin; if none is set, the account's worn skin (`skin_worn`); if none, the usual paperdoll.

The game already tracks each of these (`riding`/`mounted`, `swimming`/`underwater`, `sheathed`, `isResting`,
interior/dungeon modes in `worldModes.js`, `inTown`, `isNight`, `beastForm` from the lycanthropy state). The builder
finds the exact reads.

Example: riding into town at night with rules for riding, night and inside gives the riding look; dismounting gives
the night look; entering the tavern gives the inside look.

## Skinned riders (owner's decision: draw the horse)

Today a peer wearing a skin is never drawn on a horse: `onlineWorld.js` (around line 1849) leaves skinned peers out of
what `peerRiders`, `peerBodies` and `peerWalkers` draw, and `RemotePlayers._syncDollPeer` draws them as one flat
standing doll at their feet. The skin picture cannot carry the horse (height is capped at 1.2 of a person).

The owner chose: **a skinned rider is drawn on the horse.** The horse is drawn as it is for any other rider (sprite or
3D, whichever that peer would get), and the skin is drawn seated on it in place of the usual rider: at the saddle
height, facing with the horse, the back picture when seen from behind, at the skin's own height scale. The same holds
for your own body in third person. The skin is not cut or posed; it is the standing picture lifted to the saddle,
which reads as a rider for the pixel-art style. How the seat offset is found per horse model is left to the builder.

## Picking by hand

- A skin picked by hand (tab, ring or `/skin`) overrides the rules **until the matched situation changes**; then the
  rules take over again. "The usual paperdoll" is a valid hand pick.
- The Paperdoll tab shows when a hand pick is holding, with a "Follow my rules again" button.
- `/skin <name>`: wear the approved skin whose name matches (case-insensitive, unique prefix). `/skin off`: the usual
  paperdoll. `/skin auto`: follow the rules again. `/skin` alone lists your approved skins. Add to the chat help.

## Storage (approach chosen: account service, per character)

Considered:

- **Account service, per character (chosen).** Rules follow the character to any device; staff bans clear them.
- In the character's save: simpler, but mixes an account feature into saves and staff cannot clear it.
- Device only: cheapest, lost on another computer. Rejected.

Design:

- New table `skin_looks (player, char_id, default_skin, rules, updated_at)`, primary key `(player, char_id)`, by a new
  migration. `rules` is JSON: `{ swim?, ride?, drawn?, rest?, inside?, dungeon?, town?, night? }`, each a skin id.
- Routes `/v1/skins/looks/get` (character id in, default and rules out) and `/v1/skins/looks/set` (character id,
  default, rules). Set checks every id is an approved skin of this account and drops unknown keys. Register them in
  `ROUTES` in `server-account/src/service.js` and `SKIN_ROUTES`, and check with `node tools/routesCheck.mjs`.
- Skin ban (`/v1/staff/skins/ban`) also deletes the player's `skin_looks` rows. Deleting or rejecting a skin leaves
  rows alone; the client skips ids that are no longer approved.
- `skin_worn` keeps its meaning: the account's look on the main menu and for Discord patrons, and the last fallback
  in game.
- Guests (no linked account) have no skins, so the tab says to register, as the skins panel does now.

## Client

- A new module (e.g. `src/characters/skinLooks.js`), wired from `bootWorld` and kept out of `world.js`. It loads the
  character's looks on entering the world, keeps a local copy for offline reads, works out the situation a few times
  a second, and sets the skin id that `composeLook` reads (in place of `wornSkinId()` while in the world). The
  resolver from "situation + rules + hand pick" to skin id is a pure function with unit tests.
- **Settling**: the chosen skin changes at most once every 2 seconds; quick toggles settle to the latest result.
  (Claude's call.)
- **Prefetch**: on load and after saving rules, fetch the art of every skin the rules use, so your own swaps are
  instant.
- **Peers**: when a peer's `sk` changes and the new art is not loaded yet, keep drawing their previous look until it
  arrives (not the plain body). A small puff plays on the body when a peer's or your own skin changes.
- The inventory paperdoll redraws on change (already wired through `onSkinsChange`).
- Fix the panel line that says others see a change "the next time they meet you".

## UI

- **Paperdoll tab** on the character sheet: the current look and why ("Riding" or "Picked by hand"), this character's
  default, one row per situation in the order above, each with a skin choice (approved skins only, or none), and
  "Follow my rules again". Saves on change. Link to the skins page for uploads.
- **Quick-pick ring**: a key held to open a ring of your approved skins plus the usual paperdoll; release on one to
  pick it by hand. Bindable in the controls settings, **unbound by default** to avoid clashes (Claude's call); the
  Paperdoll tab names the setting.
- The main menu tavern paperdoll and Paperdoll button stay as they are (they set the account's worn skin).

## Housekeeping

- `CHANGELOG.md` line in plain words.
- Update the custom paperdoll row in `docs/GUIDE.md`, and add or update a codex card (`npm run codex:check`).
- `node tools/worldBudgetCheck.mjs`, `npm run check`, and a browser test with two players: one swaps through rules
  and by hand, the other watches.

## Left to the builder

Exact situation reads and their sources, what "the matched situation changes" means for a hand pick when a situation
has no skin set (it means the first matching situation, set or not, changes), the seat offset for skinned riders,
the ring's look and the puff effect, how the Paperdoll tab fits the
character sheet, the migration number, and test layout.
