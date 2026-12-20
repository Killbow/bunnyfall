# The Cavern Boss: Vaskarra, the Ore-Widow

Phase 2 of `docs/archive/superpowers/specs/2026-12-03-deep-caverns-design.md` (read its "Phase 2: The cavern boss" and "The
owner's decisions"; this document settles what that section left open). Phase 1 (caverns, rock walls, ropes, hall
shapes) is in PR #362.

## Why

The deep caverns need a reason to reach the bottom, and the owner wants a boss you kill **with a pickaxe**: the
existing hand-mining act turned into a fight. It should be a group moment for a small group of friends, a bit comic,
and possible alone with patience. Her rare drop feeds the mech (Phase 4).

## What she is

**Vaskarra, the Ore-Widow** (the owner asked for a fantasy name; this is Claude's pick, kept unless the owner renames
her): a drider, a dark-elven woman's upper half on a huge spider body, crusted with ore. She waits in the den at the
bottom of every cavern.

- **Drawn** as the deep-caverns spec says: the top half a paperdoll (`composePaperDollPixels`, as `remotePlayers.js`)
  with her own fixed body, outfit and gear, facing the camera; the bottom half a procedural 3D spider body (abdomen,
  eight jointed legs, mandibles at the waist) from meshKit primitives, animated in code. Her ore parts are separate
  pieces on the body, tinted with `MINE_ORE_TINT`, removed when broken.
- **Comic**: she shrieks and complains when her legs jam in the rock, flails while stuck, and dies legs-up.

## The fight (decided with the owner)

1. **Waking.** She sleeps until a player enters the den, then wakes; the boss music
   (`public/sfx/caverns/boss-theme.mp3`, Pixabay licence confirmed by the owner) plays from waking until she dies or
   the den empties.
