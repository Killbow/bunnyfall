# READ: combat readability, the HUD, and accessibility settings

Audit area READ. Scope: what the player sees in a fight, the HUD modules that show it, status effect presentation,
accessibility settings, and the combat log. Numeric combat balance is out of scope (see `docs/archive/combat-audit/`).

Method: code reading with grep on the large host files (`world.js`, `worldModes.js`, `dungeonContext.js`,
`exterior.js` were not read whole). Execution paths were followed from `src/scenes/frame/hudFrame.js` into
`drawHud` (`src/ui/hud.js`) and `drawEnhancedHud` (`src/ui/enhancedHud.js`). Nothing was run in a browser; claims
that depend on the rendered result are marked "unverified". The `codex` MCP server failed to connect during this
audit, so nothing here was cross-checked against codex cards.

Default sources used below:

- Player prefs: `PREF_DEFAULTS` in `src/ui/uiPrefs.js:13-105` (store `dagger.ui.v1`).
- Feature tiles: `control.initial` in `src/mods/features.js`.
- DFU settings: `src/platform/settingsDefaults.js` (baked from DFU's ini) plus `PORT_DEFAULTS` in
  `src/platform/settings.js:140-146`. The menu layout is `src/ui/settingsMap.js`.

---

## 1. Inventory of combat information shown

### 1.1 The draw path (verified)

`hudFrame.js:131` calls `drawHud(...)` every frame. In `drawHud` (`src/ui/hud.js:273`), once `document` exists (always
in the browser) the function runs the damage flash, near-death flicker, hurt edge, blood screen, mid-screen text,
event board, quest herald/tracker, revenant cards, loot banners, level notices, then `drawEnhancedHud(...)`, and
**returns** (`hud.js:316-347`). Everything after `hud.js:348` (classic canvas vitals, Large HUD, classic compass,
arrow counter, classic spell icon rows) is reached only when `document` is undefined (tests). This follows decision D1
of `docs/archive/UI-UNIFICATION.md:79` ("the classic canvas windows and canvas HUD are retired"). See READ-01 for settings that
still point at the retired path.

### 1.2 Modules and defaults

| Element | File | What it shows | Default | Look / kit |
|---|---|---|---|---|
| Vitals (health, magicka, fatigue) | `enhancedHud.js:589-606`, update `:932-946` | Three labelled bars, value as a **percent** (`:942`), loss "ghost" and chunk shards (`barLoss.js`), `low` class at 25% (`LOW_HEALTH_PCT`, `:447`) that pulses the border (`enhancedPlusStyle.js:126`) | Always on | DOM, `enhancedStyle.js` sheet (mix of `var(--ui-*)` and ~507 literal hex), not kit-built; dressed per theme (`grimoireDress.js:1066`) |
| Calm HUD | `enhancedHud.js:950-954` | Bars fade when all full, no shield, no target | On (`features.js:1008`) | as above |
| Vital rates | `vitalRates.js`, `enhancedHud.js:1076` | "+1.2/s" per bar | On (`features.js:1017`) | as above |
| Shield bar | `hudShield.js` | Purple bar over health: Shield absorb left and time | On (`features.js:1026`) | as above |
| Breath, grip/horse, Vitae bars | `enhancedHud.js:576-588`, `:973-1019` | Shown only when relevant | Contextual | as above; Vitae uses inline literal gradient (`:585`) |
| Target (foe) bar | `hudFoeTarget.js`, `enhancedHud.js:521-556`, `:846-930` | Name, level, health bar (no number), loss ghost, poise/stagger bar with word, innate ward overlay, tags: boss traits, ward kind, elemental attunement count; tag tooltips | On; style `foeBarStyle: 'bar'` (`uiPrefs.js:23`), icons `foeIcons: 'centered'` (`:25`). Appears for 6 s (`FOE_TARGET_SECONDS`) after the player strikes the foe, or when a telegraphed windup is aimed at the player (`hostCombat.js:391`) | as above |
| Hit text (outgoing) | `hitNumbers.js`, `spellFeedbackIndicators.js`, `defenseWords.js`, `hitTextPlace.js` | Damage dealt at the foe's head, crit (larger, gold, pop), "Backstab" tag, Miss / Ineffective / Warded / 0; spell damage by pool (health/fatigue/magicka); words: Resisted N%, Shatter, x2, Absorbed; status words "Silenced!", "Paralyzed!" | `hitText: 'above'` (`uiPrefs.js:24`); modes above/beside/spread/off | `enhancedStyle.js:5195-5248` |
| Heal numbers (self) | `hitNumbers.js:22-27`, `enhancedHud.js:956-959` | "+N" below the reticle when your health rises | On, not affected by Hit text Off (READ-07) | as above |
| Damage taken: red flash | `damageFlash.js:1-41`, `hud.js:287-288` | Full-screen red quad, alpha 0.4, fading at 0.7/s, on every blow | Always on, no setting found | Canvas quad |
| Damage taken: hurt edge | `hurtEdge.js` | Edge toward the attacker lights for 0.75 s; below 30% health a pulsing red vignette and heartbeat | On with Combat impact (`features.js:376`, `combatImpact: true`) | Inline styles |
| Damage taken: view kick | `combatFeel.js:20-33` | View leans away from attacker up to 2.6 deg; hit-stop on landed blows | On (Combat impact); scaled by `techniqueMotion: 1` (`uiPrefs.js:43`) | n/a |
| Camera recoil when hurt | `player/cameraRecoiler.js` (wired `dungeon.js:201`, `exterior.js:3291`) | DFU sway on damage | `CameraRecoilStrength: "3"` = High (`settingsDefaults.js:154`, labels `settingsLaw.js:8`) | n/a |
| Near-death flicker | `hudFlicker.js`, `hud.js:207-217` | DFU red flicker at <40% and <20% | `NearDeathWarning: "True"` (`settingsDefaults.js:193`) | Canvas |
| Blood on screen | `bloodScreen.js`, `hud.js:292-295` | Spatter on large hits | Blood `normal` (`features.js:1232`) | Canvas |
| Combat log | `combatLog.js` | Chat "Combat" tab: your hits, ally/party hits, resisted %, ward takes/breaks, attunement, damage taken with attacker or spell name | Only online (READ-09) | Chat panel |
| Crosshair, mode word | `hudCrosshair.js`, `enhancedHud.js:1038-1056` | Cross or mode word | `Crosshair: "True"`, `InteractionModeIcon: "classic"` (`settingsDefaults.js:94,110`) | DOM |
| Stealth indicator | `stealthIndicator.js`, `enhancedHud.js:1058-1064` | Eye + word "hidden"/"detected" | Contextual | DOM |
| Compass | `enhancedHud.js:500-520`, `:818-845` | Points, detect-enemy marks (with Detect spell), party, quest, gate, boss, ship, node marks | Always on | DOM |
| Status tiles (buffs/debuffs) | `hudStatus.js:311-335`, `enhancedHud.js:1145-1193`, `:1277-1314`; tooltips `statusTips.js` | Spell bundles (rounds left, blink at <2 rounds), set powers, technique chips, afflictions, survival needs, zone/rules tiles; overflow "+N" | Always on | `enhancedStyle.js:4255-4310` |
| Hotbar / quick slots | `enhancedHotbar.js`, view `items/quickslots.js:720-770` | 10 slots; ability cooldown as seconds in the count slot and greyed; item counts; wear gauge; press flash or deny | `quickbarStyle: 'hotbar'` (`features.js:1075`); modifier sets off (`:385`, `:394`) | DOM, `hotbarStyle.js` |
| Party frames | `partyPanel.js` | Portrait, name, health bar, fatigue/magicka hairlines, digits under 50%, hit flare, heal "+N", member effects with rounds and red outline for debuffs, away state | On when in a party | Own CSS, tokens with literal fallbacks |
| Boss bars | `gateBossBar.js:286-384` (shared by gates, Sifrit `sifritBar.js`, Serpent `serpentBar.js`), `sdRemnantBar.js`, `widowBar.js`, `eliteGates/egHud.js`, `egSpireHud.js` | Name/title, phase ticks (spent flash), health with ghost, ward state, callout text with colour and a windup line (`calloutLine` scaleX), fighters count, host, wrath countdown | Contextual | Own CSS with literal colours; `widowBar.js` alone is kit-built (`uiMeter`, `uiPanel`) |
| Enemy ground telegraphs | `ai/foeBlows.js`, `render/foeTelegraph.js`, `render/telegraphStyle.js` | Shapes for big attacks (lunge, sweep, slam, ring, charge, leap, aimed, pyre, cleave, hurl), windup 0.6-1.2 s (`bestiary/moves.js:9-21`); orange = interruptible, red + hatch = iron (`foeBlows.js:128-129`, `telegraphStyle.js` IRON_HATCH) | With Enhanced AI (on, `features.js:225`); `BLOW_CHANCE` 1/10 (`foeBlows.js:11`); contrast mode off (`features.js:226`) | WebGL |
| Boss/event telegraphs | `render/gateTelegraph.js`, `worldEvents/sdRemnantBlows.js`, `world/eliteGates/egTelegraph.js` | Attack areas with element style | Contextual | WebGL |
| Cast bars | none | No player or enemy cast bar exists. Boss callout line is the only windup bar | n/a | n/a |

---

## 2. What works (preserve)

- **One renderer per element.** The DOM HUD is the single path in the browser; one boss bar renderer
  (`drawGateBossBar`) serves gates, Sifrit and the Serpent.
- **Bars are labelled, not colour-only.** Vital bars carry their names (`enhancedHud.js:604-606`); party bars carry
  labels (`partyPanel.js:153-155`); the stealth indicator carries a word.
- **Loss is readable.** Ghost and chunk shards on player, foe and boss bars (`barLoss.js`, `enhancedHud.js:475-481`,
  `gateBossBar.js:325-328`) show how much a blow took.
- **Target frame content is generated from the rules.** Ward titles, element words and the attunement cap come from
  `spellArmor.js` (`ATTUNE_MOST`) and `bossTraits.js`; poise is read from the live state (`setFoePoiseReader`).
- **Hit text placement** follows the enemy on screen and steps to the screen edge when off screen
  (`spellFeedbackIndicators.js` `placeFor`), with four player modes including Off.
- **Directional damage cue.** The hurt edge lights the side the blow came from (`hurtEdge.js:1-5`).
- **Telegraph shape coding.** Iron (uninterruptible) blows are hatched, not only redder (`telegraphStyle.js`
  `IRON_HATCH`, `foeTelegraph.js:139`); feints are dashed (`:146`); a contrast pattern exists (`:140`).
- **Elite Gates accessibility work.** Four danger palettes including deutan/protan and tritan
  (`egDangerPalettes.js:7-12`), a fill strength setting, and a colour-vision distance check (`egAccess.js:31-47`).
- **Boss mechanics are spoken.** Callouts name the attack, show a windup line, phase ticks flash when spent, and the
  wrath countdown warns at 5 min and 1 min (`gateBossBar.js:15-16`).
- **Party frames** show health, buffs with rounds and debuff outlines, heals, hits and away state
  (`partyPanel.js:92-137`).
- **Generated tooltip lines.** Disease wear lines from `DISEASE_DATA` (`statusTips.js:78-90`), boon stat lines from
  `BOON` (`:102-108`), Shield remaining from `shieldAbsorbsLeft` (`:36-38`), fortify/drain magnitudes from the effect
  (`:27-28`), event-rule lines from `madeLevelRule` and the shared constants (`:206-230`).
- **Input.** Full key rebinding with primary and secondary binds (`inputActions.js:14`, `controlsConfig.js`), a pad
  binding window (`plusPadBinds.js`), Gamepad API support (`gamepadInput.js:60,81`) with cursor assist, deadzone and
  sensitivity settings (`settingsMap.js:149-151`), touch controls.
- **Motion system in the kit.** `kit/motion.js` resolves player pref and OS setting into `data-ui-motion` and zeroes
  duration tokens. The gap is that the HUD does not use it (READ-02).
- **Spell effect intensity.** Full / Reduced / Off for spell visuals and auras in first and third person
  (`enhancedMenu.js:2233-2247`); shake from other players' spells (`:2226-2231`, default 0.5).

---

## 3. Findings

Severity: High = an accessibility setting or claim is wrong in a way that can harm or exclude a player, or combat
information is misread; Medium = information missing or misleading in common fights; Low = polish, latent drift.

### READ-01: Settings for the retired canvas HUD are shown as live and do nothing

- **System:** settings registry, HUD.
- **Files and path:** `hud.js:316-347` returns after `drawEnhancedHud` whenever `document` exists. The consumers that
  follow are unreachable in the browser: `drawHudLarge` (`hud.js:356`), `vitalsSkin` (swap colours, `hud.js:351`,
  `hudVitals.js:13-15`), `vitalsIndicatorsEnabled` (`hud.js:352`), `drawArrowCount` / `arrowCountLabel`
  (`hud.js:224,240,400`), `drawSpellIconRows` with `IconsPositioningScheme` (`hud.js:176-181`,
  `hudActiveSpells.js:51`). No other caller exists (grep of `drawHudLarge|vitalsSkin|drawSpellIconRows`).
- **Evidence:** `settings.js:13` defines the `LIVE` tier as "has a consumer"; these keys are listed there
  (`settings.js:31`, `:85-97`) with paths under `src/ui/hud/`, a folder that does not exist. `settingsMap.js` shows
  them: Interface > HUD (`:102-104`: `GUI/EnableVitalsIndicators`, `GUI/EnableArrowCounter`,
  `GUI/IconsPositioningScheme`) and Accessibility > Readability / Large status bar (`:161`, `:166-168`:
  `GUI/SwapHealthAndFatigueColors`, six `GUI/LargeHUD*` keys). The `LargeHUDToggle` hotkey still flips `GUI/LargeHUD`
  (`hudShortcuts.js:18-20`). Probes `tools/hudLargeProbe.mjs` and `tools/activeSpellsProbe.mjs` wait for
  `largeHudBar() !== null`, which cannot happen in the browser (unverified whether they are still run).
- **Player impact:** two Accessibility entries (bar colour swap, large status bar) have no effect. The arrow counter is
  gone: no DOM element shows arrows left (no `arrow` match in `enhancedHud.js` or `quickslots.js` beyond the template
  id). A player who relied on the large status bar for readability loses it silently.
- **Root-cause solution:** when D1 retired the canvas HUD, its settings were not re-tiered. Move these keys to the
  `UNAVAILABLE` tier with a "used instead" line (the menu already groups that tier, `enhancedMenu.js:2263-2266`), drop
  them from the Accessibility and HUD sections, and remove or repurpose `LargeHUDToggle`. Port the two that carry
  accessibility value to the DOM HUD: swap colours as a class on `.hud-bars`, and an arrow count beside the main-hand
  diamond cell (`enhancedHud.js:635-670`). Fix the stale paths in `settings.js`.
- **Dependencies/risks:** `uiCheck.mjs` counts; the l10n extract for removed strings; saved values stay harmless.
- **Verification:** `node --test` on the settings tests; open Settings and confirm the rows are gone or in "Not
  available here"; with a bow equipped, the DOM HUD shows the arrow count.
- **Severity:** Medium.

### READ-02: "Reduced motion" does not reach the HUD sheet or any camera motion

- **System:** accessibility, motion.
- **Files and path:** pref `reducedMotion: false` (`uiPrefs.js:49`) is resolved by `motionReduced()`
  (`kit/motion.js:12-15`) into `html[data-ui-motion="reduced"]` (`:52-59`). The HUD stylesheet does not read that
  attribute: `enhancedStyle.js` has 13 `@media (prefers-reduced-motion: reduce)` blocks and no `data-ui-motion`
  selector (grep). Same in `enhancedPlusStyle.js:131`. `hudShield.js:76`, `revenantCard.js:147` and
  `grimoireDress.js:267` read only the OS media query. Camera motion sources do not consult the pref at all:
  combat-impact kicks (`combatFeel.js`, scaled only by `techniqueMotion`), DFU recoil (`cameraRecoiler.js`, default
  High), Better Ambience damage shake (`betterAmbience.js:313-316`), hurt-edge heartbeat pulse (`hurtEdge.js:9-15`),
  near-death flicker (`hud.js:207-217`). Own and enemy spell shake has no setting ("always shake it at full strength",
  `enhancedMenu.js:2228`).
- **Evidence:** the setting's note (`enhancedMenu.js:2162`) and the tutorial (`tutorialCatalogue.js:121`) say "the HUD
  stop[s] sliding, pulsing, and shaking". With the OS setting off and the in-game switch on, the status blink
  (`enhancedStyle.js:4296`), poise flash (`:3841`), hit-number rise and pop (`:5268-5272`), bar shatter (`:3947`) and
  low-health border pulse (`enhancedPlusStyle.js:126`) still animate.
- **Player impact:** a player who turns the switch on because of motion sensitivity still gets view kicks, recoil,
  shake and pulsing HUD in every fight. The text promises otherwise.
- **Root-cause solution:** make `motionReduced()` the one source. In CSS, pair each HUD `@media` block with the same
  rules under `:root[data-ui-motion="reduced"]` (or have `motion.js` emit both from one list). In JS, replace the local
  `matchMedia` readers with `motionReduced()`. Multiply combat-impact kicks, recoil, Better Ambience shake and all
  spell shake by 0 when reduced, and hold the hurt-edge low layer static. Alternatively narrow the note to what it does,
  but the switch is the expected place for this.
- **Dependencies/risks:** `tools/uiKit.test.mjs` covers reduced motion for the kit; extend it to assert the HUD sheet
  contains the attribute selector. Camera changes touch `combatFeel.js` and the two recoiler hosts.
- **Verification:** with OS reduced motion off, switch the pref on; take a hit and confirm no view movement; let a spell
  expire and confirm the tile does not blink.
- **Severity:** High.

### READ-03: Low-health and hit flashes: photosensitive-range flicker, three thresholds, and a wrong note

- **System:** damage feedback, accessibility.
- **Files and path:** `hud.js:285-291` runs, in order, `playerDamageFlash` (full-screen red, alpha 0.4,
  `damageFlash.js:1-4`), `drawNearDeathFlicker` (`hud.js:207-217` -> `hudFlicker.js`), and `hurtEdgeFrame`.
- **Evidence:**
  - The fast flicker moves alpha 0 to 0.4 at 7.0/s (`hudFlicker.js:19-21`) with up to 7 reversals
    (`:25`): a half cycle of about 0.057 s, so about 8.8 Hz red flashing for about 0.4 s, re-armed by every hit
    (`:103`). Frequency is computed from the constants; on-screen luminance was not measured.
  - The feature note says "slowly below 40%, fast below 20%" (`features.js:1032`). The code runs the fast flicker in
    `Injured` (<40%, `hudFlicker.js:108-111`) and fast-then-slow in `Wounded` (<20%, `:112-118`). This is a concrete
    text/code disagreement.
  - Three "low health" thresholds: DFU 40% / 20% (`hudFlicker.js:30-31`), hurt edge 30% (`hurtEdge.js:11`), HUD bar
    pulse 25% (`enhancedHud.js:447`).
  - The red damage flash has no setting; grep found no gate on `flashPlayerDamage` callers (`onlineWorld.js:910`,
    `cityGuards.js:745`, `exteriorFoes.js:224,563,771`, `actionSystem.js:335`).
- **Player impact:** rapid red flashing during the most stressful moments, with no off switch for the flash and only a
  DFU toggle for the flicker that is described inaccurately. Mixed thresholds make "low" mean three things.
- **Root-cause solution:** add one "Screen flashes" setting (Full / Reduced / Off) in Accessibility that gates the
  damage flash alpha, the fast flicker (Reduced: cap at 3 Hz or use the slow flicker only), and the hurt-edge flash.
  Read it in `reducedMotion` too. Use one shared low-health share for the HUD pulse and hurt edge. Correct the note to
  describe the real behaviour.
- **Dependencies/risks:** DFU parity for the flicker when the setting is Full; note string changes need the l10n
  extract.
- **Verification:** unit test on `HudFlicker` that Reduced never reverses faster than 3 Hz; browser check at 35% and
  15% health.
- **Severity:** High (photosensitivity), Medium for the threshold and note parts.

### READ-04: "Danger colors" and "Danger fill" reach only Elite Gates

- **System:** telegraphs, colour-blind safety.
- **Files and path:** prefs `dangerPalette: 'standard'`, `telegraphFill: 1` (`uiPrefs.js:49`) are read only through
  `egAccess.js` by `egFight.js`, `egSpan.js`, `egClient.js` and `egBandArt.js` (grep of
  `egAccessNow|dangerPalette|telegraphFill|egPaletteOf`). Ordinary enemy telegraphs draw with fixed colours
  `BLOW_COLOR [1.0, 0.42, 0.12]` and `IRON_COLOR [1.0, 0.12, 0.08]` (`foeBlows.js:128-129`) through
  `foeTelegraph.js`, which reads a different pref, `telegraphContrast` (`foeTelegraph.js:9`), exposed only as a "part"
  of the Enhanced AI tile in the Combat tab (`features.js:226-227`, default off). Gate and Abyss telegraphs
  (`gateTelegraph.js`) read no pref.
- **Evidence:** the Accessibility section "Danger shapes" (`settingsMap.js:162-163`) and its notes ("Colors used for
  incoming attack outlines, safe ground, and hazards", `enhancedMenu.js:2163`; "How strongly incoming attack areas are
  filled in", `:2165`) and the tutorial (`tutorialCatalogue.js:122`) describe a global effect.
- **Player impact:** a colour-blind player picks Deutan-Protan and still sees orange vs red (hard to separate under
  protan/deutan vision) on every ordinary enemy and gate boss. The hatch on iron blows helps; the contrast mode that
  would help more sits in a different tab under a different feature.
- **Root-cause solution:** move the palettes out of the Elite Gates folder into a shared module (for example
  `src/render/dangerPalette.js`), have `foeTelegraph.js` and `gateTelegraph.js` take danger/interruptible colours and
  fill strength from it, and move `telegraphContrast` into the Accessibility "Danger shapes" section. Teach the
  meaning (orange = can be interrupted, red hatched = cannot) on the Combat tutorial page
  (`tutorialCatalogue.js:127-137`), which today says nothing about telegraphs; the only explanation is the Enhanced AI
  tile note (`features.js:221`).
- **Dependencies/risks:** shader uniforms in two passes; `foeTelegraphProbe.mjs` and `gateTelegraphProbe.mjs` exist
  for visual checks. Puppet blows pick colours locally (`puppetBlows.js:76`), so no wire change.
- **Verification:** run both probes with each palette; `egCvdDistance` (`egAccess.js:47`) on the new colour pairs.
- **Severity:** High.

### READ-05: Status effects: durations in rounds, colour-only buff/debuff, tooltips unreachable in a fight

- **System:** status effect presentation.
- **Files and path:** `effectRows` (`enhancedHud.js:391-408`) -> `statusTiles` (`hudStatus.js:320-326`) ->
  `statTile` (`enhancedHud.js:1277-1314`); tips via `statusTip` (`statusTips.js:123-196`).
- **Evidence:**
  - The tile foot is a bare round count (`hudStatus.js:322`); the tooltip says "N rounds left" (`statusTips.js:188`).
    One round is one classic minute (`effects.js:1`), about 5 real seconds at the assumed time scale
    (`bunnySpellEngine.js:28`, unverified for all clocks). Bleed uses "ticks left" (`statusTips.js:155`), survival uses
    minutes (`hudStatus.js:333`).
  - Buff vs debuff is only the border colour, green `#b9f0c4/#216b3b` vs red `#f2a597/#8a2820`
    (`enhancedStyle.js:4273-4274`). Names are hidden on tight layouts and small screens (`:4303-4304`).
  - Buff/debuff is decided by caster, not effect: `e.self || e.ally ? 'buff' : 'debuff'` (`hudStatus.js:321`).
  - Tooltips and right-click-to-end require a freed mouse and no controller look
    (`enhancedHud.js:1147`, `:1248`). There is no touch path for status tiles (the foe tags have one,
    `enhancedHud.js:552-559`). `END_SPELL_HINT` is English and mouse-only (`:1194`).
  - Enemy debuffs the player applied are not shown on the target frame; see READ-10.
- **Player impact:** players cannot tell how many seconds a buff has, or tell buffs from debuffs under red-green colour
  blindness on small screens; controller and touch players cannot read what an icon does.
- **Root-cause solution:** show a time in seconds on the foot (rounds x real seconds per round from the world clock),
  add a shape cue for debuffs (corner notch or down-chevron) in `statTile`, classify by the effect's nature when the
  data has it, and add the touch-tap path and a controller focus path (reuse the foe-tag pattern) for status tips.
- **Dependencies/risks:** the real-seconds mapping must come from the clock module, not a constant; `uiStatusProbe.mjs`
  exists.
- **Verification:** probe screenshot with a self-cast harmful effect and a long buff; check the tile under a deutan
  filter.
- **Severity:** Medium.

### READ-06: Tooltip and note text that repeats rule numbers by hand

- **System:** status tips, settings notes.
- **Concrete disagreement (text vs code):** Near Death Warning note vs `hudFlicker.js` (READ-03:
  `features.js:1032` vs `hudFlicker.js:108-118`). The reduced-motion and danger-colour notes overstate their reach
  (READ-02, READ-04).
- **Latent drift (numbers currently agree but are typed twice):**
  - `STIFF_PENALTY` is declared twice: `systems/survival/rest.js:11` (read by the tooltip, `statusTips.js:6,98`) and
    `systems/survival/needs.js:9` (applied by the rule, `needs.js:191`). Both are 5 today.
  - Ward rules say "twice as fast" and "half damage" (`hudFoeTarget.js:16-19`); the rule is `WARD_WEAPON_X = 2`,
    `WARD_SHATTER_X = 2`, `WARD_SPELL_X = 0.5` (`combat/balance/spellArmor.js:13-15`).
  - Shield Gate tip says "up to twice its strength" (`statusTips.js:178`); the rule is `SHIELD_GATE_VOID_MOST = 2`
    (`combat/shieldGate.js:10`).
  - Regeneration tip says "half strength" / "half as much" (`statusTips.js:32`, `:210`); the rule is
    `REGEN_HELD_SHARE = 0.5` (`worldEvents/courtRules.js:4`). The seconds in the same lines are read from the constant.
  - `settingsDefaults.js:3` points at `test/systems/settings.test.js`, which does not exist.
- **Player impact:** none today beyond the near-death note; a future balance change to these constants would leave
  the tips wrong, as `docs/GUIDE.md` warns for tutorials ("Read numbers from the rule module").
- **Root-cause solution:** delete the duplicate `STIFF_PENALTY` in `needs.js` and import it from `rest.js`; pass the
  multipliers into the strings as placeholders (`{x}` from `WARD_WEAPON_X`, `{most}` from `SHIELD_GATE_VOID_MOST`,
  percent from `REGEN_HELD_SHARE`). Extend `tools/guidePages.test.mjs`-style checks to `statusTips.js` and
  `hudFoeTarget.js`.
- **Verification:** a test that changes each constant in a sandbox and checks the rendered tip.
- **Severity:** Low (Medium for the near-death note, counted in READ-03).

### READ-07: Spell damage dealt reads as healing

- **System:** hit text.
- **Files and path:** `showFoeDamage` formats `+N` (`spellFeedbackIndicators.js:167-171`), called for spell damage,
  magicka drain and fatigue drain on enemies (`magic/hostMagic.js:610-615`, `net/blowAnswer.js:92`). Melee damage is a
  plain `N` (`hitNumbers.js:14-19`). Self heals are `+N` (`hitNumbers.js:22-27`).
- **Evidence:** fatigue-drain numbers use `#8fe27f` (`enhancedStyle.js:5218`), the same colour as heal numbers
  (`:5200`). Heal numbers ignore Hit text Off: the below-reticle branch (`hitNumbers.js:63-70`) never checks
  `hitTextMode()`, while enemy text does (`spellFeedbackIndicators.js:109`, `:149`).
- **Player impact:** a fire bolt on an enemy prints "+24" in red; a fatigue drain prints a green "+12" identical in
  look to a heal. A player who turned hit text off still sees heal numbers.
- **Root-cause solution:** drop the `+` from `showFoeDamage`; give fatigue drain its own colour token distinct from
  heal; check `hitTextMode()` before the heal branch.
- **Dependencies/risks:** peers receive `foeDamage` broadcasts (`spellFeedbackIndicators.js:182-186`); the format
  change is client-side only.
- **Verification:** cast a damage spell and a fatigue drain in a probe; confirm the text.
- **Severity:** Medium.

### READ-08: The world-event boss compass mark is never drawn

- **System:** compass.
- **Files and path:** `hudFrame.js:117` sets `o.eventBoss`; `drawHud` (`hud.js:273-281`) does not destructure
  `eventBoss` and does not forward it in the `drawEnhancedHud` call (`hud.js:324-346`); `drawEnhancedHud` passes
  `opts.eventBoss ?? null` to `drawEventBossMark` (`enhancedHud.js:835`), which hides the mark when it is null
  (`:208`). Every other `hudFrame` key is forwarded.
- **Evidence:** the plan in commit `143b9166d1` named `enhancedHud.js` and `hudFrame.js` but not `hud.js`;
  `git log -S eventBoss -- src/ui/hud.js` is empty. `tools/eventBossMark.test.mjs` tests the pure function only.
- **Player impact:** the gold diamond for the nearest raiding-party boss never appears on the compass.
- **Root-cause solution:** add `eventBoss = null` to the `drawHud` options and `eventBoss: eventBoss ?? null` to the
  forwarded object. A test that every `hudOpts` key reaches `drawEnhancedHud` would prevent the next one.
- **Verification:** in a raiding-party area, the mark appears; or a node test that stubs `document` and spies on the
  options.
- **Severity:** Low (one-line fix, real loss of a wayfinding cue).

### READ-09: Incoming threats and damage taken are under-explained

- **System:** damage-taken feedback, combat log.
- **Evidence:**
  - Player vitals show percent only (`enhancedHud.js:942`); damage taken never appears as a number on screen.
  - The Combat tab exists only online: `createCombatLog` is called inside `chatStart`, which returns unless
    `shared.online.url` is set (`net/onlineSessionWorld.js:318-329`).
  - The log writes `immune`, `sent` and `hit` notes (`combatLog.js:24-62`) and damage taken (`:67-74`). It does not
    write misses, critical hits, kills, effects applied to the player or expiring, Shield absorption, or resistance on
    the player. Melee damage taken has no element (`:72`).
  - Enemy spellcasting has no warning beyond the cast sound and animation (`characters/enemyCasting.js:128`); there is
    no enemy cast bar. Ordinary (non-telegraphed) swings have no tell beyond the sprite.
  - A telegraphed blow from behind the camera has no indicator; the only "behind you" cue is a bark from a devoted
    revenant companion (`party/retinue.js:313-319`). The hurt edge fires after the hit.
  - The target frame appears for an attacker only once it telegraphs at the player or is struck
    (`hudFoeTarget.js:42-64`, `hostCombat.js:391`).
- **Player impact:** after a death, a player cannot tell what killed them offline, or what element or effect did it.
  Casters and rear attacks land unannounced.
- **Root-cause solution:** create the combat log in single player as well (its own log object when no chat exists, or
  a local chat log), and add lines for misses, crits, kills, Shield absorption, and effects gained and lost. Add an
  off-screen windup arrow at the screen edge for telegraphs aimed at the player when outside the view, reusing the
  hurt-edge layer and `_windupAtMe` hook (`hostCombat.js:373-374`). Consider a short casting glow on enemy sprites
  during the cast animation.
- **Dependencies/risks:** the chat panel's layout offline; volume of log lines (keep `quiet: true`).
- **Verification:** offline fight, open the Combat tab; probe with a foe behind the camera.
- **Severity:** Medium.

### READ-10: The target frame does not show what the player has put on the enemy

- **System:** target frame.
- **Evidence:** `foeTarget()` builds tags from boss traits, innate ward and attunement only (`hudFoeTarget.js:84-96`).
  Paralysis, silence, damage over time, drains and the like appear once as a floating word (`STATUS_WORDS`,
  `spellFeedbackIndicators.js:16-22`) and are then invisible.
- **Player impact:** no way to see whether a paralysis or poison is still running on the current target, or when to
  recast.
- **Root-cause solution:** add the target's live bundles cast by the player (or party) as small tiles with rounds or
  seconds, built with the existing `hst-cell enemy-tile` path (`enhancedHud.js:882`).
- **Verification:** probe: paralyze a target, check the tile and its count.
- **Severity:** Low to Medium.

### READ-11: Hotbar readiness: spells show no cost state; cooldown shares the count slot

- **System:** hotbar.
- **Evidence:** spell slots are greyed only when the spell is missing from the book (`items/quickslots.js:755-761`);
  insufficient magicka is not shown. Ability cooldowns are seconds written into the same `count` field used for item
  stacks, plus grey (`:744-753`). No radial sweep. Failure is reported after the press (`enhancedHotbar.js:616-622`,
  deny flash and caption).
- **Player impact:** players learn a spell is unaffordable by pressing it mid-fight.
- **Root-cause solution:** add an `unaffordable` flag to the spell view from the spell cost (`magic/spellcost.js`)
  and the live magicka, styled as a distinct state (not only grey); give cooldown its own element.
- **Verification:** probe with low magicka.
- **Severity:** Low.

### READ-12: No interface text size; HUD strings outside the text system

- **System:** accessibility, localisation.
- **Evidence:** `textScale: 0` (`uiPrefs.js:102`) is read only in a menu cache key (`enhancedMenu.js:4278`); no row
  sets it. The reset prompt still promises "Your interface, text size, and key bindings stay unchanged"
  (`enhancedMenu.js:1366`). Scaling exists for the HUD (0.5x to 2x, `enhancedHud.js:77-85`, row
  `enhancedMenu.js:1865-1884`), chat text (`chatLook.js:13-20`) and maps, not for window text. Strings written without
  `t()`: vital labels (`enhancedHud.js:604-606`), "Ready" (`:1031`), "Grip"/"Horse" (`:1007`), hit words
  (`hitNumbers.js:11-18`, `HIT_TAGS` `:72`), `STATUS_WORDS`, `END_SPELL_HINT`, `TIP_KIND_WORDS`, template-literal
  `ENTRY_WORDS` and `NEED_LINES` (`statusTips.js:15-100`), boss bar texts (`gateBossBar.js:22-30`,
  `sdRemnantBar.js:15-25`, `serpentBar.js:11-16`).
- **Player impact:** players with low vision cannot enlarge windows short of browser zoom (behaviour under zoom
  unverified); non-English players see English in the fight HUD.
- **Root-cause solution:** either implement `textScale` as a root font-size multiplier read by the kit tokens, or
  remove the pref and fix the reset text. Wrap the listed strings in `t()` and run `node tools/l10nExtract.mjs`.
- **Severity:** Low to Medium.

---

## 4. Top 5 improvements (ranked by benefit against complexity and risk)

Each is sized for one PR.

1. **Damage text and compass fixes (READ-07, READ-08).** Remove `+` from spell damage, give fatigue drain its own
   colour, respect Hit text Off for heals, forward `eventBoss`.
   Files: `src/ui/spellFeedbackIndicators.js`, `src/ui/hitNumbers.js`, `src/ui/enhancedStyle.js` (`.hitnum-fatigue`),
   `src/ui/hud.js`. Add a node test for option forwarding next to `tools/eventBossMark.test.mjs`.
   Benefit: removes a misread on every spell hit. Risk: very low.

2. **Reduced motion that does what it says (READ-02).** Attribute selectors beside every HUD `@media` block; replace
   local `matchMedia` readers with `motionReduced()`; zero camera kicks, recoil and shakes when reduced.
   Files: `src/ui/enhancedStyle.js`, `src/ui/enhancedPlusStyle.js`, `src/ui/hudShield.js`, `src/ui/revenantCard.js`,
   `src/ui/grimoireDress.js`, `src/combat/combatFeel.js`, `src/player/cameraRecoiler.js`, `src/audio/betterAmbience.js`,
   `src/magic/hostMagic.js`, `src/ui/hurtEdge.js`, `tools/uiKit.test.mjs`.
   Benefit: high for motion-sensitive players. Risk: low to medium (camera code in two hosts reads the recoiler; no
   host edits needed if the recoiler checks the pref itself).

3. **A "Screen flashes" setting and one low-health threshold (READ-03).** Full / Reduced / Off gating the damage
   flash, the fast flicker (Reduced caps at 3 Hz) and the hurt-edge flash; one shared low-health share; correct the
   Near Death Warning note.
   Files: `src/ui/damageFlash.js`, `src/ui/hudFlicker.js`, `src/ui/hud.js` (`drawNearDeathFlicker`),
   `src/ui/hurtEdge.js`, `src/ui/enhancedHud.js` (`LOW_HEALTH_PCT`), `src/ui/uiPrefs.js`, `src/ui/settingsMap.js`,
   `src/ui/enhancedMenu.js`, `src/mods/features.js`.
   Benefit: high (photosensitivity). Risk: low; DFU behaviour stays under Full.

4. **Retire or port the dead canvas-HUD settings (READ-01).** Re-tier the keys as unavailable, remove them from the
   Accessibility and HUD sections, drop the `LargeHUDToggle` effect, port bar colour swap and the arrow count to the
   DOM HUD, fix the stale paths.
   Files: `src/platform/settings.js`, `src/ui/settingsMap.js`, `src/ui/hudShortcuts.js`, `src/ui/enhancedHud.js`,
   `src/ui/enhancedStyle.js`.
   Benefit: medium; removes false accessibility options and restores arrow count. Risk: low.

5. **One danger palette for every telegraph (READ-04).** Shared palette module; `foeTelegraph.js` and
   `gateTelegraph.js` read it and the fill strength; move Telegraph contrast into Accessibility; add a telegraph
   paragraph to the Combat tutorial.
   Files: `src/world/eliteGates/egDangerPalettes.js` (move to `src/render/dangerPalette.js`, re-export),
   `src/ai/foeBlows.js`, `src/render/foeTelegraph.js`, `src/render/gateTelegraph.js`, `src/ui/settingsMap.js`,
   `src/mods/features.js`, `src/ui/enhancedMenu.js`, `src/ui/tutorialCatalogue.js`.
   Benefit: high for colour-blind players in every fight. Risk: medium (two WebGL passes; verify with
   `tools/foeTelegraphProbe.mjs` and `tools/gateTelegraphProbe.mjs`).

Next in line: status tiles in seconds with a debuff shape cue and touch/controller tips (READ-05), the offline combat
log with more line types (READ-09), and target-frame debuff tiles (READ-10).
