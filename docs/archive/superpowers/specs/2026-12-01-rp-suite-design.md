# RP suite: design

Date: 2026-12-01. Owner picked the ideas; Claude made the calls below (the owner opted out of further questions and
asked for parallel work). Each call marked **(call)** is open to the owner's correction on review.

## Why

Bunnyfall is a small server of friends who roleplay. The suite makes RP richer without any new art or sound files:
characters with written backstories, talk that looks and sounds alive, dice that read the real character sheet, a world
that keeps what players write, and tools for the owner as storyteller.

## Rules for every piece

- **No new assets.** Text, UI (DOM/CSS), Daggerfall's own fonts, flats, textures, sounds and music, WebAudio synthesis.
- **Hosts do not grow.** New behaviour in its own modules; `world.js`, `worldModes.js`, `dungeonContext.js`,
  `exterior.js` and the relay's `Room` get a line or two of wiring each. Check `node tools/worldBudgetCheck.mjs`.
- **Feature shape** as in `docs/GUIDE.md`: Law (pure, in `src/net/` or the feature folder) → server → client API →
  client module → wiring.
- **Wire:** anything new on the wire passes validators in `src/net/wire.js` (or a law module wire.js imports).
- **Routes:** a new account route goes in `index.js` AND `ROUTES` in `service.js`; run `node tools/routesCheck.mjs`.
- **Text:** `t('key', 'English')`, then `node tools/l10nExtract.mjs`.
- **Switches:** each piece adds a flag to `src/mods/contentOff.js` (default ON) so it can be turned off.
- **Codex:** add a `<= 250`-word card per piece in `tools/codex/cards/`, run `npm run codex:check`.
- **CHANGELOG.md:** plain-words lines under today's date.
- **Migrations** use the numbers reserved below (gaps are fine, collisions are not).
- **Consent and safety:** anything a player writes that others read goes through the existing word filter
  (`src/net/bardServiceLaw.js` has one; reuse it or the chat safety filter), has a length cap, and can be reported or
  hidden. Staff can remove it.

## 1. Talk (`rp/talk`) — no migration

- **Typing dots:** while a player composes a message in a nearby channel (local/say/ooc/whisper), a `…` shows above
  their head to others nearby. A small throttled relay frame (start/stop, auto-expires ~6 s).
- **Speech bubbles:** local/say lines (and `*actions*` in italics) float above the speaker's head in Daggerfall's font
  for a few seconds, stacked, faded with distance, capped in length (ellipsis). Settings toggle. Drawn the way
  nameplates are drawn in `src/net/remotePlayers.js`, or an overlay module it calls.
- **Voice blips (call):** Animal Crossing / Undertale style babble while a bubble types out, synthesized in WebAudio
  (no files). Each character picks a **voice** in a small picker: tone (a few timbres: soft, reedy, bright, gruff,
  hollow, chirpy…), pitch, and speed. The voice travels with the pose/identity so others hear it. Settings: volume,
  mute others, mute mine. Respects the master/sfx volume.
- **Languages (call):** Daggerfall's language skills (Orcish, Harpy, Giantish, Dragonish, Nymph, Daedric, Spriggan,
  Centaur, Impish, from `src/characters/skills.js`) become spoken languages. `/say [orcish] text` or `/orcish text`
  (and a language pick in the chat box). Each listener sees words scrambled deterministically by word hash with
  `understood = clamp(skill/100)` fraction of words kept; the line is tagged with the language name. A speaker needs
  some minimum skill (e.g. 10) to speak it. Scrambling happens on the listener's client (friends' server; documented as
  not secret against a modified client). Using a language in conversation gives the speaker's skill a small practice
  tick, rate limited.

## 2. Who you are (`rp/profile`) — migrations 0241–0243

- **RP profile (per character, account service):** sections the player fills in: Appearance, Background/Story,
  Personality, Age, Homeland, Faith, Likes/Dislikes, "Hooks" (ways others can start RP with them), and a short
  one-line Tagline. Plus OOC notes (pronouns, RP preferences, limits). Length caps per field. Editing window in the
  character/social UI; shown as a new "Story" tab in `src/ui/profileWindow.js` for other players.
