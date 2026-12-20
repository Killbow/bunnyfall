# Overland Trade: design

Date: 2026-12-01. Status: draft for the owner's approval.

## Why

Bunnyfall's friends want a reason to make journeys on land, inspired by Black Desert Online's trading. A merchant loads a
wagon with goods, picks a town that wants them, and makes the trip. **What you carry, where you sell it, and which road
you take should all matter.** It is a solo activity: one merchant, their own wagon, their own investments.

This is the first of three projects the owner asked for. The other two get their own designs later:

1. Faster accelerated travel through town streets (today capped at x5, `TOWN_PACE_MAX` in `src/travel/townWalk.js`).
2. **Overland trade (this document).**
3. A rebuilt world map that shows roads, settlements, trade routes, holdings and events (it will draw what this design
   produces: invested regions, rumors, dangerous roads).

## Goals

- Buy trade goods from a **Trade Manager**, haul them in a player wagon, sell them to a **Trade Administrator** in any
  city.
- **Linking:** invest **contribution points** in regions (one node per region). A sale is full value only if your
  invested regions form an unbroken chain from the buying region to the selling region; otherwise you lose 70%.
- Profit depends on **distance**, the selling city's **demand** (shown through **rumors**), and your **bargain bonus**,
  which grows with your **trading level**.
- Some goods can only be bought at a higher trading level.
- **The road matters:** dangerous roads can cost you part of your cargo to a hold-up, unless you fight it off.
- A loaded trade wagon must make the journey: no instant travel.

## Non-goals

- No company or guild runs, no pooled points, no company territory counting as linked (owner chose solo).
- No shared market between players: one friend's sale does not move another's prices (kept for a later option).
- No new server routes or tables. Everything lives in the character save.
- No new wagon kinds or wagon models. The three existing wagons are used as they are.
- The world map rebuild is not part of this; this design only needs a plain way to see and set investments.

## Anti-goals (it fails if...)

- ...the best route is always the same, so every run becomes one memorised loop.
- ...a hold-up wipes out a whole evening's haul with no way to fight back.
- ...instant travel or portal stones let a loaded wagon skip the road.
- ...trade gold becomes so fast that it swamps the rest of the economy (the wealth audit must not flag honest
  merchants, and honest merchants must not out-earn dungeon delving by a wide margin).

## Constraints from the project

- Hosts do not grow: new modules, wired with a line or two in `world.js`, `worldModes.js` and friends.
  `node tools/worldBudgetCheck.mjs` must pass.
- English text through `t('key', 'English')`, then `node tools/l10nExtract.mjs`.
- Saves: add-only save keys, the pattern used by the Living World `road` key.
- Online gold is audited by `server-account/src/judge.js` (wealth budget). Trade gold must stay inside what it accepts,
  the same way the sea exchange's sales do today.
- Players notice this: a `CHANGELOG.md` line. A new subsystem: a codex card (`tools/codex/cards/`).

## Approaches considered

1. **Kept in the character save, like the sea exchange (chosen).** Goods, prices, invested points and trading level
   all live in the save. Prices come from the town, the good and the day, seeded the way `harbourBoard.js` seeds its
   daily board, so every friend sees the same market. Least new code and no server update; reuses the harbour office's
   buy and sell shape.
2. **Kept on the server, with a shared market.** Every sale recorded by the account service, so friends' sales move
   each other's prices. Livelier, but new routes, tables and a server update, roughly two to three times the work.
   Could be added on top of approach 1 later.
3. **Merged with the sea exchange.** One goods list for land and sea, harbour offices as Trade Managers. Less code, but
   sea prices are tuned for ships, and a ship would carry goods past the roads and their bandits.

The owner picked approach 1.

## The design (what the owner decided)

### Goods

A new land goods list, separate from the sea `GOODS` in `src/systems/naval/tradeGoods.js`, built the same way
(stackable custom item templates, one per good, after the last used template). Each good has a base price, a weight in
kg, a **tier** (1 to 4), and the **kinds of region** that make it (by climate: woodland, mountain, desert, rainforest,
swamp, and so on). Tier 1 goods are cheap and heavy; tier 4 goods are light and valuable and need a high trading level
to buy.

Trade goods are not sold at ordinary shops and ordinary shops do not buy them (as `shopStock.js` already refuses sea
goods).

### Trade Managers and Trade Administrators

- A **Trade Manager** stands at the merchant yard of every town that has one (a new yard slot beside `stable`,
  `transport` and `carpenter` in `src/world/merchantYards/`). They sell the goods their region makes, a few of each per
  day, and show the local rumors.
- In **cities** (`TownCity`), the same keeper is also the **Trade Administrator** and buys any trade good.
- Buying needs your wagon within reach of the yard (`canAccessWagonStorage` reach). Goods go straight into the wagon;
  selling takes them straight out of it.

### Contribution points and linking

- **Contribution points** come from Renown: a few to start, plus one per Renown level (Renown tops out at 50). Offline
  characters, who have no Renown, use character level.
