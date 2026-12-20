# The Royal Wagon and Engine Fall: design

Date: 2026-12-01. Status: draft for the owner's approval.

Lines marked **(my call)** were filled in by Claude, not decided by the owner. Every number is a starting value to tune.

## Why

The owner wants a new PvE event whose drops feed a feature with real impact: something players **cannot do today**.
Online, land fast travel is refused (`ONLINE_LAND_TRAVEL_REFUSAL`), Dagon's Breach (the Portal Stone source) is switched
off, and nothing lets a group cross the map quickly. The answer is the **Royal Wagon**: a top wagon with a star-reading
device that turns the event's drops into upgrades: faster roads, fewer travel stops, a free teleport to the wagon, and
later star gates. It must be a **long grind**: fully upgraded costs over 1,000,000 gold and a lot of event farming.

The event, **Engine Fall** (my call on the name), is a fallen star you fight inside an exclusive circle: four waves, then
a bullet-hell boss, scaled to the people inside so it stays fresh and hard at every level.

Built in this order: **1. Engine Fall, 2. the Royal Wagon.** Star gates get their own design later.

## Goals

- A year-round, online-only wave-and-boss event at a fallen star, entered through a circle, scaled to who is inside.
- A new boss that plays like nothing else in Bunnyfall: a bullet-hell sky phase, a crash window, a teleporting ground
  phase, with its own music.
- A new resource, **Star Cinders** (my call on the name), that only the event gives.
- A **Royal Wagon** (100,000 gold) that carries passengers and has a **Star Reader**: a small orrery inside the wagon
  whose **star menu** spends cinders and gold on upgrade tracks.
- A grind measured in months: over 1,000,000 gold in upgrades, and cinders that gold cannot buy.

## Non-goals

- **Star gates** are named and reserved here, designed later.
- No change to Starfall or the Witches' Festival (`starfallLaw.js` and its festival window stay as they are).
- No PvP in the circle. No Company-owned or shared wagons.
- No new horse kinds.

## Anti-goals (it fails if...)

- ...gold alone can finish a wagon.
- ...a player is hit by something they could not see or could not have dodged from first person.
- ...the fight is trivial for a high-level group or hopeless for a low-level one.
- ...the homing star or star gates make overland trade pointless (a loaded wagon must still drive its goods).
- ...anything in the Witches' Festival or Starfall breaks.

## Approaches

Three ways to build the event were considered:

- **A. Extend Starfall** with a year-round mode, the circle and a new boss. Most reuse, but Starfall is tied to the
  festival, covens and a questline, its boss is driven by one player's client, and most of its boss code would be
  replaced anyway.
- **B. A new event that borrows from both (chosen by the owner).** Its own module and switch. It reuses Starfall's site
  finding, crater and wave spawning, and runs the boss on the relay the way **Dagon's Breach** does: the relay owns
  boss health and the attack schedule, each client judges its own footing, and kills come back as signed receipts the
  account service pays out. Leaves the festival untouched and is trustworthy enough for a large grind.
- **C. A separate arena per group** (like the Breach court). Exclusive by construction, but loses the star landing in
  the real world, and is the biggest build.

The wagon has one sensible way: a fourth kind in `WAGON_KINDS`, with its upgrades and cinders kept on the account
service rather than the character save.

## Part 1: Engine Fall

### Schedule and site

- **(my call)** One engine falls every **2 real hours** (12 a day) at fixed UTC times, online only, behind a new
  `contentOff.js` switch `engineFall`. It appears on the event board (`eventTimers.js`) like the Sea Serpent.
- **(my call)** About 10 minutes before impact, an omen: a red streak across the sky, using the existing meteor fall
  look (`src/worldEvents/meteorFall.js`).
- **The engine lands near the players who are online** (owner's decision). Online, land fast travel is refused and
  Portal Stones are not dropping, so a site anywhere in the Iliac Bay would be out of reach for most. At the omen,
  the **relay** picks the site: a wilderness spot from Starfall's candidate pool (`findStarSites`, with its crater
  clearing) within a short ride of an online player (**(my call)** about 4 map pixels), preferring the spot that the
  most online players can reach. The relay announces the chosen site with the omen. Unlike Starfall, the site is not
  derived from the clock alone. It is kept clear of an active Starfall star and serpent site.
- **(my call)** The fall stays open for 30 minutes after impact. If nobody starts it, it fades.

### The circle

- The crater's outer ring (Starfall's stand ring, about 14 to 20 m) is drawn as a **star circle** on the ground.
- Stepping inside joins the fight. **(my call)** The first player inside starts a **60-second gathering** countdown,
  so friends can arrive.