2. **The loop: she roams, charges, gets stuck** (owner's pick). She skitters about the den and picks a player to
   charge. A wind-up (rear, scrape) warns of it; the charge runs **in a straight line until she hits the den wall**,
   where her legs jam in the rock for a **mining window** (proposed 6-8 s). Then she tears free and the loop repeats.
   A charge that catches a player knocks them down and hurts a lot: dodging her is everyone's main skill.
3. **Mining her.** Her parts are mined only while she is stuck, with the existing hand-mining act
   (`src/professions/mineAct.js`: aim at the glints, strike on the beat). A part needs several windows to break and
   **heals slowly while she roams** (proposed), so a group that mines every window wins and a lone miner wins slower.
   Anyone may mine her whatever their mining rank (parts skip the `tierOpen` gate); each player's ore follows their own
   rank. Target: about 3-5 minutes for a group.
4. **Weapons do nothing to her** (owner's pick). A swing glances off with a line saying only a pick will bite.
5. **Spiderlings** (owner's pick for what the others do). While anyone is mining her, she calls spiderlings that go
   for the miner; the others kill them. More players in the den, more spiderlings (proposed). Alone, you stop mining
   to deal with them.
6. **Breaking parts weakens her** (deep-caverns spec): leg plates slow her charges; abdomen crystals stop her **acid
   spit**, a ranged attack on whoever keeps their distance (proposed); the **core** under her belly opens only when
   every other part is gone, and breaking it kills her.
7. **One kill per mine per reset**, shared. After the kill the den stays empty and the mouth's menu says so.
8. **An empty mine resets her** (owner's call): her broken parts grow back, and she sleeps again, only after **5
   minutes with no player anywhere in the mine** (not just the den), so a death or a reload is not the end of a solo
   fight. The **den gets a rope** once reached, as the halls do (`mineRopes`), so the way back is short.
9. **Mining her is safe for the roof** (owner's call): strikes on her cost no stability and make no noise, and while
   she is awake the ordinary alarm waves do not come into the den (the spiderlings take their place). A collapse
   elsewhere in the mine still seals it, which ends the fight (she resets with the mine).
10. **Rewards**: everyone who broke a part or was in the den at the kill is paid ore from each part and Society Seals
   or XP. **The ore is the best the player's rank opens** (owner's call), capped by the den's depth table: a beginner
   gets iron, a master adamantium in a rich mine, by the same `tierOpen` rule as everywhere else. Each also has a
   **low chance** of a **mech part** (see below).

### The mech part (owner's call)

One kind of part, **counted per character on the account service** (as Engine Fall keeps Heart Cinders in
`engine_cinders`: a migration and a table now), bound by nature (a count, never an item to trade, sell or list). It
does nothing until Phase 4 spends it. **No cap**: one kill per mine per reset, and the walk down, are the limit.

## Goals, non-goals, anti-goals

- **Goals**: the fight above; everyone in the den sees the same charges, windows and parts; it survives a player
  leaving, dying or reloading, and a relay restart; it runs on mid- to low-range PCs.
- **Non-goals**: the kit ladder and the mech (Phases 3-4); any use for the mech part; other bosses.
- **Anti-goals** (a failure even if it works): a damage sponge fought with weapons; players seeing different charges
  (dodging is the fight); her leaving the den, or jamming somewhere she can never get out of; a reward paid twice; a
  fight that resumes wrong after a restart; spiderlings flooding a lone player.

## Approaches

- **A. The relay runs her** (chosen by the owner). The mine's relay room runs the whole fight, the way
  `server/src/world/engineFall.js` runs the Orrery Heart: her state, whom she charges, the windows, part health,
  healing, the kill and the receipts. Each client draws her and judges hits on its own player.
- **B. One player's game runs her** with the enemy motor; the relay keeps only parts and the kill. Less relay code,
  but she must hand over mid-charge when that player leaves or dies, and the others see her late: it breaks the dodge.
- **C. A fixed timeline every client plays alone**: dropped; she must react to who is in the den and who mines.

## How A works (the builder's frame)

- **State in the mine record.** The boss lives in the mine state the relay already keeps per mine room (beside
  `rocks` and `reached`): her phase and its start and end times, her spot and heading, the charge's line, part health
  and who broke what, the spiderling calls, killed or not. It is checkpointed the way Engine Fall's record is, so a
  relay restart resumes the fight, and receipts are stored before they are sent.
- **A timeline, not a tick.** The relay sends each phase with its start time and its line (from, to, speed); clients
  play it out from the clock, and the relay wakes on an alarm only at phase ends. Nothing streams per frame.
- **Charges need no mesh.** The den is a round room whose middle and radius the relay knows from the cave's plan
  (`cavernLayout`), so the relay works out where a charge meets the wall. Charges never end in a doorway (the plan
  knows the den's ways in) and never leave the den.
- **Who is in the den.** Each client says when its player is in the den, with its spot, about once a second while
  there; the relay counts a player present if heard lately. That drives waking, whom she charges (the target's last
  spot), how many spiderlings come and who is paid. The reset (item 8) counts the mine's sockets instead.
- **Mining claims.** A finished mining act on a part sends a word with the part and the act's result; the relay takes
  it only while she is stuck, at most one per act's length from each socket, and decides what lands.
- **Hits on players** are judged by each client against its own player (her body along the charge line, the spit's
  path), as the Heart's attacks are; the relay never needs player hit boxes.
- **Spiderlings** are called as relay events, like the mine's waves today (`wave:s:c:n` events stood through
  `mineFoes`/`mineHost`), as the existing Spider foe.
- **Rewards** go out as relay-signed receipts the account service pays once per player per kill, as mine hauls are
  (`mineReceipt`, `server-account/src/mineHaul.js`); a new account route goes in `ROUTES` too (CLAUDE.md).
- **Page and relay must agree**: a relay version bump (`MINE_CAVERN_RELAY_MIN`), and `MINE_CAVERN_PLAN` bumped if the
  den's plan changes (old pages are told to reload).

## The den

The den becomes the boss's own room (the cavern-shapes spec left this to Phase 2): a wide round arena (proposed
radius 18-22 m, today 16-20) with a flat, calm floor and a smooth band of wall at body height, so where the plan says
the wall is, the mesh agrees and she visibly stops against it. No tiers, lips, slabs or pillars; drips only high up.
If caverns are already live when this ships, the new den comes with a new cavern generation carried by the reset
(`mineResets.js`), so open mines keep their layout until they reset.

## Constraints

- CLAUDE.md: new subsystems in their own modules wired by the hosts (`worldBudgetCheck.mjs`), `npm run check` before
  a push, a changelog line, codex cards (a new card for the boss; update `caverns-mines-overview` and
  `caverns-cavern-plan-and-shape`), comment blocks within the plain-text limits.
- Her on-screen pieces (the part bars, the den's line on the mouth menu, her lines) follow the one interface: built
  from the kit (`src/ui/kit/kit.js`), read `var(--ui-*)` tokens, never branch on the theme (`docs/UI.md`,
  `node tools/uiCheck.mjs`).
- A content switch in `src/mods/contentOff.js` to turn the boss off (the den then stays empty).
- The relay's per-socket facts that must outlive hibernation go in the socket's attachment, not its meters.
- Determinism: anything both relay and client derive from the plan uses the engine-independent maths (`mineMath.js`).

## Calls made in writing this up (the owner may overturn)

- The doc's own proposals: a 6-8 s window, slow healing while she roams, acid spit stopped by the abdomen crystals,
  more spiderlings for more players, a radius 18-22 m arena.
- If caverns are live before this ships, the new den is a new cavern generation in the reset; if not, it is simply
  the den's new shape (old pages are told to reload by `MINE_CAVERN_PLAN`).
- The work goes on the same branch as PR #362, which then carries both phases unless #362 is merged first.

## Left to the builder

All the numbers (part count and health, healing rate, window length, charge speed, damage, spit, spiderling counts,
ore amounts, the mech part's chance), her outfit, her lines, the animations, the wire words' shapes, the exact
receipt and route, and how her paperdoll and spider body join.
