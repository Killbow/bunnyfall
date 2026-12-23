# Bunnyfall guide

The short version of how this repo works. Read this first, query `npm run codex` (or the `codex` MCP server in
`.mcp.json`) second, and inspect the target modules from there.

Bunnyfall is a self-hosted fork of DFO Online (Daggerfall in the browser) for a small group of friends. It is live at
https://dagg.campfirerp.com/play/ and runs on the owner's Linux box.

## The three pieces

| Piece | Where | What it does |
|---|---|---|
| Client | `src/`, `index.html`, `play/` | The game, in the browser. Also wrapped by the desktop app in `app/`. |
| Relay | `server/src/` | Live multiplayer: who is where, chat, shared world events. |
| Account service | `server-account/src/` | Everything kept: accounts, homes, decor, guestbooks, guilds, boards. SQL migrations in `server-account/migrations/`. |

On the box, Caddy (`selfhost/Caddyfile`) sends `/relay` to the relay, `/v1` and `/accounts` to the account service,
`/updater` to the owner's update door and everything else to the built game in `dist/`. Both servers run on
wrangler's local runtime through `selfhost/start.mjs`, configured by `selfhost/relay.toml` and `selfhost/accounts.toml`.
Their data lives in `data/` (not in git). The `wrangler.toml` files in `server/` and `server-account/` are upstream's
originals: do not edit them.

The client finds the servers from the page's own address (`src/net/selfHost.js`), falling back to the domain.

## Working on it

- `npm run dev` runs the game with hot reload. Run `node selfhost/start.mjs` beside it for the servers.
- Game data: `sh tools/fetch-data.sh` puts ARENA2 at `/home/claude/dfdata/arena2`. Set `ARENA2_PATH` to it for
  anything that reads the game's files. It never goes in the repo.
- There is no CI gate. `npm run check` runs the test suite (`npm test`, all `tools/*.test.mjs`) with the other
  checks; `tools/*Probe.mjs` are small browser or node probes. Trying a change in the game still matters.

## Using and updating codex

`tools/codex/` exposes the same live index and 798 reference cards over MCP (`.mcp.json`, server name `codex`) and the terminal (`npm run codex -- <cmd>`):

- `npm run codex -- module <path>`: exports, imports, inbound callers, and line or binding counts.
- `npm run codex -- routes [filter]`: `/v1/*` HTTP routes, WebSocket room frames, and save hooks with `file:line`.
- `npm run codex -- schema [filter]`: SQLite D1 tables, columns, indexes, triggers, migrations, and room keys.
- `npm run codex -- cards <query>` / `npm run codex -- card <slug>`: search or read `<= 250`-word reference cards (or pass an older `bible/...` comment path to `npm run codex -- bible <path>`).
- `npm run codex -- dfu-fetch` then `dfu-search <query>` / `dfu-read <File.cs:start-end>`: search or read classic Daggerfall Unity C# scripts in `.cache/dfu-scripts/`.
- `npm run codex -- diff main HEAD`: list cards affected by your branch (`impactedCards`) and new modules without a card (`uncoveredFiles`).

When your PR changes an invariant, route, SQLite table, or file path covered by a card (or adds a new subsystem), update or create `tools/codex/cards/<slug>.md` via `codex_card` (`action: "write"`) or `npm run codex -- card <slug> --write <draft.md>`, then run `npm run codex:check`.

## Shipping

Before a push:

1. `npx eslint <changed files>`
2. `npm run build`
3. If a server file changed, a wrangler dry run for each service:
   `node server/node_modules/wrangler/bin/wrangler.js deploy --dry-run --outdir <scratch>/relay -c selfhost/relay.toml`
   and the same with `selfhost/accounts.toml`.
4. English text: run `node tools/l10nExtract.mjs` so `locales/en/Port_Strings.csv` matches.

Commit to `main` and push. Every push to `main` also builds and publishes the desktop app
(`.github/workflows/release-desktop.yml`), but a change to `app/` only reaches players with a new desktop release.

A change that touches the relay or account service needs a server update on the box: `./selfhost/update.sh`, or the
↻ button in the main menu when signed in as Killbunny. A client-only change is live after the same update, since it
rebuilds `dist/`. Never edit files on the box itself.

## Archived notes

`docs/archive/` keeps finished or paused work logs, read-only: the gameplay renaissance (`renaissance/`, its
`DECISIONS.md` still lists questions for the owner), the combat audit (`combat-audit/`), the older plans and
specs (`superpowers/`), the UI unification log, the crafting rework draft and the Sifrit analysis. Code comments
still point into them for background. New notes go in `docs/notes/<area>.md` or a codex card, not here.

## Rules that matter

- **The hosts do not grow.** `bootWorld` (`src/scenes/world.js`, 35k lines), `createWorldModes`, `buildDungeonContext`,
  `bootExterior` and the relay's `Room` are huge knots. New behaviour goes into its own module, and the host gets a
  line or two to wire it. Do not read these files whole: grep for the name you need.
- **Text:** write English as `t('some.key', 'English words')`, then run `node tools/l10nExtract.mjs`.
- **Interface:** one implementation per window, in every theme. Build from the kit (`src/ui/kit/kit.js`), read
  `var(--ui-*)` tokens, and never branch on the theme. `docs/UI.md` is the guide; `node tools/uiCheck.mjs` holds the line.
- **Network fields:** anything new on the wire passes through the validators in `src/net/wire.js`.
- **A new account-service route goes in two places.** The handler in `server-account/src/index.js` AND the `ROUTES`
  list in `server-account/src/service.js`. The service turns away any path not in that list as `not-found` before the
  handler runs, so a route only in `index.js` never works, with no error anywhere. On 2026-11-05 this had silently broken
  the account vault, the Dusk Token count, player festivals, guestbooks and the great cannon. Run
  `node tools/routesCheck.mjs` after adding a route: it lists anything `index.js` handles that `ROUTES` lacks, and any
  `/v1/...` path the client calls that neither the account service nor the relay serves.
