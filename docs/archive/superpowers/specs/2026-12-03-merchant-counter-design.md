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

1. The server deals the whole shift up front; the game plays it and the server replays the log at close. First
   picked, then dropped after review: the client must hold every hidden budget, so anyone reading page memory can
   ask the maximum every time (undetectable, since each sale is legal); shelves changing mid-shift are only found at
   close; and reserving the daily cap for a whole deck in advance cannot fit.
2. **The server rules on every offer** *(chosen by the owner after the review)*. Budgets never leave the service.
   Each offer is one short request; each sale settles the moment it is made, so friends can still buy off the shelf,
   the cap is checked exactly per sale, and a reload loses nothing. The cost is a round trip per offer to the
   owner's own box, hidden behind a beat of the customer "thinking it over".
3. The client settles, the server only checks caps: simplest, but anyone can edit to 200% on every sale.

## Design

### A shift at the home counter (Phase A)

1. **Open the shop.** Activating your own trader station offers **Open the shop** (characters of the home's owner,
   business hours of the living day, a trader with at least one item on its shelf, counter gold left today). The
   client sends the shop (`map`, station `id`). The service checks ownership and the open-shift lock and returns a
   **shift**: an id, a seed and a revision. Nothing secret is sent.
2. **Customers.** `N` per shift (initial 6, raised by upgrades), dealt by the service one at a time, at walk-in, from
   the shelf **as it is at that moment**. Each has a **kind** (commoner, noble, rogue, or a creature trader: orc,
   giant, centaur, imp, nymph, spriggan, harpy, dragonkin, daedra by tongue), a **want** (one listing on the shelf now),
   a hidden **budget** as a multiple of worth, a **patience** (haggle rounds) and a **mood**. Drawn from the shift
   seed and customer index (salted, as `patronDraw` is, so it cannot be worked out from public data), the town's
   prosperity band, shop upgrades, and the region (creature kinds more likely near their homelands). The client gets
   the kind, the want, the opening offer and **only what the player's read reveals** (see Skills); budget, patience
   and mood stay on the service.
3. **Walk-in.** Each customer is a real town resident chosen by `patronOf`-style deterministic pick, walking to the
   counter (creature traders are dressed residents or a dedicated flat; left to the builder). One at a time.
4. **The haggle.** The customer names the item and an opening offer. You answer with a price as a percentage of
   worth (a dial, Recettear-style; keyboard and touch). Each answer is one request; the service rules: the customer
   **accepts**, **counters** (patience −1), or **walks out** if the ask is past their budget by more than their mood
   allows or patience runs out. You may also **refuse** (customer leaves, no penalty beyond the lost sale). The wait
   is shown as the customer weighing the offer (a short pose and line), never as a spinner.
   **An accepted offer settles at once**, in one batch: the listing is sold at the haggled price into the stocker's
   vendor takings, the gold is logged under faucet kind `counter`, the daily counter total, League reputation, ledger
   and shop experience are added, and a receipt keyed by request id is written, so a retry never pays twice.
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
7. **Close.** After the last customer, or **Close the shop** early. Sales are already paid; closing only ends the
   shift, awards the streak's end bonus and releases the lock.
8. **Recovery.** A shift survives reload and recovers on entering the home, like the tavern shift (the customer at
   the counter is still there, with their patience as the service holds it). Shifts expire after one real hour.
   The next customer cannot be dealt sooner than a minimum time after the last one walked in (initial 15 real
   seconds, checked by the service) so a shift cannot be bot-played. Skills are read from the checkpointed save.
9. **Rates.** Offers per shift and per hour are bounded like the market's `MARKET_OPS_MAX`.

### Prices, caps, and gold

- Sale price ceiling **200% of worth** (owner's choice: up to ~150–200% for a skilled merchant). Budgets are drawn so an
  unskilled shopkeeper averages around worth and a master with the right tongue and a rich customer reaches the top.
- Daily cap on counter gold **50,000 per account** (UTC day), separate from the patron cap, checked **per sale**.
  *(My call:)* a customer is only dealt a want whose 200% price fits the headroom left, and the dial's ceiling for
  that customer is the lower of 200% and the headroom. With no headroom the shop does not open, or closes after the
  current customer (the counter says the League's ledger is full for today). An accepted sale is never paid less than
  the player saw.
- **Counter-paid share** of any item is capped at its `counterPaid` value; a listing whose whole worth is
  counter-bought is shown to customers but they offer at most what was paid. *(My call:)* items marked counter-bought
  with no `counterPaid` value are refused, as `patronTakes` does.
- **Tax, listing fee and tithe** *(my call)* follow patron sales exactly.
- Gold lands in **vendor takings** of the character who stocked the listing, collected at a bank as today. No purse
  writes from the shift.
- While a shift is open, **patron reckoning skips that trader** (its `patron_hour` advances as `markPatronsShut` does
  for a closed market) so a patron and a counter customer never buy the same item. Other players can still buy from
  the shelf. If the item at the counter sells to someone else (or the owner takes it back) mid-haggle, the next
  offer is answered "it's gone": the customer leaves with no penalty and the streak holds.
- **Overland trade goods** *(my call)* never go on a shelf; they stay locked to the trade desk. "Wagon goods" in this
  design means ordinary items carried in the wagon.

### Merchants' League ledger, titles and auras

- Every counter sale adds its price to the character's **League ledger** (lifetime counter takings, on the account
  service) and gives League reputation through the normal `bunny` reputation path. Members get extra (as Bards do at
  the tavern): a small haggle bonus per rank and more reputation.
- Ledger tiers unlock **titles** (initial: 10k Peddler, 100k Shopkeeper, 500k Merchant, 2M Merchant Prince,
  10M Coin Sovereign) and **auras** at the top two tiers (names and looks left to the builder, in the gold/coin
  family: e.g. "Golden Scales", "Gilded Ledger"). Granted like existing earned titles in `server-account/src/titles.js`
  (unlocked by reaching the tier, not bought with Favor).
- *(My call:)* the ledger is **per account**, summing counter takings across its characters, because titles and
  auras are held by the account (`titlesHeld` reads the `players` row, like the farm titles' `farm_work`). League
  reputation stays with the character who worked the shift. Shown on the League clerk's ledger page.
- *(My call:)* **shop level and upgrades belong to the home** (the trader's house). Selling the house loses them; the
  sale prompt says so. Flex furniture is gated by the account's ledger tier.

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
  bailiwick, and a richer, busier crowd on **market day** (`marketDay` in `src/systems/livingWorld/trips.js`).
- Same shift, same law, same caps and ledger. Upgrades and flex stay at home; the stall is plain.

## Phasing

- **A** — Counter shift at the home trader: law, host, HUD, service route and migration, caps, faucet kind, League
  reputation and ledger, titles (auras can ship in A or B). Switch `merchantCounter`.
- **B** — Shop level, upgrades, flex furniture, auras.
  Moved here from Phase A: the streak end bonus on close (Design 7), and the per-hour offer bound / reopen cooldown (Design 9).
- **C** — Market stalls.

Each phase gets a changelog line, a codex card (`merchant-counter-*`), and `npm run check`.

## Left to the builder

- Exact haggle curve, budget distributions per kind, patience and mood numbers (initial values for playtesting).
- The dial's look (follow the active UI skin, as the tavern shift does) and touch controls.
- How a creature trader is shown (dressed resident vs. a flat), and their lines.
- Names and art for the auras and flex pieces; titles' final wording.
- Migration numbering, table shapes, route names (e.g. `/v1/shop/shift`), file names under `src/trade/counter/`.
- Whether the stall rental is at the Wagon Yard or the League clerk.
