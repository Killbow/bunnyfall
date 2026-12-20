# SF-SOCIAL: Storyforge audit of social, identity, documents and economy

Audit of `claude/peaceful-fermi-tbhh80` @ 352e24778b (2026-12-14). Read-only: no code was changed. Scope: character
identity and profiles, written documents and books, letters and post, noticeboards and guild boards, contracts and
escrow, establishments and organizations, roleplay scenes, emotes, dice and checks, chronicles, event listings, cosmetic
rewards, and where gold, Argents and items move. Narrative runtime, instancing and authoring permissions are covered by
the other `SF-*` audits and are only touched where rewards depend on them.

Method: codex cards (`tools/codex/cards/`, read through `npm run codex -- cards|card|schema|routes`; the codex MCP server
was down) first, then the laws and services they name, read directly. Host files were grepped, not read whole.
"Not traced" marks a claim whose execution path was not followed to the end.

Terms used below:

- **Save**: the realm character record in R2, written by the client's checkpoint or by a service act
  (`prepareRealmRecord`, `server-account/src/realm.js:446`).
- **Argents**: the player-facing name of Marks (`src/ui/enhancedAccount.js:458`, "Imperial Argents"), a balance kept only
  on the account service (`marks`, `marks_ledger`), convertible one way to gold (`src/net/marksLaw.js:21,100`).
- **Service act**: an account-service route that rewrites the stored save one sequence on, in one D1 batch guarded by
  `mustChange` (`server-account/src/realm.js:429`).