- **Test a server feature against the real service, not only its functions.** `BUNNYFALL_DATA=/tmp/bf node
  selfhost/start.mjs` runs both servers locally (migrations included); make a guest with
  `POST /v1/auth/guest {"terms":true,"privacy":true}` and call the route with its `secret` as a Bearer token.
- **Content switched off** (Phase 2) is one list, `src/mods/contentOff.js`, read by the client and the relay. Flip
  a flag to bring a piece back.
- **Credits stay:** `LICENSE`, the authors in `src/ui/credits.js` and `vendor/`.
- **Comments stay short** (`node tools/plainText.mjs`: at most 8 prose lines a block; JSDoc type lines do not count). Longer
  design and balance notes go in `docs/notes/<area>.md`, one section per file, and the file's header points there.
- **Fork changes are tagged.** `grep -rn BUNNYFALL src server server-account app` finds them. Comments quoting "Mac"
  are the upstream owner, not us.

## How a feature is shaped

Most online features follow the same path. The guestbook is the plainest example:

1. **Law**, pure and shared by both ends, in `src/net/`: `guestbookLaw.js` (line length, how many are kept, the
   signing gap). No DOM, no network, no clock.
2. **Server**, in `server-account/src/`: `guestbook.js` holds the rules, a route in `index.js`
   (`/v1/homes/guestbook/sign` and `/read`), and a migration (`0186_guestbook.sql`).
3. **Client API**, in `src/net/accountClient.js`: one method per route, plus the words for each refusal.
4. **Client module**, in `src/homes/guestbook.js`: the door rows and what pressing them does.
5. **Wiring**: a line in `world.js` (passes the api) and in `worldModes.js` (adds the door rows). Nothing more.

Features with no server part skip steps 2 and 3. The tavern is `tavernLaw.js` (in `src/trade/tavern/`) plus
`src/trade/tavernSocial.js`, with its pose fields added to the wire.

Adding a DFU mod: `node tools/importDfmod.mjs <file.dfmod>` unpacks it into `vendor/<mod>/`. Asset-only mods are mostly
done by that; its quest scripts become quest files (switch `quests.<mod>`, off until `contentOff.js` names it). A mod's C# is ported by hand into `src/` and wired like the other vendored mods. Add its licence and
authors to `src/ui/credits.js`.

## Where Bunnyfall's own things live

