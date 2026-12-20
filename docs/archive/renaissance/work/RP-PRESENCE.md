# RP-PRESENCE: character identity, appearance, peer bodies, social actions and consent

Audit area RP-PRESENCE, for the "Living Roleplay World" initiative. Scope: character identity data (names, RP profile,
titles, affiliations), inspection, paperdolls and appearance customization, what other players' bodies can show,
emotes and social animations, furniture (chairs, beds, card seats), RP status flags, and request and consent prompts
with how incoming requests are blocked. Combat, quests and world building are out of scope.

Method: code reading with grep (the host files `world.js`, `worldModes.js`, `onlineWorld.js` were not read whole),
codex reference cards in `tools/codex/cards/` and `npm run codex -- routes|schema`. The `codex` MCP server was down.
One node probe was run (section 4, D1). Nothing was run in a browser; claims about the rendered result are marked
"unverified".

Markers: **[V]** verified against a file:line or command output; **[S]** speculative opportunity or inference, not
proven by running anything.

The remote branch `codex/rp-typing-indicator` (tip `5ce244b5b0 Show Local typing dots to nearby players`) is already
an ancestor of `HEAD` (`git merge-base --is-ancestor FETCH_HEAD HEAD` answered yes), so `git diff HEAD...FETCH_HEAD`
is empty: the typing dots described in card `rp-talk` are on `main` already. [V]

---

## 0. Key conclusions

1. Much of the foundation already exists. An RP profile with 13 fields, an RP status on the pose, one-sided
   relationships, story reports, speech bubbles with voices and spoken languages, typing dots, 38 text gestures with
   on-screen effects, an emote wheel, chair sitting that peers see, paired consent flows (trade, duel, wedding,
   contest, journal pages), a server-stored block list, custom paperdolls with staff review, and a wardrobe for
   collected appearances (transmog). The initiative's Phase 1 is mostly integration and closing gaps, not new
   subsystems. [V]
2. Gestures are text only. No emote moves a body. The only body states other players can see are walking or running,
   seated (`st`), climbing, riding, aboard a ship, gathering (including a kneel), weapon swings, spell casts and bow
   draws. Sneaking is not sent, so even the existing crouch idle is never shown on a peer for an emote. [V]
3. 3D peer bodies need Morrowind archives the player supplies, plus the Enhanced look. Everyone else sees 2D paperdoll
   billboards (front or back, lowered when seated) or classic class sprites. Any new pose needs a 2D answer. [V]
4. Three verified defects let a blocked player reach you through RP features: touch effects from emotes (D1), the
   `/contest` prompt (D2), and contest result lines for onlookers (D3). D4 is a name-length mismatch between character
   creation and the online name.
5. Blocking is per account and all or nothing. No setting declines a category (duels, touch emotes, contests). The RP
   status "Busy" is shown only and holds back nothing. [V]
6. Recommended first step: route touch effects and contest prompts through the block list (D1, D2, D3). It is small,
   has no wire change, and can be checked with a node test. Next: a "requests" preference that also respects Busy,
   then a pose field for a small set of honest body states (sit on the ground, kneel) shown on both 3D and 2D peers.

---

## 1. System inventory

