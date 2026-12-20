# RP-COMMS: communication, groups, hospitality, commerce

Phase 0 audit for "The Living Roleplay World", 2026-12-14, from the code on this checkout (no browser run, no ARENA2
session). Scope: the chat architecture end to end, the party system, Companies and their halls, tavern systems and
minigames, shops, vendors, player trading, crafting commissions, and where each transaction is authoritative.
Documents, letters, noticeboards, contracts and escrow, the establishment ownership model, dice, events, POI and
permissions in general belong to the other audits and are referenced only where these systems touch them.

Legend used throughout:

- **Verified**: read at the cited `file:line`, or reproduced by a command listed under "Method".
- **Unverified**: read from code, not reproduced in a running game.
- **Opportunity**: a proposal; nothing claims it exists.

## 1. Conclusions in brief

1. **Most of the communication brief already exists.** Local speech with a range, shout and low voice, private
   whispers, party and Company channels, `/me`, `/rp`, OOC, 38 gestures, spoken languages with scrambling, speech
   bubbles and typing dots, storyteller narration, relay-signed lines, witnessed reports, a sanction ladder, a Discord
   moderation queue, blocks, tabs, search, timestamps and a popout are all live. The gaps are depth, not breadth:
   no event or venue channel, no persistent history, no IC/OOC filter, local speech ignores walls and floors, the
   default tab is World, chat has no controller path, and two line sources (Discord Tavern, storyteller) cannot be
   reported.
2. **Local speech is not private.** The relay fans every Local line to the whole interior (or about three map pixels
   outdoors) and each client decides what it "heard". A low-voice line is readable by any modified client in the room.
   This is acceptable for a friends server, but "whisper at the table" must not be sold as private.
3. **Companies are rich and should stay as they are.** Ranks, composed permissions, an atomic item vault, treasury and
   ledgers, halls with public entry, territories, charters, farms, garrisons and callings. The hard cap of
   6 members per Company (`src/net/guildLaw.js:4`) and one Company per character are the reasons an optional social
   layer beside them makes sense.
4. **The tavern pieces are present but not joined.** NPC tavern shifts (authoritative and replay-safe), rounds,
   busking, tips, classic chairs, card tables, the magic tavern hall, player festivals with map pennants, room rental
   between players, home traders with a regional Traders board, public home entry, home titles. Nothing ties a player
   home or hall to "this is a tavern, open now, with this menu and this bartender".
5. **Commerce is the strongest area.** Player-to-player realm trade, the market (listings, buy orders, auctions),
   home traders, the Merchant's Counter and street stall, and directed crafting commissions all settle in the account
   service with sequence checks, request ids and item-ledger guards. Two things conflict with the brief: NPC patrons
   buy from player traders while the seller is offline (a gold faucet, capped), and nothing lets a second player sell on
   a shop's behalf (no staff, no consignment).
6. **Verified defects in scope:** bard tips never move gold although both sides are told they did; player festivals
   accept any host name and charge their 500 gold only on the client; Discord Tavern lines cannot be reported or
   blocked by speaker; the relay ignores the code-of-conduct agreement. Details and reproductions in section 5.

## 2. Systems

### 2.1 Chat transport, channels and fan-out (relay)

- **Purpose:** carry every typed line to the right listeners, signed for later reports.
- **Implementation (verified):** client frame `{t:'chat', ch, text, me?, vol?, vo?, lg?, items?}` validated by
  `parseClient` (`src/net/wire.js:1380-1400`, text through `sanitizeChat`, `src/net/wire.js:443-448`, at most
  `CHAT_MAX = 240` characters, `src/net/wire.js:109`). The relay's `chatFrame` (`server/src/message/frames/chat.js:15-23`)
  spends the per-socket bucket (`CHAT_HZ_MAX = 2`, `src/net/wire.js:137`), refuses muted speakers (`:20`) and hands the
  line to `_sayLine` (`server/src/social/chatLines.js:7-69`). Company lines go to sockets with the same `gi` (`:17-30`),
  party lines to verified living-party members (`:31-50`), whispers to `_whisperLine` (`:51`, `:70-100`), everything
  else to the room: chat rooms reach everyone, world cells reach peers `inRange` (`:62-68`; `inRange` is three map
  pixels outdoors and always true indoors, `src/net/wire.js:1136-1140`, `RANGE_PIXELS = 3` at `:62`).
- **Channels (verified, `src/net/chat.js:9-21`):** World (sharded hub, 16 shards), Region (62 rooms), Lang (15),
  Trade and LFG (opt-in), Party, Company, Whispers, Tavern (Discord bridge, see 2.8), Local; plus the storyteller DM
  tab (`src/rp/rpChat.js`).
- **Limitations:** no event, venue, scene or social-group channel; channels are hard-coded rows in `CHAT_TABS`; a new
  channel needs a relay arm in `_sayLine`, a stamp tab in `STAMP_TABS` (`src/net/safety/chatStamp.js:9`) and wire
  validation.
