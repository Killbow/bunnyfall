# Design notes: Items

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/items/sentinelShop.js`

BUNNYFALL (2026-11-20, the owner: "a shop for donators to get unique items with special imprints on them and maybe some
welkynd shards using this temporary currency ... some of the new imprints should also be for the crossbow"): WHAT THE
SENTINEL ENVOY SELLS FOR GARRISON TOKENS. The tokens are a balance the account service keeps (server-account/src/sentinel.js,
net/sentinelLaw.js has the offers and their prices); here are the pieces themselves, made on the pack once the service has
taken the price.

  THE GEAR is eleven Legendary records nothing rolls (`shopOnly`, as Nyx's are - systems/wild/nyxShop.js): a ring and a shield,
  and nine arms - two swords, an axe, a hammer, a dagger, a staff, a longbow and two crossbows. Each carries an IMPRINT - a
  named power of the ladder's own kinds (systems/loot/lootRarity.js, lootPowers.js), so every power here is one the combat
  code already runs: Echo, Rage, Flow, Venom, Conduit, Hunter's Moon, an Earthshaker's splash, a Chain Lightning's arc, the
  Bulwark. Bought pieces are known and bound to the character.
  THE SHARDS are Welkynd Shards (systems/gate/gateSpoils.js), bound as they always are.

## `src/items/techniqueLegacy.js`

BUNNYFALL R6.2 (fix plan, owner decision D14a): weapon techniques are retired. A technique line already on an item
stays in the save and stays lawful (no item-law change), and is read here as a passive of equal budget: "+N% damage"
on that item's own blows against foes (a Gauntlets line: bare-handed blows), in the loot registry of the gear
category (lootPowers.js lootBlow, powerCeiling.js blowRoom). New drops no longer roll the line (lootRarity.js).

N is the technique's measured sustained gain: what it added to plain damage per second on one target, its multiplier
over one plain attack once per cooldown, with the family's reference attack period measured on the production
machine (tools/combatAudit/techniqueGain.mjs, techniquePeriods.mjs --table). Each id and band holds the gain at the
band's two ends; a value inside the band reads on the straight line between them (the gain is linear in the value).
tools/combatAudit/itemProgression.mjs (case techniqueLegacy) checks every line against a fresh measurement.