| System | Main files | State |
|---|---|---|
| First and last name, NPC address | `src/characters/names.js`, `src/ui/namePicker.js`, `src/ui/tavernChargen.js` | Live, local to the save |
| Online display name (account or character) | `server-account/src/accounts.js` (`wornNameOf`), `src/ui/enhancedAccount.js` (`NAME_AS_CHOICES`) | Live |
| RP profile, RP status, relationships, story reports | `src/net/rpProfileLaw.js`, `server-account/src/rpProfile.js`, `src/rp/rpProfileHost.js`, `src/ui/rpProfileEditor.js`, `src/ui/rpStoryView.js`; migrations 0241-0243 | Live (`rpProfile` switch on) |
| Titles, glyphs, auras, profile icons | `server-account/src/titles.js`, `src/ui/playerBadge.js`, `src/ui/collections/wardrobeCatalogue.js` | Live, earned or bestowed |
| Affiliations: guild tag and ribbon, Project Legacy house line | `src/net/guildLaw.js`, `src/net/heraldryLaw.js`, `src/net/houseLaw.js` | Live |
| Inspect window (Card and Story tabs) | `src/ui/profileWindow.js`, `src/net/profileCard.js` | Live |
| Overhead names | `src/ui/nameLayer.js` | Live |
| Paperdoll, race dolls, back view | `src/ui/paperDoll.js`, `src/ui/paperDollBack.js`, `src/characters/raceDolls.js` | Live |
| Custom paperdolls and situational looks | `src/characters/customSkins.js`, `skinLooks.js`, `server-account/src/skins.js`, `src/ui/skinLooksPanel.js` | Live, staff reviewed |
| Wardrobe (transmog) | `src/net/appearanceLaw.js`, `src/items/appearances.js`, `src/ui/wardrobe/` | Live, at three shop kinds |
| Hide a worn piece | `src/characters/lookHidden.js` | Live |
| Peer 3D bodies | `src/net/peerBodies.js`, `src/combat/fpArm.js`, `src/player/seatPose.js` | Live, needs Morrowind data |
| Peer 2D dolls and class sprites | `src/net/remotePlayers.js` | Live |
| Text gestures, `/me`, touch effects, emote wheel | `src/net/chatCommands.js`, `src/net/touchLaw.js`, `src/scenes/touchFx.js`, `src/ui/emoteWheel.js` | Live |
| Talk: bubbles, voices, languages, typing | `src/net/talk/`, `src/ui/talk/` (card `rp-talk`) | Live |
| Chairs and card-table seats | `src/world/chairSeat.js`, `src/scenes/worldModes.js` (SIT1, CARDS2b) | Live in building interiors |
| Beds | `src/homes/decorUse.js`, `src/mods/rrRealism.js` | Rest only, no pose |
| Tavern rounds, busking, tips | `src/trade/tavernSocial.js`, `src/trade/tavern/` | Live |
| Requests: trade, party, friend, duel, wedding, contest, page, card | `src/net/tradeSession.js`, `social.js`, `duelSession.js`, `wedSession.js`, `src/rp/rolls/rpRolls.js`, `src/net/journalPage.js` | Live |
| Block list, conduct | `src/net/chatSafetyHost.js`, `server-account/src/safety.js`, `src/net/online.js` (`BLOCKED_KINDS`) | Live |
| Roleplay tab of the Escape menu | `src/ui/rp/roleplayPane.js` | Live |
| Storyteller tools, rolls, fortunes | `src/rp/storyteller/`, `src/rp/rolls/` | Live, adjacent to scope |

No node tests cover `rpProfileLaw.js`, `touchLaw.js`, `chairSeat.js` or `rollLaw.js`: a grep for their names in
`tools/*.mjs` returned nothing. `tools/dmTools.test.mjs` and `tools/groupChatTalk.test.mjs` cover the DM tab and group
typing. [V]

---

## 2. Systems in detail

### 2.1 Names and the online display name

- **Purpose.** A character has a first and last name; NPCs address strangers by title and last name and friends by
  first name. Online, a player shows either the account name or the character name.
- **Implementation.** [V] `names.js` keeps `firstName`/`lastName` on the entity (`NAME_PART_MAX = 20`,
  `names.js:10`), `spokenName` picks the address by reaction (`LIKE_REACTION = 10`). `namePicker.js` asks once, in a
  kit window that cannot be dismissed without a first name, and says "You choose this once." (`namePicker.js:47`).
  The tavern chargen takes each part up to 20 characters (`tavernChargen.js:361`) and slices the joined name to
  `NAME_MAX_CHARACTERS = 31` (`chargen.js:52`, `tavernChargen.js:398`). The token mint reads the realm character's
  name (`accountRoutes.js:85`) and `wornNameOf` (`accounts.js:80`) falls back to the account name when the name is
  over `NAME_MAX = 24` (`wire.js:78`), fails the name filter, looks like an email, or equals another player's handle.
  The player then gets a chat notice (`world.js:5880`, `accountClient.js:795`). Display mode is `NAME_AS`
  (`account`, `character`), default account.
- **Limitations.** No rename after the picker; no alias, introduction or "known as" layer; no title prefix or epithet
  the player writes; the name filter runs only at mint, not at chargen.
- **Friction.** A name of 25 to 41 characters is accepted at chargen and in the picker, then silently replaced online
  (D4). Default display is the account name, so a new player who never finds the setting appears out of character.
- **Moderation.** Sound: tokens carry the account id `s`, chat lines carry `sub` and the relay's stamp `sg`, and
  moderation resolves by `sub`, not by name (card `account-guest-names-and-handles`). An alias layer can stay
  display-only on top of this. [V]
- **Reuse.** `nameWhyText` already explains refusals; `checkName` and `nameIsIssuable` can be called from the chargen
  and the picker. [S]
- **RP applications.** Introductions ("you do not know this person's name until they tell you") would build on the
  same `sub`-keyed identity. [S]
- **Improvements.** Cap the name parts so the joined name fits `NAME_MAX`, or warn at chargen; default `nameAs` to
  character for realm characters (an owner decision); a renaming service with a cooldown and an audit row. [S]
