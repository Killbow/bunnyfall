# Street crimes

Mugging, protection money and moon sugar (src/justice/street/). Every number lives in `STREET` in
`src/justice/street/streetLaw.js`. They are first drafts and have not been playtested; the owner reviews them.

## Pay

- A job that works pays about what a quest pays at the player's level: the classic quest gold roll with no guild
  (quest/item.js `_createGold`), 150-200 x (level / 2 + 1, at most 10). Level 1: 150-200; level 4: 450-600; level 18
  and up: 1500-2000. Mugging and sugar sales scale by the payer's work: x1.25 nobles and the like, x0.75 labourers.
- Only 3 such paydays a UTC day, counted across muggings, racket collections (the first one too), sugar sales and
  tavern lifts, and saved. After that each job pays its small amount below and says so. The cap is a draft: without it
  a city of walkers, six rackets and rest-a-day loops would pay quests' worth every few seconds.

## Mugging

- Steal mode, weapon out, click a townsperson. A confirm window shows the chance first.
- Chance: 35% + 3 per level you are above the victim + half a point per Strength point above 50, +25 if the victim is
  giddy on moon sugar, kept between 10% and 90%. Townsfolk outside the living world count as your level.
- Small purse (after the day's quest-sized paydays): nobles, courtiers, merchants and retainers 30-90 gold + 2 per level; labourers, farmers, fishers, homemakers,
  beggars, helpers and servers 5-25; everyone else 15-45 + 1 per level. 30% of purses also hold one Moon Sugar.
- Watch: a refusal is always reported. A success with no witness is reported 10% of the time; with witnesses 45% plus
  15% for each one after the first, at most 95%. Witnesses count within 24 m by day and 10 m at night. The crime is
  Assault. The guard and patrol jobs cannot be mugged. One try per person.

## Protection money

- Steal mode, weapon out, click a shopkeeper (shops and taverns). Chance: 30% + 2 per level - 2 per shop quality + the
  same Strength part, kept between 10% and 85%. A refusal calls the watch (Criminal Conspiracy).
- Small dues (after the day's paydays): 4 + 2 x quality gold a day (6 to 44). The first visit pays at once. Collect in Steal mode (no weapon needed); up
  to 7 days build up. Alchemists add one Moon Sugar to each collection.
- At most 6 shops. Each collection risks the keeper having told the watch: 8%, plus 4% for each shop held past two.
  Then the watch comes and that shop stops paying.

## Moon sugar

- Template 734, stackable, base price 10. Sources: 10% of successful pickpockets, 30% of mugged purses, alchemist dues.
- Used from the pack in a town, it is palmed for 30 game minutes; the next Steal click on a person sells it (small price after the day's paydays: nobles and
  the like 35-60, tradesfolk 25-45, labourers 15-30). The buyer is giddy for 120 game minutes. Witnesses report the
  sale at 25% plus 15% each after the first (Smuggling). Offering it to the watch is an arrest.
- Used in a tavern, it spikes the keg (once a tavern a day). 20% of the time the innkeeper sees and calls the watch.
  For 120 game minutes the patrons giggle and each one's purse can be lifted once in Steal mode, unseen (small purse 4-15 gold).
