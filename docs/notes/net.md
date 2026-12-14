# Design notes: Net

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/net/peerBlowLaw.js`

R5.1 (fix plan 13 WP-30; NET-01, NET-08, NET-13): THE OWNER'S PLAUSIBILITY CHECK ON A PEER'S BLOW. A shared foe lives on
one client (its owner); a peer's blow on it arrives as a `hit` frame whose number is the striker's word. Before this,
the owner took any 0..10000 from anywhere in the room. Now each frame meets, at the owner:
  - reach: the striker's feet (the frame's `p`) and its body as the room streams it (the peer's pose) within its kind's
    reach of the foe, with the foe's and the striker's movement while the blow was in flight;
  - rate: the striker's actions a second, a swing or a cast (`q`, the striker's sequence) one action whatever number of
    bodies it meets, so cleave, volley, area spells and multi-effect casts share one token;
  - damage: a frame top and a (striker, foe) purse, both from the striker's SIGNED level (`cl`, which the relay stamps
    on the frame it forwards) - the striker's strike spell level (`lv`) is tied to it too;
  - boss traits the owner can judge (NET-13): a shaft on a blade-turning foe, any spell on the Magebreaker Sentinel;
    F3 (M9): a swing by the weapons the relay saw in the striker's hands, a spell by the elements it saw it cast
    (wire.js hitHandsOf / hitCastMask, bossTraits.js traitShareOf) - the share bounds the blow, not its strike spell.
Every bound is set so an honest client - an older build that sends no `q` included - always meets it: the tops are
several times the spellmaker's top at the level, the rate is the client's own HIT_HZ_MAX send gate with seconds of
jitter, the reach the longest flight of a shaft plus the movement of both bodies. A cheat meets them too, but no longer
one-shots a foe from across the cell or lands 10000 a frame at level 1.
Modes: the relay says `pb: 1` on the frame when its `peerBlows` setting is 'enforce' (`/relay peerBlows enforce`);
otherwise the judge only MEASURES - it counts and logs what enforcing would have refused or clipped and lands the blow
as before. Pure: the hosts (exteriorFoes.js, dungeonContext.js) lend it positions, the clock and the trait share.

## `src/net/sentinelLaw.js`

BUNNYFALL (2026-11-20, the owner: "the major event be a decision between getting support from Sentinel or letting them go
home"; "donate swords and armor to this noble ... a vote either to stay or split, moving the bar from one percent to the
other"; "one month, one time only, irreversible"): THE SENTINEL GARRISON'S LAW. Pure and shared: the game reads it to draw
the noble's window and the bar (scenes/sentinelHost.js, ui/sentinelWindow.js, ui/worldEventsBoard.js), the account service
to keep the count and to settle the month (server-account/src/sentinel.js).

  - ONE BAR, TWO PERCENTAGES. Every piece of arms or armor given to the noble is a vote for a side (STAY: Sentinel
    commits its warriors; LEAVE: they go home). Votes are anonymous and cumulative: the service keeps two running
    counts, never who gave what. Each side starts at SENTINEL_SEED so the first gifts do not swing the bar to a side.
  - A MONTH, ONCE. The month runs SENTINEL_DAYS from the first time the service is asked. The last SENTINEL_DARK_DAYS the
    bar goes dark (no percentages), so nobody can snipe it at the end. When the month is over the outcome is written
    once and never again.
  - A DAILY CAP per account, so no one buys the outcome.

THE WEDGE (what a 'stay' does to Cromwark's rings) is not here yet: this is the bar, the noble and the count.

## `src/net/mine/mineSituations.js`

BUNNYFALL (2026-12-12, mine situations): WHAT IS GOING ON DOWN THERE THIS TIME - each cavern reset may roll one
situation, a pure roll of (mine, reset) like its traits (mineTraits.js), so the page, the relay and the account service
agree without sending it:
  societyDrill  an old Society drill in the first Deep hall: three planks mend it, it runs MINE_SIT.drillS loudly
                (a big wave at the start, and the alarm kept up while it runs), then each account takes a share once
  geode         a glint in the deepest tier's far pocket: each account chips out a geode once
  rivals        rival prospectors camped in a Deep hall: the first to reach it is set upon, and their camp has loot
  charting      a Society survey post in the first hall: once every hall but the den is reached, each account signs
                the survey once
  surveyor      a Society surveyor trapped behind a cave-in in the Deep: three planks shore it (noisily), then one
                account leads them (they walk its trail, src/systems/mine/mineSurveyor.js) back to the mouth; home
                alive, each account takes a share once; if they fall, nobody does (2026-12-12, surveyor escort)
The paying ones pay through a signed find receipt (mineFindReceipt.js), claimed at /v1/mine/find (mineFind.js).