- **Verification.** Node test: `fullName` of two 20-character parts exceeds `NAME_MAX`; a server probe against
  `/v1/auth/token` with a 30-character realm name returns `nameWhy: 'long'`.

### 2.2 RP profile (Story), RP status, relationships

- **Purpose.** Who the character is, for other players to read.
- **Implementation.** [V] `RP_FIELDS` (`rpProfileLaw.js:10-25`): tagline 90, age 40, homeland 60, faith 60,
  appearance 1500, story 4000, personality 1000, likes 300, dislikes 300, hooks 800, and OOC pronouns 40, prefs 800,
  limits 600 (code points). Text is masked by `maskText`, never refused. Stored as one JSON `body` column in
  `rp_profiles` (codex schema: `character, player, name, body, status, status_at, updated_at, cleared_by`), so new
  fields need no migration. Writing needs a linked account (`rpProfile.js` `rpSave`). Status codes 1 IC, 2 OOC,
  3 Looking for RP, 4 Busy, 5 AFK (`rpProfileLaw.js:65`) ride the pose as `rs` and the account service; Busy and AFK
  are dropped on a new session (`rpProfileLaw.js:91`). Relationships: nine kinds, one-sided, public by default,
  `mutual` shown when both rows are public. Viewers can hide a story locally and report it; staff can clear it.
- **Limitations.** No per-field visibility: `rpRead` returns the whole body to any signed-in reader
  (`rpProfile.js:87-119`), including the OOC limits and preferences, and including an account the owner has blocked
  (no block check in `rpRead`). No occupation, titles the player writes, origin beyond homeland, portrait or personal
  heraldry fields. The status is drawn under the name and in the roster, and nothing else reads it (section 2.11).
- **Friction.** The profile lives behind `/story`, the Roleplay tab, or the Story tab of the inspect window; there is
  no prompt in chargen to write one. [V for the entry points; a grep of `tavernChargen.js` for `story`, `rpProfile`
  and `/status` found none.] The chargen does have Daggerfall's History step (`tavernChargen.js:31`: `bioMethod`,
  `biography`), whose answers could seed the Story's homeland and story fields. [S]
- **Dependencies.** Account service and a living realm character (`ownChar`); writing a profile also needs a linked
  account (`rp-need-account`), setting a status does not.
- **Reuse.** The JSON body takes new fields with a law change only; `RP_OOC_KEYS` already separates OOC fields, which
  is the natural seam for a visibility flag per group. [S]
- **RP applications.** Occupation and origin chips under the name in the inspect head; "Looking for RP" filters in the
  roster (exists for Looking only).
- **Improvements.** Visibility per field group (everyone, friends, nobody) stored in the body; hide the profile from
  blocked accounts; an occupation field. [S]
- **Verification.** Server probe (`BUNNYFALL_DATA=... node selfhost/start.mjs`, two guests linked) reading a profile
  with and without a block; a node test for `rpProfileOf` with a visibility key.

### 2.3 Titles, glyphs, auras, icons, guild and house

- **Purpose.** Earned and bestowed marks of standing.
- **Implementation.** [V] Titles, glyphs, auras and icons are derived at mint from account facts (card
  `account-titles-glyphs-and-play-clock`); only the worn title is stored. Glyph display can be hidden; permission
  checks read the full list. Guild tag and ribbon colours come from the token (`rb`, `identityToken.js:160`) and are
  drawn by `nameLayer.js` with `heraldryLaw.js`. Project Legacy houses add a house line ("of House X",
  `houseLaw.js:36`) on the inspect head.
- **Limitations.** Heraldry is the guild's (40 devices, parted fields), not a personal arms. Titles are a fixed earned
  list (`WARDROBE` in `wardrobeCatalogue.js`); no player-written epithet.
- **Reuse.** `heraldryLaw.js` (16 colours, 40 devices) and `heraldryArt.js` could draw a personal device on the
  inspect head and the overhead ribbon. A personal device would need a token claim or a profile field and moderation
  is low (no free text). [S]
- **Verification.** Node tests on `heraldryOf` with a personal claim; token size stays under `TOKEN_BODY_MAX` (864).

### 2.4 Inspect window

- **Purpose.** Look at another player.
- **Implementation.** [V] `profileWindow.js` builds a DOM card: icon, worn title, renown level, name, guild tag,
  glyphs, house line, record facts (duels, gates, raids, serpents, hours, stars, voyages), then a Card tab with
  Attributes, Vitals (`profileWindow.js:293`) and Worn gear grouped by hand, armour, clothing, jewellery, and a Story
  tab from `rpProfileHost.js`. Duel and Wed buttons sit at the foot. The card is answered automatically by the other
  client with `composeCard` (`onlineSessionWorld.js:219-224`), rate limited only; a blocked account cannot ask
  (`card` is in `BLOCKED_KINDS`, `online.js:287`).
