# Lane rp-venues: venues, contracts, clue documents

Branch `claude/lane-rp-venues` (from main at 15fb0bad). Items RP11-RP15, RP16-RP17 and RP8 of the Roleplay table in
ROADMAP.md. For the parent to fold into ROADMAP.md, HANDOFF.md and the scorecard; this lane edits none of them.

## Status

| ID | Status | Evidence and tests | What is left |
|---|---|---|---|
| RP11 venue record | done | `src/net/venueLaw.js`, `server-account/src/venues.js`, migration `0269_venues.sql`, routes `/v1/venue/*` (also in ROUTES). `tools/venues.test.mjs` (owner only, guests refused, muted refused, kinds, a sold home takes its sign, opening and staff with it) | Company halls are not venues yet (private homes only; see choices) |
| RP12 open-now directory | done | `/v1/venue/list` reads open venues on homes still the owner's and public; `/venues` in chat opens the list, a row sets a waypoint to the door. Tests: opening needs public entry, at most 8 hours, runs out by itself, a home shut to the public leaves the list | Map marks for open venues (the festival pennant model) not done |
| RP13 menu over the home trader | done | `getVenue` names the home's vendor stations; the venue window reads their stock and Order buys through `/v1/market/buy` (`vendorBuy`), so the sale settles to the owner as any trader sale. Window seen in the browser (below) | A bartender does not sell on the owner's behalf: patrons buy from the menu themselves (no consignment) |
| RP14 bartender capability (D-13) | done | Roles bartender (serve), host (serve, host), steward (open, serve, host); only the owner names staff; nothing implies staff powers. Owners and hosts get a `vh` token claim; the relay lets them use `/narrate`, `/npc`, `/scene`, `/music`, `/handout`, `/sound` only in that property's interior room (`venueHostRight`). Sets, openings, staff changes and drops are written to `venue_audit` | Individual narration lines are not stored (the relay writes no D1); each line carries the host's name. No staff page reads `venue_audit` yet |
| RP15 real tips | done (tips were D-9) | A tip may name a venue: only its owner or staff take one, the letter says "for your service at <venue>". Tip buttons for everyone serving in the venue window | - |
| Slice A, two clients | done (service and relay) | `tools/venueTwoClientProbe.mjs` on `selfhost/start.mjs`: owner buys a home, opens it to the public, names and opens a tavern; the patron finds it in the list, reads it, tips the owner (gold leaves the patron, a letter reaches the owner); both players' `OnlineSession`s join the venue's interior room and the patron hears the owner's narration with the owner's name; the patron's narration is refused, and so is the owner's next door. PASS | The door rows and window were not driven inside a running game (that needs an owned online home in the browser at about one frame a second). The window itself was rendered in Chromium with the kit in three themes |
| RP16 escrow beyond Argents | done | Commissions paid in gold: `server-account/src/goldCommissions.js`, migration `0270_gold_commissions.sql`, routes `/v1/commission/gold/*`. Posting takes the gold from the poster's record into the row in one batch; filling moves a whole piece the crafter made to the poster (market delivery, `bought_with = 'gold'`) and pays the crafter, less the market tax, by a gold letter; withdrawn, declined and expired ones are refunded by one letter. `tools/goldCommissions.test.mjs` (pay held at posting, repeat ids, worn piece, piece not made by the crafter, wrong crafter, wrong region, refunds once, the limit, the client book reserving the purse); also over HTTP in the probe | Refunds after expiry are sent when the poster next reads the work board (lazy, as the Argents ones). The work tab's currency choice was not seen in the browser |
| RP17 commission flow with crafting | partial | Both currencies list on one work board; filling takes only a whole piece the crafter made (`prof_crafts`), and the board names the crafter's eligible pieces (`goldBoardOf`, `eligibleHere`) | Nothing tells a crafter, when a craft finishes, that the new piece fills an open commission. Slice D (merchant and artisan) has no written acceptance beyond the item names |
| RP8 clue documents | done (service) | `src/net/clueLaw.js`, `server-account/src/clues.js`, migration `0271_clue_documents.sql`, routes `/v1/clue/*`. Read by author, holder, named participant, or anyone after the reveal; anyone else gets `no-clue`, the same as for an id that does not exist; ids are random. `tools/clues.test.mjs`; over HTTP in the probe (the patron with the id reads 404, then 200 once handed the clue). `readBook` unchanged | No in-game window; reports for clues belong with RP10 |

The guards were broken by hand one at a time and the tests run: `venues.test.mjs` caught 17 of 17 (plus the
storyteller gate, caught by `dmTools.test.mjs`), `clues.test.mjs` 6 of 6, `goldCommissions.test.mjs` 9 of 11. The two
gold survivors: the refund letter's `returned = 0` guard is redundant (the letter id is made from the commission's),
and the `prof_crafts` guard inside the fill statement sits behind an earlier check with its own test.

## Checks

- `npm run check` passes. `node tools/worldBudgetCheck.mjs`: world.js +0 lines (one line widened), worldModes.js +1.
- Full suite on the final head: 3458 tests, 3455 pass, 3 fail, all load-sensitive and outside this lane:
  `cavernBudget.test.mjs` (two wall-clock tests, 3/3 pass alone) and `castTell.test.mjs:78` (the touch-spell wind-up,
  9/9 pass alone three times; this branch changes no AI or combat file). Earlier run on the venue work: 3450, 3448 pass.
- Found by the two-client probe and fixed: `mintToken` copies claims by a whitelist and dropped `vh`; a test now mints
  and verifies a token with `vh`.

## Choices made (ordinary implementation)

- A venue is a row on a private home, keyed like the home, standing only while `venues.player` still owns it. Company
  halls are left out for now; adding them needs a rank rule (who of the Company runs the venue).
- Opening needs the home's entry to be public and lasts at most 8 hours, so a forgotten venue closes by itself.
- Venue roles reuse the Storyforge capability law's shape but not its table (`venueLaw.js`), so Storyforge is untouched.
- D-13 hosting reaches the relay as a token claim (`vh`, at most 3 places), refreshed with every token (5 minutes);
  a host refused inside their own venue reconnects once.
- Gold commissions are a separate table beside the Argents ones, so the proven Argents ledger is not changed. Crafter
  pay and refunds are letters, as tips are, so no record is changed while its player plays.

## Open questions for the parent

1. RP17: is a "this piece fills a commission" notice after crafting wanted, or is the shared board enough for slice D?
2. Should Company halls be venues, and which ranks run one?
3. Should staff be able to read `venue_audit` (a staff panel page), or is the table enough for now?

## Found outside the lane

- The home guestbook's "Read the guestbook" never works in the game: `src/homes/guestbook.js` reads `r.lines`, but the
  client answer is `{ ok, data: { lines } }`, so it always says the offline refusal (reproduced in node with the real
  answer shape). Not fixed here.

## Deploy notes

Version stamps acct219 and world309 (numbers allocated by the parent). Account service (migrations 0269, 0270, 0271 run on start), relay (`vh` claim and the storyteller gate) and site
together.
