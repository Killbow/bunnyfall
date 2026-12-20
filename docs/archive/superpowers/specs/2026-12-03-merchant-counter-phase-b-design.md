# The Merchant's Counter, Phase B: a shop that grows

Status: built (2026-12-03), on the same branch as Phase A.

Builds on the approved Phase A design, `docs/archive/superpowers/specs/2026-12-03-merchant-counter-design.md` (read it first:
its intent, anti-goals, constraints and law all still bind). Phase A (the counter shift) is built on the same branch;
Phase A and Phase B ship together in one pull request (owner's choice).

## Intent and why

A player good at the counter should get **a shop that grows, a reason to spend the gold, and a way to show it off**,
with the **Merchants' League** as the place it all happens (owner's words in Phase A: upgrades, "new furniture made to
flex this richness in gold", titles and auras from gold earned trading). Phase A gave the shift, the ledger and the
titles; Phase B adds shop level, upgrades, flex furniture, auras, and two items moved from Phase A (streak end bonus,
reopen cooldown).

## Goals

- **Shop level 1-5** from shop experience earned at the counter. A dedicated friend running about one one-hour shift a
  day reaches level 5 in **about two months** (owner's choice).
- **The daily counter cap grows with shop level** (owner's choice B): 50,000 at level 1, +12,500 per level, 100,000 at
  level 5.
- **Upgrades** bought with gold at the Merchants' League clerk, gated by shop level, priced steeply (about 1M in all),
  belonging to the house.
- **Flex furniture** bought once per account at the League clerk, gated by ledger title, then placed free in any of
  the account's homes (owner's choice: approach 2).
- **Two auras** from the ledger: **Gilded Ledger** at Merchant Prince (2M) and **Golden Scales** at Coin Sovereign
  (10M).
- **Streak end bonus** on close (shop experience and League reputation, no gold) and a **10-minute reopen cooldown**.

## Non-goals

- No market stall (Phase C). Upgrades and flex never apply to a stall.
- No change to the Phase A haggle law beyond what the upgrades name below (budgets, patience and mood rules stay).
- Furniture is not a stat bonus: flex pieces do nothing but look rich (the shop sign is the one upgrade with a piece).
- No refunds: upgrades and unlocks are not sold back.

## Anti-goals

- **A faucet the sinks don't answer.** The cap now doubles; the upgrades and flex must take a real share of it back out
  (every coin spent at the clerk stays spent).
- **A pay-to-win shop.** Upgrades make shifts better (more customers, richer customers), never bypass the server's
  rule of every offer, the 200% ceiling, the counter-paid caps or the per-sale cap check.
- **Grind-only levels.** Experience rewards selling well (good price, streaks), not only volume.
- **Breaking the game for anyone who never opens a shop**: everything stays behind `merchantCounter`.

## Constraints from the code

- Everything in the Phase A spec's "Constraints from the code", plus:
- **Phase A law and service** to extend: `src/net/counterLaw.js` (`COUNTER_CUSTOMERS` 6, `COUNTER_DAY_GOLD` 50,000,
  `COUNTER_TITLES`, the per-kind draw in `dealCustomer`), `server-account/src/counterShift.js` (open/next/ask/refuse/
  close; settlement in one batch), migration `0250_counter.sql`, `players.counter_ledger`/`counter_day`/`counter_today`.
- **League hall services**: `src/guilds/bunnyServices.js` lists each hall's keys; the Merchants' League (`merchants`,
  faction 2004) already offers M - Market, T - Traders, W - Delivery writs. The clerk's new entry goes there.
- **Prior art for gold-bought unlocks**: the Honor Shop (`src/homes/honorShopLaw.js` `HONOR_REWARDS`, decorator
  integration, `server-account/src/honorDecor.js` `honorDecorAllowed` checking a piece against what the player
  unlocked). Flex pieces follow its shape, but unlocks are **server rows bought with gold**, not signed point proofs.
- **Auras**: closed list `AURAS` in `src/net/identityToken.js`, names in `src/ui/playerBadge.js`, looks in
  `src/render/auraRing.js` (`AURA_LOOK`), granted in `aurasHeld` (`server-account/src/titles.js`) from the `players`
  row, as the Phase A titles are from `counter_ledger`.
- **Gold paths**: purse gold moves through the checkpointed-save `realmGoldAct` path, as the tavern and Phase A do.
- **Shelf limit**: `VENDOR_STOCK_MAX` (60 per account across all traders, `src/net/vendorLaw.js`) and its refusal
  text `vendor-full`.
- **Houses change hands** (`server-account/src/homeTransfer.js`, `home_offers`, co-owners in `home_owners`; `homes`
  rows cascade on delete). Shop state keyed by the house must go with these rules.
- Host files stay small; new routes go in `ROUTES` and `index.js`; `npm run check`; tests in `tools/counter*.test.mjs`.

## Approaches considered (how the buying works)

1. Upgrades at the League clerk; flex pieces in the home decorator through the existing paid-decor path (pay on
   placing, half back on removing, per home). Least new code, but the weakest sink and you pay again per home.
2. **The League clerk sells everything; flex pieces are unlocked once per account** *(chosen by the owner)*. Upgrades
   stay on the house; each flex piece is bought once, then placed free in any of the account's homes, like Honor Shop
   unlocks but for gold. Every coin spent stays spent, the League hall becomes where merchants go, and the pieces
   follow the account as titles and auras do. Cost: a small unlock table and a clerk window.
3. Everything from a "League Shop" tab in the decorator, no hall visit. Simplest to use, but the League disappears
   from the world.

## Design

### Shop level and experience

- **Experience** is earned per settled counter sale and lives on the **house** (with its upgrades). *Initial values,
  for playtesting:* `floor(price / 100)` per sale, ×1.5 when the sale is at or above worth (100%). A walkout gives none.
  Experience only ever comes from gold actually earned, so selling worthless items earns nothing (anti-grind).
- **A daily experience limit** *(my call, after the builder check)*: a house earns at most **250 experience per UTC
  day** (sales and streak bonus together). This makes the pace the same for everyone who plays most days, whatever
  their stock, and stops cheap-item shift-spam from levelling a shop.
- **Levels** *(initial thresholds)*: level 2 at 1,750, level 3 at 5,250, level 4 at 8,750, level 5 at 14,000
  experience. At the daily limit that is about 1, 3, 5 and 8 weeks; a player who rarely fills the limit takes longer.
- Experience is added in the same settlement batch as the sale (one receipt, never twice on a retry).
- The haggle window and the clerk show the shop's level and progress to the next.

### The daily cap grows with level

- Cap for a sale = `50,000 + 12,500 × (level − 1)` of **the shop making the sale** (50k, 62.5k, 75k, 87.5k, 100k).
- The account's day total stays one number (`counter_today`): a sale fits when `counter_today + price ≤ that shop's
  cap`. A level-1 shop on an account that already sold 60k today at its level-5 shop is full for today.
- Everything Phase A does with the cap (deal only wants whose 200% fits the headroom, dial ceiling, "the League's
  ledger is full for today") uses this per-shop cap. The `counter` faucet logging is unchanged.

### Upgrades (at the League clerk, belong to the house)

*Initial prices and gates, for playtesting; about 1,000,000 in all:*

| Upgrade | Needs level | Gold | Effect |
|---|---|---|---|
| More customers I | 2 | 20,000 | 8 customers per shift |
| Better clientele I | 2 | 40,000 | budget draw shifted upward; more nobles |
| Shop sign | 3 | 80,000 | creature traders more likely, especially kinds from outside the region; unlocks the sign piece |
| More shelf I | 3 | 60,000 | +20 to the account's trader limit |
| More customers II | 4 | 150,000 | 10 customers per shift (needs I) |
| Better clientele II | 4 | 200,000 | a further upward shift (needs I) |
| More shelf II | 5 | 450,000 | +20 more (needs I) |

- **The clerk serves League members only** (owner's choice): the buying character must be a member of the Merchants'
  League (faction 2004, any rank), read by the service from the checkpointed save the way Phase A reads League
  membership. Non-members see the clerk's entry say the League sells only to its own. Running a shift, the ledger,
  titles and auras still need no membership.
- Bought by a character who owns the house (main owner or co-owner), from that character's purse, at the Merchants'
  League clerk in any League hall. The clerk lists the account's houses, each with its level, experience and the
  upgrades it can buy now (and what the rest need).
- The upgrade effects are read by the **service** when it deals customers (count, budget shift, kind weights) from the
  house's stored state, never from the client.
- **Shop sign** *(my call, after the builder check)*: every shop keeps all nine creature kinds as in Phase A. The sign
  raises the creature share of the draw and the weight of kinds far from their homeland, so "more kinds" means you meet
  the far-off ones more often. No kind is removed from shops without a sign.
- **More shelf** *(my call)*: the account's trader limit is `60 + 20 × (shelf upgrades of the best house the account
  owns)`, up to 100. If a house with shelf upgrades leaves the account, existing listings stay; new ones are refused
  until under the limit (the same `vendor-full` text, with the new number).
- **The house keeps its shop**: level, experience and upgrades go with the house when it is sold or transferred and
  are lost when the house is deleted. The sale/transfer prompt warns the seller (Phase A spec, "my call").
- A shift in progress uses the house's upgrades as they were at `open`; a purchase applies from the next shift.

### Flex furniture (bought once per account at the League clerk)

*Initial list (names and art left to the builder; in the gold/coin family):*

| Piece | Needs title | Gold |
|---|---|---|
| Coin piles | Peddler (10k ledger) | 10,000 |
| Merchant's scales | Peddler | 25,000 |
| Strongbox | Shopkeeper (100k) | 50,000 |
| Rich tapestry | Shopkeeper | 75,000 |
| League charter frame | Merchant of the League (500k) | 150,000 |
| Gilded counter | Merchant Prince (2M) | 250,000 |

- Bought by a League member of the account (as for upgrades). Each piece is an **account unlock**: bought once, then shown in the decorator (as Honor Shop pieces are) and placed
  free, as many times as decor limits allow, in any home of the account. The service checks a placed flex piece
  against the account's unlocks, as `honorDecorAllowed` does; a piece placed before is kept (`existing`).
- The **shop sign** piece comes with the Shop sign upgrade and is placeable only in that house.
- Flex pieces are pure decoration (no stat). The gilded counter is decoration, not the counter station itself.

### Auras

- **Gilded Ledger** at ledger 2,000,000 (Merchant Prince) and **Golden Scales** at 10,000,000 (Coin Sovereign), added
  to `AURAS`, `playerBadge.js`, `AURA_LOOK` (gold/coin family) and granted in `aurasHeld` from `counter_ledger`, like
  the titles. Ids, exact looks and shader kind left to the builder (reuse an existing ring kind in gold if a new one
  is costly).

### Moved from Phase A

- **Streak end bonus on close**: when a shift ends (closed, last customer, or expired and settled on next use) with a
  live streak of N ≥ 2 sales at or above worth, it adds **10% of the streak's gold as experience** (`floor(gold / 1000)`)
  and **1 League reputation per sale in the streak, capped at 5**, never gold. The experience counts toward the daily
  limit. Settled in the request that ends the shift, with its receipt.
- **One open shift per account** *(my call, after the builder check)*: Phase A allows one per character; Phase B makes
  it one per account, so two characters cannot run two shops at once and double the hourly volume.
- **Reopen cooldown**: an account cannot open a new shift until **10 minutes** after its last shift closed or expired
  (checked by the service; the trader menu says when the shop can open again). This is the per-hour bound of Phase A's
  Design 9.

### Gold out, accounted

- Every clerk purchase is recorded with its price (account, character, house or piece, gold, time), so the owner can
  see how much gold the shop takes back out. Whether it also shows on the realm-budget page is left to the builder.

## Left to the builder

- Exact experience values, thresholds, prices and clientele/sign shifts (initial values above, for playtesting).
- Table and route shapes (e.g. a `counter_shops` row per house, a `counter_unlocks` row per account and piece,
  `/v1/counter/clerk`), migration number, file names under `src/trade/counter/`.
- The clerk window's look (follow the active UI skin, as the haggle window does) and its key in the hall menu.
- Art for the flex pieces and the sign (procedural or vendored, following other Bunnyfall models), and aura looks.
- Whether the realm-budget page shows the gold the clerk took in.

Phase B gets a changelog line, a `merchant-counter-*` codex card update, tests in `tools/counter*.test.mjs`, and
`npm run check`.