- **Limitations.** No picture of the character: no paperdoll or 3D figure is drawn (no canvas or `composePaperDoll`
  in `profileWindow.js`). Stats and gear are always shared; there is no way to show only the Story. The window is
  hand-built (no kit import, literal colours such as `#3a2226` at `profileWindow.js:206`), contrary to `docs/UI.md`.
- **Friction.** For RP the first thing shown is a stat sheet; the Story is a second tab.
- **Reuse.** `wardrobePreview.js` already renders a try-on figure (3D rig when available, 2D doll otherwise, cached
  up to 8); `composeDollFor` and `dollBackPixels` render a peer doll from a look. The inspect window could show the
  peer's look the same way. [S]
- **RP applications.** A portrait-led inspect card: figure, name, title, occupation, tagline, then Story.
- **Improvements.** Port to the kit (`openWindow`, tokens); add the figure; a player preference "share my sheet"
  (default on) that makes the answer omit `attrs` and `vitals`. [S]
- **Verification.** `node tools/uiCheck.mjs` after the port; browser check in all four themes; node test that
  `composeCard` without sheet still passes `validCard`.

### 2.5 Overhead name layer

- [V] `nameLayer.js` draws name, title, guild tag in the ribbon colours, renown, glyphs, the RP status line
  (`rpNameTag`, `rpProfileHost.js:56-61`), speech bubbles and typing dots. It is the most visible identity surface.
- Opportunity [S]: a short "occupation" or "tagline" line under the name, opt-in, would add identity at a glance with
  no new window. Must respect the name layer's paint key rule (card `community-chat-channels-dice-and-emotes`: what the
  rows draw must be in the key).

### 2.6 Appearance: paperdoll, custom skins, wardrobe, hide, dye

- **Purpose.** How the character looks to self and others.
- **Implementation.** [V]
  - Classic layered paperdoll composited CPU side (`paperDoll.js`), race dolls for the four extra races, a
    synthesized back view for peers seen from behind (`paperDollBack.js`).
  - Custom paperdolls: upload, staff review, worn online and drawn for everyone; looks chosen per situation or by hand
    (`/skin`, Looks panel, ring) and stored per character (`/v1/skins/looks/get|set`, table `skin_looks`).
  - Wardrobe: 473 collected armour and weapon looks applied at Clothing Store, Armorer and Weaponsmith for a fee
    (`wardrobeFee`, min 25 gold); clearing is free; stats and icons unchanged; artifacts and Gilded items excluded
    (card `wardrobe-appearances-overview`). Peers receive `ap` on each look item (`remotePlayers.js:211-212`).
  - Hide a worn piece: `lookHidden` on Armor and clothing (`lookHidden.js:2-15`); peers get the table without it
    (`shownEquipTable`, used by `composeLook`, `remotePlayers.js:203`).
  - Dye: clothing colour is chosen when tailoring at the loom (`profPages.js` `_loom.dye`). A grep for a dye assignment
    outside crafting found none, so an owned garment cannot be re-dyed. [V by grep, not by play]
- **Limitations.** Wardrobe covers armour and weapons only, not clothing; no outfit slots (save and swap a whole
  look); no cosmetic slot that overrides a piece without equipping it (the wardrobe changes the equipped item itself).
- **Friction.** Transmog requires visiting a shop; the hide toggle is per item.
- **Reuse.** `appearanceOf`/`drawnPiece` and `validWireAppearance` already carry a look substitute on the wire; an
  outfit preset is a list of `(slot, appearance, hidden)` the client applies, with no new wire field. [S]
- **Moderation.** Custom skins are already staff reviewed. Wardrobe and dye have no free text.
- **Verification.** Node tests on `wearRefusal`; browser probe `tools/enhancedRemoteProbe.mjs` for peer looks
  (exists, not run here).

### 2.7 Peer bodies: what the renderer can honestly show