- Each region is a node. Investing in a region costs points (cheaper for small regions, dearer for big ones). Points
  can be taken back out at any Trade Manager at no cost, so a bad plan is never permanent.
- Two regions are **neighbours** if they share a border on the political map (`getPoliticIndex`). The neighbour table
  is worked out once from the map, not typed by hand.
- **A sale is linked** if your invested regions contain a path of neighbours from the region where the goods were bought
  to the region where they are sold (both ends included). Unlinked, the sale pays 30% of its value.
- Each good remembers where it was bought (the buying region and town) on the item, so the chain and distance are
  known at sale.

### Price at sale

```
sale = base x distance bonus x demand x (1 + bargain bonus) x (linked ? 1 : 0.3)
```

- **Distance bonus:** grows with the straight-line map distance between the buying town and the selling city, with a
  cap, so long hauls pay more.
- **Demand:** each city wants some goods more than others each day (seeded by city, good and day, nudged by the town's
  prosperity from `townEconLaw.js`). Roughly 70% to 150%.
- **Bargain bonus:** a share of the price, larger with trading level.

### Rumors

- Each day a city's strongest wants become **rumors**: "Wayrest is paying well for silk." Townsfolk say them through the
  Living World's trade news (`src/systems/livingWorld/lines.js`), and Trade Managers list the rumors they have heard,
  for nearby cities only, so you learn more by travelling.
- A rumor is true for its day and the next, then fades.

### Trading level

A new trading skill, ranked like the existing professions, earning experience from each sale (more for linked sales,
long distances and high tiers). It raises the bargain bonus and unlocks goods tier by tier.

### The road

- Goods ride in the player's wagon (Small Cart 750 kg, Open Wagon 1,500 kg, Caravan 2,000 kg, from
  `src/travel/wagonKinds.js`). A loaded wagon already cannot be sold or traded (`wagonLoadedHeld`).
- **Goods never leave the wagon** (builder's call, approved with this document). Trade goods cannot be moved to the
  pack, dropped, stored at a home, bank or vault, listed on the market, or given or traded to another player. Every
  item-moving path gets a guard. They leave the wagon only by sale, by a hold-up, or by the owner destroying them.
- **The lock follows the cargo, not the merchant** (builder's call). While a wagon holds trade goods:
  - it cannot be sent to the stables or summoned;
  - it stays a physical wagon in the world even when the Physical Persistence setting is off;
  - it cannot go along on instant travel, carriages, ships, portal stones or teleports.
  The merchant is free to teleport, Recall or join friends in a dungeon. The wagon simply stays where it was left, and
  the merchant has to come back to it. Walking, riding and driving, including accelerated travel and the Overworld view
  (up to x100 on roads), stay open to a loaded wagon. A parked loaded wagon is not robbed while its owner is away.
- **Land only** (owner's decision). Regions are neighbours only across land borders, and goods never cross water.
  Island regions (Betony, Cybiades and the like) trade only within their own island: their Trade Managers buy and sell,
  but every chain stays on the island. If the only land route between High Rock and Hammerfell runs through Cromwark,
  that is accepted; the builder checks the region borders and records what they find.
- **Danger:** each stretch of road has a danger level, highest near outlaw hideouts
  (`src/systems/livingWorld/outlaws.js`), off road, and in the blight or Cromwark; lowest on roads near towns and
  garrison patrols.
- **Hold-ups:** on a dangerous stretch, a loaded wagon can be stopped by the local outlaw band. The band appears as real
  foes. Beat them and you lose nothing. Flee, yield, or die, and they take a share of the crates, up to 30%. Friends
  riding in or beside your wagon fight alongside you and make a hold-up less likely, but the profit stays yours.
- Stolen crates go into the band's camp chest so they can be won back. The camp chest's contents are worked out from
  the Living World's simulated robberies and not stored, so stolen crates need their own small save state (builder's
  call on its shape). Crates won back keep where they were bought, so they still sell as normal.

### Where you see it

A **Trade** window at the Trade Manager with three parts: Buy (today's goods, locked tiers greyed with the level
needed), Rumors, and Regions (your points, the regions you hold, a simple list or flat map to invest and withdraw).
The Trade Administrator's Sell view shows, for each crate, the price and why: distance, demand, bargain, and whether
it is linked. The rebuilt world map (project 3) will draw invested regions, rumors and dangerous roads.

## Left to the builder

These are not settled and do not change what gets built; settle them sensibly and record the choice:

- The goods list itself: names, tiers, weights, base prices, and which climates make what.
- All numbers: points per Renown level and starting points, region costs, distance bonus rate and cap, demand range,
  bargain bonus per level, trading experience curve, hold-up chance per danger level, daily stock.
- Exactly where the new keeper stands in the yard, and their name and look.
- How the danger level of a stretch is worked out from hideouts, roads, patrols and the blight.
- How the trading level is stored (with the existing professions if that path is in the save; otherwise its own save
  key).
- The wording of every refusal, rumor and notice.
