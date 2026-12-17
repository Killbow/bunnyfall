# Lane rp-venues: venues, contracts, clue documents

Branch `claude/lane-rp-venues` (from main at 15fb0bad). Items RP11-RP15, RP16-RP17 and RP8 of the Roleplay table in
ROADMAP.md. For the parent to fold into ROADMAP.md, HANDOFF.md and the scorecard; this lane edits none of them.

## Status

| ID | Status | Evidence and tests | What is left |
|---|---|---|---|
| RP11 venue record | done | `src/net/venueLaw.js`, `server-account/src/venues.js`, migration `0269_venues.sql`, routes `/v1/venue/*` (also in ROUTES). `tools/venues.test.mjs` (owner only, guests refused, muted refused, kinds, a sold home takes its sign, opening and staff with it) | Company halls: done (row below) |
| RP12 open-now directory | done | `/v1/venue/list` reads open venues on homes still the owner's and public; `/venues` in chat opens the list, a row sets a waypoint to the door. Tests: opening needs public entry, at most 8 hours, runs out by itself, a home shut to the public leaves the list | Map marks for open venues (the festival pennant model) not done |
| RP13 menu over the home trader | done | `getVenue` names the home's vendor stations; the venue window reads their stock and Order buys through `/v1/market/buy` (`vendorBuy`), so the sale settles to the owner as any trader sale. Window seen in the browser (below) | A bartender does not sell on the owner's behalf: patrons buy from the menu themselves (no consignment) |
| RP14 bartender capability (D-13) | done | Roles bartender (serve), host (serve, host), steward (open, serve, host); only the owner names staff; nothing implies staff powers. Owners and hosts get a `vh` token claim; the relay lets them use `/narrate`, `/npc`, `/scene`, `/music`, `/handout`, `/sound` only in that property's interior room (`venueHostRight`). Sets, openings, staff changes and drops are written to `venue_audit` | Individual narration lines are not stored (the relay writes no D1); each line carries the host's name. Staff read `venue_audit` on the staff panel's Venues page (`/v1/staff/venues`, read only; tested) |
| RP15 real tips | done (tips were D-9) | A tip may name a venue: only its owner or staff take one, the letter says "for your service at <venue>". Tip buttons for everyone serving in the venue window | - |
| Slice A, two clients | done (service and relay) | `tools/venueTwoClientProbe.mjs` on `selfhost/start.mjs`: owner buys a home, opens it to the public, names and opens a tavern; the patron finds it in the list, reads it, tips the owner (gold leaves the patron, a letter reaches the owner); both players' `OnlineSession`s join the venue's interior room and the patron hears the owner's narration with the owner's name; the patron's narration is refused, and so is the owner's next door. PASS | The door rows and window were not driven inside a running game (that needs an owned online home in the browser at about one frame a second). The window itself was rendered in Chromium with the kit in three themes |
| RP16 escrow beyond Argents | done | Commissions paid in gold: `server-account/src/goldCommissions.js`, migration `0270_gold_commissions.sql`, routes `/v1/commission/gold/*`. Posting takes the gold from the poster's record into the row in one batch; filling moves a whole piece the crafter made to the poster (market delivery, `bought_with = 'gold'`) and pays the crafter, less the market tax, by a gold letter; withdrawn, declined and expired ones are refunded by one letter. `tools/goldCommissions.test.mjs` (pay held at posting, repeat ids, worn piece, piece not made by the crafter, wrong crafter, wrong region, refunds once, the limit, the client book reserving the purse); also over HTTP in the probe | Refunds after expiry are sent when the poster next reads the work board (lazy, as the Argents ones). The work tab's currency choice was not seen in the browser |
| RP17 commission flow with crafting | done | Both currencies list on one work board; filling takes only a whole piece the crafter made (`prof_crafts`), and the board names the crafter's eligible pieces. A craft's answer carries `fills` (`server-account/src/commissionFills.js`), and the game says whose commission the new piece fills, what it pays and where to deliver (`src/trade/commissionFillNotice.js`, called by `profBook`). Tests in `goldCommissions.test.mjs`, 4 of 4 guards caught | Slice D (merchant and artisan) has no written acceptance beyond the item names |
| RP8 clue documents | done | `src/net/clueLaw.js`, `server-account/src/clues.js`, migration `0271_clue_documents.sql`, routes `/v1/clue/*`. Read by author, holder, named participant, or anyone after the reveal; anyone else gets `no-clue`, the same as for an id that does not exist; ids are random. `tools/clues.test.mjs`; over HTTP in the probe (the patron with the id reads 404, then 200 once handed the clue). `readBook` unchanged `/clues` opens a kit window (`src/rp/clues/`): list, read, hand over or pass on, add to or remove from the scene, reveal, write; rendered in Chromium (author and holder views, two themes) | Reports for clues belong with RP10 |