- **Implementation.** [V]
  - **3D rigs** (`peerBodies.js`): built only when `enhanced && morrowindDataCount() > 0`
    (`onlineSessionWorld.js:295`); Morrowind archives are stored by the player (`dataSource.js:596-604`). Up to
    `BODIES_MAX = 8` within `BODY_RANGE`. Each rig is fed a camera stub (`peerCamera`, `peerBodies.js:185-197`):
    feet, yaw, forward and running, `sneaking` (set only from gathering kneels, `peerBodies.js:195`), climb, seat
    (`peerBodies.js:456`) and saddle. Swings, casts and bow draws come from `an`, `cn`, `ar`.
  - **2D paperdoll billboards** (`remotePlayers.js`, up to `DOLLS_MAX = 64`): front or back doll; seated peers are
    lowered by `SEAT_HIP_DROP` (`seatedSink`, `remotePlayers.js:321`, used at `:792`).
  - **Classic class sprites** (`_syncMobilePeer`, `remotePlayers.js:800-814`): walk, attack, and the `hurt` frame held
    as a stand-in for kneeling while gathering (`remotePlayers.js:814`).
  - **Pose fields** (`validPose`, `wire.js:953-990`): movement, weapon drawn, swing, cast, arrow, ride, hand, beast
    form, lantern, torch, light, conceal, effects, climb, seat top `st` (1..40), ridden, aboard, gather act, tavern
    (`tq`, `bp`, tip), conjured, typing, RP status `rs`, time stamp. No sneak, emote or gesture field.

Capability matrix (what can be shown today without new art):

| State | 3D rig | 2D doll | Class sprite | Source |
|---|---|---|---|---|
| Stand, walk, run | yes | doll slides | yes | pose `mv` |
| Seated on a chair | yes, IK seat pose | lowered doll | no | `st`, `seatPose.js` |
| Crouch (sneak idle `idlesneak`) | yes when `sneaking` | no | no | `fpArm.js:156-159` |
| Kneel | crouch only (gathering) | no | `hurt` frame | `peerGather.js:52` |
| Climb, ride, aboard | yes | partly | partly | `cl`, `rd`, `ab` |
| Weapon swing, cast, bow | yes | no | attack frames | `an`, `cn`, `ar` |
| Wave, bow, salute, pray, dance, drink, read, lean, play an instrument | no | no | no | none |

- **Reuse [S].** The seat pose is a set of hand and foot targets plus a pelvis offset solved by the climb rig
  (`seatRigInput`, `seatPose.js:31-56`, through `climbRequestToRig`). The same solver could place both hands at the
  chest (pray), one hand raised (wave, held still or eased between two targets), feet tucked with the pelvis lowered
  (sit on the ground, kneel). This is procedural and needs no new animation files, but it is unproven: the hand
  targets must stay clear of the body and the result must be judged in the browser. The `idlesneak` group is real
  and already drawn for gathering kneels, so a kneel shown as the crouch idle is honest on 3D rigs today.
- **2D answer [S].** For dolls, only a vertical offset (as for seats) and front/back are available; for class sprites,
  the `hurt` frame. A "sitting on the ground" doll can be lowered further; a gesture cannot be shown on a doll except
  as the existing floating emoji effect.
- **Verification.** Browser screenshots with two pages (the `tools/*Probe.mjs` runner) for each new state on 3D and
  2D; a node test that `validPose` keeps the new field and drops it at 0.

### 2.8 Gestures, touch effects, emote wheel, talk

- **Implementation.** [V] `EMOTES` has 38 verbs, each a solo and an aimed sentence (`chatCommands.js:23-62`), sent as
  a Local `/me` line. `touchLaw.js` names 16 touch verbs (`:4`) and emoji per verb; `touchFx.js` parses any `/me` line
  that matches an emote (`fxOfLine`) and draws emoji, a glow over the speaker, a plate with the sentence, and an
  edge glow when aimed at you, plus a sound (`touchFx.js:80-90`; wiring `onlineSessionWorld.js:337`). The emote
  wheel offers 8 verbs aimed at a chosen player (`touchLaw.js:16`, `onlineWorld.js:704-713`). The Roleplay tab lists
  every gesture with an optional target (`roleplayPane.js:199`). Talk adds bubbles, voices, languages and typing dots
  (card `rp-talk`).
- **Limitations.** No body movement for any gesture (2.7). `/sit` says "sits down." while the body stands. Aimed touch
  gestures (kiss, cuddle, tickle, nuzzle) need no consent from the target; the only recourse is a block.
- **Friction.** The emote wheel and touch plate are hand-built with literal colours (`emoteWheel.js`), outside the
  kit.
- **RP applications.** Gestures that start a body state (sit, kneel, pray) and gestures that ask first (paired, 2.11).
- **Verification.** Node tests on `fxOfLine` and `emoteText` round trips (none exist).

### 2.9 Furniture: chairs, card seats, beds