- The circle **closes when a wave starts** and reopens during the **break between waves** (**(my call)** 15 s,
  longer than Starfall's 5 s so people can step in). It stays closed for the whole boss fight.
- **(my call)** From the first wave on, walking out (more than 3 s past the line) or dying puts you out for this fall.
  You keep what you earned from waves already cleared, and your receipt waits for you even if you leave or reload.
  During the gathering you may step out and back in freely; if everyone leaves, the fall goes back to waiting.
- **Only people inside the circle earn cinders.** People outside can watch.
- **(my call)** "Closed" means the circle refuses to enrol anyone new; there is no physical wall. People outside are
  not enrolled: their blows on wave foes and the boss count for nothing (the relay takes boss blows only from enrolled
  fighters inside the circle, as the Breach takes them only from inside its court), and shards and slams only hit
  enrolled fighters. Wave foes are held to the circle and do not chase people outside it.

### Scaling

- **Enemy level is the median level of the players inside**, worked out exactly (not in Starfall's three bands) at
  the start of each wave and of the boss, clamped to 1..60.
- **(my call)** Enemy count per wave grows with the number inside, using Starfall's `starWaveSize` shape.
- The boss's health and per-fighter budget use the existing boss rules (`bossBudgetTake`, `bossPartyFactor`, the R4.4
  reference budget at the median level), so more players end it sooner.
- **Solo is allowed but hard** (owner's decision). One player can start a fall and win it: the boss's health for one
  fighter is the R4.4 solo share, and waves for one use the smallest `starWaveSize`. No minimum number of fighters.

### Waves

- **Four waves**, each ended by a short break. **(my call)** Wave enemies are existing Daggerfall foes marked as
  star-touched (a red ember tint and glow, the way blighted foes are tinted purple). The builder picks the roster.
- **(my call)** If every player inside is out, or 15 minutes pass from the first wave, the fall is **lost**: no boss
  cinders.

### The boss: the Orrery Heart

Inspired by the owner's art: a dark sphere with a red cage at its centre, two crossed rings around it and glowing red
nodes on the rings. It reads as a broken piece of the machinery that turns the sky. **(my call)** on the name.

1. **Arrival.** It bursts out of the star and **slams**, throwing everyone back to the circle's edge (not out of it).
   **Its music starts.**
2. **Sky phase.** It rises out of reach and cannot be hurt. Its rings spin and **each red node fires**: rings of shards
   with gaps to slip through, spirals, sweeping lanes, aimed bursts, plus big area attacks marked on the ground.
   **(my call)** About 25 to 30 seconds.
3. **Crash.** It slams down. The rings fall to the ground around it and the red cage opens: **the damage window**.
   **(my call)** About 10 seconds.
4. **Ground phase.** It teleports around the circle (the rings fold to a point, then open elsewhere) with ground
   attacks (telegraphed blows, as in `blowShapes.js`).
5. **(my call)** At **two-thirds and one-third health it rises again**, and each sky phase is denser than the last.
   It fights on the ground from one-third until it falls.

**Rules for the bullets, so dodging works in first person:**

- Shards fly **low, at about chest height, across the ground**, never rain from overhead.
- They **glow**, travel slowly enough to read, and every sweep is **marked on the ground** before it fires.
- The node about to fire lights up first, so players can watch where the next pattern comes from.
- Every pattern leaves a way out for a player running at the Breach's reference speed (7.6 m/s), the same rule
  Dagon's Breach follows.
- **(my call)** A shard hit costs a share of the player's maximum health, so it hurts the same at every level.
- Patterns are **seeded**: the relay announces which pattern starts when, and every client draws the same shards from
  that. Hundreds of shards never travel over the network. Each client judges its own hits.

### Music and art

- The owner's song `bielbeats-phunky-boss-fight-458803.mp3` (Pixabay; licence confirmed by the owner) **loops** for the
  boss fight. It starts at the slam and stops when the boss falls or the fall is lost, heard near the circle. Credit
  **bielbeats (Pixabay)** in `src/ui/credits.js`.
- The song sits at `C:\Users\emanu\Downloads\Mouse girl\bielbeats-phunky-boss-fight-458803.mp3` (37 s); copy it
  into the repo's audio.
- The owner's art is a **single concept picture**, kept at
  `docs/archive/superpowers/specs/2026-12-01-engine-fall-boss-art.webp`. The plan needs a step to **draw** the boss sprite from
  it, with the core, cage, rings and nodes as separate layers so the rings can spin, fall and fold.
- Effects through **pixelfx**: shards, the slam shockwave, ground warnings, the teleport fold, the nodes cooling into
  cinders.

### Rewards

- **(my call)** Cinders per player inside: 3 per wave cleared, 10 for the boss kill. A boss kill also has a **25%
  chance** of a **Heart Cinder**, the rare one the late tiers need.
- Paid like the Sea Serpent and Breach: the relay signs a receipt and the account service pays it into the account's
  balance through a claim route (added to `ROUTES` in `service.js` as well as `index.js`).
- **(my call)** Cinders are an **account balance**, not an item (like Dusk Tokens): they cannot be traded, sold or lost.
- **(my call)** Trust is split. The **boss** runs on the relay (health, schedule, signed kill receipt). The **waves**
  keep Starfall's model, where the encounter owner's client reports kills and clears and the relay accepts them only
  from that owner. This is a small friend group, and relay-checked waves would be a large separate build. The wave
  part of the receipt is signed by the relay from the owner's reports, and says so.

## Part 2: The Royal Wagon

### The wagon

- A **fourth wagon kind**, `royal`, added at the end of `WAGON_KIND_ORDER` (the wire code is the list index).
- **100,000 gold.** **(my call)** Sold at the merchant yards of regional capitals only.
- **(my call)** 2,500 kg hold, **6 seats** for passengers (like the Open Wagon's riders), **and** a walk-in room (like
  the Caravan). Pulled by 2 horses with the existing harness.
- A royal look: larger and dressed (paint, banners, gilding). The builder picks the base model.
- **(my call)** **Bound**: it cannot be traded, sold, listed or vaulted, so its upgrades never change hands.
- It counts as a trade wagon for overland trade. That design's "no new wagon kinds" line is amended for it.
- **(my call)** **Online, registered accounts only.** Yards do not stock it offline or for guests. A Royal Wagon item
  found in an offline save is judged at its 100,000 value (`worthCeiling`) and works as a plain wagon with no upgrades.

### The Star Reader and the star menu

- The Star Reader is a small copy of the Orrery Heart standing in the wagon's room. Pressing it opens the **star
  menu**: the upgrade tracks, each tier's cost in gold, cinders and Heart Cinders, and what it does.
- **(my call)** Upgrades belong to the **account**, so every character's Royal Wagon on that account shares them.
- Buying a tier spends cinders from the account balance and gold from the character's save on the account service,
  the way buying a home pays from the save (`payFromSave` in `realmGoldLaw.js`).

### Upgrade tracks

All costs are starting values. **(my call)** The totals: about **1,030,000 gold**, **2,900 cinders** and **25 Heart
Cinders**, about two months for a player who clears two falls a day.

**Speed** (5 tiers): the wagon is faster on the road, both driven and in accelerated travel. +6% per tier, +30% at
tier 5. Gold 20k, 40k, 60k, 80k, 100k. Cinders 60, 120, 180, 240, 300.

**Security** (10 tiers, the slow one): while travelling with your Royal Wagon, enemies stop you less often.

- Each tier adds +4% to the chance to avoid an encounter (on top of today's Luck and Stealth formula,
  `avoidEncounterChance`) and raises that chance's cap by the same amount.
- Each tier adds +3 s to the safe window after avoiding one (today `IGNORE_ENCOUNTERS_SECONDS = 15`).
- Each tier lowers the overland trade hold-up chance by 6%, so it's 60% lower at tier 10.
- Gold 15k, 20k, 25k, 30k, 40k, 50k, 60k, 70k, 80k, 90k. Cinders 40 rising by 20 a tier to 220.
- Heart Cinders 2, 3, 5 at tiers 8 to 10.

**Homing star** (5 tiers): teleport yourself to your parked Royal Wagon, free, online included.

| Tier | What it does |
|---|---|
| 1 | Cooldown 6 hours |
| 2 | Cooldown 3 hours |
| 3 | Cooldown 1 hour |
| 4 | Party members who accept come with you |
| 5 | Cooldown 20 minutes |

- Gold 30k, 40k, 50k, 60k, 70k. Cinders 100 rising by 20 a tier to 180. Heart Cinders 5 and 10 at tiers 4 and 5.
- It is refused for the same reasons a Portal Stone is (`portalHold`: dead or busy, duel, siege, enemies near, a
  journey in progress). It is also refused inside an event ground or arena, and when the wagon is not parked outdoors.
- The wagon does not move, so trade goods in it still have to be driven.

**Star gates** (later): reserved in the menu as a locked track. **(my call)** It opens once Security reaches tier 6
and Homing star tier 3. Its own design decides where gates lead and their rules. Fixed now: **a gate never opens
while the wagon carries trade goods.**

## Constraints

- Follow `docs/GUIDE.md`: new modules, wired with a line or two into the hosts (`world.js`, `worldModes.js`, the relay
  `Room`). Check `node tools/worldBudgetCheck.mjs`.
- New wire fields pass through `src/net/wire.js`. Text is written with `t()`, then run `l10nExtract.mjs`.
- New account routes go in both `index.js` and `ROUTES`, checked with `routesCheck.mjs`. A migration holds the
  cinder balance and the upgrade tiers.
- Version floors gate the relay protocol, as the serpent and Breach do.
- Codex cards for the event and the wagon. A `CHANGELOG.md` line for each part.

## Left to the builder

- Every number above, tuned in play.
- The wave enemy roster and the star-touched look.
- The pattern library (which patterns, their speeds and densities per sky phase), within the bullet rules above.
- The boss sprite's layers and animation, and which pixelfx effects to use.
- The Royal Wagon's base model and dressing.
- Where the star menu sits in the existing window kit, and the file layout.