The guards were broken by hand one at a time and the tests run: `venues.test.mjs` caught 17 of 17 (plus the
storyteller gate, caught by `dmTools.test.mjs`), `clues.test.mjs` 6 of 6, `goldCommissions.test.mjs` 9 of 11. The two
gold survivors: the refund letter's `returned = 0` guard is redundant (the letter id is made from the commission's),
and the `prof_crafts` guard inside the fill statement sits behind an earlier check with its own test.

| Halls as venues (Q2 owner answer 2026-12-16) | done | `venues.guild_id` (migration 0269); the venue stands while its Company holds the hall. Captain = owner's powers, Officer = open, close, host, members = patrons unless named staff (`VENUE_HALL_OWNER_RANKS`, `VENUE_HALL_RANK_CAPS` in `venueLaw.js`); ranks read at each act; host claims follow the ranks; tips follow the same claim rule. Two tests in `venues.test.mjs` (8 of 8 rank-check mutations caught, two of them only after adding the cases they exposed); the two-client probe runs a hall: the Officer cannot sign, the Captain signs, the Officer opens and narrates in the hall and the Captain hears it | Rank defaults are mine (below), for the owner to adjust |

## Q2 owner answer 2026-12-16

"Halls as venues now." The owner named no ranks, so these defaults are in `src/net/venueLaw.js`, one line each to change:

| Rank (`guildLaw.js`) | At a hall's venue |
|---|---|
| 0 Captain | the owner's powers: the sign, naming staff, taking it down, opening, hosting |
| 1 Officer | open and close, host with the storyteller tools in the hall, take tips |
| 2 Member, 3 Recruit | patrons, unless the Captain names them bartender, host or steward |

## Checks

- `npm run check` passes. `node tools/worldBudgetCheck.mjs`: world.js +0 lines (one line widened), worldModes.js +1.
- Full suite on the final head (8da5b1a9): 3464 tests, 3462 pass, 2 fail (`cavernBudget.test.mjs`, wall-clock under
  8-way load; 3/3 pass alone). Earlier runs also saw `castTell.test.mjs:78` and `cavernMesh.test.mjs:65` fail under load;
  both pass alone, and this branch changes no AI, combat or cavern file.
- The `acct219` bump first missed `selfhost/accounts.toml`; three version-pin tests caught it, and it is fixed.
- Found by the two-client probe and fixed: `mintToken` copies claims by a whitelist and dropped `vh`; a test now mints
  and verifies a token with `vh`.

## Choices made (ordinary implementation)

- A venue is a row on a private home, keyed like the home, standing only while `venues.player` still owns it, or on a
  Company hall, standing while its Company holds the hall.
- Opening needs the home's entry to be public and lasts at most 8 hours, so a forgotten venue closes by itself.
- Venue roles reuse the Storyforge capability law's shape but not its table (`venueLaw.js`), so Storyforge is untouched.
- D-13 hosting reaches the relay as a token claim (`vh`, at most 3 places), refreshed with every token (5 minutes);
  a host refused inside their own venue reconnects once.
- Company halls are venues by rank (owner answer above); the Company's name is shown as the keeper, and a hall's tips go to its named staff, Captain and Officers.
- Gold commissions are a separate table beside the Argents ones, so the proven Argents ledger is not changed. Crafter
  pay and refunds are letters, as tips are, so no record is changed while its player plays.

## Open questions for the parent

Answered 2026-12-16: the RP17 notice (built), halls as venues (built, ranks above for the owner to adjust), the staff
Venues page (built). None open.

## Found outside the lane

- (Handed to the rp-social lane by the parent.) The home guestbook's "Read the guestbook" never works in the game: `src/homes/guestbook.js` reads `r.lines`, but the
  client answer is `{ ok, data: { lines } }`, so it always says the offline refusal (reproduced in node with the real
  answer shape). Not fixed here.

## Deploy notes

Version stamps acct219 and world309 (numbers allocated by the parent). Account service (migrations 0269, 0270, 0271 run on start), relay (`vh` claim and the storyteller gate) and site
together.