| Feature | Files |
|---|---|
| Quests: every quest is a file (stages, conversations, objectives, party credit and group talk, shared moments); the classic, mod and questline quests are translations of their scripts, each proven by round trip; one switch a batch (`quests.*` in contentOff) | `src/quests/files/` (one quest a file; `node tools/questFileList.mjs` after adding one), `src/quests/questLaw.js` (the law), `compile.js`, `actions.js`, `conversation.js`, `talkDoor.js`, `groupTalk.js`, `partyCredit.js`, `moments.js` with `server-account/src/moments.js`, `translate.js`; tools `questCheck.mjs`, `questWalk.mjs`, `questTranslate.mjs`, `questBatches.mjs`; card `quest-system-overview` |
| Regional quests (ten hand-placed givers a region, each quest its own mechanic; one switch a region: `quests.daggerfall`, `quests.sentinel`, `quests.wayrest`, `quests.alikr`, `quests.glenpoint`, `quests.dwynnen`, `quests.satakalaam`, `quests.ilessan`) | `src/quests/files/RQ<region><n>.js`, `tools/regionQuestSites.mjs` (finds giver houses that are the same house with and without the town packs, and checks the files' ones), `tools/regionQuests.test.mjs`; card `regional-quests` |
| Guild jobs: thirty random quests for the classic guilds where Daggerfall's pools run dry (Fighters ranks 5-9, Mages 4-9, Thieves 3-8, Dark Brotherhood 6-9, temples 3-8, knightly orders 2-5), offered by the guild's own "Get quest" (switch `quests.guildwork`) | `src/quests/guildwork/` (the scripts and `QuestList-Guildwork.txt`, registered by `guildworkList.js`), `src/quests/files/GW*.js` (their quest files, from `tools/questTranslate.mjs`), `tools/guildwork.test.mjs` (every branch walked), `tools/guildworkProbe.mjs` (starts all thirty in the game); card `guild-jobs` |
| Forts of Daggerfall (mod setting `fortsofdaggerfall`, on by default and forced on online): 224 forts through the world-data door, held back near cities, in the Wrothgarian Mountains and on rivers; the C# fort builder ported | `src/mods/forts/fortSites.js` (fit rules), `src/world/forts/` (`fortPixel.js` places a fort, `fortLevel.js` and its parts build it, `fortKit.js` boxes to meshes), `vendor/fortsofdaggerfall/` (`WorldData/`, `Layouts/`, `sites.json`), `tools/fortSitesCheck.mjs`, `tools/fortBuildAll.mjs`; card `forts-of-daggerfall` |
| Forts of Daggerfall people: garrisons, archers, ballista crews, named lords and their heads, cages and hounds, the Bounty Warden in the Hunters' Lodge, town soldiers (own setting `TownSoldiers`) | `src/mods/forts/people/` (`fortPeopleLaw.js` rules; balance notes in `docs/notes/forts-of-daggerfall.md`, `fortGarrison.js` the world addon, `fortWorld.js` wiring, `bountyWarden.js`, `fortBallistas.js`, `townSoldiers.js`), `public/art/forts-of-daggerfall/`, `tools/fortPeople.test.mjs`; card `forts-of-daggerfall-people` |
| Duty Finder: instanced linear dungeons for up to four, queued at the Hunters' Lodge clerk, 8 runs a day, drops on every run | `src/net/duty/dutyLaw.js` rules, `server-account/src/duty.js` (routes `/v1/duty/*`), `src/world/duty/dutyLocation.js` the run's dungeon, `src/systems/duty/` (foes, host, wiring, words), `src/ui/dutyFinderWindow.js`, bosses `src/bestiary/enemies/duty-*.js`, `tools/duty.test.mjs`; balance notes in `docs/notes/duty-finder.md`; card `duty-finder` |
| Dusk Dungeons: a Dusk Amulet (50 Dusk Tokens, any Mages Guild) burned in a dungeon opens a harder private copy for the party with Duskglass veins and Dusk Cores; Duskglass gear is a step past Daedric | `src/net/dusk/duskLaw.js` rules, `server-account/src/dusk.js` (routes `/v1/dusk/*`), `src/world/dusk/` the copy and its foes, `src/systems/dusk/` (host, wiring, words), `src/ui/dusk/duskBurn.js`, `src/items/duskAmulet.js`, `src/items/duskglassGear.js`, `tools/dusk.test.mjs`; numbers in `docs/notes/dusk-dungeons.md`; card `dusk-dungeons` |
| Street crimes: mugging townsfolk and protection money from shopkeepers (Steal mode with a weapon out), Moon Sugar sold to townsfolk or stirred into a tavern keg (switch `streetCrimes` in `contentOff.js`) | `src/justice/street/` (`streetLaw.js` rules, `streetCrimeHost.js`, `streetCrimeWiring.js`, `streetWords.js`), `src/items/moonSugar.js` (template 734), hooks in `src/talk/townTalk.js` and `worldModes.js` (`streetCrimeTarget`), `tools/streetCrime.test.mjs`; numbers in `docs/notes/street-crimes.md`; card `street-crimes` |
| Daily Road: three errands a UTC day an account (fight, craft, town) read from records the game keeps, paid in Imperial Argents, one swap a day; the "Today's errands" panel on Notices of the Realm with a "Your road" line | `src/net/dailyRoad/dailyRoadLaw.js` rules, `server-account/src/dailyRoad.js` (routes `/v1/daily/*`, migration 0276), `src/systems/dailyRoad/` (host, words), `src/ui/realmPanels.js` (panels on the board), `tools/dailyRoad.test.mjs`; numbers in `docs/notes/daily-road.md`; card `daily-road` |
| Forts of Daggerfall quests (content switch `quests.fortsofdaggerfall`, on): Marshals in palaces, fort rows in the givers' pools, conquest, Duke Vocco's main quest and the Sword of Vocco | `src/mods/forts/quests/` (`fortQuestLaw.js` rules; balance notes in `docs/notes/forts-of-daggerfall.md`, `fortQuestActions.js` and `fortMainQuestActions.js` the script lines, `fortQuestWorld.js` the world side, `fortQuestOffers.js`, `fortMarshal.js`), `src/quests/files/FOD*.js`, `tools/fortQuests.test.mjs`; card `forts-of-daggerfall-quests` |
| Forts of Daggerfall traps (settings `Traps`, `Gimmicks`, `SecondWays`, `Entrances`, `Ladders`, off; each needs Dungeon Systems on): murder holes, rotten walks and floors, barricades, caltrops, rolling barrels, secret caches, darts, logs, powder kegs, posterns, ropes, breaches, styled cellar entrances, the winched portcullis, snapping ladders | `src/mods/forts/traps/` (`fortTrapLaw.js` rules; balance notes in `docs/notes/forts-of-daggerfall.md`, `fortTraps.js` the world addon, `fortTrapParts.js` the Dungeon Systems parts), `src/world/forts/fortTrapBuild.js`, `tools/fortTraps.test.mjs`; card `forts-of-daggerfall-traps` |
| Cinema mode: the world with no character creation, name prompt, HUD or interface, for pictures and film (`?world&cinema&region=...&loc=...&tod=...`) | `src/scenes/cinema.js` (flags, hidden page, `window.__cinema` camera and recorder), `tools/cinema.mjs` (`stills` from a spots file, `film` a keyframed flight to WebM, `bake` a scene); card `cinema-mode` |
| The intro film: baked game scenes rendered offline and cut to the theme | `src/scenes/capture.js` (bake), `tools/introRender.mjs` and `tools/introRender/` (renderer), `tools/introWalkers.mjs`, `tools/introFilm.json` (shots); output `src/assets/intro/film.webm`; card `intro-film` |
| Wild critters: harmless creatures wandering outside towns, fed with fresh food once a day (switch `critters` in `contentOff.js`) | `src/world/critters/` (law, art, host), `public/art/bunnyfall-critters/`, `tools/critterSprites.mjs` (sheets to strips), `tools/critters.test.mjs`; lab `critters.html` (`src/tools/critterLab.js`, probe `tools/crittersLabProbe.mjs`), world probe `tools/crittersProbe.mjs`; card `wild-critters` |
| Wayside finds: broken carts, fallen travellers, camps, half-buried chests and graves beside the roads, rolled per road map square each game week, searched once per character; waymarkers at junctions naming the towns down each road (switch `wayside` in contentOff) | `src/world/wayside/` (`waysideLaw.js` rules, `waysideHost.js` the world addon, `waysideWords.js`), `tools/wayside.test.mjs`; card `wayside-finds` |
| Redrawn walkers: new art for the walking townsfolk (archives 381-398, 451-456), repainted over the classic walk poses | `src/characters/walkerArt.js` (the archive list, installed from `src/scenes/shared.js`), `public/art/bunnyfall-walkers/`, `tools/walkerSprites.mjs` (`pose` sheet for the image tool, `slice` back to frames); card `redrawn-walkers` |
| Overland trade: land goods bought at a Wagon Yard, hauled by wagon, sold in a city; linked regions, cargo lock, hold-ups, rumors | `src/trade/overland/`, `src/ui/tradeWindow.js`, card `overland-trade-overview` |
| Engine Fall: a red star every two hours, a gathering vote for the site, four waves in a 20 m circle, then the Orrery Heart (switched on in `contentOff.js` since 2026-12-02; Star and Heart Cinders through signed `n1` receipts) | `src/net/engineFall/` (laws, receipt, patterns), `server/src/world/engineFall.js` (relay part), `server-account/src/engineFall.js` (migration 0233), `src/systems/engineFall/` (host, waves, Heart, shards, rewards), `src/ui/engineFall/engineTracker.js`, `src/audio/engineAudio.js`; cards `engine-fall-*` |
| Royal Caravan (key `royal`, once the Royal Wagon): a bound fourth wagon from capital yards; speed, security and homing-star tiers on the account, bought at the Star Reader; its procedural model, four-horse layout, room with the game's sky through the dome and turning Star Reader, whose menu reads tonight's sky (a decorative chart) and turns on Stargazing; furnished with the decorator anywhere, as a house, with five royal pieces and the Honor Shop (switch `royalWagon` in `contentOff.js`, on; the overland hold-up waits for PR #324) | `src/net/royalWagon/royalWagonLaw.js`, `src/travel/wagonKinds.js`, `server-account/src/royalWagon.js` (migration 0234), `src/systems/royalWagon/` (state, host, homing star, `royalRoomDraw.js`, `starReading.js`), `src/ui/starMenuWindow.js`, `src/ui/starReaderMenu.js`, `src/ui/starChartWindow.js`, `src/world/constellations.js`, `src/world/starReaderModel.js`, `src/world/royalRoomModel.js`, `src/world/royalCaravanArt.js`, `tools/bakeRoyalWagon.mjs`; the world (phase D: `src/travel/royalRoad.js`, `src/systems/royalWagon/royalWiring.js`, `src/world/horseCaparison.js`, relay `server/src/world/royalDeed.js` and `royalRoomGate.js`); furnishing `src/world/royalDecorModels.js`, `src/world/royalDecorArt.js`; screenshots `tools/royalWagonProbe.mjs` and `tools/royalCaravanShots.mjs` (`--phase=b`); cards `royal-wagon`, `royal-caravan-furnishing`, `royal-caravan-world`, `royal-caparison` |
| Camps: a camping kit's tent kept as a camp and decorated (100 pieces, free, until packed) | `src/net/campLaw.js`, `server-account/src/camps.js` (migration 0207), stood and furnished through `src/homes/homeYards.js` |
| Seven new guilds and their halls (online only) | `src/net/bunnyGuildLaw.js`, `src/systems/guild/bunny*.js`, `src/guilds/bunnyHallBanners.js`, `src/ui/hallAutomap.js` |
| Guild hall interiors (house stripped, each guild's trade furnished about the clerk) | `src/guilds/bunnyHallFurnish.js`, wired in `src/scenes/interiorContext.js` |
| Raid camps, waves gathering and marching in, smoke over camps and burning houses | `src/worldEvents/raidMuster.js`, `src/worldEvents/raidMusterHost.js`, wired in `src/worldEvents/raidingParties.js` and `world.js` |
| Emperor's statue at Daggerfall's north gate | `src/world/emperorMemorial.js`, `public/art/bunnyfall-npcs/` |
| Wrothgarian Mountains as the reach of Cromwark (no PvP, haze counter, desolate towns, Dusk Tokens and shop, purple border) | `src/world/wild/cromwark.js` (switch and numbers), `cromwarkTowns.js`, `nyxShop.js`, `src/world/wild/cromwarkHost.js`, `src/ui/nyxWindow.js`, `server-account/src/nyx.js` |
| Company territories on the held map, +10% yield inside your own (grown by members' Renown in the hall's region) | `src/net/territoryLaw.js` (numbers), `src/guilds/companyTerritory.js`, `src/ui/territoryMapInk.js`, `server-account/src/territory.js`, migration `0197_company_territory.sql` |
| City Charters (up to 3 Companies holding a regional capital; outline on the held map, Charter section on the Company page) | `src/net/charterLaw.js`, `server-account/src/charters.js`, migration `0198_city_charters.sql`, `src/guilds/companyTerritory.js`, `src/ui/socialPanel.js` (guildCharterNodes) |
| Rodney's blight (spreads daily round Cromwark, held by territories, pushed back by raids; purple enemies +25% damage and Dusk Tokens inside) | `src/net/blightLaw.js` (numbers), `src/guilds/rodneyBlight.js`, `server-account/src/blight.js`, migration `0199_rodney_blight.sql`, `src/ui/territoryMapInk.js` (paintBlight), `src/world/wild/cromwark.js` (blightHere, foeDamageMult) |
| Mines in the wilds (shared caves, holes, cave veins, shoring with planks, warnings, collapse and seal; the owner's entrance model) | `src/net/mine/` (sites, layout, veins, brain, wire), `src/world/mine/` (model, location, art), `src/systems/mine/` (host, client, mouths), `server/src/world/mine.js`, `tools/mineArtBake.mjs`; card `caverns-mines-overview` (deep caverns, hall kinds, ropes, foe leash: `caverns-cavern-plan-and-shape`; the cavern boss in the den, `src/net/mine/mineWidow*.js`, `src/systems/mine/widow*.js`, `server/src/world/mineWidow.js`: `caverns-vaskarra-the-ore-widow`; the Society's four upgrades, `src/net/mine/mineLadder.js`, `server-account/src/mineLadder.js`, the token's `mk`: `caverns-kit-ladder`; the mech companion, `src/net/mine/mineMech.js`, `src/party/mech*.js`, `server-account/src/mineMech.js`: `caverns-mech-companion`) |
| Garrisons and patrols (Company guard, Charter garrison; daily upkeep from the Company Stores; patrol walkers on set routes; march pushes the blight) | `src/net/garrisonLaw.js` (numbers), `server-account/src/garrisons.js`, migration `0200_garrisons.sql`, `src/justice/garrisonBook.js`, `src/justice/garrisonPatrols.js`, `src/ui/socialPanel.js` (guildGarrisonNodes) |
| Company farms (map farms bought inside the territory, daily harvest into the Company Stores, member chores at the farmhouse door, lost when the territory shrinks) | `src/net/farmLaw.js` (numbers), `server-account/src/farms.js`, migration `0201_company_farms.sql`, `src/guilds/farmBook.js`, `src/guilds/farmDoor.js` (the door's chore row and question), `src/ui/socialPanel.js` (guildFarmsNodes), `src/ui/territoryMapInk.js` (the marks) |
| Company callings (a story mechanic per Company, bound to its tag, which can no longer change; the calling door in the hall's decorator, the calling room behind it with its keeper and its work: contracts, haze research, Eyes, the Hearth, the Council vote, the Loom; open farm chores; the Chronicle's chapters) | `src/net/callingLaw.js` (callings, Chronicle chapters), `src/net/callingWorkLaw.js` (each calling's work and numbers), `server-account/src/callings.js` (routes, the door's placement rule), `server-account/src/callingWork.js` (the work, `/v1/calling/act`), `server-account/src/companyWeb.js`, migrations `0263`, `0264`, `src/guilds/callingRoomHost.js` (the room in the hall's interior), `src/guilds/callingRooms/` (one file per Company's room), `callingKeeperDoll.js` (keepers and residents by the paperdoll), `callingRoomModel.js` (the kit), `callingRoomArt.js`, `callingRoomWords.js`, `callingInstall.js`, `callingWorld.js`, `callingNodes.js` (Company page card), `tools/callingRoomProbe.mjs` (screenshots) |
| Bestiary kit: new enemies as one data file each (combos, stances, bullet patterns, pictures in five poses x three views, seeded slot swaps; the Magebreaker Sentinel lives there), a switch per file in `contentOff.js` BESTIARY, the staff Bestiary page, `/spawn <name>` | `src/bestiary/` (`bestiaryLaw.js` the law, `registry.js` the files, `enemies/` one file each, `kitNames.js` their names), `tools/bestiaryCheck.mjs` (in `npm run check`), `src/tools/staff/pages/bestiary.js`, art in `public/art/bestiary/<slug>/`; cards `bestiary-kit-overview`, `bestiary-moves-and-combos`, `bestiary-pictures`, `bestiary-swaps` |
| Staff chat commands /vanish, /spawn, /greed | `src/tools/staffCommandsHost.js`, `server-account/src/staffCommands.js`, migration `0202_staff_commands.sql`, `server-account/src/staffHidden.js` (hiddenToken reads `vanish_on`) |
| Staff panel (in game and staff.html) | `staff.html`, `src/tools/staffPanel.js` (sign-in, navigation, addresses, shortcuts), `src/tools/staff/` (shared pieces: `core.js` requests, `fmt.js` words, `ui.js` tables and dialogs, `store.js` the character list, `dialogs.js` every act on a player) and `src/tools/staff/pages/` (one file a page; `events.js` is the staff events work's), `src/tools/staffPanelActions.js` (Tools > All staff routes: every staff route as a form), `server-account/src/staffPanelDesk.js` (`/v1/staff/chars`, `/v1/staff/greed`), `src/ui/staffDock.js` (the ST button, the window, the message relay to `src/net/staffHook.js`); codex card `staff-panel-client-pages` |
| /dm banner (coloured line across the top of every screen; developers and Dungeon Masters) | `src/net/dmLaw.js` (colours), `src/ui/dmBanner.js`, the narrate arm in `server/src/message/frames/narrate.js` and `src/net/wire.js` |
| The chat window (look, scrolling, the player menu under a name, popping it out into its own window) | `src/ui/chatPanel.js` (the panel and its sheet), `src/ui/chatMenu.js` (the popover; rows with a `group` fold behind one entry), `src/ui/chatScroll.js`, `src/ui/chatPopout.js` + `public/chat-popout.html` (the box itself is moved into that window); `src/ui/chatLook.js` (the chat font and text size); `src/ui/chatPlace.js` (size presets, edge drags, moving, and the popped-out window's size and place); `src/ui/chatDrawer.js` (the drawer with its Online, Friends, and Party tabs, its width limits, and the Letters view; `src/ui/socialPanel.js` draws Friends, Party, and Letters into it through its `dock`); the rows come from `socialRowActions` in `world.js` and `src/net/chatSafetyHost.js` |
| Chat tabs a player opens and closes (the + menu's Tabs), and the DM tab for storytellers | `src/ui/chatTabs.js` (the menu rows and the saved closings), `ChatLog.setClosed` in `src/net/chat.js`, `src/rp/rpChat.js` (`setChatExtraTab`), `src/rp/storyteller/dmPanel.js` (the tab) + `dmLines.js` (the commands it sends); card `rp-dm-tab` |
| Royal Ballista and Grappling Hook (items 564 and 565: rows, shops, loot, icons; the ballista's arced bolt and burst; the hook's throw and pull on its own key, `GrapplingHook` (Numpad1); the aiming arc, the rope and the hook's rest on screen) | `src/characters/heavyGearIds.js` (all the numbers), `src/systems/heavyGear.js`, `src/combat/ballista/ballistaFlight.js` (hooks in `arrowFlight.js` and `dungeonContext.js`), `src/combat/grapple/grapple.js` (one hook in `player/motor.js` `_step`), `src/combat/heavyGearRig.js` + `heavyGearArt.js` (wired in `combat/weaponRig.js`), `src/ui/heavyGearOverlay.js`, the pose's `bl` in `net/wire.js`, art in `public/art/bunnyfall-ballista/` and `bunnyfall-grapple/` |
| Names (first and last, how NPCs address you) | `src/characters/names.js`, `src/ui/namePicker.js` |
| Content switched off | `src/mods/contentOff.js` |
| Vampire expansion, phase 1 (Vitae, the Beast's stages, Blood Sight, feeding in Steal mode on townsfolk and sleepers, the Clan Elder's summons; switch `vampireBlood` in contentOff) | `src/systems/vampire/bloodLaw.js` (numbers), `vitae.js` (the curse's state, the HUD tile, the Elder's letter), `vampireActions.js` (the quest's `vamp` lines), `src/quests/files/QLVA01.js`, `src/scenes/vampire/vampireFeed.js`; hooks in `vampirism.js`, `townTalk.js` (steal arm), `worldModes.js` (bed rows), `livingTown.js` (`sleepersAt`) |
| Vampire expansion, phase 2: thralls (Blood Slots, upkeep, prisoners and vials, servants with gear, errands and the follower, social thralls and their perks, the Haven at an owned home's door) | `src/systems/vampire/thrallLaw.js` (numbers), `thralls.js` (state, acts, daily round, the vial item, the follower's party, save), `src/scenes/vampire/thrallCapture.js` (subdue, one line in each foe pool's death arm), `thrallHost.js` (the follower over `crewAshore.js`), `vampireFeed.js` (take and enthrall rows), `src/ui/vampire/havenWindow.js`; the Thralls section in `src/ui/companionRoster.js` |
| Vampire expansion, phase 3: the Masquerade (per-character heat by region), the nine clans' strengths and banes, the Clan Courts (strikes, tithe, Blood Hunts, penance and Court work), witch hunters and assassins | `src/systems/vampire/clanLaw.js` (territories, seats, rivals, every clan rule), `courtLeaf.js` (who hunts the player), `masquerade.js` (heat, Courts, ambush rolls, save), `courtDoor.js` (the tavern row by night), `src/ui/vampire/courtWindow.js`, `src/scenes/vampire/huntersHost.js`, quests `QLVA02` (penance) and `QLVA03` (Court work) |
| Vampire Disciplines (3 shared + 2 per clan, Vitae and cooldown, one key: tap the last, hold the wheel) | `src/systems/vampire/disciplineLaw.js` (every power's effects and numbers), `disciplines.js` (the cast: free through `enchantments.js castFreeForPlayer`), `src/ui/vampire/disciplineWheel.js` (the `Discipline` action, Numpad0); installed in `world.js` |
| Vampire bloodline chosen before the turn (claimed at a Court while infected; the turn waits for it; one re-pick for existing vampires) | `src/systems/vampire/bloodlineLeaf.js` (a leaf read by `infection.js`), `vampirism.js changeVampireClan`, the bitten's and the re-pick's rows in `src/ui/vampire/courtWindow.js`, `courtDoor.js courtCanSee` |
| The Embrace: a vampire player turns a willing player (peer menu row, answer prompt, the bloodline passed on) | `src/systems/vampire/embrace.js` (the offer, the answer, what a character can take), `embraceHost.js` (wiring and the prompt), the `embrace` kinds of the `coop` frame in `src/net/wire.js`, the row in `src/ui/socialMenu.js` |
| Vampire windows and screen effects | `src/ui/vampire/vampKit.js` (the two dresses, the window shell, meters, buttons, the clans' crests and the bloods' and Disciplines' glyphs), `bloodSightCard.js`, `havenWindow.js`, `courtWindow.js`, `disciplineWheel.js`, `beastOverlay.js` (the vignette, Classic's vial); the Vitae bar in `src/ui/enhancedHud.js` |
| Homes: buying, votes, who may enter | `src/net/homeLaw.js`, `server-account/src/homes.js`, `homeVotes.js`, `src/homes/onlineHomes.js` |
| Decor: caps, placing, nudging, panel | `src/net/decorLaw.js`, `server-account/src/decor.js`, `src/homes/`, `src/ui/decorPanel.js` |
| Yards and their edges | `src/homes/homeYards.js` |
| Hiding another home's decor (only you) | `src/homes/homeDecorHide.js` |
| Guestbook | see the list above |
| Player festivals (hosted at an innkeeper, map pennant, chat line, Festival Cheer buff) | `src/net/playerFestivalLaw.js`, `server-account/src/playerFestival.js`, `src/systems/festival/playerFestivals.js`, the `festivals` marks in `src/ui/heldMap.js` and `src/ui/inkMap.js` |
| Magical taverns (one blue tavern per town with two or more; its portal door opens one shared hall: the biggest tavern interior in the game, Nyx at the bar, star windows; switch `magicTaverns` in contentOff) | `src/systems/magicTavern.js` (the rule and the shared room's numbers), `src/scenes/magicTavernRoom.js` (the door's swap, the people, the room's identity), `src/render/magicTavernLook.js` (blue pictures, portal, duskglass); a line each in `pixelBuild.js`, `worldModes.js` (`interiorTransition`), `interiorContext.js`, `world.js` (room key and pose offset); Nyx lives here and has no camp: the keeper's tavern row (N) in `worldModes.js` opens her shop through `openNyxShop` in `world.js` and `openShop` in `src/world/wild/cromwarkHost.js` |
| Bards' Guild services paid in Favor (rename an item, cosmetic flourish on an item, rename a home) | `src/net/bardServiceLaw.js` (prices, limits, word filter), `server-account/src/bardServices.js` (route `/v1/bards/service`, migration `0212_home_titles.sql`), `src/scenes/bardServicesShop.js` (the window, opened from the Favor shop), item fields `bardName`/`bardBuff` in `src/items/itemFields.js`, the name read in `itemInfo.js` |
| Hired-trader stacks (a stack listed by the unit, bought in chosen amounts) | `server-account/src/marketShared.js` (`stackedListing`) and `server-account/src/market.js` (`buyWithGold`; a trader's listing keeps its count in `own` and `item.stackCount`), `src/ui/vendorTab.js`, `src/trade/vendorHost.js` |
| Merchant's Counter: run your trader as a shop, haggle per customer, League ledger titles (switch `merchantCounter` in contentOff) | `src/net/counterLaw.js`, `src/net/counterShopLaw.js` (level, cap, upgrades, flex), `server-account/src/counterShift.js` (route `/v1/counter/shift`, migration `0250_counter.sql`), `counterClerk.js`, `counterFlexDecor.js`, `counterShelf.js` (route `/v1/counter/clerk`, migration `0251_counter_shop.sql`), `src/trade/counter/` (`counterHost.js`, `counterWords.js`, `counterCustomers.js`, `counterRoom.js`), `src/ui/counterWindow.js`, `counterShell.js`, `counterClerkWindow.js`, `src/trade/counter/counterClerk.js`, `counterFlexArt.js`, the Gilded Ledger and Golden Scales looks in `src/render/auraRing.js`, the titles in `src/net/identityToken.js`, `src/ui/playerBadge.js`, `server-account/src/titles.js`, `src/ui/collections/wardrobeCatalogue.js`; the market stall (rent at the Wagon Yard, set down in a street): `src/net/counterStallLaw.js`, `server-account/src/counterStall.js` (route `/v1/counter/stall`, migration `0252_counter_stalls.sql`), `vendorStands.js`, `src/trade/counter/counterStall.js`, `counterStallWorld.js`, `counterStallArt.js`, `counterStallShop.js`, `counterStreet.js`, `stallPlace.js`, `src/ui/counterStallWindow.js`; cards `merchant-counter-overview`, `merchant-counter-shop`, `merchant-counter-clerk`, `merchant-counter-stall` |
| Venues: a home or Company hall run as a tavern (sign, opening, menu over the home trader, staff, venue tips, hosting with the storyteller tools in the property, `/venues`, staff Venues page); clue documents (`/clues`) | `src/net/venueLaw.js`, `server-account/src/venues.js` (migration 0269), `src/homes/venueHost.js`, `src/ui/venueWindow.js`, `src/rp/clues/`; cards `rp-venues`, `rp-clue-documents` |
| Tavern rounds, busking, tips | `src/trade/tavern/tavernLaw.js`, `src/trade/tavernSocial.js`, `src/guilds/bunnyServices.js` (`bunnyTavernRows`: the rows the tavern window carries beside Daggerfall's own) |
| The extra races' own paperdolls (Imperial, Lilmothit, Lungaris, Orc: heads, bodies, face picker, HUD portrait) | `src/characters/raceDolls.js`, `raceDollTable.js`, the art in `public/art/bunnyfall-race-dolls/`; drawn by `loadArtSet` in `src/ui/paperDoll.js` |
| Players on the maps (every online player on the Held Map and World Map, with a portrait from their paperdoll or custom paperdoll; the hub's `wh` frame) | `server/src/whereFan.js`, `src/net/whereBook.js`, `wherePublic`/`validWhereFrame` in `src/net/wire.js`, `src/ui/playerPortraits.js`, the traveller marks in `src/ui/inkMap.js`, `heldMap.js`, `worldMap3d/worldMapFx.js` |
| Other players' paperdolls, seen from behind | `src/ui/paperDollBack.js`, `src/ui/paperDoll.js`, `src/net/remotePlayers.js` |
| Your own third-person body as a paperdoll (the `Graphics.Paperdoll` setting) | `src/player/eotbDoll.js`, the draw in `eotbBody.js`, the source wired in `world.js` |
| Paperdoll Enhanced and Weeberfall attached from their downloads (.zip/.7z read in the browser; Weeberfall over PDE; PDE's missing metals recoloured, missing styles borrowed) | `src/systems/modPacks/` (`archiveReader.js`, `lzma.js`, `modPacks.js`, `pdeGapFill.js`), `storeModPackFiles`/`pickModPack`/`removeModPack` in `src/scenes/dataSource.js`, `modPackSections` in `src/ui/enhancedMenu.js`, the gap fill in `src/ui/paperDoll.js` (`loadRecord`) |
| Flat Replacer (Weeberfall's townsfolk, the Dibellan Degeneracy switch; one add-on entry deliberately left out) | `src/systems/flatReplacer/` (`flatReplacerLaw.js` the matching, `flatReplacer.js` the records and switch), `src/scenes/flatReplacerStand.js` (the stand), a line each in `interiorContext.js`, `worldModes.js` (pick, portrait, body), `staticNpc.js` (name bank) |
| Custom paperdolls (upload, staff review, worn online, drawn for everyone) | `src/net/skinLaw.js`, `server-account/src/skins.js`, `src/characters/customSkins.js`, `src/ui/skinsPanel.js`, `skins.html`, looks by situation or hand (`src/characters/skinLooks.js`, `skinResolve.js`, `skinSituation.js`, `src/net/skinRiders.js`, `src/ui/skinLooksPanel.js`, `src/ui/skinRing.js`), the Skins tab of `staff.html`; hooks in `src/ui/paperDoll.js` and `src/net/remotePlayers.js` |
| Crafting rework (salvage, upgrades) | `src/net/salvageLaw.js`, `src/net/upgradeLaw.js`, `src/ui/` |
| Server switches for a small server | `server-account/src/bunnyfall.js`, `selfhost/accounts.toml` |
| Self-host, updates, the ↻ button | `selfhost/`, `src/ui/ownerUpdate.js` |
| Desktop app | `app/`, `.github/workflows/release-desktop.yml` |
| Logo and brand mark | `src/assets/branding/`, `src/ui/brandMark.js`, `public/icons/` |
| World Builder live view (`/play/?live`: the open draft over the real world) | `src/poi/poiLive.js` (game half), `tools/poi-editor/src/liveLink.js` (builder half) |
| World Builder (POIs: build, review, DM content, Sandbox) | `tools/poi-editor/` (the editor, see its README), `src/poi/` (the law, `poiLawV2.js`; the game logic, `poiDmCore.js`) |
| POI trades and events in the world, paid by the server | `src/poi/poiDmRuntime.js`, `src/poi/poiHost.js`, `server-account/src/poiTrade.js` |
| Rocky mountains (Wild Lands rock paint: rock faces, scree, strata, snow shedding off faces, a stone per climate, the far ring's rock; switch `rock-paint`) | `src/world/rockPaint.js` (the law), `src/render/rockPaintGlsl.js`, `src/render/rockPaintArt.js`, hooks in `renderer.js`, `enhancedLighting.js`, `snowCoverGlsl.js`, `farRing.js`, `pixelBuild.js`, `airFrame.js`; probe `tools/wildLandsShots.mjs`; card `wild-lands-rock-paint`; design `docs/archive/superpowers/specs/2026-12-04-wild-lands-terrain-design.md` |
| Cliffs, rivers and the way through (Wild Lands Part 2: cliff shapes and pass lanes, the river network with its water, falls, swimming, boats, bridges and fords, rocks across the land, travellers steered to passes and crossings; switch `rivers`) | `src/world/cliffForms.js`, `riverField.js`, `riverMesh.js`, `waterTop.js`, `riverSwim.js`, `bridgeKit.js`, `riverCrossings.js`, `landRocks.js`, `riverMap.js`, `src/render/riverWater.js`, `waterfallFx.js`, `farRivers.js`, `src/systems/naval/riverBoats.js`, `src/travel/passSteer.js`; bakes `tools/bakeErosion.mjs`, `tools/bakeRivers.mjs`; probe `tools/journeyProbe.mjs`; cards `wild-lands-cliffs`, `wild-lands-rivers-bake`, `wild-lands-river-water`, `wild-lands-crossings`, `wild-lands-land-rocks`, `wild-lands-way-through` |
| Wild forests (the forest law over Real Forests: woods thick and old in hollows, thin on crests, none on rock; groves, giants, glades, saplings at the edge; dark forest floor and fern carpet; fallen trees; switch `wild-forests`) | `src/world/forest/` (`forestLaw.js` the law, `forestLand.js`, `forestRoles.js`, `forestFloorHost.js`, `deadfallMesh.js`, `deadfallPlace.js`), `src/render/forestFloorGlsl.js`, `forestFloorArt.js`, `deadfallArt.js`, hooks in `terrainNature.js`, `terrainGen.js`, `pixelBuild.js`, `airFrame.js`, `renderer.js`, `enhancedLighting.js`; tests `tools/wildForests.test.mjs`; probe `tools/wildLandsShots.mjs` (`woods-*`, `*-fallen` spots); cards `wild-forests-law`, `wild-forests-floor`, `wild-forests-deadfall`; design `docs/archive/superpowers/specs/2026-12-05-wild-forests-design.md` |
| What level a fight is built at (party level, dungeon session, wilds, quests) | `src/characters/encounterLevel.js` (all the numbers), `dungeonLevel.js`, `wildLevel.js`, `mentorMode.js` `partyLevel` |
| The air's small life: fireflies, butterflies, petals, dust, sun shafts, far birds (visual only; on with the Enhanced sky through the `airLife` preference, `?atmo=off` turns it off) | `src/render/atmosphere.js` (sim and draw), `src/weather/atmosphereHost.js` (the host), six lines in `world.js` marked `ATMO1` |

| The interface's themes, tokens, and shared kit (one interface, four themes; the picker under Overhauls) | `docs/UI.md`, `src/ui/theme/` (`themes.js` values, `themeManager.js` the keeper), `src/ui/kit/` (`kit.js` builders, `layerStack.js`, `motion.js`), `tools/uiCheck.mjs`, card `interface-themes-and-kit` |

## Folders in `src/`

`formats/` reads Daggerfall's files. `world/` builds towns, blocks and dungeons from them. `scenes/` holds the hosts and
their modules. `systems/` is game rules and state. `net/` is the wire, the client for the servers and the laws both
ends share. `ui/` is every window. `render/` is the WebGL renderer. `combat/`, `characters/`, `player/`, `ai/` and
`poi/` are what their names say.

## Facts about the game's files

Checked against the real data, so worth trusting:

- Every town with a palace and at least 40 houses keeps all seven Bunnyfall guilds. Smaller towns hold fewer.
- Guild halls are converted houses (House1 to House4), so they read as houses until a banner and the map colour mark them.
- Lantern flame heights on chain lights are measured per texture in `src/homes/decorFlame.js`.

## Open work

- Small leftovers in the paperdoll back view: a stray skin block beside a loincloth, blocky hair, shields drawn flat.
- Player festivals are `playerFestivalLaw.js`, not the Witches' Festival (`festivalLaw.js` and `server-account/src/festival.js` are upstream's calendar event, switched off).
- **Atmosphere (ATMO1)** is on with the Enhanced sky (preference `airLife`, `src/mods/features.js`); `?atmo=off` turns
  it off, `&atmoSeason=spring|summer|autumn|winter` pins the season, `&atmoDebug` exposes `window.__atmo`. Known
  gaps: the sun shafts stand in the open as well as under trees (they should be tied to woods and capped at canopy height),
  fireflies and butterflies ignore where flowers, woods and water are, and the open-land wish list (denser forest floor,
  mountains, streams, wildlife) is not started. The exterior host (`exterior.js`) has no hook yet.
- Mothsbee's "Decor & Miscellanea" sprite pack (113 sprites: anvils and cauldrons in five metals, potions, jars, food,
  lanterns, mannequins) is not in the repo: its licence was not checked. Import it with `node tools/importDfmod.mjs`
  once the licence is known and add it to `src/ui/credits.js`.