- **Implementation.** [V] In building interiors, six classic models are chairs, benches or thrones
  (`CHAIR_MODELS`, `chairSeat.js:5-7`, collected at `interiorContext.js:264-267`). `sitOnChair` (`worldModes.js:688`)
  probes the seat, refuses a chair on another floor or one a peer sits in, and sets the pose; peers see it through
  `modes.seatPose` (`worldModes.js:14404`, `:14883`) and `arm.st` (`onlineWorld.js:1737`, `:1785`). Standing up
  happens on a press, step, jump, stick, autorun, swing, Escape, hurt, death, room change, or when the decorator opens
  (`worldModes.js:1119`, `:11234`; comment at `:677-686`). Card tables use the same seat. Dungeon chairs are geometry
  only (card `chair-seating-pose-and-surface-probe`).
- **Limitations.** A chair placed with the decorator is not sittable: `useDecorPiece` handles hearths and beds only
  (`decorUse.js:24-31`), and the chair list is filled from the room's own props only. Beds (room and decor) open the
  rest flow; there is no lying pose and no pose field for one. No chairs outdoors (exterior benches) or in dungeons.
- **Friction.** In a player's own home the furniture they chose cannot be sat on, while the house's original chairs
  can (until taken out by the decorator).
- **Dependencies.** The seat state is pose-derived, so disconnects need no cleanup (a peer that stops sending poses
  times out). This is a useful pattern for every new social state. [V by design of `st`; disconnect timing per card
  `online-coop-peer-presence-and-crowd-fans`.]
- **Reuse.** `chairSeatOf` takes an AABB, a matrix and a probe; a decor piece has all three, so decor chairs could
  join `interiorCtx.chairs` with a `decor:` key. [S]
- **Verification.** Browser check in an owned home: place a Wooden chair (`m41100`), press it, see the seat; second
  page sees the peer seated.

### 2.10 Tavern social

- [V] `tavernSocial.js` puts rounds bought (`tq`), busking (`bp`) and tips on the pose; nearby players hear rounds and
  can tip a busker. `bp` is read only for tips and crowd counts (`tavernSocial.js:45-99`); peer bodies and dolls do
  not show an instrument or a playing pose (no `bp` read in `peerBodies.js` or `remotePlayers.js`).
- Opportunity [S]: busking is the clearest "play an instrument" social state already on the wire; showing it needs
  art (a held lute) or at least an overhead note mark, which the name layer could draw honestly.

### 2.11 Requests, consent and blocking

- **Implementation.** [V]
  - Paired flows with accept and decline: trade (`tradeSession.js`, at most 4 incoming), party invites and friend
    requests (`social.js`), duels (`duelSession.js`, ask lapses after 30 s), weddings in a temple
    (`wedSession.js`, at most 4 incoming, 60 s), contests (`rpRolls.js`, 60 s, card prompt), journal pages
    (`journalPage.js`), the inspect card.
  - Block list: server stored, 200 entries, silent to the target. The client drops chat lines (`chat.js:149`), friend
    requests, party invites and notes (`social.js:144`, `:162`), and the directed frames `trade`, `card`, `page`,
    `duel`, `wed` (`BLOCKED_KINDS`, `online.js:287`, applied at `:3542`). Typing dots and talk bubbles check it
    (`groupTyping.js:23`, `talkHost.js:121`).
- **Gaps.** Touch effects and contests are not checked (D1-D3). No category preference ("decline all duels",
  "no touch gestures", "no contests"); a grep for such options found none. The RP status Busy is read only by the
  name layer and roster (`rpPoseField` and `rpNameTag` are the only readers outside `rpProfileHost.js`), so Busy and
  AFK hold back no request.
- **Moderation.** Requests are client-held; the relay keeps no block list, which is fine for prompts but means every
  new request kind must be added to `BLOCKED_KINDS` or an equivalent check. A single "may this account ask me X"
  function would remove that trap. [S]
- **Verification.** Node tests per request kind with a `hears` that refuses one account.

### 2.12 Adjacent: storyteller tools, rolls, Roleplay tab

- [V] Storyteller NPC lines, narration, scene notes, sounds, music, handouts and beacons (card `rp-storyteller-tools`);
  `/check`, `/contest`, fortunes (card `rp-rolls-checks-contests-fortunes`); the Roleplay tab sends only chat commands
  (card `rp-roleplay-tab`). These are healthy anchors: the tab is the natural home for a "social actions" section.

---

## 3. What is missing against the initiative

