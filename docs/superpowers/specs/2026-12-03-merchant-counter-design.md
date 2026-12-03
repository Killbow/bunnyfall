# The Merchant's Counter: running your own shop

**Intent.** The owner wants "a big revolution for the merchant experience… think Recettear". Bunnyfall already has a
passive shop: a trader station (`VENDOR_STATION`) placed in a home, stocked from the pack, bought from by other players
and by server-run patrons who pay at most 60% of worth. What is missing is the part that makes Recettear fun: standing
behind your own counter, customers walking in with wants and budgets, haggling, and a shop that grows.

**Why (the owner's words, summarised).** It gives a real use to **Mercantile** and to the **language skills**; it
gives a progression ladder (**upgrades**); it lets a rich merchant **show off** (new **furniture** that flexes the
gold); and the **Merchants' League** (faction 2004) feeds into it with **titles and auras earned by gold made
trading**. Gold is the score, not just the point.

## Goals

- An **active, solo shift at the counter**: customers come in one at a time, you haggle each sale.
- **Mercantile, Etiquette, Streetwise and the creature tongues** decide how well a shift goes, and train by use.
- A good shift turns loot into gold **clearly better** than a Daggerfall shopkeeper does (owner's choice: option 2).
- **Shop upgrades** bought with gold, and **flex furniture** gated by trading success.
- **Merchants' League ledger**: lifetime counter takings unlock League titles and auras.
- Two places to trade (owner's choice: option 3): the **home shop** (flagship, carries upgrades and flex) first, then a
  **rented market stall** in any town (travelling counter, fewer slots, crowd follows the place).

## Non-goals

- Friends do not staff your counter or haggle with you (owner's choice: option 1, solo). They see you and your
  customers and can still buy off your shelves as today. The design must not rule out a "friend minds the counter"
  mode later (shared shop state keyed by the shop, not the character's session).
- No offline mode. The trader station is online-only today (`VENDOR_COLD_LINE`); the counter is too.
- No change to the classic Daggerfall shop prices, the Marks market, auctions, or overland trade goods.
- No new room or interior: the shift happens in the real home (and, later, at the real stall), like the tavern shift.

## Anti-goals (would be a failure even if it works)

- **An arbitrage faucet.** Buying cheap at a classic shop and reselling at 200% at your counter must be impossible.
- **Client-trusted payouts.** If a player can edit their way to 200% on every sale, the League titles mean nothing.
- **A chore.** If a shift is slower and worse than dumping loot at a shopkeeper, nobody will play it.
- **A shop that only rewards grinding.** Skill, reading customers and choosing stock must matter more than hours.

## Constraints from the code

- **Gold supply is watched.** NPC money is new gold. Patron gold is capped (`PATRON_SELLER_DAY_GOLD` 20,000) and logged
  hourly in `realm_faucets` (`FAUCET_KINDS` in `server-account/src/budget.js`, read at `/v1/mod/realm-budget`).
- **Counter-paid marks.** Items bought at a classic counter online carry `counterPaid` (`markCounterBought`,
  `src/net/patronLaw.js`); resale pays at most that. The shop honours it: the counter-bought share of an item can never
  sell above what was paid for it. This makes stock come from loot, crafting, gathering, wagon goods or other
  players, so adventuring feeds the shop (Recettear's own loop).
- **Shelves are vendor listings.** Items on the trader are `market_listings` rows with `vendor` set
  (`server-account/src/market.js`, `src/net/vendorLaw.js`, `VENDOR_STOCK_MAX` 60 per account across all traders).
  Takings are collected at a bank (`vendorCollectGold`). Quest items are refused (`patronTakes`).
  Worth is `patronWorth` (crafted items valued at their plain template base).
- **Prior art to mirror: the tavern shift** (`docs/TAVERN-SERVICE.md`): shared law (`src/net/tavernServiceLaw.js`),
  host (`src/scenes/tavernServiceHost.js`), HUD, authenticated route (`server-account/src/tavernService.js`), one shift
  per character, per-request receipts, revision checks, minimum service time, real NPCs as customers, a shift that
  recovers on room entry. Same small-server trust model: NPC identities come from the client.
- **Patron walk-ins already exist** (`src/systems/livingWorld/patrons.js`: `patronOf` deterministic over the census,
  residents walk to the bench). Customers reuse this.
- **Host files stay small** (`node tools/worldBudgetCheck.mjs`): new modules wired by `bootWorld` / `createWorldModes`.
- **New routes** go in `ROUTES` in `server-account/src/service.js` and `index.js` (`node tools/routesCheck.mjs`).
- **Content switch**: one flag in `src/mods/contentOff.js` (`merchantCounter`), read by client and service.
- Titles and auras are closed lists in `src/net/identityToken.js` (`TITLES`, `AURAS`), names in `src/ui/playerBadge.js`,
  rendered by `src/render/auraRing.js`, granted by `server-account/src/titles.js`.
- No test suite; the tavern shift added `node --test tools/tavernService*.test.mjs` and probes. Do the same.

## Approaches considered (for who decides the haggle)

1. **The server deals the shift; the game plays it** *(chosen by the owner)*. Opening a shift, the service hands out a
   seeded deck of customers (hidden budget, patience, want). The client haggles locally with no network wait. Closing
   the shift, it sends the log of offers; the service replays the same shared law and pays. Mirrors patrons (a seed,
   every client deals the same resident) and the tavern shift.
2. The server rules on every offer: hardest to cheat, but a network wait on every haggle step and many requests.
3. The client settles, the server only checks caps: simplest, but anyone can edit to 200% on every sale.

## Design

### A shift at the home counter (Phase A)

1. **Open the shop.** Activating your own trader station offers **Open the shop** (owner's characters only, home's
   town, business hours of the living day, a trader with at least one item on its shelf). The client sends the shop
   (`map`, station `id`) and the list of shelf listing ids. The service checks ownership, the open-shift lock, the
   daily cap headroom and the shelf, then returns a **shift**: an id, a seed, a revision, and the dealt deck.
2. **The deck.** `N` customers (initial 6, raised by upgrades). Each card: a **kind** (commoner, noble, rogue, or a
   creature trader: orc, giant, centaur, imp, nymph, spriggan, harpy, dragonkin, daedra by tongue), a **want** (one
   listing on your shelf, or a category resolved to a listing when the customer reaches the counter), a hidden
   **budget** as a multiple of worth, a **patience** (haggle rounds), and a **mood**. Drawn from the shift seed, the
   town's prosperity band, shop upgrades, and the region (creature kinds more likely near their homelands).
3. **Walk-in.** Each customer is a real town resident chosen by `patronOf`-style deterministic pick, walking to the
   counter (creature traders are dressed residents or a dedicated flat; left to the builder). One at a time.
4. **The haggle.** The customer names the item and an opening offer. You answer with a price as a percentage of
   worth (a dial, Recettear-style; keyboard and touch). The customer **accepts**, **counters** (patience −1), or
   **walks out** if the ask is past their budget by more than their mood allows or patience runs out. You may also
   **refuse** (customer leaves, no penalty beyond the lost sale).
5. **Skills.**
   - **Mercantile** widens the "read": how much of the budget range you are shown ("They'd go higher" / a band on the
     dial), and how far over budget a customer tolerates before walking. Capped at 100 like
     `ONLINE_HAGGLE_MAX` in `src/trade/shopStock.js`.
   - **Etiquette** for noble customers, **Streetwise** for rogues: the matching skill adds patience and read.
   - **Creature tongues**: a creature trader brings the deepest budgets. Speaking their tongue (skill threshold) gives a
     fair read and normal patience; without it they are impatient and their read is hidden.
   - Each haggle counts as a use of Mercantile (and of the matching social skill or tongue) through Daggerfall's
     normal skill tally, so the shop trains dead skills.
   - **Personality** plays its classic part in the read.
6. **Streak.** Consecutive sales at a good price (≥ worth, no walkout) build a streak, like Recettear's combo, adding
   shop experience and League reputation. A walkout breaks it.
7. **Close.** After the last customer, or **Close the shop** early, the client sends the action log. The service
   replays it through the shared law (same seed, same deck, same skills read from the checkpointed save), checks each
   sold listing still exists and is unchanged, applies caps, and in one batch: settles each sold listing at the
   haggled price into the seller's vendor takings, logs the gold under a new faucet kind `counter`, adds League
   reputation and ledger takings, adds shop experience, and writes a receipt. Retries cannot pay twice.
8. **Recovery.** A shift survives reload and recovers on entering the home, like the tavern shift. Shifts expire
   after one real hour; an expired shift pays what its log supports up to the last full sale. Customers cannot be
   closed faster than a minimum time each (initial 15 real seconds) so the deck cannot be bot-played.

### Prices, caps, and gold

- Sale price ceiling **200% of worth** (owner's choice: up to ~150–200% for a skilled merchant). Budgets are drawn so an
  unskilled shopkeeper averages around worth and a master with the right tongue and a rich customer reaches the top.
- Daily cap on counter gold **50,000 per account** (UTC day), separate from the patron cap. *(My call:)* a shift
  reserves headroom when it opens (its deck's maximum possible take); with no headroom the shop does not open (the
  counter says the League's ledger is full for today). A shift is never paid less than the player saw.
- **Counter-paid share** of any item is capped at its `counterPaid` value; a listing whose whole worth is
  counter-bought is shown to customers but they offer at most what was paid.
- Gold lands in **vendor takings**, collected at a bank as today. No purse writes from the shift.
- While a shift is open, **patron reckoning skips that trader** (its `patron_hour` advances as `markPatronsShut` does
  for a closed market) so a patron and a counter customer never buy the same item. Other players can still buy from
  the shelf; a customer whose want sold mid-shift picks another listing or leaves with no penalty.

### Merchants' League ledger, titles and auras

- Every counter sale adds its price to the character's **League ledger** (lifetime counter takings, on the account
  service) and gives League reputation through the normal `bunny` reputation path. Members get extra (as Bards do at
  the tavern): a small haggle bonus per rank and more reputation.
- Ledger tiers unlock **titles** (initial: 10k Peddler, 100k Shopkeeper, 500k Merchant, 2M Merchant Prince,
  10M Coin Sovereign) and **auras** at the top two tiers (names and looks left to the builder, in the gold/coin
  family: e.g. "Golden Scales", "Gilded Ledger"). Granted like existing earned titles in `server-account/src/titles.js`
  (unlocked by reaching the tier, not bought with Favor).
- Counted per character (the deed is the character's), shown on the League clerk's ledger page.

### Shop upgrades (Phase B)

Bought with **gold** at the Merchants' League clerk (a gold sink to balance the new faucet), unlocked by **shop level**
(from shop experience):
- **More customers** per shift (6 → 8 → 10).
- **Better clientele**: shifts the budget draw upward and raises the chance of nobles.
- **A shop sign**: draws creature traders (more likely, more kinds).
- **More shelf**: room for more listings on this trader, within a raised account limit.
- **A counter bell / ledger book** style quality-of-life touches (left to the builder).

### Flex furniture (Phase B)

New decorator pieces (coin piles, a gilded counter, a merchant's strongbox, scales, rich tapestries, a League charter
frame), bought with gold, each gated by a ledger tier so a piece in your home says how much you have traded. Placed
with the existing decorator (`src/homes/decor*`). Some pieces (counter, sign) are also the visible form of upgrades.
Art: procedural or vendored, left to the builder, following the other Bunnyfall models.

### The market stall (Phase C)

- Rent a stall in a city or town market (where the Living World holds market days; the Wagon Yard or Merchants' League
  clerk rents it) for a block of real time (initial: 3 real hours).
- Stall stock is put out from the pack (fewer slots than the home trader, initial 12) and becomes listings on that
  stall, returned to the pack (or takings) when the rent ends.
- Its crowd follows the place: the region's creature tongues, the town's prosperity band, the seat and the guild
  bailiwick, and a richer, busier deck on **market day** (`marketDay` in `src/systems/livingWorld/trips.js`).
- Same shift, same law, same caps and ledger. Upgrades and flex stay at home; the stall is plain.

## Phasing

- **A** — Counter shift at the home trader: law, host, HUD, service route and migration, caps, faucet kind, League
  reputation and ledger, titles (auras can ship in A or B). Switch `merchantCounter`.
- **B** — Shop level, upgrades, flex furniture, auras.
- **C** — Market stalls.

Each phase gets a changelog line, a codex card (`merchant-counter-*`), and `npm run check`.

## Left to the builder

- Exact haggle curve, budget distributions per kind, patience and mood numbers (initial values for playtesting).
- The dial's look (follow the active UI skin, as the tavern shift does) and touch controls.
- How a creature trader is shown (dressed resident vs. a flat), and their lines.
- Names and art for the auras and flex pieces; titles' final wording.
- Migration numbering, table shapes, route names (e.g. `/v1/shop/shift`), file names under `src/trade/counter/`.
- Whether the stall rental is at the Wagon Yard or the League clerk.
