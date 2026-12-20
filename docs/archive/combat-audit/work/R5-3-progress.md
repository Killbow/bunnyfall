# R5.3 progress: item power budget (13 C7)

Worktree `.claude/worktrees/r5-3-items`, branch `combat/r5-3-items`, base `combat/integration` `6fb29d8f7` (R0-R4).
Before-numbers come from a detached worktree of that commit (`.claude/worktrees/r5-3-base`).
Closes EQP-05, EQP-06, EQP-08, EQP-09, EQP-10 (EQP-12's worker side was R1 S1.1; its probe stays FIXED).

## Done

- `src/combat/balance/items.js` (new leaf, `BALANCE.ITEMS`): `ROLL_MOST` 2.0, `WEARER_CAPS` (thorns 10, leech 10, focus
  30, castSpeed 30, potency 30, wellspring 10; `lootPowers.js` now reads its caps from here), `REFLECT_MOST` 0.5.
- Roll stage budget (13 A4 "gear x1.6-2.0", A6 row 2): `heirloom.js heirloomDamagePct` gives only what the affix and gem
  damage and the hardened template leave under x2.0 over the template roll. Runtime, so it convicts nothing; it binds only
  a gemmed 38-40% line or a hardened 40% Masterwork at four or five generations (-1% to -3.5% per swing).
- EQP-05 / EQP-06, item law 17 -> 18: `imprintChoices` keeps to the record's `templates` (`imprintFitsTemplates`); one
  power to a Rare: `imprintRefusal` answers `enchanted` for a piece with Item Maker rows, `enchantDecision` and
  `itemMakerRefuses` refuse an imprinted piece; Hoper's Hold's imprint takes no enchanted piece. An imprint is stamped
  `imprintLaw` (`IMPRINT_LAW` 18, declared in `itemFields.js`); `MAKER_ROW_LAW` 17 -> 18. The law (`MAKER_ERA_IMPRINT`)
  refuses a stamped imprint off its record's list or beside a maker row, and a row stamped 18+ beside any imprint.
  Unstamped imprints and rows (laid before law 18) keep their pairs (grandfathered, as R1's `MAKER_ERA_*`).
- EQP-08: the item card names the worn-together cap of every capped line kind (`wearerCapLine`), and an unidentified
  piece's card says its hidden lines work while worn (classic parity kept: they still work).
- EQP-09: the Ring of Namira pays back at most half the blow (A6 row 11) through `paidBack` (never the last point);
  Mehrunes' Razor slays no player, boss or elite (`razorProof`: `pacifyImmune`, `eliteFoe`, `staffBoss`, `sifrit`,
  `relayHealth`, `bossBudget`, players and peers).
- EQP-10: `reforgesSpent` (count at `REFORGES_MAX` 31) refuses both reforge paths (`spent`) and `reforgeAffix`.
- `WEALTH_VERSION` unchanged: `itemWorth` does not change. `JUDGE_VERSION` follows the law (18).

## Acceptance

- `eqpProbes.mjs`: EQP-05, EQP-06, EQP-08, EQP-09, EQP-10 PASS (reproduces) -> **FIXED**; EQP-01/01b/02/03/12 stay FIXED.
  EQP-05: law-18 imprint of Nightwhisper on a Dai-katana `["imprint"]`, on a dagger `[]`, laid before law 18 `[]`.
  EQP-06: row stamped 18 beside an imprint `["enchantments"]`, the same pair laid before `[]`.
- `itemProgression.mjs` budget rows (every lawful new mint against the plain Daedric piece of its tier, same wielder and
  rework row): largest roll-stage multiple 2.115 (Dai-katana 6d, crafted Masterwork h+18 + heirloom; the hardened template
  rounds up) / 2.062 (exalted 40 + gems + heirloom) / 2.037 (step 5, gemmed Legendary 38 + heirloom)
  -> **2.000** (within x2.0); swing over plain Daedric at Strength 100 at most 1.396, at Strength 50 at most 1.616.
  Per swing: Dai-katana step 6 44.21 -> 43.44, 6d 45.36 -> 43.78; Longsword 6 33.27 -> 32.73, 6d 33.44 -> 33.00.
- Review focus 1 (`tools/combatAudit/itemBudgetJudge.mjs`, new): a save of every item kind minted by the base tree's
  honest client (301 pieces: shop, Nyx, Sentinel, Hoper's Hold, corpse, vial, shards, every Legendary record, Magic and
  Rare drops, 68 codex imprints on and off their records' lists, Item Maker Rares, both imprint/Item Maker pairs, gemmed
  pieces, gen-5 heirlooms, a reforged piece, crafted and tempered pieces of each kind, Aetheric, Gilded, all 23
  artifacts): judgeSave findings **0 under law 17 and 0 under law 18**. The same save minted by this tree's client (271
  pieces, stamped): 0 under law 18.
- `xvItemsNet.mjs`: identical but for `ITEM_LAW_VERSION / JUDGE_VERSION` 17 -> 18.
- Datasets regenerated: `item_progression.csv`, `itemDatasets.mjs` (also picks up R1's shop records and R3.6's Panoply
  text, which earlier lanes did not regenerate).

## Decisions needed (not done)

- 13 A7 slot budgets as points per tier (common 0, magic 4, rare 8, legendary 12, aetheric/artifact/gilded 14) with
  line values re-banded to ~1.5x from magic to legendary: a re-band of every affix range for new drops, a large design
  change to loot. Not done; the per-piece roll budget above and "one power to a Rare" are what this item enforces.
- The Ring of Namira was lethal in classic (a reflection can kill). It now follows thorns and Spite (never the last
  point). Owner may prefer lethal reflection at the 50% share.

## Deploy

The account service must be redeployed with the client: a law-17 judge refuses Item Maker rows stamped 18
(`itemBudgetJudge.mjs --judge <law-17 tree>`: 3 findings on the new save). A peer on a client not yet reloaded refuses a
law-18 Item Maker piece as loot the same way. No relay change, no new route, no migration.

Not verified: browser (no browser here): the Reforge's imprint list and refusal labels, the Item Maker refusing an
imprinted piece, Hoper's Hold's eligibility text, the item card cap line.

## Checks

`npm run lint`, `npm run types`, `worldBudgetCheck.mjs`, `routesCheck.mjs`, `codex:check` pass; `npx vite build`
succeeded here this time (no EMFILE). `plainText.mjs --check` adds no OVER line. `golden.mjs --check`: every probe
identical (no golden probe carries an heirloom, imprint, artifact or reforge count).