| Initiative item | Today | Gap |
|---|---|---|
| Display name | account or character name | default is account; no rename |
| Aliases, introductions | none | new, display-only over `sub` |
| Titles | earned list | no player epithet |
| Occupation, origin | homeland field only | add fields |
| Physical description, biography | appearance 1500, story 4000 | none |
| Visibility controls | relationships only | per field group |
| Portrait | profile icon (collectible) | no figure in inspect |
| Heraldry | guild only | personal device |
| RP availability | 5 statuses, shown only | make Busy hold requests |
| Inspection | stat card first, Story tab | figure, story-led, kit |
| Clothing, paperdolls | yes | outfit presets, re-dye |
| Cosmetic overrides | wardrobe for armour and weapons | clothing; cosmetic slot |
| Social actions (sit, kneel, wave...) | 38 text gestures | no body state except chairs |
| Shared interaction states | chair seat has full cancel set | generalize to a state module |
| Furniture | room chairs, card seats | decor chairs, outdoor benches, beds |
| Multiplayer visibility | pose fields | a gesture/state field |
| Paired interactions | trade, duel, wed, contest, page | for touch gestures |
| Block incoming requests | per account | per category, Busy |

---

## 4. Verified defects

### D1. A blocked player's emotes still draw effects over them and play a sound, naming you

- **Where.** `onlineSessionWorld.js:337`: `shared.chatLog.push(...)` is filtered by the block list, but the next call,
  `shared.touchFx?.line(...)`, runs whatever `push` returned. `touchFx.line` (`touchFx.js:80-90`) bursts emoji over the
  speaker, shows a plate with the sentence (speaker name plus the action, such as "Ann kisses Bea on the cheek."), and
  plays the verb's sound (with the "involves me" flag when aimed at you). No block check happens before `onChat`
  (`onlineFrames/chat.js:23-53`).
- **Evidence (node probe).** With `ChatLog.hears = (sub) => sub !== 'acctA'`, pushing A's `/kiss Bea` line returns
  `null`, while `fxOfLine` on the same text returns `{ verb: 'kiss', target: 'Bea' }`, which is what `touchFx.line`
  acts on.
- **Reproduce (browser, unverified).** Two accounts A and B in the same place. B types `/block A`. A types
  `/kiss B` in Local. B sees no chat line, but sees the plate and hearts over A and hears the effect sound.
- **Fix.** Call `touchFx.line` only when `push` returned a line, or when `line.mine`. One line.

### D2. A blocked player's `/contest` still opens the accept or decline card

- **Where.** `rpRolls.js:216-231`: for an ask addressed to me, the block is never consulted. `said()` carries `sub` and
  is dropped by the chat log, but `asks.set`, the system note on how to answer, and `showContestPrompt` (`:224`), which
  shows the challenger's name, all run. The relay (`server/src/message/frames/rpr.js:24-31`) has no block list, by
  design.
- **Reproduce (browser, unverified).** B blocks A. A types `/contest B strength` within range. B gets the contest card
  "A challenges you: ...".
- **Fix.** For `toMe`, return early when `shared.chatLog?.hears` refuses `f.sub`. Optionally answer `ans ok:false`
  silently, which keeps the block silent to the challenger only if the decline is not distinguishable from a timeout;
  simplest is to drop it and let the ask lapse.

### D3. Contest result lines ignore an onlooker's block

- **Where.** The relay's `res` frame carries no `sub` (`rpr.js:42-45`), so `said(f, contestLineText(f))`
  (`rpRolls.js:232`) is never filtered. An onlooker who blocked either contestant still sees the result line with the
  name. Low severity: the `check` and `ask` frames do carry `sub` (`rpr.js:19`).
- **Fix.** Relay: add the challenger's and the answerer's `sub` to `res` (a relay change: `RELAY_VERSION` bump rules
  apply); client: filter on both.

### D4. Character names can be longer than the online name allows, with no warning until after the mint

- **Where.** Tavern chargen accepts 20 + 20 characters (`tavernChargen.js:361`), joins and slices to 31
  (`tavernChargen.js:398`, `chargen.js:52`); the name picker accepts 20 + 20 (`names.js:10`, `namePicker.js`). Online
  names cap at 24 (`wire.js:78`), enforced by `wornNameRefusal` (`accounts.js:68-76`), which falls back to the account
  name. The player learns this from a chat notice after connecting (`world.js:5880`). The picker also says the choice
  is final.
- **Reproduce.** New realm character, first name "Alexandrine", last name "Montgomery-Vale" (27 with the space), set
  "Show as: Character name", go online: others see the account name; the chat says "it is longer than 24 characters".
  (Derived from code; not run.)
- **Fix.** Show a live counter and refuse a joined name over `NAME_MAX` in both inputs, or cap the parts so the sum
  fits. The card notes `NAME_MAX` cannot be raised without invalidating issued names.

### Friction (by design, not defects)

- The inspect card always shares attributes, vitals and gear (`onlineSessionWorld.js:219-224`).
- Busy and AFK do not hold back requests (2.11).
- Decor chairs cannot be sat on (2.9).
- Blocked accounts can still read your story (`rpRead` has no block check).