- **RP status above the name (call):** IC / OOC / Looking for RP / Busy / AFK, chosen from the chat menu or
  `/status <word>`; drawn under the name (beside the title badge) in a matching colour; Looking for RP also shows in the
  Online drawer. Carried on the pose/identity frame, validated in `wire.js`.
- **Relationships (call):** each character keeps a list of other characters: kind (friend, rival, sworn, kin,
  lover, enemy, mentor, student, other) and a short note; each entry public or private. Public ones show on the Story
  tab. Shown on hover/profile; never forces anything on the other player (one-sided by design; a mutual flag shows when
  both list each other). Sits beside the existing wedding record.

## 3. Rolls (`rp/rolls`) — migration 0244 only if needed

- **/check <skill|attribute> [modifier]:** d100 vs the live value (`liveStat`, live skill). Result broadcast to the
  local channel like `/roll`, server-rolled the way `/roll` is so nobody fakes it: "Kael checks Pickpocket: 34 vs 52 —
  success". Critical on 1–5 / 96–100. Aliases for skill names, partial match.
- **/contest <player> <skill> [their skill]:** opposed rolls, both shown, the margin decides. The other player is not
  forced to answer: the roll uses their published card value if available, else asks them (accept rolls theirs).
- **Fortunes (call):** "Have your fortune read" at temples and from the tavern keeper (a row in the existing rows),
  small gold cost, once per in-game day per character. Draws three cards from a text-only deck of ~22 Tamrielic
  "arcana" (the Thief, the Lover, the Serpent, the Warrior, the Mage, the Tower, the Shadow, Masser and Secunda…) as
  Past / Present / Future with written readings, shown in a small parchment window using the existing UI kit. Optional
  `/fortune share` posts the spread to local chat. A light day-long effect at most (e.g. +1 Luck), or none.

## 4. Written world (`rp/written`) — migrations 0245–0247

- **Player-written books (call):** a "Blank journal" bought at general stores/booksellers. Write title + pages in a
  writing window; "Bind" it into a finished book item that opens in `src/ui/bookReader.js`. Text stored on the account
  service (by id); items carry the id. Copies can be made (gold), given, sold through traders, placed as decor. Author
  shown. Word filter, length caps.
- **Messages left in the world (call):** `/note <text>` or a row in the inventory with paper: leaves a note at your
  feet, shown to everyone as an existing Daggerfall paper/scroll flat; click to read (with the author's character name
  or "unsigned"). Stored server-side by place key (exterior block coords or interior/dungeon id + position). Expire
  after 14 days; cap per player; author can take it back; others can report; staff can remove.
- **Automatic rumours (call):** the account service turns notable things players do into rumour lines (raid repelled,
  festival hosted, wedding, book bound, serpent or boss slain, duel won, new home bought, Company charter won…), kept
  for a few days per region. NPCs' "Any news?"/rumour answers and innkeepers mix them in with Daggerfall's own,
  phrased as gossip ("They say a Breton named Kael bound a book of poems in Wayrest."). Players can opt out of being
  named in rumours (a per-character flag owned by this piece, in its own table, not the profile table).

## 5. Storyteller tools (`rp/storyteller`) — migrations 0248–0249

For the owner and anyone with the developer/Dungeon Master role (as `/dm` uses).

- **Speak as an NPC:** `/npc <name>: text` (and `/npc` while looking at an NPC uses that NPC) — the line comes from
  that position as an NPC speech line in local chat (and a bubble if talk is merged).
- **Scene note:** `/scene <text>` pins a description to the current room/area; anyone entering sees it once as a
  parchment toast and it shows in the chat. `/scene clear`.
- **Scene sounds and music:** `/sound <name|id>` plays a Daggerfall sound to players in range; `/music <song>` sets a
  Daggerfall track for players in range until cleared.
- **Handouts:** `/handout <player|here> <text>` gives a readable letter item (or a note popup) to one player or all
  nearby.
- **Scene beacon:** `/beacon <text>` marks an open scene on the held map for everyone, like a festival pennant, until
  cleared or 4 hours pass. (Any player may open one; storytellers can pin it longer.)
- **Grant storyteller for a night:** staff can give a player the storyteller tools for N hours.

## Left to the builders

Exact UI layout in both skins (Classic and Enhanced), frame names, rate limits, caps, colours, file names, how each
row is wired. Keep pieces independent: a piece must work with the others absent.
