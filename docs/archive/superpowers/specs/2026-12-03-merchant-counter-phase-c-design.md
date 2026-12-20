# The Merchant's Counter, Phase C: the market stall

Status: built (2026-12-03)

Builds on the Phase A and Phase B designs (`docs/archive/superpowers/specs/2026-12-03-merchant-counter-design.md`,
`docs/archive/superpowers/specs/2026-12-03-merchant-counter-phase-b-design.md`); their intent, anti-goals and law still bind.
Phase C ships on the same branch and pull request as A and B (owner's choice).

## Intent and why

The home shop is the flagship; the stall is **your shop on the road**: a travelling merchant sets up in any town they
reach and sells where they adventure, to that town's crowd (Phase A spec, owner's choice "3": home first, then a stall
in any town). For a small group of friends it also makes towns feel like markets: other players' stalls stand in the
street, can be browsed and bought from, and the crowd is richer on market day.

## Goals

- Rent a **market stall** at the Wagon Yard and **set it down anywhere outdoors in a town** (owner's choice C).
- Stock it from the **pack** (12 slots).
- The stall **stays up for its 3-hour rental** even when you walk away or log out (owner's choice B): other players
  browse and buy from it, and town patrons buy from it slowly, as at a home trader. The **haggling crowd comes only
  while you stand behind it**, through the same shift as at home.
- The crowd **follows the place**: the region's creature tongues (already in the draw), the town's prosperity band
  (fee and nobles), and a richer, busier crowd on **market day**.
- The stall **counts as your best home shop** (owner's choice B): it uses that shop's daily cap and its sales feed
  that shop's experience. Upgrades (more customers, clientele, sign, shelf) and flex stay home-only; the stall is plain.

## Non-goals

- No stall in the wilderness, in dungeons, or indoors.
- No upgrades or flex furniture on a stall.
- No stall-to-stall trading features, no auctions, no change to the Marks market or classic shops.
- No new art beyond a stall prop (a counter with an awning; procedural, like the flex pieces).

## Anti-goals

- **Blocked towns.** Stalls must never block a door, a road through a gate, or each other.
- **A litter of dead stalls.** A stall ends when its rental ends, and its stock comes back.
- **A second faucet.** Stall gold shares the account's one daily counter total and the selling shop's cap; patron
  buys at a stall follow the existing patron caps (at most 60% of worth, `PATRON_SELLER_DAY_GOLD`).
- **Lost items.** Unsold stock must always come back to its owner, even if their pack is full.

## Constraints from the code

- **Trader machinery** (reused): listings are `market_listings` rows keyed by `vendor_map` and `vendor_id`;
  `vendorOf` (`src/net/vendorLaw.js`) checks `{ map, id }` against `DECOR_ID_RE`; the trader page, patron reckoning
  (`PATRON_FROM` in `server-account/src/marketVendors.js`) and `VENDOR_STANDS_SQL` (`marketShared.js`) join
  `home_decor` and `homes` today, so they must learn to accept a stall row as the vendor as well.
- **Camps** are the prior art for placing a shared thing in the world (`src/net/campLaw.js`,
  `server-account/src/camps.js`, `/v1/camps/near`): keyed by map pixel (`px, py`) and a pixel-local spot (`at`),
  spaced by a gap, loaded by nearby players through a "near" query.
- **Market days** (`marketDay(town, day, band)` in `src/systems/livingWorld/trips.js`) and **prosperity bands**
  (`TOWN_BANDS` in `src/net/townEconLaw.js`: Booming, Thriving, Steady, Struggling, Destitute; `marketBandOf`).
- **Wagon Yard** (`src/world/merchantYards/merchantYards.js`, `YARD_KINDS.transport`).
- **The counter shift** (`server-account/src/counterShift.js`) checks the player stands in the home (`standsIn` reads
  the checkpointed save); for a stall it must check the player stands near the stall instead.
- **Interface**: windows from the kit (`src/ui/kit/kit.js`), `var(--ui-*)` tokens, never branch on the theme,
  `node tools/uiCheck.mjs` (`docs/UI.md`).
- Everything behind `merchantCounter`; new routes in `ROUTES` and `index.js`; host files small; `npm run check`.

## Approaches considered (how a stall is built)

1. **A stall is a new kind of trader, placed the way camps are** *(chosen by the owner)*. A new stall row (town, spot,
   rental end); its listings are ordinary trader listings with the stall as vendor, so buying, patrons, takings, the
   shift, caps and the ledger are reused; placement and visibility copy the camp pattern.
2. A stall as a special camp pitched in town: reuses camp storage and visibility, but every selling path would have to
   learn about camps and camp rules would need town exceptions.
3. A stall with its own listings outside the trader system: rebuilds buying, patrons and takings. Dropped.

## Design

### Renting and setting down

- **Rent at the Wagon Yard** of any town (a new row in the yard keeper's menu): the keeper hands over the stall, and
  you **pay when you set it down** in that town within 10 minutes *(my call, after the builder check: one gold step, no
  refund path; a stall not set down in time just goes back to the yard, nothing paid)* (a placement ghost, like the decorator's, on the
  ground in front of you). *Initial fee by the town's band:* Booming 2,000, Thriving 1,500, Steady 1,000,
  Struggling 600, Destitute 300 gold. The fee is a sink, recorded like Phase B purchases.
- **Rental: 3 real hours** from when it is set down. **One stall per account** at a time. While it stands, the owner
  can **renew** it at the stall for the fee at the town's band on the day of renewal (another 3 hours from the end, at most 6 hours ahead).
- **Where it may stand** *(my calls)*: outdoors, inside the town's walls (the town's location rectangle on its map
  pixel), on open ground (the client's placement check: not inside a building footprint, at least 4 m from any door,
  not on water); at least **8 m from any other stall** (the service checks this against stored stalls, as camps do).
  The service trusts the client's ground check as it trusts NPC identities (small-server trust model) but checks the
  town, the spacing and the one-per-account rule itself.

### Stocking

- Up to **12 items** from the pack onto the stall, under the same rules as a home trader (`patronTakes`/`counterTakes`:
  no quest items; counter-bought caps; currency gold). They count toward the account's trader limit.
- The owner can add, reprice or take back items while standing at the stall.
- **"Standing at the stall"** *(my call, after the builder check)*: every stall act goes through the same checkpoint
  before the request as Phase A's acts (`realmGoldAct`), and the service checks the checkpointed position is within
  **6 m** of the stall in that town. A shift whose owner walks off is refused on its next request, as at home.
- **When the rental ends** (or the owner packs up early): unsold items and the stall's takings go back **to the
  owner's vendor takings and a "returned goods" claim**, collected at any bank like trader takings *(my call: not
  straight to the pack, because the pack may be full or the owner offline)*. Nothing is ever destroyed.

### Who buys

- **Other players** see standing stalls near them (a "stalls near" query, like `campsNear`), walk up and browse/buy
  through the existing single-trader page at full asking price. *(My call, after the builder check:)* stalls are not
  listed on the region's Traders board or in trader search; only "stalls near" and the stall itself show them.
- **Returned goods** use the existing `market_deliveries` `'returned'` path. The stall belongs to the character who set
  it down; `vendor_map` is the town's map id.
- **Town patrons** buy from a standing stall slowly through the existing patron reckoning, at the existing patron caps.
  While a shift is open at the stall, patron reckoning skips it (as at home).
- **The haggling crowd** comes only while the owner stands behind the stall: the Phase A shift (open, next, ask,
  refuse, close) with the stall as vendor. Customers are townsfolk who walk up through the street.

### The crowd follows the place

- **Region:** creature kinds near their homelands, as Phase A already does.
- **Who decides** (owner's choice A, after the builder check): the **service** works out market day itself; the
  **prosperity band** comes from the player's game (the service has no copy of its inputs) and so may only change the
  rent fee and how often nobles come, **never budgets**. A tampered client can at most pay a cheaper fee.
- **Prosperity band** *(initial)*: the noble weight is ×1.5 in Booming and Thriving towns and ×0.5 in Struggling and
  Destitute ones; the fee follows the band (above).
- **Market day** in that town: the shift deals **2 more customers** and every budget gets **+5** points. The service
  computes it as `marketDay(town, day, null)` from the shared sky clock (`skyLaw.js`) *(my call: with no band on the
  service, the Booming extra day and the Destitute rarity are left out, so every town has its plain weekly market day
  at the stall; the band-aware calendar elsewhere is unchanged)*.
- These apply only at a stall (a home shop's crowd is set by its upgrades).
- *(My call, after the builder check:)* the seat and guild-bailiwick effects the Phase A spec mentioned are left out of
  Phase C: the service has no copy of that data, and region, band and market day already make each town's crowd
  different.

### Which shop it counts as (owner's choice B)

- The stall uses the account's **best home shop** (highest level; ties: most experience): its daily cap
  (`counterDayCap(level)`), and the experience from stall sales is added to that house within its 250/day limit.
- An account with no house: a **plain level-1 shop** (50,000 cap), and experience goes nowhere.
- Stall shifts deal **6 customers** (8 on market day), never the home upgrades' counts; no clientele or sign effects.
- The ledger, titles, auras, League reputation, the streak bonus, one shift per account and the 600 s cooldown are the
  same as at home.

## Left to the builder

- Table and route shapes (e.g. `counter_stalls`, `/v1/counter/stall` with ops rent/place/stock/renew/pack/near),
  migration number, file names under `src/trade/counter/`.
- How the trader/patron queries accept a stall vendor (a union, a view, or a vendor-kind column).
- The stall prop's art and the placement ghost, the walk-up path for street customers.
- Exact band and market-day numbers (initial values above, for playtesting).
