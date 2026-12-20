# Gameplay renaissance: audit and baseline

Started 2026-12-14 on `main` @ 55d9f966. Six area audits were run in parallel and reconciled here; their full
evidence lives in `work/`. The numeric combat audit of 2026-11-30 (`docs/archive/combat-audit/`) is not repeated: its
releases R0-R8 are on main (`src/combat/balance/`), and its open items are the owner follow-ups M7 (affix range
rebanding) and M9 (signed weapon class), plus the relay's peer-blow check still in `measure` mode.

| Area | Notes | Findings |
|---|---|---|
| FEEL: input to recovery, defence, movement | `work/FEEL-combat-feel.md` | FEEL-01..13 |
| FOES: enemy behaviour, telegraphs, bosses, spawning | `work/FOES-enemies.md` | FOES-01..13 |
| READ: HUD, combat information, accessibility | `work/READ-readability-hud.md` | READ-01..12 |
| UX: interface unification, flows, tooltips | `work/UX-interface.md` | UX-01..13 |
| WORLD: wilds, discovery, regions, rewards | `work/WORLD-exploration.md` | WORLD-01..11 |
| LOOP: systems, currencies, rewards, technical health | `work/LOOP-progression-systems.md` | LOOP-01..15 |

The area notes were written from code. Where this session checked a claim at runtime or in a test, it says so below.

## 1. Baseline (measured 2026-12-14, Linux container)

| Check | Result |
|---|---|
| `npm run lint`, `worldBudgetCheck`, `routesCheck`, `uiCheck`, `questCheck`, `bestiaryCheck`, `codex:check`, `types` | all pass |
| `npm run build` (vite) | passes on Linux (the Windows EMFILE failure noted in the combat audit does not occur here) |
| `node --test tools/*.test.mjs` (382 files, 3,339 tests) | 0 real failures. Two wall-clock tests fail under parallel load and pass alone: `cavernBudget.test.mjs` (this run), `royalRelay.test.mjs:180` (the LOOP run). `npm run check` does not run the tests (LOOP-12). |
| `tools/firstHourProbe.mjs` (chargen to dungeon to town, on real ARENA2) | **failed at character creation**: 4 checks passed, then the run stalled on the race screen. Root causes found and fixed in this session (section 3). |

## 2. What Bunnyfall is, and what holds it back

Bunnyfall's foundations are stronger than its surface. The combat numbers have a bounded balance layer; foes run a
real tactics brain with tokens, kiting, species moves and telegraphed blows that are synchronised correctly online
(`src/ai/tactics.js`, `src/ai/puppetBlows.js`); the relay runs deterministic bosses (Vaskarra, the Orrery Heart);
the interface has a theme and kit foundation with a check that holds the line; landmarks, POIs with server-paid
events, and regional quests exist. The problems are mostly that these foundations **stop short**:

1. **The interaction loop leaks.** A dodge cancelled a landed swing's recovery (FEEL-01, fixed); presses are dropped
   instead of buffered (FEEL-02, FEEL-03); defence is passive and silent (FEEL-05, FOES-13).
2. **Telegraphs exist but reach half the bestiary.** DEX and 16 classic monsters have no blow family (FOES-01),
   nothing below foe level 10 telegraphs (FOES-02), enemy casts have no wind-up (FOES-04), and Vaskarra's big hits
   show only a leg pose (FOES-07).
3. **Readouts disagree with the game.** Spell damage looked like healing (READ-07, fixed), the event boss compass
   mark never drew (READ-08, fixed), the item card's weapon damage is not combat's (UX-01), danger text in Cromwark
   promises rules the code does not apply (WORLD-01), and several settings do nothing (READ-01, FEEL-11, UX-09).
4. **First contact was broken.** A new game's opening text covered character creation, and the enhanced chargen
   drew default buttons that Return could not press (section 3, fixed).
5. **The world has places but few reasons to stop.** Landmarks carry only a name (WORLD-04), the default 3D map does
   not show them (WORLD-02), off-road exploration is dominated by cloned dungeons (WORLD-03), regions differ mainly by
   climate (WORLD-06).
6. **Systems run in parallel instead of feeding each other.** Only combat grows Company land (LOOP-04), five
   currencies have nothing left to buy (LOOP-02), garrison troops differ only by price (LOOP-03), two land systems
   change the same harvest (LOOP-06).

## 3. Fixed and verified in this session

