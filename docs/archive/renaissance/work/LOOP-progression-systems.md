# LOOP: progression, reward quality, system integration, technical health

Audit of `main` @ 55d9f966ec (2026-12-14). Read-only: no code was changed. Numeric combat balance is out of scope
(see `docs/archive/combat-audit/`); this document cites it where a loop depends on it. "Unverified" marks a claim that was not
traced to the end of its execution path.

Method: laws and services were read directly (`src/net/*Law.js`, `server-account/src/*.js`, `server/src/`), defaults
were checked against `src/mods/contentOff.js` and `selfhost/accounts.toml`, host files were grepped, not read whole.
Numbers below were computed from the constants (a few by importing the law in node).

## 1. System graph

"Stores" is the per-character Company Stores / professions store on the account service (`prof_stores`).
"Save" is the realm character record, stored unchecked on this server (`JUDGE_OFF = "on"`, `selfhost/accounts.toml:15`,
`server-account/src/bunnyfall.js:3-7`).

| System | Consumes | Produces | Who uses the output | Authority |
|---|---|---|---|---|
| Combat kills (dungeon, street, wilds) | time, gear condition | loot items, gold, Renown XP (`onlineWorld.js:511`), skill XP, Dusk Tokens in Cromwark/blight (`cromwarkHost.js:110-121`), Argent "find" rolls (`marksLaw.js` `find`) | everything below | loot rolled by the foe's owning client (`hostCombat.js:72`); Renown XP client-reported (`renownTracks.js:36-47`, no hourly bound since 2026-12-10) |
| Quests (all `quests.*` batches on) | time | gold, items, Renown XP (`onlineWorld.js:518`), Legend ranks (LG01-LG10) | Renown, Legend titles/auras | client |
| Character level (cap 45, `levelCap.js:2`) | XP | HP, skill caps | combat | client |
| Skills past 100 (soft 100, hard 200, `skillSoftcap.js:5-13`) | skill XP (x1 to x2 with Honor party mates, `skills.js:116`, `honorLaw.js:9-10`) | weapon blow/pace climb online (`weaponMastery.js:26-30`), ability unlocks (`combat/abilities/progress.js:33-35`) | combat | client |
| Renown (1-50, `renown.js`, `identityToken.js:42`) | Renown XP from kills and quests only | +3 HP/+2 MP a level online (`renown.js` `renownBonus`), Firmament stars (2 a level, `firmamentLaw.js:5,11`), Legend gates (`legendLaw.js:12`), Company territory XP (`playRoutes.js:360`), seat influence (`townSeatLaw.js:168,195`), calling work (`callingWorkLaw.js:26-28,72-75,91-93`) | Firmament, Companies, Legend, seats | client-reported |
| Firmament (`net/firmament/`) | stars (Renown) + craft points (1 per 8 craft ranks, `firmamentLaw.js:7,12-16`); respec burns Argents (`marksLaw.js` `firmament: 'burn'`) | combat stats; gathering yield/XP (`firmamentLaw.js:327-340`, read in `profHarvest.js:18-19`) | combat, gathering | account service |
| Gathering (mining, logging, herbalism, hunting, fishing) | time; Mining Society kit (gold) | materials into Stores, Argent "gather" rolls, harvest XP | crafting, provisioning, garrisons, Society contracts, mine ladder, mech, cannon, Nyx (no) | **server-rolled** (`profHarvest.js` `dice`), with Firmament, territory (+10%), seat levy, tides, critter pals and mine traits applied (`profHarvest.js:14-21,259-365`) |
| Mines and deep caverns | time, planks (shoring), kit | ores into Stores (150 veins a mine day, `mineVeins.js:8`), cavern boss | Society, kit ladder, mech, smithing | relay + account service |
| Mining Society | ores from Stores | Survey Seals (`societyLaw.js:9-13`), kit ladder rungs (`mineLadder.js:12-15`), mech steps (`mineMech.js:17-24`) | Seals: titles/aura only; rungs: mining speed; mech: a combat companion in caverns | account service |
| Crafting (smithing, building, outfitting, enchanting) | materials, gold fee | gear, furniture, Firmament life points, craft writs (3/day, Argents) | players, market | account service |
| Salvage / reforge | gear | materials (40% share, `salvageLaw.js:8`), Welkynd Shards (`items/reforge.js:25-60`) | shards: reforge, scry (`lootScry.js:10`), portal stones (`portalStone.js`), Nyx exchange (25/week, `nyxExchangeLaw.js:5-6`), Sentinel shop | shards are client items |
| Upgrade / temper | gear + 80% of the next tier's metal + 200 gold a tier (`upgradeLaw.js:6-7`) | better crafted gear; legendary and up are shut out (`temperLaw.js:9`) | combat | account service |
| Provisioning (pot, cauldron) | food, herbs, reagents (Grocers' pantry for gold) | dishes, potions, feasts at rank 75 (`provisionLaw.js:118,138`) | combat buffs | account service |
| Equipment condition / repair | gold at classic repair shops | condition | combat | classic, not audited here |
| Tavern work (Bards' College) | time (busking once per tavern per day, `bunnyServices.js:141`; tavern shifts uncapped) | gold, Favor (1 a song minute, 1 a drink; `tavernFavorLaw.js:12`, `tavernServiceLaw.js:11`), regional reputation | Favor shop, Bards' services | Favor is a number in the save (`tavernFavor.js:21-26`) |
| Favor shop | Favor | **Random Legendary (25), unbound**, titles (100/500), 5 shards (10), 3 potions (5) (`tavernFavorLaw.js:2-9`); renames/flourish (`bardServiceLaw.js:8`) | market, combat | account service mints from the save's number |
| Party | presence within 30 m (`honorLaw.js:1`) | Honor (1 per 10 min, max 48/day, `honorLaw.js:5,12`), x2 skill XP, +10% Renown a member (`renown.js` `RENOWN_PARTY_BONUS_PCT`) | Honor Shop, skills, Renown | **relay-computed** (`server/src/social/honor.js:8-17`) |
| Honor Shop | Honor | 5 unlocks, 116 Honor in total (`honorShopLaw.js:6-12`) | decor, aura | relay + signed proof (`honorShopProof.js`) |
| Housing and decor | gold (homes 5k-250k, `homeLaw.js:6-8`; pieces 20-400, `decorLaw.js:24-26`) | homes, guestbooks, Wayfarer Lantern fast travel | social, travel | account service |
| Company territory | members' Renown XP in the hall's region, decayed 1/0.5/0.25/0.125 by week (`territoryLaw.js:2-6`) | radius 6-34 px, +10% gathering yield inside, farm eligibility, blight hold (`blightLaw.js:51-55`), charters | farms, gathering, blight | account service from client Renown |
| City Charters | territory strengths of up to 3 Companies (`charterLaw.js:5-15`) | a larger outline, Charter garrison (60) | garrisons | account service |
| Company farms | 6,000 treasury gold each, max 3, territory (`farmLaw.js:5-8`) | daily food/herbs/hides/timber into Stores (6/3/2/4 a day, up to x4 with chores, `farmLaw.js:10-15,35`); Farming Mode beds on top (`docs/FARMING.md`) | garrison upkeep, provisioning, crafting | account service |
| Garrisons | treasury gold (300-1,500 a troop) + daily food/ingots/planks/herbs from Stores (`garrisonLaw.js:5-11`) | patrol walkers (cosmetic, `justice/garrisonPatrols.js`), march pushes blight back (`garrisonLaw.js:39-43`, `garrisons.js:53-60`) | blight | account service |
| Rodney's blight | grows 1.5 px a day (`blightLaw.js:5`) | foes +25% damage, Dusk Tokens inside | Dusk Token farming | account service |
| Company callings | Renown XP per region, treasury, Stores | treasury gold, Word, research tiers, leads (`callingWorkLaw.js`) | that Company only | account service |
| Town seats (upstream, `SEATS_OPEN = "on"`) | influence: watch, gates, Renown XP, writs, homes, raids, hunts (`townSeatLaw.js:158-200`) | seat holding, levy on gathering (`profHarvest.js:259`), tithe, titles | Companies | account service |
| Cromwark and Nyx | kills in the reach and the blight (1/3/6/12% by ring, `cromwark.js:66-68`), shards (25/week) | Dusk Tokens (items) | Nyx gear (1,005, bound), garments (40), titles/aura (105), Legend chapter (10) | client-minted; the account service keeps a found/spent tally for titles |
| Engine Fall (on since 2026-12-02) | presence at 00:30, 02:30 ... UTC (`engineFallLaw.js:6-7`) | Star Cinders (3 a wave, 10 the boss, max 22 a fall), Heart Cinder (25% on the boss) (`engineFallLaw.js:15-18,41`), spoils | Royal Caravan only | relay-signed receipts |
| Royal Caravan | 1.03M gold, 2,900 Star Cinders, 25 Heart Cinders over 20 tiers (`royalWagonLaw.js:12-19`) | wagon speed, security, homing | travel | account service |
| Elite dungeons (6-hour batches, `eliteDungeonLaw.js:4-7`) | presence | 5 Argents to the cleanser, 30 Dusk Tokens to each present account (`eliteDungeonLaw.js:15-18`) | Argents, Nyx | account service |
| Raids, serpent days | presence | Argents (30, 40), embers/stones (`accounts.js` `EMBERS_EARNED_SQL`), Renown | insignia shop, Argents | relay receipts |
| Imperial Argents (Marks) | faucets in `marksLaw.js:7-19` | spent on market fees, seats, heraldry, forts, Firmament respec; exchanged one-way at 8 gold (`marksLaw.js:21,100`) | gold economy | account service ledger |
| Merchant's Counter, overland trade | goods, time | gold, ledger titles | gold economy | account service |

## 2. Currency and sink table

| Currency | Main faucets | Sinks | Total sink depth | After the sinks are bought |
|---|---|---|---|---|
| Gold | loot (client), quests, Favor legendaries resold, trade, counter, Argent exchange | homes, decor, Royal Caravan (1.03M), farms (6k), garrisons, Society kit, repair, Firmament respec (10k, `firmamentLaw.js:261`), upgrade fees | open-ended | stays useful |
| Imperial Argents | raids 30, serpents 40, writs 3/day, craft writs 3/day, motherlodes 10, gathering 10% x 2-5, finds 5-15% x 1-4, elite dungeons 5 (`marksLaw.js:7-19`). Dead faucets: `gate` (Dagon breaches off), `eg` (Elite Breach off), `star` (Starfall is festival-only, see LOOP-07) | market fee/tax, seats, edicts, heraldry, forts, patrons, farm upgrades, Firmament respec; exchange to gold | open-ended (exchange) | the exchange keeps it a gold proxy |
| Favor | busking (1/min, once per tavern per day), tavern shifts (6 a shift, no cap) | legendary 25, titles 600 once, shards 10, potions 5, Bards' services 10-30 | open-ended (legendary, potions) | repeatable; see LOOP-01 |
| Honor | party time, max 48/day | 5 unlocks, 116 total | 116 (19.3 h of party time, 2.4 days at the cap) | **no sink**; the balance keeps rising |
| Dusk Tokens | Cromwark/blight kills, elite dungeons 30, shards 25/week, cannon | Nyx gear 1,005, garments 40, titles/aura 105, LG08 10 | about 1,160 | **no sink** |
| Survey Seals | Society contracts (40-130 each, +10% per Society rank, `societyLaw.js:9-13,67`) | 4 titles (3,250) + 1 aura (4,000) (`societyLaw.js:18-23`) | 7,250, cosmetic only | **no sink** |
| Star Cinders | Engine Fall, max 22 a fall, 12 falls a day | Royal Caravan tracks only | 2,900 (about 132 full falls) | **no sink** |
| Heart Cinders | 25% per Engine Fall boss | Royal Caravan security 8-10 and homing 4-5 | 25 (about 100 boss kills) | **no sink** |
| Embers/stones (insignia purse) | serpent kills (gates and Elite Breach off) | gatebreaker title 30, dagonfire aura 50 (`insignia.js:7-8`) | 80 | **no sink** |
| Welkynd Shards | salvage (unbounded), Favor | reforge, scry (3 + 500 gold), portal stones, Nyx exchange, Sentinel shop | open-ended | healthy |
| Renown XP | kills (max 225 at the cap, x1.7 in a party of 8), quests (975), raids (x3), serpents (x6) | none spent; it accrues to Renown 50 (2,318,660) and Legend 6-10 (+6,729,450) | 9,048,110 kept per track (`renown.js` `RENOWN_XP_KEEP`) | stops counting; still feeds territory |
| Company treasury | member deposits, calling contracts (1,200-2,500 x tiers) | farms, garrisons, Eyes (500), charter work | open-ended | healthy |

## 3. What works (preserve)

- **Gathering is the best-integrated loop.** The account service rolls every harvest and applies Firmament, territory,
  seat levy, tides, critter pals and mine traits in one place (`profHarvest.js:14-21,259-365`). Its output feeds
  crafting, provisioning, Society contracts, the kit ladder, the mech, garrisons and the Great Cannon. Keep it
  server-rolled and keep new yield modifiers there.
- **Welkynd Shards are a healthy cross-system currency**: one unbounded faucet (salvage) and several repeatable sinks
  (reforge, scry, portal stones, Nyx's weekly exchange). The weekly exchange cap (`nyxExchangeLaw.js:6`) is a good
  model for converting an unbounded faucet into a scarce currency.
- **The Firmament does not force crafting on fighters**: craft points only pay life-ring nodes (`firmamentLaw.js:172-180`),
  so a combat build never needs craft ranks. Keep that split.
- **Honor is computed by the relay**, with a daily cap and an AFK rule (`server/src/social/honor.js:8-17`,
  `honorLaw.js:2,12`). It is the one party reward a client cannot inflate.
- **Event receipts are signed** (Engine Fall `n1`, raids, serpents, elite dungeons): late or duplicate claims pay once.
- **Company chain farms -> Stores -> garrisons -> blight closes**: each step reads the previous one's output.
- **Renown XP is one upstream signal** for Renown, Firmament, Legend gates, territory, seats and callings, so a player
  sees one number grow. (Its narrowness is LOOP-04.)
- **Horizontal rewards are plentiful**: 101 titles and 22 auras exist (`identityToken.js` `TITLES`, `AURAS`), Legend
  1-10 chapters are all built (`src/quests/files/LG01.js`-`LG10.js`), decor and housing are open-ended gold sinks.
- **The foe damage door is unified**: `applyFoeDamage` (`src/combat/core/foeDoor.js:88`) is the only arithmetic for
  the dungeon (`dungeonContext.js:7047`), street (`exteriorFoes.js:622`) and guard (`cityGuards.js:549`) pools.
- **The test suite is broad and green**: 3,303 of 3,339 tests pass (35 skipped, 1 timing flake); see LOOP-12.

## 4. Findings

### LOOP-01 Favor buys unbound legendaries without a cap

- System: Bards' College tavern work, Favor shop.
- Files: `src/net/tavernFavorLaw.js:2-9`, `src/trade/tavern/favorLegendary.js:5-12`, `src/net/tavernServiceLaw.js:6-11`,
  `server-account/src/tavernService.js:44-46`, `server-account/src/tavernFavor.js:21-29`, `src/net/realmTradeLaw.js:21-22`.
- Evidence: a tavern shift pays `TAVERN_FAVOR_PER_DRINK = 1` for each of `TAVERN_ORDERS = 6` orders, with orders at
  least `TAVERN_ORDER_MIN_S = 20` s apart, so 6 Favor in about two minutes. A new shift may start as soon as the last
  is done; there is no daily count in `tavernService.js` or `tavernServiceLaw.js`. The `legendary` offer costs 25 Favor
  and `favorLegendary` mints a material-5 legendary weapon or armour piece, identified, with no `bound` flag (Nyx's gear
  sets `item.bound = true`, `nyxShop.js:44`). `boundRecord` (`realmTradeLaw.js:22`) therefore lets it onto the market.
  Twenty seeded mints valued 3,205-6,630 gold (average 4,187).
- Player impact: a legendary every 10-15 minutes of bartending, sellable. It undercuts loot rarity (legendaries are a
  boss-weighted drop, `lootRarity.js:165-170`), crafting (legendaries cannot be tempered, but crafted gear is the
  alternative they replace) and Nyx's gear, and it is the fastest gold faucet found in this audit.
- Root-cause solution: mark the Favor legendary bound (one line in `favorLegendary.js`), and give the offer a weekly
  limit counted on the account service from `tavern_service_txns` (the table already stores each purchase's result),
  with the number in `tavernFavorLaw.js`. Optionally cap tavern-shift Favor per UTC day.
- Dependencies/risks: players holding unbound Favor legendaries keep them (no save edits; `contentOff.js` rule). The
  `tavernFavor.test.mjs` cases need a new row.
- Verification: unit test that two legendary buys in one week answer a refusal; `boundRecord(favorLegendary())` is true;
  a market listing of one is refused `bound`.
- Severity: high (loop and economy).

### LOOP-02 Several currencies stop mattering once their shop is bought

- System: Honor, Survey Seals, Star and Heart Cinders, Dusk Tokens, embers.
- Files: `src/homes/honorShopLaw.js:6-12`, `src/net/mine/societyLaw.js:18-23`, `src/net/royalWagon/royalWagonLaw.js:12-19`,
  `src/items/lawShopRows.js:43-75`, `src/world/wild/nyxShop.js:48-51`, `src/net/insignia.js:4-13`.
- Evidence: section 2. Honor's whole shop is 116 points (2.4 days at `HONOR_POINTS_DAY_MAX = 48`); Seals 7,250 for
  five cosmetics; Star Cinders 2,900 and Heart Cinders 25 for the Royal Caravan's 20 tiers, after which Engine Fall
  still pays cinders (`engineFallLaw.js:41`) that buy nothing; Dusk Tokens about 1,160. No other sink reads these
  balances (`grep` for each currency outside its shop finds only display code).
- Player impact: the events that pay them (party play, Society contracts, Engine Fall every two hours, Cromwark) lose
  their reward for a capped player; Engine Fall keeps only its spoils.
- Root-cause solution: give each a repeatable, non-power sink in the vendor that already sells it: consumables
  (portal stones, scry charges, Royal-room decor, dyes), rotating cosmetics, or a weekly conversion into Welkynd Shards
  or Argents at a poor rate (the Nyx exchange is the model: weekly cap on the account service).
- Dependencies/risks: a conversion into Argents adds a gold faucet; capping it weekly keeps it bounded. Cosmetic work
  needs art.
- Verification: per currency, a law test that a capped account still has a valid purchase.
- Severity: medium.

### LOOP-03 Garrison troop types differ only in price

- System: Company garrisons.
- Files: `src/net/garrisonLaw.js:5-11,39-43,58-72`, `server-account/src/garrisons.js:47-62,158-170`,
  `src/justice/garrisonPatrols.js:102`.
- Evidence: the five troops cost 300-1,500 gold and 1-3 upkeep units a day. Every rule reads only counts:
  `marchPushPx(n)`, `marchLoss(n)`, `orderedTotal`, and patrol walkers per route count (`garrisonPatrols.js:102`).
  `troopOf(type)` is used only for the price and the upkeep. A Knight (1,200 gold, 2 food + 1 ingot a day) does what a
  Spearman (300 gold, 1 food) does.
- Player impact: the composition choice is a trap; the cheapest troop is strictly best. Ingots, planks and herbs in
  upkeep become pure drains.
- Root-cause solution: give each type one effect in `garrisonLaw.js` (knights push more per head, healers cut
  `MARCH_LOSS`, crossbowmen hold the edge longer, battlemages slow blight growth in the sector) and read it in
  `garrisonDay`/`marchPushPx`; or collapse to one troop type.
- Dependencies/risks: blight balance (`blightLaw.js:5,8`); existing garrisons keep their counts.
- Verification: unit tests on `garrisonDay` and `marchPushPx` per composition (no garrison law test exists today).
- Severity: medium.

### LOOP-04 Only combat grows Company land

- System: Renown, territory, charters, farms, callings, seats.
- Files: `src/net/onlineWorld.js:511,518`, `server-account/src/routes/playRoutes.js:360`, `src/net/territoryLaw.js:2-6`,
  `server-account/src/territory.js:11-36`, `server-account/src/farms.js`.
- Evidence: Renown XP is earned only by kills and quests (`renownKillXp`, `renownQuestXp`; no other `renownTracker.earn`
  caller). Territory strength is the decayed sum of members' Renown XP in the hall's region; full reach needs 200,000
  strength, about 106,700 XP a week at steady state (weights sum 1.875), or about 474 capped kills a week. Strength halves
  each week without play, and farms outside the shrunken territory are lost (`docs/GUIDE.md` Company farms row).
- Player impact: gatherers, crafters, farmers, traders and bards cannot help hold the land their work depends on; a
  small group that pauses for two weeks loses about 75% of its strength and possibly its farms.
- Root-cause solution: credit territory XP on the account service from work it already rolls (harvests in
  `profHarvest.js`, farm harvests, Society turn-ins, counter shifts), at a per-day bound, through the existing
  `creditTerritory`. Optionally slow the decay for small Companies.
- Dependencies/risks: blight hold and charter radius read the same strength; numbers need the owner's review.
  Server-side credit is also more trustworthy than client-reported Renown.
- Verification: a service test that a harvest in the region raises `company_territory.xp` and stops at the bound.
- Severity: medium.

### LOOP-05 Party play doubles skill growth

- System: Honor, skills.
- Files: `src/party/honorLaw.js:9-10,15`, `src/characters/skills.js:116`, `src/party/partyWorld.js:204-212`.
- Evidence: `honorSkillMultiplier` gives x1.5 with one mate and x2.0 with two, applied to every skill XP gain.
- Player impact: solo players raise skills (and so abilities, Firmament-adjacent stats, skill climbs past 100) at half
  the speed of a trio. With a handful of players online at different hours this pressures grouping for progression,
  not only for fun. It may be intended; it is recorded as a participation lever.
- Root-cause solution: owner decision. Options: cap it at x1.5, or apply it as rested XP that solo play also earns
  more slowly.
- Dependencies/risks: none technical.
- Verification: n/a.
- Severity: low (design).

### LOOP-06 Two parallel land systems apply to the same harvest

- System: town seats (upstream) and Company territory/charters (Bunnyfall).
- Files: `src/net/townSeatLaw.js:150-200`, `server-account/src/profHarvest.js:259` (levy), `src/net/territoryLaw.js:6`,
  `server-account/src/charters.js:22-63`.
- Evidence: seats are held by weekly influence (watch, gates, Renown XP up to 400 a week, homes, writs, raids, hunts;
  2,000 a week per account) and take a levy on gathering; territories are a radius from Renown XP and add +10% to
  gathering. Both read Renown XP, both mark the map, both modify the same harvest, and neither reads the other (the
  only link is `seatWeekOf` for week numbering, `territory.js:2`). The `gates` part of seat influence (up to 900 of
  2,000) cannot be earned while `dagonBreaches` is off (`contentOff.js:21`).
- Player impact: two land games to learn with overlapping inputs; part of the seat formula is unreachable.
- Root-cause solution: decide which is the land system. Either derive seat holding from territory/charter presence,
  or switch seats off and move their levy into territory. At least drop the unreachable `gates` term or switch it on.
- Dependencies/risks: seat history, sieges and titles are upstream content with migrations; a switch-off must keep
  saves (contentOff rule).
- Verification: n/a until decided.
- Severity: medium (design debt).

### LOOP-07 Starfall is switched off by the festival switch

- System: Starfall, Argents.
- Files: `src/net/starfall/starfallLaw.js:7`, `src/net/festivalLaw.js:5-9`, `src/mods/contentOff.js:23`,
  `src/net/marksLaw.js` (`star: { amount: 30 }`).
- Evidence: `starfallRuns = festivalOpen`, and `festivalAt` needs `witchesFestival` (false) and a date in the single
  2026-10-20 to 2026-11-08 window. Starfall never runs now, so the `star` faucet, `stars_held` and its UI are dead.
  Engine Fall reuses `starWaveSize` from the same law (`engineFallLaw.js:4,39`), so the law itself is still needed.
- Player impact: none visible, but a whole hourly event and a 30-Argent faucet exist only on paper.
- Root-cause solution: give Starfall its own `contentOff` switch, or note it as retired in `contentOff.js`.
- Dependencies/risks: none.
- Verification: `starfallRuns(Date.now())` follows the new switch.
- Severity: low.

### LOOP-08 Reward authority is uneven

- System: loot, saves, Renown, Favor, Dusk Tokens versus signed event receipts.
- Files: `src/combat/hostCombat.js:72`, `selfhost/accounts.toml:15`, `server-account/src/bunnyfall.js:3-7`,
  `server-account/src/renownTracks.js:36-47`, `src/world/wild/cromwarkHost.js:110-121`, `server-account/src/tavernFavor.js:21-29`.
- Evidence: online loot is generated by the client that owns the foe and shared through the body-loot frames
  (`src/net/bodyLoot.js:1-5`); the relay holds no loot law. Saves are stored unchecked (`JUDGE_OFF`). Renown XP is
  client-reported per 5,000 with no hourly bound. Dusk Tokens are minted into the pack on the client. The Favor balance
  lives in the save and the account service mints items from it. Meanwhile Honor, gathering, Society Seals, cinders,
  raids and serpents are server-decided with signed receipts.
- Player impact: on a friends' server, little. The cost is engineering: receipt and ledger work protects currencies
  whose neighbours (gold, items, Favor) are client-held, and any item minted server-side from a save number (LOOP-01)
  inherits the save's trust.
- Root-cause solution: document the trust model in `docs/notes/net.md` (what is server-decided and why), and prefer
  server-side mints only for things that are also server-counted (Favor counted from `tavern_service_txns`, not the
  save).
- Dependencies/risks: none for documentation.
- Verification: n/a.
- Severity: low (info for this server).

### LOOP-09 The foe death arm is still copied between the dungeon and street pools

- System: combat hosts.
- Files: `src/scenes/dungeonContext.js:7036-7110`, `src/characters/exteriorFoes.js:617-660`,
  `src/scenes/dungeonContext.js:415,5267,5557,5971,5990` ("exterior twin" comments).
- Evidence: the damage arithmetic is now one door (section 3), but after `applyFoeDamage` both pools repeat the same
  death sequence: bout floor, companion knock-out, revenant last stand and yield, `subdueFoe`, peer soul trap, Azura's
  Star, `reportPlayerKill`, `renownFoeDied`. They already differ: the dungeon gates revenant arms on
  `(!onlineRoom() || !isRoomFoe(foe))`, the street copy does not. The online foe-record handling (owner bounds, arrows
  held, heirs) is also twinned, by the files' own comments. `dungeonContext.js` has 22 "twin" comments.
- Player impact: a fix to kills (loot, renown, soul traps) has to land twice; drift shows up as host-specific bugs.
- Root-cause solution: move the death sequence into `src/combat/core/foeDeath.js` beside `foeDoor.js`, with the pool
  differences passed as deps, as R2 did for the door.
- Dependencies/risks: medium regression risk (soul traps, revenants, arena bouts); the combat-audit fix plan's lane S2
  owns this area.
- Verification: unit tests for the death sequence per mode, then a dungeon and a street kill in the browser.
- Severity: medium (technical).

### LOOP-10 The host budget does not watch `dungeonContext.js` and ratchets upward

- System: tooling.
- Files: `tools/worldBudget.json`, `tools/worldBudgetCheck.mjs:128-142`.
- Evidence: the check passes today (world.js 9,178 / 9,238 lines; worldModes.js 14,772 / 14,832; exterior.js 6,438 /
  6,498). Limits are the merge base plus 60 lines, so each branch may add 60 and the next branch starts from there.
  The absolute numbers in `worldBudget.json` (16,300 for world.js) are only used without git and are stale.
  `buildDungeonContext` (`dungeonContext.js`, 11,014 non-empty lines), named a host in `CLAUDE.md`, is not measured at
  all, nor `exteriorFoes.js` (2,221). Over the 12 days of history in this clone: world.js +184, worldModes.js +154,
  dungeonContext.js +66 lines.
- Player impact: none directly; it is how the hosts keep growing.
- Root-cause solution: add `src/scenes/dungeonContext.js` (and `src/characters/exteriorFoes.js`) to
  `otherNonEmptyLines`; refresh the absolute numbers; optionally make the allowance net-zero for branches that do not
  add a module.
- Dependencies/risks: none.
- Verification: `node tools/worldBudgetCheck.mjs` lists the new rows.
- Severity: low.

### LOOP-11 Many currencies, each shown only at its own vendor

- System: interface, economy.
- Files: `src/guilds/societyDesk.js:214` (Seals), `src/ui/starMenuWindow.js` (Cinders), `src/ui/decorPanel.js:933`
  (Honor), `src/ui/nyxWindow.js` (Dusk Tokens), `src/net/marksLaw.js:103` (Argents text).
- Evidence: at least eleven spendable balances (section 2). A search for a shared wallet or currency window in
  `src/ui/` found none (only `characterRespecWindow.js` mentions currencies). Unverified: a panel may exist under
  another name.
- Player impact: a player cannot see what they hold or what it buys without visiting each vendor; dead currencies
  (LOOP-02) go unnoticed.
- Root-cause solution: one read-only "Purse" section in the character window, built from the kit, listing each balance
  and where it is spent. Alternatively merge some (Seals and embers into titles bought with one account currency).
- Dependencies/risks: UI rules (`docs/UI.md`, `tools/uiCheck.mjs`); balances come from several routes.
- Verification: `node tools/uiCheck.mjs`; browser check.
- Severity: low.

### LOOP-12 Tests exist but no gate runs them, and the economy laws are untested

- System: tooling.
- Files: `package.json:17`, `tools/*.test.mjs`.
- Evidence: 382 test files (mines and caverns 59, POI 26, counter 19). `npm run check` runs lint, budget, routes, UI,
  quest, bestiary, codex and type checks and the build, but no `node --test`. No test imports `salvageLaw`,
  `upgradeLaw`, `repairLaw`, `temperLaw`, `renown.js`, `provisionLaw`, `territoryLaw`, `garrisonLaw`, `farmLaw`,
  `blightLaw`, `charterLaw`, `honorLaw`, `encounterLevel`, `skillSoftcap` or `weaponMastery`. Results in this audit:
  a sample of 32 files (418 tests: economy, events, combat, quests, trade) all passed; the full run is recorded below.
- Full run (`node --test tools/*.test.mjs`, node v22): 3,339 tests, 3,303 pass, 35 skipped, 1 fail. The failure,
  `royalRelay.test.mjs:180` "the relay asks once per account" (expected 1 post, got 0), passes when the file runs alone
  (25/25): it waits on `tick()` and is timing-dependent under a parallel run.
- Player impact: progression and economy rules can change without a failing check.
- Root-cause solution: add `"test": "node --test tools/*.test.mjs"` and run it in `check` (or a fast subset), and add
  small law tests for the files above, starting with the ones LOOP-01 to LOOP-04 would change.
- Dependencies/risks: run time (the full suite took about 6 minutes 15 seconds here); the timing-dependent royal relay test needs a
  deterministic wait first; a few tests may need `ARENA2_PATH` (unverified).
- Verification: `npm run check` fails on a broken law test.
- Severity: medium.

### LOOP-13 Network rates and probes

- System: relay traffic.
- Files: `src/net/online.js:134-137,317`, `src/net/wire.js:783-786,914`, `src/net/raidClaims.js:15` and the other
  `*_ME_POLL_MS`, `docs/FARMING.md` (farm observers), `tools/perfProbe.mjs`.
- Evidence: poses go at most 10 Hz while moving, down to 4 Hz in a crowd, batched by the relay every 50 ms; a room
  host streams changed foes at 5 Hz with a full frame every 2 s; event claim queues poll the account service at 1 s
  while a claim is pending; farm observers poll about once a second while a farm is in view (`FARMING.md`).
  `perfProbe.mjs` measures client FPS only (city, road, dungeon, jungle); no probe measures relay or account-service
  load with several clients.
- Player impact: none at the current player count; the 1 Hz farm polling is the one per-client steady load on the
  account service.
- Root-cause solution: none needed now. If load grows, move farm observation onto the relay (a room frame on change)
  and add a two-client relay probe.
- Dependencies/risks: none.
- Verification: n/a.
- Severity: info.

### LOOP-14 Level-cap engagement is mostly long vertical tracks plus cosmetics

- System: progression at level 45.
- Files: `src/net/renown.js`, `src/net/legendLaw.js:5-13`, `src/characters/skillSoftcap.js:9-13`,
  `src/net/farm/farmWorkLaw.js:2-7`, `src/net/royalWagon/royalWagonLaw.js`, `src/net/mine/mineMech.js:17-24`.
- Evidence (vertical): Renown 50 needs 2,318,660 XP, about 10,300 kills at the 225-XP cap solo; Legend 6-10 another
  6,729,450 (about 30,000 kills); skills 100-200 cost x2-x4 per point; Firmament 98 stars from Renown. Enemies stop
  growing at level 22 (combat audit ENM-01), so these tracks add power against content that no longer scales.
  Evidence (horizontal): 101 titles, 22 auras, Legend chapters, Society titles, farm titles (Sheaf Sovereign needs 45,000
  work at 400 a day: at least 113 days), the Honor Shop, housing and decor, the Royal Caravan (1.03M gold), the mech
  (17,300 iron over 8 steps). Time gates: Engine Fall every two hours at fixed UTC times, elite dungeons every six hours,
  serpent every two game days, busking once per tavern per day, 3 writs and 3 craft writs a day, 3 calling contracts a
  day, 48 Honor a day, 25 shards a week to Nyx, seat influence weekly.
- Player impact: plenty to do, but the power tracks are grinds against flat content, and several reward currencies end
  (LOOP-02). Fixed-time events suit a group that is online together; others miss them.
- Root-cause solution: depends on the combat plan's enemy scaling. In this area: repeatable sinks (LOOP-02) and
  non-combat routes into the shared goals (LOOP-04).
- Dependencies/risks: combat-audit fix plan.
- Verification: n/a.
- Severity: info.

### LOOP-15 Smaller mismatches

- Provisioning feasts: `docs/PROVISIONING.md` says a feast buffs the Company members present and "one feast a hall a
  day"; the built rule is "made at a Company hall, rank 75, four ingredients" with no daily limit
  (`provisionLaw.js:118,138`; the doc's own "As built" section says so), and sharing goes to nearby party mates through
  the classic feast path (`professionsBootWorld.js:351`, `cookItems.js:116-122,160-164`). Unverified: whether a
  pot feast's spell is accepted by the receiving end (`takeFeastGift`, `cookItems.js:101-106`, names only classic
  dishes).
- Company farms produce twice: passive daily yield plus Farming Mode beds ("Passive Company farm production remains in
  place during this first version", `docs/FARMING.md`).
- The Hearthfire aura is listed both in the Honor Shop (`honorShopLaw.js:9`) and in `INSIGNIA` with currency `honor`
  (`insignia.js:11`), which `buyInsignia` refuses (`accounts.js:293`): a display-only duplicate.
- Severity: low.

## 5. Top 5 improvements (one PR each, ranked by benefit against complexity and risk)

1. **Bound and weekly-limited Favor legendary** (LOOP-01). Files: `src/trade/tavern/favorLegendary.js` (set
   `bound`), `src/net/tavernFavorLaw.js` (`FAVOR_LEGENDARY_WEEK_MAX`), `server-account/src/tavernFavor.js` (count this
   week's legendary rows in `tavern_service_txns` before the batch), `src/net/accountClient.js` (refusal words),
   `tools/tavernFavor.test.mjs`, `CHANGELOG.md`. Low risk, high benefit.
2. **Run the tests in `npm run check` and watch every host** (LOOP-10, LOOP-12). Files: `package.json` (`test` script,
   added to `check`), `tools/worldBudget.json` (`otherNonEmptyLines` for `src/scenes/dungeonContext.js` and
   `src/characters/exteriorFoes.js`, refreshed absolutes), new `tools/economyLaws.test.mjs` covering `territoryLaw`,
   `garrisonLaw`, `farmLaw`, `blightLaw`, `honorLaw`, `salvageLaw`, `upgradeLaw`. No gameplay risk.
3. **Garrison troops with one role each** (LOOP-03). Files: `src/net/garrisonLaw.js` (role numbers, `garrisonDay`,
   `marchPushPx`, `marchLoss` reading composition), `server-account/src/garrisons.js` (pass troops to the push),
   `src/ui/socialPanel.js` (guildGarrisonNodes: the role line), `tools/economyLaws.test.mjs`, `CHANGELOG.md`.
   Low-medium risk; touches blight balance.
4. **Territory credit from server-rolled work** (LOOP-04). Files: `src/net/territoryLaw.js`
   (`TERRITORY_XP_PER_HARVEST`, daily bound), `server-account/src/profHarvest.js` and `server-account/src/farmGardens.js`
   (call `creditTerritory` after a credited harvest in the hall's region), `server-account/src/territory.js` (daily
   bound per character), a service test, `CHANGELOG.md`. Medium complexity, high benefit for non-combat players.
5. **Shared foe death sequence** (LOOP-09). Files: new `src/combat/core/foeDeath.js`, `src/scenes/dungeonContext.js`
   (`damageFoe` death arm, about 70 lines out), `src/characters/exteriorFoes.js` (`damageFoe` death arm),
   a new `tools/foeDeath.test.mjs`, codex card update for the combat core. Medium risk (soul traps, revenants, bouts);
   coordinate with the combat fix plan's lane S2.

Next after these: repeatable sinks for Honor, Seals, Cinders and Dusk Tokens (LOOP-02), a Purse view (LOOP-11), and
the seat/territory decision (LOOP-06).