A fact that frames every economy finding: on this server the checkpoint is not judged.
`selfhost/accounts.toml:14-15` sets `JUDGE_OFF = "on"` ("no anti-cheat on a friends' server - saves are stored, never
judged"), and `server-account/src/bunnyfall.js:3-8` stores a realm checkpoint as sent, without the item, ledger, wealth
budget or census checks. The wealth budget is also off by default (`server-account/src/budget.js:6`, `enforce: false`).
Anything the client adds to its own save is therefore accepted. Server-side integrity still matters for three things
Storyforge needs: moving value between two different players, holding value over time (escrow), and preventing honest
clients from double-paying through retries, reconnects, multiple characters or bugs.

---

## 1. Which systems exist, how complete they are, and which can anchor Storyforge

### 1.1 Character names

- **System**: first and last name, stranger titles, NPC address.
- **Files**: `src/characters/names.js` (45 lines), `src/ui/namePicker.js`.
- **Evidence**: `NAME_PART_MAX = 20`, `cleanNamePart` strips markup characters (`names.js:10-12`); `needsNames` asks a
  character without a first name once (`names.js:22`); `STRANGER_TITLES` (`names.js:5-8`).
- **Impact**: complete for its purpose. Gives Storyforge a reliable in-character name for letters, notices and
  chronicle lines ("Lady Vell" to strangers, first name to friends).
- **Recommendation**: use the stored realm character `name` (`realm_characters.name`) as the canonical display name in
  any Storyforge server record, not a client-sent string.
- **Risks**: names are not unique; `server-account/src/storyteller.js` `accountNamed` resolves a character name to the
  most recently updated match (`ORDER BY updated_at DESC LIMIT 1`). Storyforge must key participants by realm character
  id, never by name.

### 1.2 RP profile, status and relationships

- **System**: per-character story profile, RP status on the pose, one-sided relationships, reports.
- **Files**: `src/net/rpProfileLaw.js`, `server-account/src/rpProfile.js`, `src/rp/rpProfileHost.js`,
  `src/ui/rpProfileEditor.js`, migrations 0241-0243; card `rp-profile-who-you-are`.
- **Evidence**: 13 fields including `hooks` (800 code points, "Ways another character could start a scene with yours",
  `rpProfileLaw.js:10-25`, `src/ui/rpProfileEditor.js:15`); keyed by realm character id and written only for the caller's
  own living character (`rpProfile.js:22-27,56-70`); text masked by `maskText` (`rpProfileLaw.js:39-48`); status
  1-5 rides the pose (`rs`); `rpProfile` switch on (`src/mods/contentOff.js:52`).
- **Impact**: complete. This is the narrative identity Storyforge wants. The `hooks` field is a ready invitation
  anchor: a director can browse characters whose hooks fit an adventure.
- **Recommendation**: show an "adventures taken part in" section on the Story tab, read from Storyforge's own table
  (section 1.10), rather than adding fields to the profile body JSON.
- **Risks**: the profile body is one JSON blob capped by `RP_BODY_BYTES` (48 KB, `rpProfileLaw.js:31`); adding
  generated history to it would compete with player text and be overwritten on every save.

### 1.3 Player books, notes left in the world, rumours

- **System**: "Written World": journals bound into books, parchment notes at a place, rumours harvested from events.
- **Files**: `src/net/writtenLaw.js`, `server-account/src/written.js`, `src/written/*`, migrations 0245, 0259; card
  `written-world-overview`.
- **Evidence**: `bindBook` inserts `written_books` and creates a `book` rumour (`written.js:56-81`); a journal item's
  `message` is `WRITTEN_MSG_BASE + id` (card invariant); notes can be signed with an NPC name only by storytellers
  (card invariant `note-as-teller`); rumours are harvested from homes, festivals, raid cleanses, serpent kills, duels,
  unions and charters, unique by `src` (`written.js:218-252`); `writtenWorld` on (`contentOff.js:59`).
- **Impact**: strongest existing clue carrier. Books hold clues, notes place clues at a location, NPC-signed notes are
  already a storyteller tool, and the rumour harvest is a ready "word spreads" channel for adventure outcomes.
- **Recommendation**: add a `storyforge` rumour source to `SOURCES` (`written.js:218`) once outcomes are stored; treat
  books and notes as clue anchors by id.
- **Risks**: see 2.7 (books are readable by anyone who knows an id) and 3.4 (a global id ceiling of 45,535 books).

### 1.4 Letters, server post and storyteller handouts

- **System**: three separate channels.
  1. Player letters (account to account, words only): `server-account/src/letters.js`, `src/net/letterLaw.js`,
     migration 0007; card `community-letters-pages-and-profile-cards`.
  2. Server post (system to account, words plus at most one item): `server-account/src/post.js`, `src/net/postLaw.js`,
     `server-account/src/routes/mailRoutes.js:83-99`, migration 0093.
  3. Storyteller handouts (live relay frame, kept in the recipient's journal): `src/rp/storyteller/storytellerHost.js:176-181`,
     `server/src/social/storyteller.js`; card `rp-storyteller-tools`.
- **Evidence**:
  - Letters: sender must be a linked account, rate-limited, refused when muted; `from_name` is `displayName(sender)`
    (the account), the body is text only (`letters.js:21-44`).
  - Post: `server_post` has `sender` (free text), `subject` (80), `body` (1200), `item` (JSON or NULL), and a unique
    index on `(to_id, batch)` so a resend writes nothing (`0093_server_post.sql:26-41`). `claimPost` writes the item into
    the claimant's save through `prepareRealmRecord` and stamps `claimed_at` in the same batch under `mustChange`
    (`post.js:48-79`). Writers today: Elite Breach stake returns (`server-account/src/eg.js:221`), honours
    (`egHonours.js:216`), lost spoils (`lostSpoils.js:53`); the migration header says no player can write here
    (`0093_server_post.sql:10-14`).
  - Handouts: delivered only to players in the room and in range at that moment; kept client-side in the notebook
    (`storytellerHost.js:177`).
- **Impact**: server post is the best existing delivery path for both "a letter introduces a mystery" and "a reward
  arrives": in-character sender, offline delivery, one item, idempotent send, exactly-once claim, and it survives
  disconnects (an unclaimed item waits; a lost claim answer is resolved by `recordMovedOf` and the seq guard). Player
  letters cannot carry an in-character signature or an item. Handouts cannot reach an offline player.
- **Recommendation**: build Storyforge letters and reward delivery on `server_post` with a `sf-` batch prefix
  (`POST_BATCH_RE`, `postLaw.js:3`), sender set to the in-world patron or NPC name, and the item minted by the service.
- **Risks**: post is per account (`to_id`), not per character: any character of the account can claim
  (`claimed_by` records which). One item per piece. `POST_BOX_MAX = 50` (`postLaw.js:5`) is shared with every other
  writer, and `postBoxOf` lists only 50, so a full box can hide pieces.

### 1.5 Noticeboards, writs, commissions and the Adventurers Guild

- **System**: town notice boards with player notes, staff notices, Court and guild writs, private commissions and
  crafting writs; separate bounty boards; the Adventurers Guild as an NPC faction.
- **Files**: `src/net/boardLaw.js`, `server-account/src/board.js`, `src/net/writLaw.js`, `server-account/src/writs.js`,
  `src/ui/noticeWindow.js`, `src/ui/workTab.js`; cards `professions-board-and-writs`, `bounty-boards-overview`;
  `src/net/bunnyGuildLaw.js:6`.
- **Evidence**:
  - Player notes are keyed by town (`map_id`), 3 live per account, 1/3/7 days, with one action button from a fixed list
    `party`, `guild`, `duel`, `commission` (`boardLaw.js:8-24`, `board.js:102-140`); three credible reports hide a note.
  - Staff notices (`board_notices`) are read with no town filter (`board.js:60-61`), so they are global.
  - Bounty postings are deterministic per town and game day (card `bounty-board-postings-tiers-and-purses`); they are a
    system feed, not player-authored.
  - The Adventurers Guild is an NPC guild (faction 2001, ten ranks, `src/guilds/bunnyGuilds.js:11`); its letter is the
    in-fiction origin of Company callings (`src/net/callingLaw.js:3`). There is no player-posted "adventure" listing at
    the Guild today.
- **Impact**: the board is the natural advertising anchor, already town-scoped, moderated and rate-limited, and the
  `button` field is an existing call-to-action slot.
- **Recommendation**: add an `adventure` note button (and later an Adventurers Guild row) that opens a Storyforge
  listing by id, rather than a new board. Keep the body text in `board_notes`; keep the adventure's state in its own
  table.
- **Risks**: `NOTE_BUTTONS` is read by the client and the service (`boardLaw.js:20`, `noteWords`); an older client
  shows an unknown button as nothing or refuses it. Three live notes per account may be too few for an active director.

### 1.6 Contracts and escrow (commissions, guild writs)

- **System**: player-funded contracts with escrow, settled on the service in Argents.
- **Files**: `server-account/src/writs.js:98-140,447-630`, `src/net/marksLaw.js`, migrations 0025, 0032, 0153.
- **Evidence**:
  - `postCommission` moves the pay from the poster into an `escrow` ledger end inside the same batch that creates the
    row, guarded by balance, open-count caps and `NOT EXISTS ... rid || ':cesc'` (`writs.js:470-482`); a retry with the
    same `rid` answers `repeat: true` (`writs.js:453-454,484-485`).
  - `fulfilCommission` pays the named crafter from escrow, minus tax, keyed `fill_rid || ':cpay'`, guarded by
    `mustChange` (card `professions-board-and-writs`; `writs.js` fulfil body lines 536-556).
  - Withdrawn, declined and expired commissions are refunded once (`commissionReturn`, rid
    `commission-return:<id>`, `returned` flag, `writs.js:98-108`), settled lazily on the next read by either party
    (`settleCommissions`, `writs.js:126-140`).
  - The ledger enforces `UNIQUE (actor, rid)` (`0025_marks.sql:66`, `0032_market.sql:28`), balances cannot go negative
    (`0025_marks.sql:45,50`, `CHECK (balance >= 0 ...)` on `marks` and `guild_marks`), and triggers move balances in the same statement as the line
    (`0025_marks.sql:75-93`).
- **Impact**: this is a complete, proven escrow state machine with idempotency keys, refunds on cancellation and
  expiry, and a named counterparty. It is the closest existing match to "player-funded adventure reward".
- **Recommendation**: model Storyforge player-funded rewards on the commission: `open` -> `paid` /
  `cancelled` / `expired`, escrow line at post, pay line per claimant, return line on close, each with its own rid
  suffix.
- **Risks**: Argents only. A commission has one payee; an adventure may have several. Refunds are refused while the
  poster sits at `MARKS_MAX` (`writs.js:103`) and retried on a later read, so escrow can wait indefinitely for a poster
  at the cap.

### 1.7 Establishments and organizations

- **System**: homes (votes, guestbooks, decor, shared chests), player Companies (treasury, vault, notes, territories,
  charters, farms, garrisons), Company callings with a Chronicle, the Merchant's Counter and market stalls, tavern rows.
- **Files**: `server-account/src/homes.js`, `guestbook.js`, `decor.js`, `decorAccess.js`, `guilds.js`, `guildVault.js`,
  `callings.js`, `counterShift.js`, `counterStall.js`, `src/guilds/bunnyServices.js:133`, `docs/TAVERN-SERVICE.md`; cards
  `homes-camps-guilds-and-territories`, `guild-item-vault-and-withdraw-grants`, `company-callings`.
- **Evidence**:
  - Company treasury: gold leaves the depositor's save and enters `guilds.treasury` in one guarded batch, and a trigger
    writes every movement to `guild_ledger` (`guilds.js:459-480`, `0013_guilds.sql:29-35`).
  - Company vault: an item leaves the depositor's save into `guild_vault` in one batch and returns through
    `giveTradeGoods`; "an item never exists in both places or neither" (card invariant; `guildVault.js:42-82`).
  - Tavern rows: `bunnyTavernRows` is the hook that adds rows to every innkeeper (`bunnyServices.js:133-153`); the player
    festival uses it.
  - Calling pieces: a unique decor piece allowed only in its own Company's hall, free, one each
    (`callings.js:97-105`).
- **Impact**: Companies already hold pooled gold and items with ledgers, so "an organization funds a campaign" can draw
  on existing treasury and vault mechanics. Homes, halls and taverns give physical venues; the tavern row hook gives an
  innkeeper entry point. Calling pieces are a precedent for earned, placement-restricted cosmetic props.
- **Recommendation**: let a Company fund an adventure from its treasury (gold) or vault (items) through the same
  `prepareRealmRecord`-free service moves, since both pools already live on the service.
- **Risks**: treasury withdrawals are rank-gated (`guilds.js` `guildMay(rank, 'withdraw')`); a funding act must use the
  same gate and write a ledger line naming the adventure, or the treasury ledger loses its meaning.

### 1.8 Scenes, emotes, talk and the typing indicator

- **System**: 38 emotes, `/me`, `/rp`, OOC, Local speech ranges, spoken languages, voices, speech bubbles, typing dots
  for Local, Party and Company; scene notes, NPC lines, narration, music, sounds and scene beacons for storytellers.
- **Files**: `src/net/chatCommands.js:23` (`EMOTES`), `src/net/talk/*` (including `groupTyping.js`),
  `server/src/social/storyteller.js`, `server-account/src/storyteller.js`, `src/rp/storyteller/*`; cards `rp-talk`,
  `rp-storyteller-tools`, `rp-dm-tab`, `community-chat-channels-dice-and-emotes`.
- **Evidence**: the typing branch is merged: `git merge-base --is-ancestor origin/codex/rp-typing-indicator HEAD`
  answers MERGED, and its head commit 5ce244b5b0 "Show Local typing dots to nearby players" is in history; group typing
  arrived in 8edf9a1e98 "Add voices and typing to Party and Company chat". Storyteller rights come from the `dev`/`dm`
  glyph or a staff-lent grant (`players.storyteller_until`, `server-account/src/storyteller.js:17-24,37-51`). Scene notes
  and music live in relay room storage for 6 h (card invariant). All RP switches are on (`contentOff.js:49-62`).
- **Impact**: complete live-session toolset. A director-led Storyforge session can already narrate, voice NPCs, hand
  out letters, play music and mark the scene on the map.
- **Recommendation**: reuse the storyteller right (`storyRight`) as the "director" permission for live sessions; do not
  add a second permission model.
- **Risks**: none of the live tools leave a server record of who attended or what happened (scene notes expire after
  6 h, handouts are client-kept). See 4.3.

### 1.9 Dice and skill checks

- **System**: `/roll`, `/check <stat>`, `/contest`, fortunes.
- **Files**: `src/net/dice.js`, `server/src/message/frames/roll.js`, `src/rp/rolls/*`, `server/src/message/frames/rpr.js`;
  card `rp-rolls-checks-contests-fortunes`.
- **Evidence**: the relay rolls every die with crypto-backed `rand32` (`rpr.js:21,43-44`); the value rolled against is
  the one the client reports (`m.v`, `rpr.js:21`; card invariant "the value rolled against is the value the client
  reports"); results are said to the room and not stored anywhere (`rpr.js` has no storage write; 46 lines).
- **Impact**: good for improvised roleplay resolution. Not usable to gate a reward: the stat is client-asserted, there
  is no difficulty set by the director, and no record survives the chat line.
- **Recommendation**: for Storyforge, add an optional "director check": the director names the stat and difficulty, the
  relay rolls, and the result is appended to the adventure's log (4.3). Keep the stat value client-reported but bounded,
  and never let a check alone release escrow.
- **Risks**: `RP_VALUE_MAX = 250` and modifier -100..+100 (card invariant) allow a modified client to always pass.

### 1.10 Chronicles and history

- **System**: Company Chronicle (chapter reached, facts recorded, first finisher logged), rumours, world moments,
  guestbooks.
- **Files**: `src/net/callingLaw.js:61-95`, `server-account/src/callings.js:20-73`, migration 0263;
  `server-account/src/moments.js` (migration 0258, card `quest-files-moments`); `written.js:218-252`.
- **Evidence**: `callingChapter` advances `company_chronicle` from n-1 to n in one conditional UPDATE, filters facts
  against a per-chapter allow-list (`chapterFacts`), and logs the first finisher (`callings.js:52-73`). Chapters are
  hardcoded in `CHRONICLES` (one chapter today, `callingLaw.js:70-74`). World moments: first set wins, keys
  `MOMENT_KEY`, values 64 characters (card invariants).
- **Impact**: the Chronicle is the right shape for "chronicles preserve outcomes": a guarded advance, an allow-listed
  fact record, and a log. Moments are the right shape for a world-visible outcome flag.
- **Recommendation**: a Storyforge chronicle should copy this pattern (append-only log of approved outcome facts per
  adventure, readable by the hosting organization and participants), not extend `CHRONICLES`, which is source code.
- **Risks**: `callingChapter` trusts the client's statement that it finished the chapter (no witness in
  `callings.js:52-73`). Acceptable for a log with no reward; not acceptable if a chronicle entry triggers payment.

### 1.11 Event listings and festivals

- **System**: player festivals at an innkeeper, scene beacons, staff events, the HUD event board of world timers.
- **Files**: `src/net/playerFestivalLaw.js`, `server-account/src/playerFestival.js`,
  `src/systems/festival/playerFestivals.js`; migration 0249 and `server-account/src/storyteller.js:80-90`;
  `server-account/src/staffEvents.js`; `src/worldEvents/eventTimers.js`, `src/worldEvents/eventBoard.js`.
- **Evidence**: festivals start now and last 2 h (`hostFestival` inserts `starts_at = nowS`,
  `playerFestival.js:15-29`; `FEST_HOURS = 2`); beacons start now and last 4 h, 24 h for storytellers
  (`storyteller.js:88`, `storytellerLaw.js:153-154`); staff events are admin-only, at most 4 live (card
  `staff-events-overview`). `grep -il calendar tools/codex/cards/*.md` finds no player or director event calendar.
- **Impact**: there is no way to announce a session for a future time. Festivals and beacons are "happening now"
  markers. The event board already renders timed world rows and is the natural place to show scheduled sessions.
- **Recommendation**: add `starts_at` in the future to a Storyforge session row and feed it to the event board and the
  held map the way beacons ride the festival list (card `rp-storyteller-tools`).
- **Risks**: festival cost is charged on the client (2.3); a scheduled listing must not repeat that pattern.

### 1.12 Cosmetic rewards and props

- **System**: titles, glyphs, auras and icons; decor pieces; Bards' services (item rename, flourish, home rename);
  custom paperdolls.
- **Files**: `server-account/src/titles.js`, `src/net/decorLaw.js`, `src/net/bardServiceLaw.js`,
  `server-account/src/bardServices.js`, `src/items/itemFields.js` (`bardName`, `bardBuff`).
- **Evidence**: titles are hardcoded per feature: handle lists (`titles.js:65-80`), bitflag columns such as
  `players.ql_titles` (`0133_questlines.sql:37`); there is no data-driven "grant this cosmetic" table. `mintGift`
  accepts template, group, material, recipe, count, gold (letters of credit only) and enchantments, but no custom name or
  book id (`server-account/src/staffGive.js:46-86`).
- **Impact**: social rewards (a named keepsake, a bound copy of the adventure's book, a title line) have no generic
  server path today.
- **Recommendation**: see 4.4.
- **Risks**: every new cosmetic column on `players` is a migration and a token change; a table is cheaper.

### 1.13 Summary table

| System | State | Storyforge role |
|---|---|---|
| Names, RP profile, relationships | complete | identity, invitation (`hooks`) |
| Player books, notes, rumours | complete | clues, word of outcomes |
| Server post | complete, operator-only writers | letters, reward delivery |
| Player letters | complete, words only | OOC coordination |
| Storyteller tools, beacons, talk, typing | complete, live only | director sessions |
| Notice boards | complete, fixed buttons | advertising |
| Commissions, guild writs | complete, Argents | player-funded escrow model |
| Company treasury and vault | complete | organization funding |
| Company Chronicle, moments | complete, hardcoded chapters | outcome record model |
| Dice and checks | complete, ephemeral | improvised resolution, not reward gating |
| Festivals, beacons | complete, start now only | not yet a calendar |
| POI trades and events (World Builder) | complete, approver-authored | approved system-funded rewards (2.1) |

---

## 2. Reward and transaction integrity

### 2.1 Approved system-funded rewards: the POI trade and event path

- **System**: World Builder POIs whose approved documents pay items and gold through the service.
- **Files**: `server-account/src/poiTrade.js`, `src/poi/poiDmCore.js`, `src/poi/poiSettle.js`, `server-account/src/poi.js`,
  migration 0194; cards `poi-runtime-and-world-builder`, `poi-editor-and-approvals-overview`.
- **Evidence**:
  - Only an approved revision is live (`liveDoc` checks `live_rev` and `state = 'approved'`, `poiTrade.js:40-46`);
    approvers are `APPROVER_HANDLES` (`poi.js:15-21`; five developer handles in `selfhost/accounts.toml:22`).
  - Every act carries a `txnId`; a replay returns the stored answer, and another player's reuse is `txn-spent`
    (`poiTrade.js:49-54`, `poi_txn_log` primary key `txn_id`, `0194_poi_v2_dm.sql:36-45`).
  - The save is rewritten by the service at the client's lease and seq, and the claim counters, txn log and save move in
    one batch (`settle`, `poiTrade.js:109-131`); claim counters use `mustChange` (`poiTrade.js:81-88`).
  - Rewarded items are minted by the service with `mintGift` and refused if the item law has findings
    (`poiTrade.js:148-158`); gold is capped by `GOLD_INT_MAX`.
  - Shared variables are compare-and-set guarded so two characters cannot both pass a one-time gate
    (`poiTrade.js:296-299`), with up to 8 retries (`POI_RACE_TRIES`).
- **Impact**: this is a working, server-authoritative, idempotent reward path for authored content behind an approval
  gate. "Bounded approved system budgets for featured adventures" can reuse it directly: the approval gate, the minting,
  the txn log, the claim counters and the save write are all there.
- **Recommendation**: settle featured Storyforge rewards through the `settle` primitive (or a shared extraction of it),
  with a Storyforge-owned claims table, rather than writing a second save-writing path.
- **Risks** (gaps in this path for Storyforge use):
  1. **Per-character, not per-account, limits.** An event that gives and takes nothing is limited to
     `char:<id>` once (`poiDmCore.js:77-81`); `once_per_char` and `daily_per_char` are also per character
     (`poiDmCore.js:63-67`). An account holds up to 6 realm characters (`realm.js:23`), so the same player can claim up
     to six times unless the author picks `once_per_account`.
  2. **No value budget.** `global_stock` caps the number of claims of a trade recipe (`poiDmCore.js:67`); nothing caps
     the total gold or item worth a document may pay out.
  3. **Replay window is 30 days** (`POI_TXN_KEEP_S`, `poiTrade.js:12`, swept in `server-account/src/cron.js:141`). Claim
     counters persist, so limits still hold; only the identical-answer replay expires.
  4. **Approver-only authoring.** Builders and approvers come from handle lists in config (`poi.js:15-21`); players
     cannot author reward-bearing content.

### 2.2 Player-funded rewards: which escrow to reuse

- **System**: four existing ways value is held by the service for later release.
- **Files and evidence**:
  - Argent escrow (commissions, guild writs, market buy orders): `escrow` ledger end, rid-keyed lines, refunds
    (section 1.6; `0032_market.sql:10-19`).
  - Company treasury gold: `guilds.treasury` with trigger ledger (`guilds.js:459-480`).
  - Company vault items: `guild_vault` (`guildVault.js:42-82`).
  - Card table gold stakes: `card_stakes`, request-id idempotent, cash-out to the staked region, receipts single-spend,
    `deleteRealm` refuses while a stake is held (card `holdem-stake-escrow-and-receipts-overview`).
  - Market crafted pieces: `piece_escrow` (card `integrity-item-law-holds-and-wealth-budget`).
- **Impact**: every primitive Storyforge escrow needs exists, but in separate tables tied to their features. There is
  no general escrow that holds a player's gold or items for a third party over days and releases them to named
  claimants.
- **Recommendation**:
  - Argents first: an adventure's Argent purse is a `marks_ledger` `escrow` line with id `sf:<adventure>`, paid out per
    claimant and returned on cancel or expiry, exactly as commissions do. This needs no save writes at all.
  - Gold and items second: take them from the funder's save into a Storyforge escrow table in one batch (the treasury
    and vault patterns), and pay each claimant through `server_post` (a letter of credit or the item) so the claimant's
    own lease and seq are used at claim time.
- **Risks**: a gold or item escrow that writes the funder's save while the funder is online bumps their seq; their next
  checkpoint must adopt it (`realmGoldAct`, `src/saves/realmSaves.js:794-817`, already handles this for acts the client
  starts). Refunds to an offline funder need `seizeRealmRecord` (`realm.js:501-505`), as `homeTransfer.js:251` does for
  an offline seller, or a `server_post` piece, which is simpler.

### 2.3 Gap: player festival cost is charged on the client

- **System**: player festivals.
- **Files**: `src/systems/festival/playerFestivals.js:93,109-117`, `server-account/src/playerFestival.js:15-29`.
- **Evidence**: the client checks and removes 500 gold locally (`addGoldPieces(e, -FEST_COST_GOLD)`, line 110), calls
  the service, and adds the gold back on any refusal or network failure (lines 112, 117). `hostFestival` never reads or
  charges gold.
- **Impact**: a modified client hosts free; an honest client whose request landed but whose answer was lost gets its
  500 gold back while the festival stands. Sink only, no faucet, so the economy cost is small, but it is the pattern
  Storyforge listing fees must not copy.
- **Recommendation**: any Storyforge fee (listing, scheduling) is charged by the service: Argents through a ledger line,
  or gold through a service act at the client's lease and seq.
- **Risks**: changing festivals themselves is out of Storyforge's scope; note it for the economy backlog.

### 2.4 Gap: world-event spoils are rolled and added on the client

- **System**: event spoils pools (gates, raids, serpents, staff events, Abyss).
- **Files**: `src/world/spoilsWorld.js:61`, `src/worldEvents/staffEventSpoils.js:72-74`,
  `server-account/src/lostSpoils.js:2`.
- **Evidence**: `takeSpoil` adds gold and items to the player entity on the client (`spoilsWorld.js:61`); the staff event
  receipt seeds a client roll (`staffEventSpoils.js:72-74`); the lost-spoils route says "The client rolls the spoils. The
  service only checks that a recorded kill for this account names the send" (`lostSpoils.js:2`). Duplicate grants are
  prevented client-side by the spoils pool lock keyed per event and account (card `staff-events-rewards-and-claims`).
- **Impact**: the signed receipt plus once-per-(event, account) service claim (`INSERT OR IGNORE`, card
  `staff-events-rewards-and-claims`) is a sound idempotency model, but the item side is client-trusted, which
  `JUDGE_OFF` makes final.
- **Recommendation**: Storyforge must not adopt the "client rolls, server bounds" model. Mint on the service
  (`mintGift`) and deliver through `server_post` or the POI `settle` path.
- **Risks**: none for Storyforge if it uses the service path.

### 2.5 Gap: completion is client-asserted everywhere outside receipts

- **System**: Company Chronicle, quest completion, RP checks.
- **Evidence**: `callingChapter` (`callings.js:52-73`) and the check value (`rpr.js:21`) take the client's word; the
  questline claims take it only when a server-witnessed receipt row exists (`QL_WITNESS_SQL`, card
  `questlines-service-claims-titles-and-weir-key`).
- **Impact**: a Storyforge reward cannot be released on "the client says the adventure is complete". The existing
  trustworthy witnesses are: a relay-minted signed receipt, a server-recorded kill, a director's act, or an approved POI
  event condition evaluated on the service.
- **Recommendation**: release player-funded escrow only on the director's (poster's) act naming the claimants, and
  release system budget only through approved content evaluated on the service (2.1) or a director act within an
  approved budget.
- **Risks**: a director can pay a friend from their own escrow; that is acceptable for player-funded rewards (it is the
  director's own value) and must be bounded for system budgets.

### 2.6 Idempotency and duplication: what exists to reuse

| Concern | Existing guard | Where |
|---|---|---|
| Retry of a create | caller `rid` plus `UNIQUE (actor, rid)` or `(poster, rid)` | `writs.js:453-454`, `0025_marks.sql:66` |
| Retry of a save-writing act | `txnId` log with stored answer | `poiTrade.js:49-54,119-120` |
| Lost answer after a save write | seq one ahead means landed | `realmSaves.js:803-804`, `recordMovedOf` (`realm.js:515`) |
| Double claim of a delivered item | `claimed_at IS NULL` plus `mustChange` | `post.js:66-68` |
| Duplicate system send | unique `(to_id, batch)` with `INSERT OR IGNORE` | `0093_server_post.sql:41` |
| Two racers on one shared gate | compare-and-set on the stored value | `poiTrade.js:296-299` |
| Refund exactly once | `returned` flag plus return rid line | `writs.js:98-108` |
| Escrow overdraft | `CHECK (balance >= 0)` and guarded INSERT ... SELECT | `0025_marks.sql:45`, `writs.js:473` |
| Item copied in a hand-over | `leavingKeys` twice check, `piece-dupe` | `realm.js:474-476` |

Storyforge needs no new idempotency mechanism; it needs to use these together.

### 2.7 Gap: written books are readable and copyable by id

- **System**: player books.
- **Files**: `server-account/src/written.js:83-101`, `server-account/migrations/0245_written_books.sql:12`.
- **Evidence**: `readBook` returns the pages to any signed-in caller for any id unless the book is hidden
  (`written.js:83-91`); `copyBook` increments `copies` for any id without checking that the caller holds the book
  (`written.js:94-101`), although its comment says "a book its holder carries"; ids are `INTEGER PRIMARY KEY
  AUTOINCREMENT` (`0245_written_books.sql:12`), so they are sequential.
- **Impact**: a clue book is not secret: any player can read every book by counting ids. For public lore this is fine;
  for a mystery clue it defeats the design.
- **Recommendation**: Storyforge clue documents need their own access rule (readable by holders of the item, by
  participants, or after a reveal), not `readBook` as it stands.
- **Risks**: tightening `readBook` changes behaviour for existing books in decor and on shelves; do it in a Storyforge
  read route, not by changing the existing one.

### 2.8 Gap: staff event receipts can be lost on a disconnect at the end

- **Evidence**: card `staff-events-rewards-and-claims` trap: "If an earner disconnects at the instant the boss falls and
  the event ends there, the cell ledger is dropped and the receipt cannot be re-sent."
- **Impact**: shows that relay-held reward ledgers do not survive their room. Storyforge outcomes and claims must be
  written to the account service before any participant is told the result.
- **Recommendation**: store outcome and claim rows on the service first; deliver through `server_post`, which waits for
  an offline or disconnected player.

---

## 3. Existing implementations that need architectural adjustment

### 3.1 Server post: from operator-only to service-decided Storyforge sends

- **Files**: `server-account/src/post.js`, `src/net/postLaw.js`, `server-account/migrations/0093_server_post.sql`.
- **Evidence**: writers are internal service functions only (`eg.js:221`, `egHonours.js:216`, `lostSpoils.js:53`); no
  route lets a player write a piece (migration header lines 10-14).
- **Adjustment**: add an internal writer `postStoryforge(db, { to, batch, sender, subject, body, item })` called only by
  Storyforge service acts after their own checks; keep the "no player writes here" rule (the player's act is the
  director's release, the service writes the post). Consider a per-batch-prefix quota so Storyforge cannot fill the
  shared 50-piece box.
- **Risks**: a sender string set by a player-director can impersonate "The Developers"; filter senders with
  `storySender`/`storyNpcName` (already used for NPC-signed notes, card `written-world-overview`) and refuse reserved
  names (`POST_SENDER`, `LOST_SENDER`).

### 3.2 POI settle: extract the save-writing core

- **Files**: `server-account/src/poiTrade.js:109-131`.
- **Evidence**: `settle` is module-private and tied to `poi_txn_log` and POI claim names.
- **Adjustment**: extract a shared `settleOnce(ctx, player, at, txn, change, steps)` used by POIs and Storyforge, with
  the txn log table and claim table passed in. Add account-scoped claim rules as the default for Storyforge (2.1 risk 1)
  and a value budget check (2.1 risk 2).
- **Risks**: POI behaviour must stay byte-identical; `tools/*poi*` tests and the shared `poiSettle.js` invariants
  (card `poi-runtime-and-world-builder`) guard it.

### 3.3 Notice board buttons and notices

- **Files**: `src/net/boardLaw.js:20-24`, `server-account/src/board.js:60-61,102-140`.
- **Adjustment**: add `adventure` to `NOTE_BUTTONS` with an adventure id field on the note; consider a town filter for
  staff notices if featured adventures are announced per town.
- **Risks**: client and service read the same list; ship both together and refuse the button on older clients
  gracefully.

### 3.4 Written books: id ceiling and access

- **Files**: `src/net/writtenLaw.js:9,23`, `server-account/src/written.js:70-71,83-101`.
- **Evidence**: `WRITTEN_ID_MAX = 0xffff - WRITTEN_MSG_BASE` = 45,535 books for the whole server, because decor stores
  the message in 16 bits (card invariant); `bindBook` refuses at the ceiling (`written-full`).
- **Adjustment**: Storyforge documents should not each consume a book id. Keep clue text in a Storyforge table and give
  the item a reference that does not go through the 16-bit decor field, or store clue documents as one book per
  adventure.
- **Risks**: a mystery-heavy community could exhaust book ids and block ordinary book binding.

### 3.5 Festivals and beacons as a calendar

- **Files**: `server-account/src/playerFestival.js:15-29`, `server-account/src/storyteller.js:80-90`,
  `server-account/migrations/0249_scene_beacons.sql`.
- **Adjustment**: both tables already have `starts_at`; allow a future `starts_at` within a horizon, list upcoming rows
  separately from standing ones, and move the festival charge to the service (2.3).
- **Risks**: the held map and event board treat any listed row as live today; they must learn "upcoming".

### 3.6 Company Chronicle as data, not code

- **Files**: `src/net/callingLaw.js:70-74`, `server-account/src/callings.js:52-73`.
- **Adjustment**: none needed for callings. For Storyforge, write a separate `storyforge_chronicle` table with the same
  guarded-advance and fact allow-list idea, where the allow-list comes from the approved adventure document instead of
  `CHRONICLES`.
- **Risks**: reusing `company_chronicle` would mix player-authored outcomes into a Company's canonical story.

### 3.7 Dice checks with a record

- **Files**: `server/src/message/frames/rpr.js`.
- **Adjustment**: an optional adventure id on a director-asked check, with the relay forwarding the rolled result to
  the service log. The relay already has the roll; it lacks a persistent sink.
- **Risks**: the `rpr` frame needs a relay version gate (`RP_ROLL_RELAY_MIN`, card trap); a new field needs the same.

---

## 4. Missing prerequisites

### 4.1 An adventure record on the account service

- **Evidence**: no table or route named for adventures, campaigns or sessions exists (`grep -rli storyforge` finds only
  `docs/archive/renaissance/HANDOFF.md`); `npm run codex -- schema` lists 357 tables and none of them hold a player-authored
  adventure.
- **Need**: `storyforge_adventures` (id, author account and character, hosting organization or home, town, state,
  starts_at, expires_at, approval state, budget), with participants and outcomes in child tables. Every other finding
  depends on this id.

### 4.2 A participant witness

- **Evidence**: completion witnesses today are relay receipts and server kill rows (2.5). Live storyteller sessions leave
  no attendance record (1.8).
- **Need**: a participants table written when a character accepts (from a board note, letter or beacon) and confirmed
  by the director's release act. Optionally, relay-attested presence near the director during a session (the relay
  already measures party presence for Honor, `server/src/social/honor.js:19`).

### 4.3 An adventure log

- **Need**: append-only rows (kind, actor character, text or fact, at) for director checks, handouts, chapter facts and
  the outcome; the source for chronicles, rumours and the Story tab. Scene notes (6 h) and handouts (client-kept) cannot
  serve.

### 4.4 Social reward items

- **Evidence**: `mintGift` has no name or document reference (`staffGive.js:46-86`); titles are hardcoded
  (`titles.js:65-80`).
- **Need**: (a) a keepsake item minted with a custom name (the `bardName` item field already exists,
  `src/items/itemFields.js`) and zero sale value, (b) a document item that references an adventure document (4.1) and is
  readable by its holder, (c) an account honours table for "took part in <adventure>" lines shown on the Story tab and
  inspect card.

### 4.5 A system budget ledger

- **Evidence**: the wealth budget is not enforced (`budget.js:6`) and POI documents have claim counts but no value cap
  (2.1).
- **Need**: per featured adventure, an approved budget (gold, Argents, item worth) and a ledger of what was paid against
  it, checked inside the same batch as each payout. Argent payouts can use `marks_ledger` with `src_kind = 'mint'` and a
  budget row decremented in the same batch.

### 4.6 Director permission scoped to an adventure

- **Evidence**: the storyteller right is account-wide and time-limited (`storyteller.js:17-24`); POI building is a
  handle list (`poi.js:15-21`).
- **Need**: "director of adventure X" derived from authorship, plus the storyteller right for live tools. This overlaps
  the authoring audit; listed here because escrow release must check it.

### 4.7 Moderation hooks for player-written adventure text

- **Evidence**: boards, books, notes and profiles each have their own report path and masking (`board.js:151-178`,
  `written.js:121`, `rpProfile.js` reports).
- **Need**: adventure listings and documents need the same `maskText` on save and a report path, or player-written
  letters sent through `server_post` bypass every existing filter.

---

## 5. The smallest independently verifiable first step (social and reward side)

**Step: Storyforge Argent escrow with post delivery, service only, with node tests.**

A player posts an adventure purse in Argents; the service holds it in escrow; the poster releases shares to named
participant accounts; each share arrives as a `server_post` letter (words only, no item); cancel or expiry refunds the
remainder exactly once. No client UI, no save writes, no relay change.

Why this first:

- It touches no save, so it is independent of `JUDGE_OFF`, of the client checkpoint loop and of the narrative runtime.
- It reuses three proven patterns verbatim: the commission escrow (`writs.js:447-490`, `98-140`), the ledger's
  `UNIQUE (actor, rid)` and non-negative balance, and the post's unique `(to_id, batch)`.
- It produces the adventure id (4.1), the participant list (4.2) and the first delivery channel (1.4) that every later
  step needs.
- It exercises every integrity requirement in the brief: idempotent post and release (rid), no double pay (one
  `sf:<adventure>:<account>` pay rid per participant), no farming (account-keyed, not character-keyed), refunds on
  cancellation and expiry (return rid), disconnection recovery (post waits; retries replay).

Files:

| File | Content |
|---|---|
| `src/net/storyforge/sfPurseLaw.js` (new) | pure law: purse bounds, share count cap, rid shapes, batch name `sf-<id>-<n>`, state names; imports nothing outside `src/net` |
| `server-account/migrations/0266_storyforge_purses.sql` (new) | `sf_adventures` (id, poster, poster_char, title, purse, left, state, at, expires_at, rid, n, returned) and `sf_shares` (adventure, account, amount, rid, at, primary key (adventure, account)) |
| `server-account/src/storyforgePurse.js` (new) | `postPurse`, `releaseShares`, `cancelPurse`, `settlePurses` (lazy expiry and return), each an INSERT ... SELECT guarded batch with `marks_ledger` lines of kinds `sf-escrow`, `sf-pay`, `sf-return`, and a `server_post` row per paid share |
| `src/net/marksLaw.js` | three entries in `MARKS_KINDS` (`sf-escrow`, `sf-pay`, `sf-return`: `move`) |
| `server-account/src/index.js` and `server-account/src/service.js` `ROUTES` | `/v1/sf/purse/post`, `/v1/sf/purse/release`, `/v1/sf/purse/cancel`, `/v1/sf/purse/mine` (both places, per `CLAUDE.md`) |
| `tools/storyforgePurse.test.mjs` (new) | `node:sqlite` fixture in the style of `tools/companyCallings.test.mjs` running the real migrations 0025, 0032, 0093 and 0266 |
| `tools/codex/cards/storyforge-purse.md` (new) | card for the new subsystem, as `CLAUDE.md` asks |

Verification (all runnable without a browser):

1. `node --test tools/storyforgePurse.test.mjs` proves: a post with the same rid twice escrows once; a release with the
   same rid twice pays once and writes one post piece per account; releasing more than `left` is refused with no ledger
   line; two characters of one account receive one share; cancel and expiry return the remainder once, and a second
   cancel writes nothing; the sum of ledger lines into and out of `escrow` for an adventure is zero once it is closed.
2. `node tools/routesCheck.mjs` lists the four routes as handled and listed.
3. `npm run codex:check` passes with the new card.
4. Against the real service: `BUNNYFALL_DATA=/tmp/bf node selfhost/start.mjs`, two guests linked, Argents granted by
   staff, then the routes called with each `secret` as a Bearer token (the method in `docs/GUIDE.md`, "Test a server
   feature against the real service").

Risks of this step:

- Argents must be open (`MARKS_OPEN = "on"`, `selfhost/accounts.toml:39`); the routes should refuse with the existing
  `marks` switch answer when closed.
- Paying many shares in one request makes a large batch; cap shares per release (for example 8) in the law.
- A player-chosen post sender or subject is player text: mask it and refuse reserved sender names (3.1).
- This step gives Argents only. Gold and item rewards (2.2), social reward items (4.4) and system budgets (4.5) follow
  as separate steps on the same adventure id.