---

## 5. Phase 1 ranking: foundational social experience

Scores: value to players (H/M/L), complexity (S/M/L), moderation need (none, low, needs review), maintenance cost
(L/M/H). Order is by value over cost.

| # | Improvement | Value | Complexity | Dependencies | Moderation | Maintenance |
|---|---|---|---|---|---|---|
| 1 | Block list covers touch effects and contests (D1-D3) | H (safety) | S | none (D3 needs a relay deploy) | none | L |
| 2 | One "may this account ask me" gate plus per-category preferences (duels, contests, touch gestures, trades) and Busy holding them | H | S-M | `BLOCKED_KINDS`, `social.js`, `rpRolls.js`, `uiPrefs.js` | low | L |
| 3 | Name length fixed at chargen and picker (D4); default to character name for realm characters | M-H | S | owner decision on default | none | L |
| 4 | Social state module: sit on the ground, kneel, sleep/lie (later), with the chair's cancel set (move, jump, swing, cast, hurt, death, room change), one pose field, 3D via seat solver or `idlesneak`, 2D via offset | H | M | `wire.js` validator, `peerBodies.js`, `remotePlayers.js`, `worldModes.js` seat code; Morrowind data for 3D | none | M |
| 5 | Decor chairs sittable in homes and halls | M-H | S-M | `interiorCtx.chairs`, decor pieces | none | L |
| 6 | Inspect card led by a figure and the Story, built from the kit; "share my sheet" preference | M-H | M | `wardrobePreview.js` figure, kit | none | M |
| 7 | Profile visibility per field group; hide story from blocked accounts; occupation field | M | S-M | `rpProfileLaw.js`, `rpProfile.js`, no migration | low (masked text exists) | L |
| 8 | Paired touch gestures: aimed touch verbs become a request the target accepts (or a preference "touch gestures need my yes") | M | M | item 2, `touchLaw.js`, a directed frame kind | low | M |
| 9 | Procedural gestures on 3D rigs (wave, pray, bow) through the seat solver | M | L | item 4; browser review of each pose; 3D only | none | M-H |
| 10 | Wardrobe for clothing, outfit presets, re-dye | M | M | `appearanceLaw.js` catalogue | none | M |
| 11 | Aliases and introductions | M (for dedicated RP) | L | identity in every name surface | needs review | H |
| 12 | Personal heraldry | L-M | M | token claim or profile field | low | M |

Rationale: items 1-3 are safety and trust, cheap and testable in node. Item 4 is the first visible "body language"
and the base every gesture needs; it must ship with a 2D answer because most players have no Morrowind data. Items 9
and 11 have the highest maintenance or moderation cost and should wait for item 4 and item 2.

---

## 6. Smallest independently verifiable first step

Make the block list cover touch effects and contest asks (D1 and D2), client only:

1. `onlineSessionWorld.js:337`: call `shared.touchFx?.line(...)` only when the chat log accepted the line (or the line
   is mine).
2. `rpRolls.js` `onRpr`, `k === 'ask'` with `toMe`: return when `shared.chatLog?.hears && f.sub &&
   !shared.chatLog.hears(f.sub)`.
3. A node test in `tools/` that builds a `ChatLog` with a refusing `hears` and checks that neither the touch effect
   nor the contest prompt hook is called for the blocked `sub` (the hooks can be injected stubs).
4. Browser check with two accounts (block, then `/kiss` and `/contest`).

No wire change, no relay deploy, no migration. D3 follows as a separate relay change.

---

## 7. Verification requirements for this area

- **Node tests** for every law touched: `rpProfileLaw.js` (fields, visibility), `touchLaw.js`, `chairSeat.js`, any new
  pose field through `validPose` (kept when set, absent at 0 so old poses keep their bytes).
- **Server probes** (`BUNNYFALL_DATA=/tmp/bf node selfhost/start.mjs`, guests via `/v1/auth/guest`) for profile
  visibility and token names.
- **Two-page browser probes** for anything a peer sees: 3D rig (with Morrowind data) and 2D doll, in an interior and
  outside, and after one page disconnects.
- **Checks before a push**: `npm run check` (lint, `worldBudgetCheck.mjs`, `routesCheck.mjs`, `uiCheck.mjs`,
  `codex:check`, types, build); a relay change bumps `RELAY_VERSION` and needs a deploy note.
- **Codex**: update cards `rp-profile-who-you-are`, `chat-safety-block-list-and-conduct`,
  `chair-seating-pose-and-surface-probe`, `community-chat-channels-dice-and-emotes` when their invariants change; add a
  card for any new social state module.