| Item | Root cause | Evidence before | Evidence after |
|---|---|---|---|
| Opener quests over chargen | `mainSpine.js openersOwed` started `_BRISIEN` and `S0000977` while chargen was open (the quest clock ticks behind the classic start) | `tools/introOrderProbe.mjs`: both openers at 110 s on the race screen; first-hour screenshots show the intro over the race picker | probe passes (no opener during a 45 s wait); `tools/mainSpine.test.mjs` fails without the fix |
| Enhanced chargen Return | The tavern and enhanced windows draw a gold default button, but the flow kept DFU's box with no default; the classic gender cursor could not be confirmed | Six Returns in a row left the flow on `race` with the card up (browser) | Return now presses the page's marked default (`data-chargen-default`); gender takes the cursor; `tools/chargenKeys.test.mjs` |
| FEEL-01 dodge cancels recovery | `endLoadoutAttack` reset the swing machine; melee recovery had no lockout | `tools/swingRecovery.test.mjs`: longsword cycle 1.00 s, dodged 0.40 s; long bow 1.47 s, dodged 0.13 s | both cycles equal; `owedRecoverySeconds` in `weaponStates.js`; browser probe `tools/dodgeRecoveryProbe.mjs` |
| READ-07 spell damage as "+N" | `showFoeDamage` used the heal's sign | `spellFeedbackIndicators.js:170` | bare number, as weapon hits |
| READ-08 event boss compass mark | `drawHud` did not declare or forward `eventBoss` | `hudFrame.js:117` sets it, `hud.js` drops it | forwarded to `enhancedHud.js:835` |

## 4. Scorecard

Scale: **1-2** absent or broken; **3-4** present with defects that undermine it; **5-6** works, with gaps players
notice; **7-8** solid, minor gaps; **9-10** exemplary. "Unverified" means the evidence gathered is not enough to
score honestly. "Expected" scores are forecasts for the roadmap items named, not results.

| Category | Now | Evidence | Expected after | Via |
|---|---|---|---|---|
| Combat responsiveness | 4 -> 5 | Presses dropped (FEEL-02, FEEL-03); free recovery cancel fixed this session (measured) | 7 | F1, F2 |
| Combat depth | 4 | Balance layer bounded (combat audit); no active defence (FEEL-05, FOES-13) | 6 | F3, F4 |
| Weapon identity | 5 | Families within 1.5x and ability ladders per family (combat audit 00, R6); handling differences thin | unverified until F-items land | - |
| Enemy variety | 5 | Tactics brain with species moves; half the pool without blow families (FOES-01) | 7 | E1, E2 |
| Encounter quality | 4 | Staff bosses and raid leaders are stat blocks (FOES-09); Sifrit unsynchronised (FOES-06) | 6 | E3, E4 |
| Game feel | unverified | Code-level timing measured; no in-person play session in this audit | - | - |
| Visual feedback | 5 | Hit numbers, hit-stop, flashes exist; signs and marks were wrong (READ-07/08, fixed), block feedback off (FEEL-05) | 6 | F4, R1 |
| Audio feedback | unverified | Double swing sound on a miss read from code only (FEEL-12) | - | - |
| UI consistency | 3 | 31 of 647 `src/ui` files import the kit; 2,185 px font sizes outside tokens (UX section 1) | 4 | U-items, gradual |
| UX friction | 4 | Chargen Return fixed; 24-32 presses to spend bonus points (UX-05); five confirm families (UX-04) | 6 | U1, U2 |
| Player onboarding | 3 -> 5 | First-hour probe failed at chargen before this session; now passes chargen (see HANDOFF for the latest run) | 6 | U1 |
| Exploration quality | 4 | Landmarks name-only, cloned dungeons dominate (WORLD-03, WORLD-04) | 6 | W1, W2 |
| Environmental immersion | unverified | Terrain, forests, rivers, air life are on; no wilds frame probe or play session (WORLD-10) | - | W3 |
| Progression quality | 5 | Long vertical tracks plus cosmetics at cap (LOOP-14) | unverified | - |
| Reward quality | 4 | Generic wild rewards (WORLD-08); unbound Favor legendaries (LOOP-01) | depends on owner decision D-1 | - |
| Social gameplay | 5 | Parties, Companies, festivals, shared bosses exist; land growth combat-only (LOOP-04) | 6 | L2 |
| Multiplayer stability | 6 | Relay bosses and PvP referee sound (combat audit NET); client-decided loot with save judge off (LOOP-08) | unverified | - |
| Performance | unverified | Many recent frame-cost fixes; frame probe has no wilds scene (WORLD-10); not profiled this session | - | W3 |
| Maintainability | 5 | Checks pass; foe death arm still copied (LOOP-09); `dungeonContext.js` outside the budget check (LOOP-10); tests not gated (LOOP-12) | 7 | T1, T2 |
| Overall design cohesion | 4 | Section 2 points 5 and 6 | 6 | roadmap |