- **Dependencies:** identity token (`a.sub`, `a.gi`, `a.party`, glyphs), hub bus (`server/src/room/hub/`), stamp key.
- **Reuse:** the Company arm (`chatLines.js:17-30`) is the template for any membership-scoped channel (an event roster,
  a venue's patrons, a social circle): the relay already keeps a per-key socket index (`_byGuild`).
- **Verification for changes:** `tools/groupChatTalk.test.mjs`, `tools/chatChanProbe.mjs`, wrangler dry run of the
  relay, a two-client browser check.

### 2.2 Local speech: range, shout, low voice, languages, bubbles

- **Purpose:** in-character speech heard by people nearby.
- **Implementation (verified):** `CHAT_SAY_RANGE = 60` m, shout x3 (180 m), low /4 (15 m) (`src/net/chat.js:59-62`).
  The listener filters: `onChat` pushes a Local line only if `localLineHeard` passes (`src/net/onlineSessionWorld.js:337`),
  and `inEarshot` measures only x and z (`src/net/chat.js:68-72`). Commands `/say /s /l`, `/y /yell /shout`,
  `/low /mutter`, `/ooc` (`src/net/chatCommands.js:16-17`, `:218-219`). RP Talk (`rpTalk` on, `src/mods/contentOff.js:49`):
  voices, nine Daggerfall languages scrambled by the listener's skill, bubbles three deep, typing dots
  (card `rp-talk`, `src/net/talk/`).
- **Limitations (verified):**
  - Privacy: the relay sends Local lines to every socket in an interior and to all peers within three map pixels
    outdoors (`chatLines.js:62-68`); the range and volume are applied by the receiving client. The `rp-talk` card says so.
  - Geometry: hearing ignores height and walls. Reproduced: a listener 40 m directly above "hears" normal speech, and
    a low-voice line carries 14 m (`earProbe.mjs`, section 9). In most interiors 15 m spans the room, so "low" is not a
    table whisper.
- **Friction:** the first shown tab is World (`src/net/chat.js:127`, World is row 1 of `CHAT_TABS`), and the active
  tab is not saved between sessions (no pref found in `chatPanel.js` or `onlineSessionWorld.js`). Unless the player
  picks Local, an in-character line typed with Enter goes to everyone online. (Unverified in game.)
- **RP applications:** taverns, scenes, eavesdropping (already possible, by design or not).
- **Necessary improvements:** a same-floor test (|dy| under one storey) for Local; a "table" voice of 3 to 4 m for
  `/low`, or a separate `/whisper-near`; remember the last chat tab; optionally have the relay apply the speaker's range
  for `vol: 'low'` lines (server-side filter by pose distance, as `rpr`'s contest already does with `inRange`).
- **Verification:** unit tests over `inEarshot`/`localLineHeard`, two-client probe on two floors of one tavern.

### 2.3 Private and group lines: whispers, party, Company

- **Whispers (verified):** `/w /whisper /tell /msg <name>`, `/reply` (`src/net/chatCommands.js:194`). Resolved by name
  across the hub, exact then folded then prefix (`chatLines.js:70-100`), echoed to both, stamped (`whisper` in
  `STAMP_TABS`). Delivered only to online players; an absent name answers `miss: 'none'`. Shard-safe: the bus holds a
  virtual socket per shard member (`server/src/room/hub/shardSocket.js`).
- **Party (verified):** relay-stored parties (`server/src/social/parties.js`), `PARTY_MAX = 8` (`src/net/wire.js:350`),
  leader, invites with TTL, offline lapse (`_livingParty`), member pose view, party travel and the fallen beacon. Party
  chat is unpaced and stamped.
- **Company (verified):** `gi` on the token; unpaced and stamped; tab label "Company". Group typing dots for both
  (card `rp-talk`, `world295`).
- **Limitations:** no offline delivery for whispers (letters cover that, other audit); no history; the room budget for
  whispers shares the party bucket (`chatLines.js:92-94`).

### 2.4 Emotes, actions, roleplay lines, OOC, narration

- **Implementation (verified):** `/me` sends `me: true` (`chatCommands.js:214`); 38 gestures with an optional target
  (`chatCommands.js:23-62`); `/rp` wraps `*text*`; `((text))` or `/ooc` marks OOC. The kind is computed on receipt
  (`src/net/chat.js:181`) and styled: `.me` italic warm grey, `.rp` green italic, `.ooc` italic grey, `.roll` gold,
  `.dm` title colour, bold (`src/ui/chatPanel.js:64`, `:98-102`, `:138`). A roll's colour comes from the frame type, so
  a typed line cannot wear it.
- **Narration:** only storytellers (dm/dev glyph, or a staff grant `sy` with an expiry, `src/net/storytellerLaw.js:15-16`)
  can `/narrate` (no name shown, DM colour), voice an `/npc`, set a room `/scene` kept six hours, play sounds or
  music, or hand out letters (`server/src/social/storyteller.js:57-98`). Players narrate only through `/me` and `/rp`,
  which always carry their name, so a player cannot forge world state in chat. This meets "narration clearly not
  authoritative" for players.
- **Limitations:** `.me` and `.ooc` are both italic in close greys; on a busy tab they are told apart by colour alone
  (Unverified contrast; `chatColours.js` enforces 4.5:1 for channel colours, not between these two kinds). A storyteller
  NPC line looks like a Local line with an NPC's name; its `npc.by` is kept on the line but not shown
  (`src/rp/storyteller/storytellerHost.js:156-161`). A host who is not staff has none of these tools.
- **Opportunity:** a time-limited, venue-scoped "host" grant (the `sy` grant already expires) so a tavern's host can
  set the scene and announce inside their own property without staff.

### 2.5 Chat interface: tabs, history, search, timestamps, filters, controller

- **Verified:** tabs the player opens and closes, saved in `chatTabsClosed` (`src/ui/chatTabs.js`); 200 lines kept per
  tab in memory (`CHAT_KEEP`, `src/net/chat.js:84`); `/search` across tabs and players (`findLines`, `:109-115`);
  HH:MM timestamps on every list line (`src/ui/chatPanel.js:493`, `:1086`, `:1167`); peek lines fading after 20 s;
  @mention pings; channel colours (setting); item links; size presets, drag, popout window; touch skin.
- **Not found (verified by search):** no history across reload (the ChatLog is memory only; no storage call in
  `chat.js`, `chatPanel.js`, `onlineSessionWorld.js` other than size, place and language prefs); no relay replay on
  join; no content filters inside a tab (hide OOC, hide emotes, hide gestures, show only IC); no custom combined tabs;
  no gamepad reference in any `src/ui/chat*.js`, `src/net/chat*.js` or `src/ui/talk/` file, and no chat binding in
  `src/ui/gamepad*.js`, `plusPad*.js`, `menuPad.js`.
- **Friction:** a controller player cannot open, read-scroll, switch tabs or send a gesture from chat without a
  keyboard (Unverified whether the emote wheel on the player menu takes pad input).
- **Improvements:** (a) persist the active tab; (b) a per-tab filter row (IC / OOC / actions / system) as a pure law over
  `line.kind`, which already exists; (c) session-local history in `sessionStorage` for reload survival, kept short and
  never containing whispers unless the player opts in; (d) a pad layer: a bind to open chat on the Local tab with a
  quick-phrase and gesture wheel (typing still needs an on-screen keyboard).

### 2.6 Rate limits

- **Verified:** per socket 2 lines/s token bucket with strikes (`chatFrame`), new-voice pace of one line per 4 s for
  guests and accounts under 14 days on public tabs (`server/src/room/law.js:15-28`, `NEW_VOICE_GAP_MS` at
  `src/net/wire.js:138`), a room-wide budget of 20 lines/s for room speech (`CHAT_ROOM_HZ_MAX`, `src/net/wire.js:186`)
  and 40/s for all parties and all Companies on a hub (`:319`, `:321`), storyteller 2/s.
- **Limitation (verified):** when a room or group budget is spent the line is dropped with no answer to the speaker
  (`chatLines.js:56-58`, `:20-23`, `:35-38`). At the server's size this is unlikely to trigger; at a crowded event it
  would read as "my message vanished".
- **Improvement:** answer `{t:'slowed'}` on a room-budget drop as the new-voice path already does (`:54-55`).

### 2.7 Safety: blocks, conduct, reports, stamps, mutes, bans, filter

- **Verified (cards `chat-safety-*`, code as cited):** account-stored blocks (200, silent, client-side filtering through
  `ChatLog.hears`, `src/net/chat.js:147-149`, and retroactive `forgetSpeaker`); conduct card before the first line;
  Ed25519 stamps on world, region, lang, trade, lfg, party, guild, local and whisper lines (`chatStamp.js:9`); reports
  carry up to 16 stamped lines (`reportLines` keeps only lines with `sg`, `src/net/chat.js:211`); one open case per
  target; three credible reporters in an hour trigger a first-rung mute; ladder 30 min, 1 day, 7 days, then a ban
  decision; Discord queue with buttons; signed mute and ban orders to the relay. The word filter for chat is off
  (`chatFilter: false`, `src/mods/contentOff.js:31`); names, guild names, notes, letters and festival texts keep it.
- **Gaps (verified):**
  - Discord Tavern lines and storyteller lines have no `sg`, so they cannot be attached to a report (see 5.3).
  - The relay never reads the conduct version: `grep -rn conduct server/src` returns nothing. The gate is the client's
    (`src/net/chatSafetyHost.js`), so a modified client chats without agreeing. Low risk at this size.
  - Moderation is reactive only (by decision, `0206_no_automatic_cases.sql`). Venue owners have no tools (no local
    kick, no "ask to leave"); the home entry setting is the only lever.
- **Improvement for venues:** reuse home entry plus a per-home ban list (the guestbook and decorator grant tables show
  the per-home row pattern) before adding any venue moderation powers; keep all sanctions with staff.

### 2.8 Discord Tavern bridge (the "Tavern" chat tab)

- **Verified:** `src/net/discordTavern.js` polls `/v1/integrations/discord/game` every 5 s and shows the tab when the
  owner configured a channel; game lines are stored in D1 `discord_tavern` with a 2 s per-player gap and refused for
  muted, vanished or hidden players (`server-account/src/discordIntegration.js:207-214`); Discord users also become
  named patrons and tippers in the NPC tavern shift (`server-account/src/discordTavernPatrons.js`).
- **Limitations:** lines bypass the relay, so no stamp and no report (5.3); Discord speakers carry no `sub`, so a
  block cannot hide them (`discordIntegration.js:53`: `sub` only for `source = 'game'`); the name "Tavern" will collide
  with player-run taverns in players' minds.
- **Improvement:** rename the tab "Discord" (or "Campfire"), and either stamp game-side lines at the account service or
  route reports for this tab through a separate path that reads `discord_tavern` rows by id.

### 2.9 Party system

- **Purpose:** small groups for play: shared credit, travel, rest, beacon, honor, quests.
- **Implementation:** `server/src/social/parties.js` (relay storage, `party:<id>` keys), `src/net/social.js`,
  `src/party/*`, cards `online-coop-party-quest-trade-and-ally-cast`, `quest-files-party`, `online-party-honor`.
- **Limitations:** eight members; ephemeral (lapses after `PARTY_OFFLINE_MS` offline); no roles; no name.
- **RP applications:** a party is the natural "table" for a scene; party chat is OOC-friendly.
- **Reuse:** the party is the wrong vehicle for a tavern audience (size, lifetime). Use it for staff of a shift only.

### 2.10 Companies and Company halls

- **Implementation (verified):** `server-account/src/guilds.js`, `guildVault.js`, `src/net/guildLaw.js`,
  `guildPowers.js`, `hallLaw.js`, `src/ui/socialPanel.js`; 4 ranks with renameable titles (`guildLaw.js:8-13`),
  `GUILD_POWERS` and `HALL_POWERS` composed into `GUILD_RANK_ACTS` so text cannot drift from guards; an item vault
  (50 slots, +50 with a hall) whose put and take are one D1 batch with membership and rank re-checked; treasury and
  Marks ledgers; halls are `homes` rows owned by `guild:<id>` with entry `guild` or `public` (`hallLaw.js:12-18`),
  decorate and notes powers for ranks 0 and 1; territories, charters, farms, garrisons, callings.
- **Limitations (verified):** `GUILD_MEMBERS_MAX = 6` (`src/net/guildLaw.js:4`, enforced in `guilds.js:299` and the
  join batch at `:326`); one Company per character (`guild_members` primary key `(player, char_id)`,
  `migrations/0013_guilds.sql:51-58`).
- **Social layer beside Companies (opportunity):** an uncapped, many-per-character "circle" (a tavern's regulars, a
  temple congregation, a reading society) with only a name, a description, a roster, roles (founder, steward, member),
  an optional channel built on the Company relay arm, and no treasury, vault or territory. Storing it apart from
  `guilds` keeps the Company rules untouched. The seven NPC guilds (`src/net/bunnyGuildLaw.js`) already show that
  players accept a second membership beside their Company.

### 2.11 Tavern systems

| Piece | Purpose | Files | Authority | State |
|---|---|---|---|---|
| Tavern service shift | Work an NPC tavern: mix three-dose drinks, serve six NPC patrons, chores | `src/net/tavernServiceLaw.js`, `src/scenes/tavernServiceHost.js`, `src/ui/tavernService*.js`, `server-account/src/tavernService.js`, migration `0210_tavern_service.sql` | Account service: CAS `version`, per-request `txn` receipts, `mustChange`, gold and rep in one batch (`tavernService.js:16-25`, `:94-104`); patron ids come from the client (doc line 84) | Live; 86 related tests pass |
| Rounds, busking, tips | Buy the house a round (Luck +5), play for pay, tip a performing bard | `src/trade/tavern/tavernLaw.js`, `src/trade/tavernSocial.js`, `src/guilds/bunnyServices.js:166-177` | Client; pose fields `tq`, `bp`, `tt/tn/tg` | Live; tips broken (5.1) |
| Chairs | Sit on a classic chair, bench or throne; others see it | `src/world/chairSeat.js`, `src/scenes/worldModes.js:677-708`, `:14883` | Client; `st` pose byte; "taken" checked against peers | Live, six models only (`chairSeat.js:5`) |
| Card tables | Hold'em, Iliac Hand, King's Gambit on two placed tables, seated regulars | `src/world/placedCardTable.js`, `cardTables.js`, `cardRegulars.js`, cards `tavern-card-*`, `holdem-relay-tables-and-gold-escrow` | Relay tables; gold stakes with escrow receipts | Live |
| Magic tavern hall | One shared hall per town with two or more taverns, Nyx at the bar | `src/systems/magicTavern.js`, `src/scenes/magicTavernRoom.js` | Shared relay room | Live (`magicTaverns: true`) |
| Player festivals | Host a two-hour town festival at an innkeeper: pennant, chat line, Festival Cheer | `src/net/playerFestivalLaw.js`, `server-account/src/playerFestival.js`, `src/systems/festival/playerFestivals.js` | Server stores; cost and host name from client (5.2) | Live |
| Tavern menus | Classic regional menus by climate and tier | `src/systems/survival/tavernMenu.js`, `src/ui/tavernWindow.js` | Client | Live; NPC only |
| Room rental (homes) | Owners offer up to 8 rooms of a home to other players by the day | `src/net/homeLaw.js:94-118`, `server-account/src/rent.js`, migration `0037_home_rooms.sql` | Account service; rent held on the home until the owner collects | Live |

- **Limitations relevant to a player tavern (verified unless marked):**
  - The NPC shift requires `buildingType === 15` (a classic tavern) in the checkpoint (`tavernService.js:40-41`); no
    player building qualifies, and "player-to-player drink transfers" are out of scope by the doc's own statement
    (`docs/TAVERN-SERVICE.md:85-87`).
  - Seats come from the building's classic props only (`src/scenes/interiorContext.js:262-267`); no code path adds
    decor-placed chairs to `interiorCtx.chairs` (not found by search; Unverified in game). Several chair models the
    decorator calls "seating" (41101 to 41104, 41119, 41121, `src/homes/decorNameRows.js:10-21`) are not in
    `CHAIR_MODELS`.
  - Festivals are per town (`map_id`), not per building, one per town at a time, two hours, linked accounts only.
  - Rounds are trust-based: a client can raise `tq` without paying, limited by listeners to one effect per player per
    20 s (`tavernSocial.js:77-84`). Harmless (a small Luck buff to others).
- **RP applications:** the pieces map directly onto the "living tavern": rounds and tips are social gestures, festivals
  are announcements, room rental is lodging, card tables are entertainment, chairs are seating.

### 2.12 Commerce

| System | What it does | Files | Authority and guards |
|---|---|---|---|
| Realm trade (hand to hand) | Two players within 5 m exchange items and gold | `src/net/tradeSession.js`, `src/ui/enhancedPlayerTrade.js`, relay `server/src/message/frames/trade.js`, `server-account/src/realmTrade.js` | Account service settles both halves from each record's last checkpoint (not client data), sid idempotent, `seq` and lease CAS, item-ledger `piece-dupe` and `piece-legacy` refusals, wealth witnessed (`realmTrade.js:42-130`) |
| Market | Listings (30 per account, 72 h), buy orders, Masterwork auctions, 5% tax, listing fee, regional tithe | `server-account/src/market.js`, `src/net/marketLaw.js`, `src/ui/marketTab.js` | Request ids checked against the permanent Marks ledger; rate limits 60 posts and 120 ops per hour (card `professions-market-auctions-and-orders`) |
| Home trader (vendor) | Stock a trader in your home for gold; others buy there; regional Traders board | `src/trade/vendorHost.js`, `src/ui/vendorTab.js`, `server-account/src/market.js` (`/v1/market/vendor*`) | Account service; delivery settles to the buyer's pack; seller collects takings at a bank (`vendorHost.js:37-60`) |
| NPC patrons | NPC townsfolk buy from player traders hourly, also while the seller is offline | `src/net/patronLaw.js`, `reckonPatrons` in `market.js`, cron `patrons` | Account service; pays at most 60% of plain worth (`patronLaw.js:7`, `:54`), 4 sales a town an hour, 20,000 gold a seller a day (`:9`, `:11`); minted gold logged in `realm_faucets` |
| Merchant's Counter and stall | Work your trader as a shop: haggle with six to ten generated customers; rent a street stall | `src/net/counterLaw.js`, `counterShopLaw.js`, `counterStallLaw.js`, `server-account/src/counterShift.js`, `counterStall.js` | Account service; customers drawn on the server and never sent; each sale one batch; 50,000 gold a day cap (`counterLaw.js:18`) |
| Crafting commissions | Post a commission for a recipe piece to a named crafter, paid in Marks | `src/net/writLaw.js:45-57`, `server-account/src/writs.js:447-540`, migration `0034_writs.sql:145` | Account service; escrowed pay, `rid`, state machine open/filled/withdrawn/declined/expired, tax |
| Company vault | Shared items with rank grants and daily quotas | `server-account/src/guildVault.js` | One batch per move, item never in two places |

- **Limitations against the brief (verified):**
  - **Passive income exists.** NPC patrons and (while a shift runs) counter customers mint gold for player listings.
    Patrons run while the seller is offline. This is the opposite of "offline sales without passive income" unless the
    brief means only player-to-player sales. Decision for the owner (section 8).
  - **No staff and no consignment.** The trader belongs to the home's account; a stall is tended only by the character
    who set it down (card `merchant-counter-stall`); a counter shift runs on the owner's account. There is no way to
    let a bartender sell from the owner's stock, or to list another player's goods for a cut.
  - **Commissions are directed.** A poster names the crafter; there is no open commission board in this system (the
    noticeboard's "Commission a piece" button, `src/net/boardLaw.js:20-22`, belongs to the other audit).
- **Reuse for a tavern menu:** Provisioning dishes and potions are ordinary item records with no refusal in
  `realmTradeLaw.js` (Unverified in game), so a tavern's menu can be its home trader's stock today. The trader already
  has prices, stacks bought by the unit (`marketShared.js` `stackedListing`), an auditable sale and a regional board.

## 3. Where each transaction is authoritative

| Transaction | Authority | Idempotency / duplication guard | Evidence |
|---|---|---|---|
| Chat line, whisper, party, Company line | Relay | Per-socket and room buckets; stamp signed after the send decision | `chatLines.js`, `law.js:29-35` |
| Report | Account service | Stamp verified per line; one open case per target | card `chat-safety-reports-cases-and-auto-mute` |
| Mute, ban | Account service, enforced by relay | Newest order wins, repeated signature ignored | `server/src/message/frames/mute.js:13-22` |
| Discord Tavern line | Account service | `INSERT OR IGNORE` on event, 2 s gap | `discordIntegration.js:61-67` |
| Party membership | Relay storage | Living-party check on each line | `parties.js:26-33` |
| Company membership, vault, treasury | Account service | Single batch with WHERE guards | card `guild-overhaul-overview` |
| NPC tavern shift pay | Account service | `txn` receipt replayed before the sequence check, CAS `version` | `tavernService.js:16-25`, `:94-114` |
| Round for the house | Client gold, peer pose | None (sink only) | `tavernSocial.js:35-44` |
| Bard tip | Nobody | None; no gold moves | `tavernSocial.js:46-54`, 5.1 |
| Festival hosting | Account service row; cost on client | One per player and town at a time | `playerFestival.js:15-29` |
| Room rental | Account service | Per-home rows, rent held for collection | `0037_home_rooms.sql` |
| Hand-to-hand trade | Account service | sid, seq, lease, item ledger | `realmTrade.js` |
| Market, trader, auction, buy order | Account service | Request id vs permanent Marks ledger; `landed` on repeat answers | cards `professions-market-*`, `vendor-lost-client-settle-and-arrivals` |
| Counter sale, stall | Account service | Per-request ids, guards re-checked in batch | cards `merchant-counter-*` |
| Commission | Account service | `rid`, escrow, state machine | `writs.js:447-540` |

The chat and tavern-social paths are the only client-trusted ones in scope; everything that moves gold or items
between players is server-settled.

## 4. Requirement coverage

| Brief item | State | Where |
|---|---|---|
| Local speech with an understandable range | Exists; range not shown on screen; ignores floors | 2.2 |
| Whispers | Private tell exists; a proximity "table" voice does not (low = 15 m) | 2.2, 2.3 |
| Shouts that are not global | Exists (180 m, Local) | 2.2 |
| Custom emotes distinct from speech | Exists (`/me`, gestures, `.me` style) | 2.4 |
| Narration not authoritative | Exists for players (always named); storyteller narration staff-only | 2.4 |
| OOC | Exists (`/ooc`, `(( ))`) | 2.4 |
| Party, Company channels | Exist | 2.3 |
| Event channels | Missing | 2.1 |
| History, tabs, filters, timestamps | Tabs and timestamps exist; history memory-only; no content filters | 2.5 |
| Controller use | Missing for chat | 2.5 |
| Moderation of public and private messages | Exists for relay lines; gaps for Discord and storyteller lines | 2.7, 2.8 |
| Companies kept, optional social layer beside | Companies complete; no social layer | 2.10 |
| Taverns with player bartenders serving players | Missing (NPC shift only; trade window as a stopgap) | 2.11 |
| Menus from provisioning | Possible through the home trader; no "menu" view | 2.12 |
| Seating | Classic chairs only | 2.11 |
| Room rental | Exists (home rooms) | 2.11 |
| Tips | Present but broken | 5.1 |
| Shop inventories | Exist (trader, stall) | 2.12 |
| Consignment | Missing | 2.12 |
| Commissions | Directed commissions exist | 2.12 |
| Offline sales without passive income | Player-to-player offline sales exist; NPC patrons are passive income | 2.12, 8 |
| Authoritative, auditable transactions | Yes for all item and gold moves | 3 |

## 5. Verified defects in existing functionality

### 5.1 Bard tips move no gold, but both sides are told they did

- **Where:** `src/trade/tavernSocial.js:46-54` checks the purse and sets the pose fields; it never calls
  `addGoldPieces`. The receiver's client says "{name} tips you {gold} gold for your playing." (`:85-88`,
  `tavernLaw.js:44`) and the comment at `:86` confirms nothing is paid.
- **Reproduction:** `node /tmp/claude-0/s/060960875889/scratchpad/tipProbe.mjs` (section 9) printed
  `{"before":100,"after":100,"lines":["You tip Bard 20 gold."],"pose":{"tt":"acct-b","tn":1,"tg":20}}`.
  In game: two online players in a tavern, one starts busking at the innkeeper, the other opens the innkeeper and picks
  "1 - Tip <name> 20 gold"; both purses stay the same.
- **Fix options:** make the tip a real transfer through the realm trade or a small account-service route with a
  request id (preferred, and reusable for tavern tips to a bartender), or change both texts to a gesture
  ("You toss a coin to ...") with no amount.

### 5.2 Player festivals: host name and cost are the client's word

- **Where:** `server-account/src/playerFestival.js:15-29` validates the host name's shape (`guestbookName`) but never
  compares it with the caller's character, and charges nothing; the 500 gold is deducted only by the client
  (`src/systems/festival/playerFestivals.js:107-118`).
- **Reproduction:** as a linked account, `POST /v1/festivals/host` with `{"mapId": <town>, "town": "X", "host":
  "AnyName", "name": "N", "text": "T"}` and the session secret; the pennant reads "Hosted by AnyName" and no gold leaves
  the realm record. (Read from code; not run against the local service.)
- **Impact:** impersonation on a public map mark; a free festival through a direct call. Both small on a friends
  server, but a tavern "announce opening" built on festivals would inherit them.
- **Fix:** take the host name from the caller's realm character, and charge through `prepareRealmRecord` in the same
  batch as the insert.

### 5.3 Discord Tavern lines cannot be reported or blocked by speaker

- **Where:** `src/net/discordTavern.js:31` pushes lines without `sg`; `ChatLog.reportLines` skips lines without `sg`
  (`src/net/chat.js:211`). Discord-side lines carry no `sub` (`server-account/src/discordIntegration.js:53`), so
  `ChatLog.hears` (`chat.js:148`) cannot drop them for a blocker.
- **Reproduction:** with a Discord channel configured, click a Discord speaker's name in the Tavern tab and choose
  Report: no stamped line exists to send. Block a game-side speaker: their Tavern lines are dropped (they carry `sub`);
  a Discord-side speaker cannot be blocked.
- **Fix:** see 2.8.

### 5.4 The relay does not enforce the code-of-conduct agreement

- **Where:** no `conduct` reference anywhere in `server/src` (`grep -rn conduct server/src` returns nothing); the
  gate lives in `src/net/chatSafetyHost.js`. The token already carries `conduct` (card
  `chat-safety-block-list-and-conduct`).
- **Reproduction:** a client that skips the card's intercept and sends `{t:'chat'}` frames is relayed normally.
- **Fix:** refuse chat frames from tokens whose `conduct` is older than `CONDUCT_VERSION`, after a relay version that
  understands the field, answering with a frame the client turns into the card.

### 5.5 Documentation drift (minor)

- `docs/GUIDE.md:171` lists "Tavern rounds, busking, tips" as a feature without noting tips are heard only.
- The `community-chat-channels-dice-and-emotes` card says the relay signs "masked (starred)" text; with
  `chatFilter: false` the text is unmasked. Both should be corrected when 5.1 is fixed.

## 6. The living tavern vertical slice: what exists for each step

| Step | Existing piece | Gap | Size |
|---|---|---|---|
| Configure an existing property as a public tavern | Home or hall with entry `public` (`homeLaw.js:3`, `hallLaw.js:12-14`); home title via the Bards' service | No "venue" flag, no open/closed state, no description field on `homes` (columns read at `homes.js:270`) | Small: one table keyed by `(map_id, building_key)` |
| Set a description and menu | Home trader stock with prices (Provisioning items) | No menu view that reads like a menu; no description | Small to medium |
| Assign a bartender | Home decorator grants (`migrations/0210_home_decorators.sql`) show the per-home grant pattern | No role that may sell from the owner's trader or serve | Medium: server checks on `/v1/market/buy`-like sale path |
| Announce opening | Player festival (town pennant, chat line, buff) | Per town, two hours, cost and name trusted (5.2); no "venue open" mark | Small if venue marks reuse festival marks |
| Others find it | Festival pennants, regional Traders board, homes list per town with title and entry | No "taverns open now" list | Small (reads the venue table) |
| Travel there | Normal travel, party travel | None | None |
| Sit | Classic chairs, networked | Decor chairs and six missing chair models | Small to medium |
| Order drinks | Buy from the home trader (authoritative); hand-to-hand trade with the bartender | No "order" flow (pick from menu, bartender confirms, item handed over, tip) | Medium |
| Chat locally | Local channel, RP Talk | Floors ignored; World is the default tab | Small |
| Attend a hosted gathering | Festival buff, rounds, busking, card tables | Host has no scene tools without a staff grant; no venue channel | Medium |
| Without staff | Everything above except storyteller tools | Moderation of a venue is the owner's entry setting only | Small (per-home ban list) |

## 7. Ranked improvements

Scored 1 (low) to 5 (high). Player value and complexity are judgements from the code read; moderation need is the
amount of new content or power that staff would have to watch.

### 7.1 Communication

| # | Improvement | Value | Complexity | Dependencies | Moderation | Maintenance |
|---|---|---|---|---|---|---|
| C1 | Remember the last chat tab; first-time default to Local in the world | 4 | 1 | none | 1 | 1 |
| C2 | Local hearing respects floors (same storey) and `/low` becomes a 3 to 4 m table voice | 4 | 2 | rp-talk bubbles use the same range | 1 | 1 |
| C3 | Per-tab filter row over `line.kind` (IC, OOC, actions, rolls, system) | 4 | 2 | none | 1 | 2 |
| C4 | Fix bard tips as a real, receipted transfer (5.1), reusable for tavern tips | 4 | 2 | a small account route with request id | 1 | 2 |
| C5 | Venue or event channel: a membership-scoped relay arm keyed by a venue id, stamped | 4 | 3 | venue table (L1), relay deploy | 3 | 3 |
| C6 | Answer `slowed` when a room or group budget drops a line | 2 | 1 | relay deploy | 1 | 1 |
| C7 | Make Discord Tavern lines reportable and blockable; rename the tab | 3 | 2 | account service | 2 | 2 |
| C8 | Relay enforces the conduct version (5.4) | 2 | 2 | relay deploy, version gate | 1 | 1 |
| C9 | Short session history that survives a reload (no whispers by default) | 3 | 2 | privacy decision | 2 | 2 |
| C10 | Controller: open chat on Local, gesture and quick-phrase wheel | 3 | 3 | pad layer | 1 | 3 |
| C11 | Relay-side range for `vol: 'low'` lines (privacy) | 2 | 3 | pose freshness on relay | 1 | 2 |

### 7.2 Living tavern vertical slice

| # | Improvement | Value | Complexity | Dependencies | Moderation | Maintenance |
|---|---|---|---|---|---|---|
| L1 | Venue record: an owner marks a home or hall as a public tavern with a name, a description (filtered), open/closed, and the trader as its menu | 5 | 2 | homes, filter, new table and route (two-place rule) | 3 (text) | 2 |
| L2 | "Taverns open now" list and map marks, reading L1 (festival marks as the model) | 5 | 2 | L1 | 1 | 1 |
| L3 | Menu view: the venue's trader stock shown as a menu with "Order" | 4 | 2 | L1, home trader | 1 | 2 |
| L4 | Bartender role: owner grants a character the right to sell from the venue trader and receive tips; sale settles to the owner, tip to the bartender, one batch, request id | 5 | 4 | L1, C4, market sale path | 2 | 3 |
| L5 | Seats: add decor-placed chairs and the missing chair models to `interiorCtx.chairs` | 4 | 3 | decor, `chairSeat.js` | 1 | 2 |
| L6 | Announce opening and host a gathering: a venue-scoped announcement (pennant on the building, chat line to the town) and a time-limited host grant for `/scene` and `/narrate` inside the venue | 4 | 3 | L1, storyteller law, 5.2 fix | 3 | 3 |
| L7 | Per-venue ban list and "ask to leave" for the owner | 3 | 2 | L1, home entry | 2 | 1 |
| L8 | Social circle beside Companies (regulars of a venue as the first use) | 3 | 4 | C5 | 3 | 3 |

Order of work: C1, C2, C4 (each independent), then L1, L2, L3, then L5 and L4, then L6, C5, L7.

## 8. Decisions for the owner

1. **Passive income.** Keep NPC patrons buying from offline traders (capped at 20,000 gold a seller a day), limit them
   to online sellers, or retire them in favour of player-to-player sales only?
2. **Private local speech.** Accept that Local and low-voice lines are readable by a modified client in the room, or
   move range filtering to the relay?
3. **Venue hosts.** May a venue owner set a scene and narrate inside their own property without a staff grant, with
   the same length limits and a visible "set by" line?
4. **Tips.** Real gold (needs a route) or a gesture with no amount?
5. **Social layer.** Is an uncapped circle beside Companies wanted, or should the Company cap of six rise instead?

## 9. Method

Commands run in this checkout (outputs quoted where used):

- `npm run codex -- help`, `npm run codex -- routes discord`, `npm run codex -- cards tavern`; cards read:
  `community-chat-channels-dice-and-emotes`, `chat-safety-*` (5), `rp-talk`, `rp-roleplay-tab`, `rp-dm-tab`,
  `guild-overhaul-overview`, `guild-item-vault-and-withdraw-grants`, `guild-rank-acts-and-silver-ledger-lines`,
  `homes-camps-guilds-and-territories`, `tavern-card-tables-seating-and-physics`, `kings-gambit-tavern-regulars-and-purses`,
  `climates-calories-provisions-taverns-and-rest-gate`, `online-coop-party-quest-trade-and-ally-cast`,
  `professions-market-auctions-and-orders`, `market-vendors-and-professions`, `living-world-ii-patrons-and-player-traders`,
  `merchant-counter-*` (4), `whole-shop-window`, `vendor-lost-client-settle-and-arrivals`,
  `peer-word-letters-and-worn-offers-overview`, `room-engine-and-hub-sharding`.
- `node --test tools/tavernService.test.mjs tools/tavernServiceServer.test.mjs tools/tavernChores.test.mjs
  tools/tavernFavor.test.mjs tools/tavernRoom.test.mjs tools/groupChatTalk.test.mjs tools/heartHitsChatTabs.test.mjs
  tools/dmTools.test.mjs tools/counterServer.test.mjs tools/counterStallTrade.test.mjs`: 86 tests, 86 pass.
- Tip probe (scratch file, not in the repo): imports `createTavernSocial` and `goldPiecesOf`, gives an entity 100 gold
  and tips a performing peer 20; output in 5.1.
- Earshot probe (scratch file): `inEarshot([0,0,0],[14,0,0], VOICE_RANGE.low)` and `inEarshot([0,0,0],[0,40,0])`;
  output `{"say":60,"VOICE_RANGE":{"shout":180,"low":15},"low14mAway":true,"say40mAbove":true}`.
- Searches: `grep -rn conduct server/src` (no result); gamepad references in chat modules (none); storage calls in
  chat modules (size, place and language prefs only); `isChairModel` callers (only `interiorContext.js`).

Not done: no browser session, no two-client test, no local service run of the festival route. Findings marked
Unverified need those before work starts.
